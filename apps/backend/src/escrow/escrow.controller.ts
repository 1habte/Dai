import { Body, Controller, forwardRef, Headers, Inject, Logger, Post } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHmac, timingSafeEqual } from "crypto";
import { EscrowService } from "./escrow.service";
import { ErrandsService } from "../errands/errands.service";
import { WalletService } from "../wallet/wallet.service";

interface ChapaWebhookPayload {
  event?: string;
  tx_ref?: string;
  status?: string;
}

/**
 * Chapa POSTs here on every charge/transfer event. Two things always happen
 * before trusting anything in the body: signature verification (once
 * CHAPA_WEBHOOK_SECRET is actually set — see .env), and re-verifying the
 * transaction directly with Chapa's own API rather than trusting the payload,
 * per Chapa's own docs.
 */
@Controller("escrow/webhook")
export class EscrowController {
  private readonly logger = new Logger(EscrowController.name);

  constructor(
    private readonly escrowService: EscrowService,
    @Inject(forwardRef(() => ErrandsService)) private readonly errandsService: ErrandsService,
    @Inject(forwardRef(() => WalletService)) private readonly walletService: WalletService,
    private readonly config: ConfigService,
  ) {}

  @Post("chapa")
  async handleChapaWebhook(@Body() payload: ChapaWebhookPayload, @Headers() headers: Record<string, string>) {
    const webhookSecret = this.config.get<string>("CHAPA_WEBHOOK_SECRET", "");
    if (webhookSecret) {
      const signature = headers["chapa-signature"] ?? headers["x-chapa-signature"];
      const expected = createHmac("sha256", webhookSecret).update(JSON.stringify(payload)).digest("hex");
      const valid =
        typeof signature === "string" &&
        signature.length === expected.length &&
        timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
      if (!valid) {
        this.logger.warn("Chapa webhook signature did not match — ignoring payload");
        return { received: true };
      }
    } else {
      this.logger.warn("CHAPA_WEBHOOK_SECRET is not set — accepting webhook without signature verification");
    }

    const txRef = payload.tx_ref;
    if (!txRef) return { received: true };

    // Chapa always returns 200 quickly and retries on non-200 — acknowledge
    // regardless of outcome below, and do the real work off this thread's
    // critical path isn't necessary here since our own calls are fast.
    const verified = await this.escrowService.verify(txRef);
    const success = verified.status === "success" && verified.data?.status === "success";

    if (txRef.startsWith("dai-order-")) {
      if (success) {
        await this.escrowService.markHeld(txRef);
        await this.errandsService.confirmPaymentAndPublish(txRef);
      } else {
        await this.escrowService.markFailed(txRef);
      }
    } else if (txRef.startsWith("dai-item-")) {
      if (success) {
        await this.escrowService.markItemChargeSettled(txRef);
        await this.errandsService.confirmItemChargeAndPayout(txRef);
      } else {
        await this.escrowService.markItemChargeFailed(txRef);
      }
    } else if (txRef.startsWith("dai-topup-")) {
      if (success) {
        await this.walletService.confirmTopUp(txRef);
      } else {
        await this.escrowService.markTopUpFailed(txRef);
      }
    }

    return { received: true };
  }
}
