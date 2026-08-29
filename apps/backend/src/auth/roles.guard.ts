import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import type { User } from "@prisma/client";
import { ROLES_KEY } from "./roles.decorator";

// Runs after SupabaseAuthGuard, which attaches request.profile — the Prisma User row.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const request = context.switchToHttp().getRequest<Request & { profile?: User }>();
    if (!request.profile || !requiredRoles.includes(request.profile.role)) {
      throw new ForbiddenException("Insufficient role");
    }
    return true;
  }
}
