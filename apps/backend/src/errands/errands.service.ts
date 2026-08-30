import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { CreateErrandDto } from "./dto/create-errand.dto";
import type { ErrandStatus } from "@prisma/client";

const BASE_SOURCING_FEE_ETB = 60;
const FEE_PER_KM_ETB = 10;

const DETAIL_INCLUDE = {
  inputs: true,
  stops: true,
  receipt: true,
  escrow: true,
  chatMessages: true,
  statusEvents: { orderBy: { createdAt: "asc" as const } },
  runner: { include: { user: true } },
};

function generateHandoffCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

@Injectable()
export class ErrandsService {
  constructor(private readonly prisma: PrismaService) {}

  create(customerId: string, dto: CreateErrandDto) {
    const distanceFeeEtb = this.estimateDistanceFee(dto.stops);

    return this.prisma.errand.create({
      data: {
        customerId,
        type: dto.type,
        maxBudgetEtb: dto.maxBudgetEtb,
        baseSourcingFeeEtb: BASE_SOURCING_FEE_ETB,
        distanceFeeEtb,
        inputs: { create: dto.inputs },
        stops: {
          create: dto.stops.map((stop) => ({
            ...stop,
            handoffCode: stop.type === "dropoff" ? generateHandoffCode() : undefined,
          })),
        },
        statusEvents: { create: { status: "requested" } },
      },
      include: DETAIL_INCLUDE,
    });
  }

  findAll(customerId?: string) {
    return this.prisma.errand.findMany({
      where: customerId ? { customerId } : undefined,
      include: DETAIL_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
  }

  async findOne(id: string) {
    const errand = await this.prisma.errand.findUnique({
      where: { id },
      include: DETAIL_INCLUDE,
    });
    if (!errand) throw new NotFoundException(`Errand ${id} not found`);
    return errand;
  }

  findAvailable() {
    return this.prisma.errand.findMany({
      where: { status: "requested", runnerId: null },
      include: { inputs: true, stops: true },
      orderBy: { createdAt: "asc" },
    });
  }

  /** Assigns the calling Supabase user's OWN approved runner profile — never a client-supplied id. */
  async assignSelfAsRunner(errandId: string, supabaseUserId: string) {
    const runnerProfile = await this.prisma.runnerProfile.findUnique({
      where: { userId: supabaseUserId },
    });
    if (!runnerProfile || runnerProfile.applicationStatus !== "approved") {
      throw new ForbiddenException("You need an approved runner profile to accept errands");
    }

    const errand = await this.findOne(errandId);
    if (errand.runnerId) throw new ForbiddenException("This errand has already been assigned");

    return this.prisma.errand.update({
      where: { id: errandId },
      data: {
        runnerId: runnerProfile.id,
        status: "runner_assigned",
        statusEvents: { create: { status: "runner_assigned" } },
      },
      include: DETAIL_INCLUDE,
    });
  }

  updateStatus(id: string, status: ErrandStatus) {
    return this.prisma.errand.update({
      where: { id },
      data: { status, statusEvents: { create: { status } } },
      include: DETAIL_INCLUDE,
    });
  }

  /**
   * Called by the assigned runner to confirm a handoff at a stop (e.g. the
   * customer reads out the code on delivery). Advances the errand to
   * "delivered" when the dropoff stop is confirmed.
   */
  async verifyHandoff(errandId: string, stopId: string, code: string, supabaseUserId: string) {
    const runnerProfile = await this.prisma.runnerProfile.findUnique({
      where: { userId: supabaseUserId },
    });
    const errand = await this.findOne(errandId);
    if (!runnerProfile || errand.runnerId !== runnerProfile.id) {
      throw new ForbiddenException("You are not the assigned runner for this errand");
    }

    const stop = errand.stops.find((s) => s.id === stopId);
    if (!stop) throw new NotFoundException(`Stop ${stopId} not found on this errand`);
    if (!stop.handoffCode) throw new BadRequestException("This stop has no handoff code to verify");
    if (stop.completedAt) throw new BadRequestException("This stop's handoff was already confirmed");
    if (stop.handoffCode !== code) throw new ForbiddenException("Incorrect handoff code");

    await this.prisma.errandStop.update({
      where: { id: stopId },
      data: { completedAt: new Date() },
    });

    if (stop.type === "dropoff") {
      return this.updateStatus(errandId, "delivered");
    }
    return this.findOne(errandId);
  }

  /** Naive haversine distance between the first and last stop, priced per km plus a base fee. */
  private estimateDistanceFee(stops: { lat: number; lng: number; order: number }[]): number {
    if (stops.length < 2) return 0;
    const sorted = [...stops].sort((a, b) => a.order - b.order);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const km = this.haversineKm(first.lat, first.lng, last.lat, last.lng);
    return Math.round(km * FEE_PER_KM_ETB);
  }

  private haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371;
    const dLat = this.toRad(lat2 - lat1);
    const dLng = this.toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  private toRad(deg: number): number {
    return (deg * Math.PI) / 180;
  }
}
