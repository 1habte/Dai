import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";

interface ChapaInitializeResponse {
  status: "success" | "failed";
  message?: string;
  data?: { checkout_url: string };
}

interface ChapaVerifyResponse {
  status: "success" | "failed";
  data?: { status: string; amount: string; tx_ref: string };
}

interface ChapaRefundResponse {
  status: "success" | "failed";
  message?: string;
  data?: { ref_id: string };
}

interface ChapaTransferResponse {
  status: "success" | "failed";
  message?: string;
  data?: { reference: string };
}

/**
 * Talks to Chapa for everything real money touches: charging the customer
 * (both the platform's own fee at errand creation, and the separate
 * item-cost reimbursement once a Find & Buy receipt is approved), refunding
 * a cancelled order, and paying a runner out once a job is actually
 * delivered. There is no native "escrow" primitive on Chapa's side — see the
 * schema notes on EscrowTransaction — so "hold" here just means "we charged
 * it and haven't refunded it," not that Chapa is holding anything for us.
 */
@Injectable()
export class EscrowService {
  private readonly logger = new Logger(EscrowService.name);
  private readonly secretKey: string;
  private readonly baseUrl = "https://api.chapa.co/v1";

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.secretKey = this.config.get<string>("CHAPA_SECRET_KEY", "");
  }

  private headers() {
    return {
      Authorization: `Bearer ${this.secretKey}`,
      "Content-Type": "application/json",
    };
  }

  // Chapa requires an email and Dai's signup is phone-only — most accounts
  // have none. A synthetic address keyed off the phone number is a normal,
  // widely-used workaround for phone-first apps bolting onto email-shaped
  // payment gateways; it never needs to actually receive mail.
  private emailFor(user: { email: string | null; phone: string }): string {
    return user.email ?? `${user.phone.replace(/[^0-9]/g, "")}@dai-customer.app`;
  }

  /**
   * Charges the customer for Dai's own fee (base + distance + service) at
   * errand creation. The errand stays in "escrow_held" (not yet visible to
   * runners) until the webhook confirms this succeeded — see
   * ErrandsService.create and the webhook handler in EscrowController.
   */
  async initializeHold(
    errandId: string,
    customer: { id: string; email: string | null; phone: string; fullName: string | null },
    amountHeldEtb: number,
  ) {
    const txRef = `dai-order-${errandId}-${Date.now()}`;

    const res = await fetch(`${this.baseUrl}/transaction/initialize`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        amount: amountHeldEtb,
        currency: "ETB",
        email: this.emailFor(customer),
        first_name: customer.fullName?.split(" ")[0] || "Dai",
        last_name: customer.fullName?.split(" ").slice(1).join(" ") || "Customer",
        tx_ref: txRef,
        callback_url: `${this.config.get<string>("BACKEND_PUBLIC_URL", "")}/escrow/webhook/chapa`,
        customization: { title: "Dai", description: "Errand delivery fee" },
      }),
    });

    const body = (await res.json()) as ChapaInitializeResponse;
    const checkoutUrl = body.status === "success" ? (body.data?.checkout_url ?? null) : null;
    if (!checkoutUrl) {
      this.logger.warn(`Chapa initialize failed for errand ${errandId}: ${body.message ?? res.status}`);
    }

    await this.prisma.escrowTransaction.create({
      data: {
        errandId,
        customerId: customer.id,
        provider: "chapa",
        providerReference: txRef,
        checkoutUrl,
        amountHeldEtb,
        status: checkoutUrl ? "pending" : "failed",
      },
    });

    return { checkoutUrl };
  }

  /** Re-checks a transaction directly with Chapa rather than trusting the webhook payload alone. */
  async verify(txRef: string): Promise<ChapaVerifyResponse> {
    const res = await fetch(`${this.baseUrl}/transaction/verify/${encodeURIComponent(txRef)}`, {
      headers: this.headers(),
    });
    return (await res.json()) as ChapaVerifyResponse;
  }

  async markHeld(txRef: string) {
    return this.prisma.escrowTransaction.updateMany({
      where: { providerReference: txRef, status: "pending" },
      data: { status: "held", checkoutUrl: null },
    });
  }

  async markFailed(txRef: string) {
    return this.prisma.escrowTransaction.updateMany({
      where: { providerReference: txRef, status: "pending" },
      data: { status: "failed", checkoutUrl: null },
    });
  }

  /**
   * Marks the fee as settled once the errand is actually delivered — this
   * doesn't move money (the charge already happened at creation), it just
   * closes out the record. Refunding after this point uses `amount` to
   * claw back only what wasn't earned, not the whole thing.
   */
  async release(errandId: string) {
    return this.prisma.escrowTransaction.updateMany({
      where: { errandId, status: "held" },
      data: { status: "released", releasedAt: new Date() },
    });
  }

  /** Refunds whatever was actually charged for this errand's platform fee — a no-op if nothing was. */
  async refund(errandId: string) {
    const escrow = await this.prisma.escrowTransaction.findUnique({ where: { errandId } });
    if (!escrow || (escrow.status !== "held" && escrow.status !== "released")) {
      // Nothing was ever actually charged (still pending/failed) — there's
      // no real money to send back.
      return null;
    }

    const res = await fetch(`${this.baseUrl}/refund/${encodeURIComponent(escrow.providerReference)}`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ reason: "Errand cancelled" }),
    });
    const body = (await res.json()) as ChapaRefundResponse;
    if (body.status !== "success") {
      this.logger.warn(`Chapa refund failed for errand ${errandId}: ${body.message ?? res.status}`);
      return null;
    }

    return this.prisma.escrowTransaction.update({
      where: { errandId },
      data: { status: "refunded", amountReleasedEtb: 0 },
    });
  }

  /**
   * The Flow B charge — only ever called once the customer has approved the
   * runner's declared receipt amount, so there's never a need to charge an
   * unconfirmed number. Lives on ReceiptProof, not EscrowTransaction — see
   * that model's own comment for why they're kept separate.
   */
  async initializeItemCostCharge(
    errandId: string,
    customer: { id: string; email: string | null; phone: string; fullName: string | null },
    amountEtb: number,
  ) {
    const txRef = `dai-item-${errandId}-${Date.now()}`;

    const res = await fetch(`${this.baseUrl}/transaction/initialize`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        amount: amountEtb,
        currency: "ETB",
        email: this.emailFor(customer),
        first_name: customer.fullName?.split(" ")[0] || "Dai",
        tx_ref: txRef,
        callback_url: `${this.config.get<string>("BACKEND_PUBLIC_URL", "")}/escrow/webhook/chapa`,
        customization: { title: "Dai", description: "Item cost reimbursement" },
      }),
    });

    const body = (await res.json()) as ChapaInitializeResponse;
    const checkoutUrl = body.status === "success" ? (body.data?.checkout_url ?? null) : null;

    await this.prisma.receiptProof.update({
      where: { errandId },
      data: {
        chargeTxRef: txRef,
        chargeCheckoutUrl: checkoutUrl,
        chargeStatus: checkoutUrl ? "pending" : "failed",
      },
    });

    return { checkoutUrl };
  }

  async markItemChargeSettled(txRef: string) {
    return this.prisma.receiptProof.updateMany({
      where: { chargeTxRef: txRef, chargeStatus: "pending" },
      data: { chargeStatus: "held", chargedAt: new Date(), chargeCheckoutUrl: null },
    });
  }

  async markItemChargeFailed(txRef: string) {
    return this.prisma.receiptProof.updateMany({
      where: { chargeTxRef: txRef, chargeStatus: "pending" },
      data: { chargeStatus: "failed", chargeCheckoutUrl: null },
    });
  }

  /**
   * Pays a runner's earned amount straight to their registered bank account.
   * Silently does nothing if they haven't set up payout details yet — the
   * RunnerPayout row still records what they're owed either way, so nothing
   * is lost, it just waits for them to add their bank info.
   */
  async payoutToRunner(runner: {
    id: string;
    bankCode: string | null;
    bankAccountNumber: string | null;
    bankAccountName: string | null;
  }, amountEtb: number, reference: string) {
    if (!runner.bankCode || !runner.bankAccountNumber || !runner.bankAccountName) {
      return { sent: false as const, reason: "no_bank_details" as const };
    }

    const res = await fetch(`${this.baseUrl}/transfers`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        account_name: runner.bankAccountName,
        account_number: runner.bankAccountNumber,
        amount: amountEtb,
        bank_code: runner.bankCode,
        currency: "ETB",
        reference,
      }),
    });
    const body = (await res.json()) as ChapaTransferResponse;
    if (body.status !== "success") {
      this.logger.warn(`Chapa transfer failed for runner ${runner.id}: ${body.message ?? res.status}`);
      return { sent: false as const, reason: "chapa_error" as const, message: body.message };
    }
    return { sent: true as const, reference: body.data?.reference ?? reference };
  }

  /** Chapa's own bank list — used to populate the bank picker in the runner app's payout settings. */
  async listBanks() {
    const res = await fetch(`${this.baseUrl}/banks`, { headers: this.headers() });
    const body = (await res.json()) as { data?: { id: number | string; name: string }[] };
    return body.data ?? [];
  }
}
