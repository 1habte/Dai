import { Body, Controller, Get, Patch, UseGuards } from "@nestjs/common";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { UsersService } from "./users.service";
import { UpdateProfileDto } from "./dto/update-profile.dto";

@UseGuards(SupabaseAuthGuard)
@Controller("auth")
export class AuthController {
  constructor(private readonly usersService: UsersService) {}

  @Get("me")
  me(@CurrentUser() user: SupabaseUser) {
    return this.usersService.ensureProfile(user);
  }

  @Patch("me")
  updateMe(@CurrentUser() user: SupabaseUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.id, dto);
  }
}
