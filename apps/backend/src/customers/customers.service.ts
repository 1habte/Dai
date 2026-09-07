import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  // Supabase stores phone numbers without a leading "+" — see AdminsService.invite.
  async lookupByPhone(rawPhone: string) {
    const phone = rawPhone.replace(/^\+/, "");
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user) throw new NotFoundException("No account found for this phone number.");
    return user;
  }

  errandHistory(userId: string) {
    return this.prisma.errand.findMany({
      where: { customerId: userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        type: true,
        status: true,
        createdAt: true,
        baseSourcingFeeEtb: true,
        distanceFeeEtb: true,
      },
    });
  }

  /** Blocks all further API access for this account — see SupabaseAuthGuard. Reversible via reactivate(). */
  async suspend(userId: string, callerId: string) {
    if (userId === callerId) throw new ForbiddenException("You can't suspend your own account");
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException("User not found");
    // Admin access is managed through the dedicated Admins revoke flow —
    // suspending an admin here would be a confusing second way to do the
    // same kind of lockout.
    if (user.role === "admin") throw new ForbiddenException("Revoke their admin access first, then suspend");
    return this.prisma.user.update({ where: { id: userId }, data: { suspendedAt: new Date() } });
  }

  reactivate(userId: string) {
    return this.prisma.user.update({ where: { id: userId }, data: { suspendedAt: null } });
  }
}
