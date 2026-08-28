import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class RunnersService {
  constructor(private readonly prisma: PrismaService) {}

  findOnlineNear(lat: number, lng: number, radiusKm = 5) {
    // TODO: replace with a PostGIS query once volume justifies it; for now, fetch
    // online runners and filter in memory since the fleet is small.
    return this.prisma.runnerProfile.findMany({
      where: { isOnline: true, currentLat: { not: null }, currentLng: { not: null } },
      include: { user: true },
    });
  }

  updateLocation(runnerId: string, lat: number, lng: number) {
    return this.prisma.runnerProfile.update({
      where: { id: runnerId },
      data: { currentLat: lat, currentLng: lng },
    });
  }

  setOnlineStatus(runnerId: string, isOnline: boolean) {
    return this.prisma.runnerProfile.update({
      where: { id: runnerId },
      data: { isOnline },
    });
  }
}
