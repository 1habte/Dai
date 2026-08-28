import { Body, Controller, Post } from "@nestjs/common";

@Controller("escrow/webhook")
export class EscrowController {
  @Post("chapa")
  handleChapaWebhook(@Body() payload: unknown) {
    // TODO: verify the Chapa signature header against CHAPA_WEBHOOK_SECRET before trusting this payload
    return { received: true, payload };
  }
}
