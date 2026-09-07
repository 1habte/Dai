import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class AdminsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const [admins, invites] = await Promise.all([
      this.prisma.user.findMany({ where: { role: "admin" }, orderBy: { createdAt: "asc" } }),
      this.prisma.adminInvite.findMany({ orderBy: { createdAt: "asc" } }),
    ]);
    return [
      ...admins.map((a) => ({ id: a.id, fullName: a.fullName, phone: a.phone, createdAt: a.createdAt, pending: false })),
      ...invites.map((i) => ({ id: i.id, fullName: null, phone: i.phone, createdAt: i.createdAt, pending: true })),
    ];
  }

  /**
   * Grants admin access by phone number. If that number already has an
   * account, it's promoted immediately; otherwise an AdminInvite is created
   * and consumed the moment they first sign in (see UsersService.ensureProfile).
   *
   * Supabase stores phone numbers without a leading "+" (e.g. "251912345678"),
   * so both User.phone and AdminInvite.phone follow that same convention —
   * normalize here since the admin dashboard's input is E.164 with a "+".
   */
  async invite(rawPhone: string) {
    const phone = rawPhone.replace(/^\+/, "");
    const existingUser = await this.prisma.user.findUnique({ where: { phone } });
    if (existingUser) {
      if (existingUser.role === "admin") {
        throw new ConflictException("This phone number is already an admin.");
      }
      const updated = await this.prisma.user.update({ where: { id: existingUser.id }, data: { role: "admin" } });
      return { id: updated.id, fullName: updated.fullName, phone: updated.phone, createdAt: updated.createdAt, pending: false };
    }

    const existingInvite = await this.prisma.adminInvite.findUnique({ where: { phone } });
    if (existingInvite) {
      throw new ConflictException("This phone number is already invited — waiting for them to sign in.");
    }

    const invite = await this.prisma.adminInvite.create({ data: { phone } });
    return { id: invite.id, fullName: null, phone: invite.phone, createdAt: invite.createdAt, pending: true };
  }

  /** Never lets an admin revoke their own access — the one guard against a self-inflicted lockout. */
  async revoke(id: string, callerId: string) {
    if (id === callerId) {
      throw new ForbiddenException("You can't revoke your own admin access");
    }
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (user) {
      return this.prisma.user.update({ where: { id }, data: { role: "customer" } });
    }
    try {
      return await this.prisma.adminInvite.delete({ where: { id } });
    } catch {
      throw new NotFoundException("Admin not found");
    }
  }
}
