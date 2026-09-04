import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import type { User as PrismaUser } from "@prisma/client";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { CurrentProfile } from "../auth/current-user.decorator";
import { AdminsService } from "./admins.service";
import { PromoteAdminDto } from "./dto/promote-admin.dto";

@UseGuards(SupabaseAuthGuard, RolesGuard)
@Roles("admin")
@Controller("admins")
export class AdminsController {
  constructor(private readonly adminsService: AdminsService) {}

  @Get()
  list() {
    return this.adminsService.list();
  }

  @Get("lookup")
  lookup(@Query("phone") phone: string) {
    return this.adminsService.lookupByPhone(phone);
  }

  @Post()
  promote(@Body() dto: PromoteAdminDto) {
    return this.adminsService.promote(dto.userId);
  }

  @Delete(":id")
  revoke(@Param("id") id: string, @CurrentProfile() profile: PrismaUser) {
    return this.adminsService.revoke(id, profile.id);
  }
}
