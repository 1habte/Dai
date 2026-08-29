import { Controller, Get, UseGuards } from "@nestjs/common";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { UsersService } from "./users.service";

@Controller("auth")
export class AuthController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(SupabaseAuthGuard)
  @Get("me")
  me(@CurrentUser() user: SupabaseUser) {
    return this.usersService.ensureProfile(user);
  }
}
