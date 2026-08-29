import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { RunnerApplicationStatus, VehicleType } from "@prisma/client";

@Injectable()
export class RunnersService {
  constructor(private readonly prisma: PrismaService) {}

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

  updateLocation(userId: string, lat: number, lng: number) {
    return this.prisma.runnerProfile.update({
      where: { userId },
      data: { currentLat: lat, currentLng: lng },
    });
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
