import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import type { User as PrismaUser, ErrandStatus } from "@prisma/client";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { CurrentUser, CurrentProfile } from "../auth/current-user.decorator";
import { ErrandsService } from "./errands.service";
import { CreateErrandDto } from "./dto/create-errand.dto";

@UseGuards(SupabaseAuthGuard)
@Controller("errands")
export class ErrandsController {
  constructor(private readonly errandsService: ErrandsService) {}

  @Post()
  create(@CurrentUser() user: SupabaseUser, @Body() dto: CreateErrandDto) {
    return this.errandsService.create(user.id, dto);
  }

  @Get()
  findMine(@CurrentUser() user: SupabaseUser, @CurrentProfile() profile: PrismaUser) {
    return this.errandsService.findAll(profile.role === "admin" ? undefined : user.id);
  }

  // Must come before ":id" — otherwise Nest matches "available" as an :id param.
  @Get("available")
  findAvailable() {
    return this.errandsService.findAvailable();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.errandsService.findOne(id);
  }

  @Patch(":id/assign")
  assign(@Param("id") id: string, @CurrentUser() user: SupabaseUser) {
    return this.errandsService.assignSelfAsRunner(id, user.id);
  }

  @Patch(":id/status")
  updateStatus(@Param("id") id: string, @Body("status") status: ErrandStatus) {
    return this.errandsService.updateStatus(id, status);
  }

  @Patch(":id/stops/:stopId/verify-handoff")
  verifyHandoff(
    @Param("id") id: string,
    @Param("stopId") stopId: string,
    @Body("code") code: string,
    @CurrentUser() user: SupabaseUser,
  ) {
    return this.errandsService.verifyHandoff(id, stopId, code, user.id);
  }
}
