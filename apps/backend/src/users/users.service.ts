import { Injectable } from "@nestjs/common";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Creates the Prisma profile row on a user's first authenticated request, otherwise returns it. */
  ensureProfile(supabaseUser: SupabaseUser) {
    return this.prisma.user.upsert({
      where: { id: supabaseUser.id },
      update: {},
      create: {
        id: supabaseUser.id,
        phone: supabaseUser.phone ?? "",
        email: supabaseUser.email,
        role: "customer",
      },
    });
  }

  updateProfile(userId: string, data: { fullName?: string }) {
    return this.prisma.user.update({
      where: { id: userId },
      data,
    });
  }
}
