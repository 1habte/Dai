import { Body, Controller, Get, Patch, Post, UseGuards } from "@nestjs/common";
import type { AuthUser as SupabaseUser } from "../auth/supabase.service";
import { SupabaseAuthGuard } from "../auth/supabase-auth.guard";
import { CurrentUser } from "../auth/current-user.decorator";
import { WalletService } from "./wallet.service";

@UseGuards(SupabaseAuthGuard)
@Controller("wallet")
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Post("topup")
  topup(
    @CurrentUser() user: SupabaseUser,
    @Body("amountEtb") amountEtb: number,
    @Body("phone") phone?: string,
  ) {
    return this.walletService.initiateTopUp(user.id, Number(amountEtb), phone);
  }

  @Get("activity")
  activity(@CurrentUser() user: SupabaseUser) {
    return this.walletService.recentActivity(user.id);
  }

  // Called the moment the customer returns from the in-app Chapa checkout —
  // re-checks directly with Chapa instead of waiting on the webhook alone.
  @Patch("verify-pending")
  verifyPending(@CurrentUser() user: SupabaseUser) {
    return this.walletService.verifyPendingTopUps(user.id);
  }
}
