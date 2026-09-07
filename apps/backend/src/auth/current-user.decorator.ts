import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import type { AuthUser as SupabaseUser } from "./supabase.service";
import type { User as PrismaUser } from "@prisma/client";

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): SupabaseUser => {
  const request = ctx.switchToHttp().getRequest<Request & { user: SupabaseUser }>();
  return request.user;
});

// The Prisma profile row — set by SupabaseAuthGuard alongside the raw Supabase user.
export const CurrentProfile = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): PrismaUser => {
    const request = ctx.switchToHttp().getRequest<Request & { profile: PrismaUser }>();
    return request.profile;
  },
);
