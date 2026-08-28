import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";

/**
 * Chapa has no native escrow primitive — we simulate hold/release by initializing
 * a charge on order creation (the "hold") and only marking it released once the
 * customer approves the runner's receipt photo. Actual fund transfer to the runner
 * happens via a separate payout batch, not through Chapa directly.
 */
@Injectable()
export class EscrowService {
  private readonly secretKey: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.secretKey = this.config.get<string>("CHAPA_SECRET_KEY", "");
  }

  async initializeHold(errandId: string, customerId: string, amountHeldEtb: number) {
    // TODO: POST https://api.chapa.co/v1/transaction/initialize with this.secretKey,
    // a tx_ref, amount, and callback_url; store the returned checkout_url for the client.
    const providerReference = `mlk-${errandId}-${Date.now()}`;

    return this.prisma.escrowTransaction.create({
      data: {
        errandId,
        customerId,
        provider: "chapa",
        providerReference,
        amountHeldEtb,
        status: "held",
      },
    });
  }

  async release(errandId: string, amountReleasedEtb: number) {
    return this.prisma.escrowTransaction.update({
      where: { errandId },
      data: { status: "released", amountReleasedEtb, releasedAt: new Date() },
    });
  }

  async refund(errandId: string) {
    // TODO: call Chapa's refund endpoint using providerReference
    return this.prisma.escrowTransaction.update({
      where: { errandId },
      data: { status: "refunded" },
    });
  }
}
