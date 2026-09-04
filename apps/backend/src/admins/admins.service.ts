import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class AdminsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.user.findMany({
      where: { role: "admin" },
      orderBy: { createdAt: "asc" },
    });
  }

  async lookupByPhone(phone: string) {
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user) {
      throw new NotFoundException(
        "No account found for this phone number — they need to open the app and verify their phone at least once first.",
      );
    }
    return user;
  }

  promote(userId: string) {
    return this.prisma.user.update({ where: { id: userId }, data: { role: "admin" } });
  }

  /** Never lets an admin revoke their own access — the one guard against a self-inflicted lockout. */
  revoke(userId: string, callerId: string) {
    if (userId === callerId) {
      throw new ForbiddenException("You can't revoke your own admin access");
    }
    return this.prisma.user.update({ where: { id: userId }, data: { role: "customer" } });
  }
}
