import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import type { Request } from "express";
import { SupabaseService } from "./supabase.service";
import { UsersService } from "../users/users.service";

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly usersService: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const header = request.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
    if (!token) throw new UnauthorizedException("Missing bearer token");

    const user = await this.supabase.getUserFromToken(token);
    if (!user) throw new UnauthorizedException("Invalid or expired token");

    // Guarantees a matching User row exists before any endpoint that references it
    // (e.g. creating an errand as this user's customerId) runs.
    const profile = await this.usersService.ensureProfile(user);
    if (profile.suspendedAt) throw new ForbiddenException("Your account has been suspended");

    (request as Request & { user: typeof user; profile: typeof profile }).user = user;
    (request as Request & { user: typeof user; profile: typeof profile }).profile = profile;
    return true;
  }
}
