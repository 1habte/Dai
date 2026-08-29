import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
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
  findMine(@CurrentUser() user: SupabaseUser) {
    return this.errandsService.findAll(user.id);
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.errandsService.findOne(id);
  }

  @Patch(":id/assign")
  assignRunner(@Param("id") id: string, @Body("runnerId") runnerId: string) {
    return this.errandsService.assignRunner(id, runnerId);
  }

  @Patch(":id/status")
  updateStatus(@Param("id") id: string, @Body("status") status: string) {
    return this.errandsService.updateStatus(id, status);
  }
}
