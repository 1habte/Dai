import { Injectable } from "@nestjs/common";
import type { User as SupabaseUser } from "@supabase/supabase-js";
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
  ensureProfile(supabaseUser: SupabaseUser) {
    return this.prisma.user.upsert({
      where: { id: supabaseUser.id },
      update: {
        phone: supabaseUser.phone ?? undefined,
        email: supabaseUser.email ?? undefined,
      },
      create: {
        id: supabaseUser.id,
        phone: supabaseUser.phone ?? "",
        email: supabaseUser.email,
        role: "customer",
      },
    });
  }

  updateProfile(userId: string, data: { fullName?: string; address?: string }) {
    return this.prisma.user.update({
      where: { id: userId },
      data,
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
