import { Body, Controller, Delete, Get, Patch, Post, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { randomUUID } from "crypto";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { SupabaseService } from "../auth/supabase.service";
import type { AuthUser as SupabaseUser } from "../auth/supabase.service";
import { UsersService } from "./users.service";
import { UpdateProfileDto } from "./dto/update-profile.dto";

@UseGuards(SupabaseAuthGuard)
@Controller("auth")
export class AuthController {
  constructor(
    private readonly usersService: UsersService,
    private readonly supabaseService: SupabaseService,
  ) {}

  @Get("me")
  me(@CurrentUser() user: SupabaseUser) {
    return this.usersService.ensureProfile(user);
  }

  @Patch("me")
  updateMe(@CurrentUser() user: SupabaseUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.id, dto);
  }

  // A fresh path per upload (rather than a fixed "<userId>.jpg") means an
  // old photo's public URL is never silently overwritten in place — CDNs/
  // clients that cached the previous URL just keep serving the old image
  // instead of only sometimes racing a stale cache against the new one.
  @Post("me/photo")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 5 * 1024 * 1024 } }))
  async updatePhoto(@CurrentUser() user: SupabaseUser, @UploadedFile() file: Express.Multer.File) {
    const ext = file.originalname.split(".").pop() || "jpg";
    const url = await this.supabaseService.uploadAvatar(`${user.id}/${randomUUID()}.${ext}`, file.buffer, file.mimetype);
    return this.usersService.updatePhoto(user.id, url);
  }

  @Delete("me")
  async deleteMe(@CurrentUser() user: SupabaseUser) {
    await this.usersService.deleteAccount(user.id);
    await this.supabaseService.deleteAuthUser(user.id);
    return { deleted: true };
  }
}
