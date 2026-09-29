import { ForbiddenException, forwardRef, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { ErrandStatus, RunnerApplicationStatus, VehicleType } from "@prisma/client";
import { TrackingGateway } from "../tracking/tracking.gateway";
import { NotificationsService } from "../notifications/notifications.service";
import { EscrowService } from "../escrow/escrow.service";

const ACTIVE_STATUSES: ErrandStatus[] = [
  "runner_assigned",
  "sourcing",
  "awaiting_customer_approval",
  "purchased",
  "en_route",
];

@Injectable()
export class RunnersService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => TrackingGateway)) private readonly trackingGateway: TrackingGateway,
    private readonly notifications: NotificationsService,
    private readonly escrowService: EscrowService,
  ) {}

  apply(userId: string, vehicleType: VehicleType) {
    return this.prisma.runnerProfile.upsert({
      where: { userId },
      update: { vehicleType, applicationStatus: "pending" },
      create: { userId, vehicleType, applicationStatus: "pending" },
    });
  }

  findMine(userId: string) {
    return this.prisma.runnerProfile.findUnique({ where: { userId } });
  }

  // Distinct from apply() — an already-approved runner changing their
  // vehicle shouldn't get bounced back to "pending" review, which apply()'s
  // upsert always does.
  updateVehicleType(userId: string, vehicleType: VehicleType) {
    return this.prisma.runnerProfile.update({ where: { userId }, data: { vehicleType } });
  }

  // Where payouts actually land — set once in the runner app's own
  // settings, not re-entered per job.
  updateBankDetails(
    userId: string,
    details: { bankCode: string; bankAccountNumber: string; bankAccountName: string },
  ) {
    return this.prisma.runnerProfile.update({ where: { userId }, data: details });
  }

  listBanks() {
    return this.escrowService.listBanks();
  }

  listApplications(status?: RunnerApplicationStatus) {
    return this.prisma.runnerProfile.findMany({
      where: status ? { applicationStatus: status } : undefined,
      include: { user: true },
    });
  }

  async approve(id: string) {
    const profile = await this.prisma.runnerProfile.update({
      where: { id },
      data: { applicationStatus: "approved" },
      include: { user: true },
    });
    void this.notifications.sendSms(
      profile.user.phone,
      "Your Dai Pro runner application has been approved! Open the app to go online and start earning.",
    );
    return profile;
  }

  reject(id: string) {
    return this.prisma.runnerProfile.update({
      where: { id },
      data: { applicationStatus: "rejected" },
    });
  }

  findOnlineNear(lat: number, lng: number, radiusKm = 5) {
    // TODO: replace with a PostGIS query once volume justifies it; for now, fetch
    // online runners and filter in memory since the fleet is small.
    return this.prisma.runnerProfile.findMany({
      where: { isOnline: true, currentLat: { not: null }, currentLng: { not: null } },
      include: { user: true },
    });
  }

  /**
   * Also broadcasts over the tracking socket when this runner has an active
   * errand — bridges the REST update path (used today) with the same live
   * feed a future socket-based runner app would push through directly, so
   * customer clients only ever need to listen to one channel.
   */
  async updateLocation(userId: string, lat: number, lng: number) {
    const profile = await this.prisma.runnerProfile.update({
      where: { userId },
      data: { currentLat: lat, currentLng: lng },
    });

    const activeErrand = await this.prisma.errand.findFirst({
      where: { runnerId: profile.id, status: { in: ACTIVE_STATUSES } },
      select: { id: true },
    });
    if (activeErrand) {
      this.trackingGateway.broadcastRunnerLocation({
        runnerId: profile.id,
        errandId: activeErrand.id,
        lat,
        lng,
        timestamp: new Date().toISOString(),
      });
    }

    return profile;
  }

  async setOnlineStatus(userId: string, isOnline: boolean) {
    const profile = await this.prisma.runnerProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException("No runner profile — apply first");
    if (isOnline && profile.applicationStatus !== "approved") {
      throw new ForbiddenException("Your runner application hasn't been approved yet");
    }

    // Only act on an actual flip — a redundant setOnlineStatus(true) while
    // already online (or vice versa) shouldn't open a second session or
    // close one that's already shut.
    if (isOnline && !profile.isOnline) {
      await this.prisma.runnerOnlineSession.create({ data: { runnerId: profile.id } });
    } else if (!isOnline && profile.isOnline) {
      const open = await this.prisma.runnerOnlineSession.findFirst({
        where: { runnerId: profile.id, endedAt: null },
        orderBy: { startedAt: "desc" },
      });
      if (open) {
        await this.prisma.runnerOnlineSession.update({ where: { id: open.id }, data: { endedAt: new Date() } });
      }
    }

    return this.prisma.runnerProfile.update({ where: { userId }, data: { isOnline } });
  }

  /** "Today" = Addis Ababa's local day — a fixed UTC+3 offset, no DST. */
  private startOfTodayAddis(): Date {
    const ADDIS_OFFSET_MS = 3 * 60 * 60 * 1000;
    const shifted = new Date(Date.now() + ADDIS_OFFSET_MS);
    shifted.setUTCHours(0, 0, 0, 0);
    return new Date(shifted.getTime() - ADDIS_OFFSET_MS);
  }

  async getTodayStats(userId: string) {
    const profile = await this.prisma.runnerProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException("No runner profile — apply first");

    const startOfToday = this.startOfTodayAddis();
    const now = new Date();

    const [payouts, sessions] = await Promise.all([
      this.prisma.runnerPayout.findMany({
        where: { runnerId: profile.id, createdAt: { gte: startOfToday } },
        select: { amountEtb: true },
      }),
      this.prisma.runnerOnlineSession.findMany({
        where: {
          runnerId: profile.id,
          startedAt: { lt: now },
          OR: [{ endedAt: null }, { endedAt: { gt: startOfToday } }],
        },
        select: { startedAt: true, endedAt: true },
      }),
    ]);

    const earningsEtb = payouts.reduce((sum, p) => sum + Number(p.amountEtb), 0);
    const deliveries = payouts.length;

    const onlineMs = sessions.reduce((sum, s) => {
      const start = Math.max(s.startedAt.getTime(), startOfToday.getTime());
      const end = Math.min((s.endedAt ?? now).getTime(), now.getTime());
      return sum + Math.max(0, end - start);
    }, 0);

    return { earningsEtb, deliveries, onlineHours: onlineMs / (60 * 60 * 1000) };
  }

  /**
   * The runner app's own earnings report — same RunnerPayout source as
   * getTodayStats, but over an arbitrary [from, to] range instead of a
   * fixed "today," with a day-by-day breakdown for charting. Grouped in JS
   * rather than a DB-level date-truncation groupBy, since that's not
   * portable across the sqlite (dev) / postgres (prod) split this project
   * already juggles elsewhere.
   */
  async getEarningsReport(userId: string, from: Date, to: Date) {
    const profile = await this.prisma.runnerProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException("No runner profile — apply first");

    const payouts = await this.prisma.runnerPayout.findMany({
      where: { runnerId: profile.id, createdAt: { gte: from, lte: to } },
      select: { amountEtb: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });

    const byDayMap = new Map<string, { earningsEtb: number; deliveries: number }>();
    for (const p of payouts) {
      const day = p.createdAt.toISOString().slice(0, 10);
      const entry = byDayMap.get(day) ?? { earningsEtb: 0, deliveries: 0 };
      entry.earningsEtb += Number(p.amountEtb);
      entry.deliveries += 1;
      byDayMap.set(day, entry);
    }
    const byDay = Array.from(byDayMap.entries())
      .map(([date, stats]) => ({ date, ...stats }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const totalEarningsEtb = payouts.reduce((sum, p) => sum + Number(p.amountEtb), 0);

    return { totalEarningsEtb, deliveries: payouts.length, byDay };
  }
}
