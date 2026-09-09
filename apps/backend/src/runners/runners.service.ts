import { ForbiddenException, forwardRef, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { ErrandStatus, RunnerApplicationStatus, VehicleType } from "@prisma/client";
import { TrackingGateway } from "../tracking/tracking.gateway";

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

  listApplications(status?: RunnerApplicationStatus) {
    return this.prisma.runnerProfile.findMany({
      where: status ? { applicationStatus: status } : undefined,
      include: { user: true },
    });
  }

  approve(id: string) {
    return this.prisma.runnerProfile.update({
      where: { id },
      data: { applicationStatus: "approved" },
    });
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
    return this.prisma.runnerProfile.update({ where: { userId }, data: { isOnline } });
  }
}
