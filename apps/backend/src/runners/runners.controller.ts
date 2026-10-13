import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import type { AuthUser as SupabaseUser } from "../auth/supabase.service";
import type { RunnerApplicationStatus, VehicleType } from "@prisma/client";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { CurrentUser } from "../auth/current-user.decorator";
import { RunnersService } from "./runners.service";
import { ApplyRunnerDto } from "./dto/apply-runner.dto";

@UseGuards(SupabaseAuthGuard)
@Controller("runners")
export class RunnersController {
  constructor(private readonly runnersService: RunnersService) {}

  @Post("apply")
  apply(@CurrentUser() user: SupabaseUser, @Body() dto: ApplyRunnerDto) {
    return this.runnersService.apply(user.id, dto.vehicleType);
  }

  @Get("me")
  me(@CurrentUser() user: SupabaseUser) {
    return this.runnersService.findMine(user.id);
  }

  @Get("me/stats/today")
  todayStats(@CurrentUser() user: SupabaseUser) {
    return this.runnersService.getTodayStats(user.id);
  }

  @Get("me/stats/report")
  earningsReport(
    @CurrentUser() user: SupabaseUser,
    @Query("from") from: string,
    @Query("to") to: string,
  ) {
    return this.runnersService.getEarningsReport(user.id, new Date(from), new Date(to));
  }

  @Patch("me/vehicle")
  updateVehicle(@CurrentUser() user: SupabaseUser, @Body("vehicleType") vehicleType: VehicleType) {
    return this.runnersService.updateVehicleType(user.id, vehicleType);
  }

  @Patch("me/bank-details")
  updateBankDetails(
    @CurrentUser() user: SupabaseUser,
    @Body() body: { bankCode: string; bankAccountNumber: string; bankAccountName: string },
  ) {
    return this.runnersService.updateBankDetails(user.id, body);
  }

  @Get("me/payouts/pending")
  async pendingPayouts(@CurrentUser() user: SupabaseUser) {
    return this.runnersService.pendingPayouts(user.id);
  }

  @Patch("me/payouts/retry")
  async retryPayouts(@CurrentUser() user: SupabaseUser) {
    const runner = await this.runnersService.findMine(user.id);
    if (!runner) return { retried: 0, settled: 0 };
    return this.runnersService.retryFailedPayouts(runner.id);
  }

  @Get("banks")
  listBanks() {
    return this.runnersService.listBanks();
  }

  @UseGuards(RolesGuard)
  @Roles("admin")
  @Get("applications")
  applications(@Query("status") status?: RunnerApplicationStatus) {
    return this.runnersService.listApplications(status);
  }

  @UseGuards(RolesGuard)
  @Roles("admin")
  @Patch("applications/:id/approve")
  approve(@Param("id") id: string) {
    return this.runnersService.approve(id);
  }

  @UseGuards(RolesGuard)
  @Roles("admin")
  @Patch("applications/:id/reject")
  reject(@Param("id") id: string) {
    return this.runnersService.reject(id);
  }

  @Get("nearby")
  findOnlineNear(@Query("lat") lat: string, @Query("lng") lng: string) {
    return this.runnersService.findOnlineNear(Number(lat), Number(lng));
  }

  @Patch("location")
  updateLocation(
    @CurrentUser() user: SupabaseUser,
    @Body("lat") lat: number,
    @Body("lng") lng: number,
  ) {
    return this.runnersService.updateLocation(user.id, lat, lng);
  }

  @Patch("online-status")
  setOnlineStatus(@CurrentUser() user: SupabaseUser, @Body("isOnline") isOnline: boolean) {
    return this.runnersService.setOnlineStatus(user.id, isOnline);
  }
}
