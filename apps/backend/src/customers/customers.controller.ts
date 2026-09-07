import { Controller, Get, Param, Patch, Query, UseGuards } from "@nestjs/common";
import type { User as PrismaUser } from "@prisma/client";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { CurrentProfile } from "../auth/current-user.decorator";
import { CustomersService } from "./customers.service";

@UseGuards(SupabaseAuthGuard, RolesGuard)
@Roles("admin")
@Controller("customers")
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get("lookup")
  lookup(@Query("phone") phone: string) {
    return this.customersService.lookupByPhone(phone);
  }

  @Get(":id/errands")
  errandHistory(@Param("id") id: string) {
    return this.customersService.errandHistory(id);
  }

  @Patch(":id/suspend")
  suspend(@Param("id") id: string, @CurrentProfile() profile: PrismaUser) {
    return this.customersService.suspend(id, profile.id);
  }

  @Patch(":id/reactivate")
  reactivate(@Param("id") id: string) {
    return this.customersService.reactivate(id);
  }
}
