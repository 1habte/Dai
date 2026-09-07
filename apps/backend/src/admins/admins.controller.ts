import { Body, Controller, Delete, Get, Param, Post, UseGuards } from "@nestjs/common";
import type { User as PrismaUser } from "@prisma/client";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { CurrentProfile } from "../auth/current-user.decorator";
import { AdminsService } from "./admins.service";
import { InviteAdminDto } from "./dto/invite-admin.dto";

@UseGuards(SupabaseAuthGuard, RolesGuard)
@Roles("admin")
@Controller("admins")
export class AdminsController {
  constructor(private readonly adminsService: AdminsService) {}

  @Get()
  list() {
    return this.adminsService.list();
  }

  @Post()
  invite(@Body() dto: InviteAdminDto) {
    return this.adminsService.invite(dto.phone);
  }

  @Delete(":id")
  revoke(@Param("id") id: string, @CurrentProfile() profile: PrismaUser) {
    return this.adminsService.revoke(id, profile.id);
  }
}
