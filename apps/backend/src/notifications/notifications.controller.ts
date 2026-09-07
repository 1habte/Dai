import { Body, Controller, Delete, Post, Query, UseGuards } from "@nestjs/common";
import type { AuthUser as SupabaseUser } from "../auth/supabase.service";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { NotificationsService } from "./notifications.service";
import { RegisterPushTokenDto } from "./dto/register-push-token.dto";

@UseGuards(SupabaseAuthGuard)
@Controller("notifications")
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Post("register")
  register(@CurrentUser() user: SupabaseUser, @Body() dto: RegisterPushTokenDto) {
    return this.notificationsService.registerToken(user.id, dto.token);
  }

  @Delete("register")
  unregister(@Query("token") token: string) {
    return this.notificationsService.unregisterToken(token);
  }
}
