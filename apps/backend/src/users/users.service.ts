import { Injectable } from "@nestjs/common";
import type { AuthUser as SupabaseUser } from "../auth/supabase.service";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates the Prisma profile row on a user's first authenticated request.
   * On every later request it re-syncs phone/email from Supabase, so a
   * phone-number change (verified via Supabase OTP) never drifts out of sync
   * with the app's own copy.
   */
  async ensureProfile(supabaseUser: SupabaseUser) {
    const existing = await this.prisma.user.findUnique({ where: { id: supabaseUser.id } });
    if (existing) {
      // This runs on every authenticated request in the app — skip the write
      // entirely on the overwhelming majority of them where nothing changed,
      // instead of an unconditional UPDATE per request.
      const phoneChanged = supabaseUser.phone && supabaseUser.phone !== existing.phone;
      const emailChanged = supabaseUser.email && supabaseUser.email !== existing.email;
      if (!phoneChanged && !emailChanged) return existing;

      return this.prisma.user.update({
        where: { id: supabaseUser.id },
        data: {
          phone: supabaseUser.phone ?? undefined,
          email: supabaseUser.email ?? undefined,
        },
      });
    }

    // A fresh sign-in: honor any pending admin invite for this phone number
    // before defaulting to "customer" — see AdminsService.invite.
    const phone = supabaseUser.phone ?? "";
    const invite = phone ? await this.prisma.adminInvite.findUnique({ where: { phone } }) : null;

    const user = await this.prisma.user.create({
      data: {
        id: supabaseUser.id,
        phone,
        email: supabaseUser.email,
        role: invite ? "admin" : "customer",
      },
    });
    if (invite) {
      await this.prisma.adminInvite.delete({ where: { id: invite.id } });
    }
    return user;
  }

  updateProfile(userId: string, data: { fullName?: string; address?: string }) {
    return this.prisma.user.update({
      where: { id: userId },
      data,
    });
  }

  updatePhoto(userId: string, photoUrl: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { photoUrl },
    });
  }

  async deleteAccount(userId: string) {
    // Soft-delete: clear PII and mark deletedAt, rather than a hard delete —
    // the user may still be referenced by past Errands/RunnerProfile rows.
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        fullName: null,
        email: null,
        address: null,
        phone: `deleted-${userId}`,
        deletedAt: new Date(),
      },
    });
  }
}
