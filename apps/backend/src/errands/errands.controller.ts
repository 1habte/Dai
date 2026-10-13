import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards, UseInterceptors, UploadedFile } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { AuthUser as SupabaseUser } from "../auth/supabase.service";
import type { ErrandStatus } from "@prisma/client";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { RolesGuard } from "../auth/roles.guard";
import { Roles } from "../auth/roles.decorator";
import { CurrentUser } from "../auth/current-user.decorator";
import { ErrandsService } from "./errands.service";
import { CreateErrandDto } from "./dto/create-errand.dto";
import { CreateBusinessOrderDto } from "./dto/create-business-order.dto";

@UseGuards(SupabaseAuthGuard)
@Controller("errands")
export class ErrandsController {
  constructor(private readonly errandsService: ErrandsService) {}

  @Post()
  create(@CurrentUser() user: SupabaseUser, @Body() dto: CreateErrandDto) {
    return this.errandsService.create(user.id, dto);
  }

  @Post("business-order")
  createBusinessOrder(@CurrentUser() user: SupabaseUser, @Body() dto: CreateBusinessOrderDto) {
    return this.errandsService.createBusinessOrder(user.id, dto.businessId, dto.items, dto.dropoff);
  }

  // Always scoped to the caller's own errands — an admin using the customer
  // app to place their own orders (a real setup: nothing stops one account
  // from being both) needs their OWN list here, not the dashboard's global
  // one. That used to key off the caller's role, so an admin account's own
  // Orders screen silently got the unscoped view instead — every errand
  // from every customer, with hiddenFromCustomerAt/removal ignored entirely
  // since that filter only applies when a customerId is given. See "all"
  // below for the dashboard's actual unscoped view.
  @Get()
  findMine(@CurrentUser() user: SupabaseUser) {
    return this.errandsService.findAll(user.id);
  }

  // Must come before ":id" — otherwise Nest matches "available"/"all" as an :id param.
  @Get("available")
  findAvailable() {
    return this.errandsService.findAvailable();
  }

  @UseGuards(RolesGuard)
  @Roles("admin")
  @Get("all")
  findAllForAdmin() {
    return this.errandsService.findAll();
  }

  // The runner app's own "what am I on right now" check on boot — must also
  // come before ":id".
  @Get("mine/active")
  findMyActive(@CurrentUser() user: SupabaseUser) {
    return this.errandsService.findMyActiveForRunner(user.id);
  }

  // The runner app's own Jobs history list — must also come before ":id".
  @Get("mine/history")
  findMyHistory(@CurrentUser() user: SupabaseUser) {
    return this.errandsService.findMyHistoryForRunner(user.id);
  }

  // Uploads a voice note recorded on the New Errand form, before the errand
  // itself exists yet — its URL goes straight into CreateErrandDto.inputs.
  // Must also come before ":id".
  @Post("uploads/voice-note")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 15 * 1024 * 1024 } }))
  uploadVoiceNote(@CurrentUser() user: SupabaseUser, @UploadedFile() file: Express.Multer.File) {
    return this.errandsService.uploadVoiceNote(user.id, file);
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

  @Patch(":id/retry-payment")
  retryPayment(@Param("id") id: string, @CurrentUser() user: SupabaseUser) {
    return this.errandsService.retryPayment(id, user.id);
  }

  // Called the moment the customer returns from the in-app Chapa checkout —
  // re-checks directly with Chapa instead of waiting on the webhook alone.
  @Patch(":id/verify-payment")
  verifyPayment(@Param("id") id: string, @CurrentUser() user: SupabaseUser) {
    return this.errandsService.verifyPayment(id, user.id);
  }

  @Patch(":id/verify-item-charge")
  verifyItemCharge(@Param("id") id: string, @CurrentUser() user: SupabaseUser) {
    return this.errandsService.verifyItemCharge(id, user.id);
  }

  @Patch(":id/cancel")
  cancel(@Param("id") id: string, @CurrentUser() user: SupabaseUser) {
    return this.errandsService.cancel(id, user.id);
  }

  @Post(":id/share")
  share(@Param("id") id: string, @CurrentUser() user: SupabaseUser) {
    return this.errandsService.share(id, user.id);
  }

  @Delete(":id")
  remove(@Param("id") id: string, @CurrentUser() user: SupabaseUser) {
    return this.errandsService.removeFromHistory(id, user.id);
  }

  // Same memory-size cap as the chat upload — a runner's price photo.
  @Post(":id/receipt")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 15 * 1024 * 1024 } }))
  submitReceipt(
    @Param("id") id: string,
    @CurrentUser() user: SupabaseUser,
    @UploadedFile() file: Express.Multer.File,
    @Query("amount") amount: string,
  ) {
    return this.errandsService.submitReceipt(id, user.id, file, Number(amount));
  }

  @Patch(":id/receipt/approve")
  approveReceipt(@Param("id") id: string, @CurrentUser() user: SupabaseUser) {
    return this.errandsService.approveReceipt(id, user.id);
  }

  @Patch(":id/receipt/reject")
  rejectReceipt(@Param("id") id: string, @CurrentUser() user: SupabaseUser) {
    return this.errandsService.rejectReceipt(id, user.id);
  }

  @Patch(":id/receipt/request-different-store")
  requestDifferentStore(@Param("id") id: string, @CurrentUser() user: SupabaseUser) {
    return this.errandsService.requestDifferentStore(id, user.id);
  }

  @Post(":id/rating")
  rateRunner(
    @Param("id") id: string,
    @CurrentUser() user: SupabaseUser,
    @Body("rating") rating: number,
  ) {
    return this.errandsService.rateRunner(id, user.id, rating);
  }

  @Patch(":id/stops/:stopId/complete")
  markStopComplete(
    @Param("id") id: string,
    @Param("stopId") stopId: string,
    @CurrentUser() user: SupabaseUser,
  ) {
    return this.errandsService.markStopComplete(id, stopId, user.id);
  }

  @Patch(":id/stops/:stopId/arrived")
  markArrived(
    @Param("id") id: string,
    @Param("stopId") stopId: string,
    @CurrentUser() user: SupabaseUser,
  ) {
    return this.errandsService.markArrived(id, stopId, user.id);
  }

  // Render's free tier has limited memory, and multer's default in-memory
  // storage has no size cap of its own — without one, a single oversized
  // upload (voice note or otherwise) could take the whole instance down.
  @Post(":id/chat/upload")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 15 * 1024 * 1024 } }))
  uploadChatMedia(
    @Param("id") id: string,
    @CurrentUser() user: SupabaseUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.errandsService.uploadChatMedia(id, user.id, file);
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
