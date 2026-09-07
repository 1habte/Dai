import { Body, Controller, Delete, Get, Patch, UseGuards } from "@nestjs/common";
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

  @Delete("me")
  async deleteMe(@CurrentUser() user: SupabaseUser) {
    await this.usersService.deleteAccount(user.id);
    await this.supabaseService.deleteAuthUser(user.id);
    return { deleted: true };
  }
}
