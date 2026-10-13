import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";

interface ChapaInitializeResponse {
  status: "success" | "failed";
  // Chapa returns a plain string for most failures, but a validation error
  // (e.g. a rejected email) comes back as an object keyed by field name —
  // see the logging below, which has to handle both.
  message?: string | Record<string, unknown>;
  data?: { checkout_url: string };
}

interface ChapaVerifyResponse {
  status: "success" | "failed";
  data?: { status: string; amount: string; tx_ref: string };
}

// Chapa rejects any tx_ref/reference over 50 characters — a prefix plus a
// hyphenated UUID plus a millisecond timestamp routinely blew past that
// (e.g. "dai-order-<36-char-uuid>-<13-digit-ms>" is 60 chars), which was
// silently failing every checkout this shape touched. Stripping the UUID's
// dashes and base-36-encoding the timestamp keeps it well under the limit
// while keeping enough entropy that retries (which need a fresh ref each
// time) never collide. Exported since runner payout references (built in
// ErrandsService) need the same treatment.
export function compactRef(prefix: string, id: string): string {
  return `${prefix}-${id.replace(/-/g, "")}-${Date.now().toString(36)}`;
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
  // payment gateways; it never needs to actually receive mail. The domain
  // has to be real and resolvable, though — Chapa's validator rejects any
  // made-up domain with no DNS behind it (confirmed: dai-customer.app,
  // dai-customer.com, and even the reserved example.com all fail with
  // "validation.email"; only a domain that actually resolves, like this
  // backend's own, passes). Falls back to a placeholder only if
  // BACKEND_PUBLIC_URL somehow isn't set, which would already break the
  // webhook callback too.
  private emailFor(user: { email: string | null; phone: string }): string {
    if (user.email) return user.email;
    const backendUrl = this.config.get<string>("BACKEND_PUBLIC_URL", "");
    let domain = "dai-customer.app";
    try {
      domain = new URL(backendUrl).hostname || domain;
    } catch {
      // Keep the placeholder — nothing works without BACKEND_PUBLIC_URL set
      // anyway, since the webhook callback_url is built from it too.
    }
    return `${user.phone.replace(/[^0-9]/g, "")}@${domain}`;
  }

  /**
   * The one place that actually calls Chapa's initialize endpoint — every
   * checkout (the errand fee, an item-cost reimbursement, a wallet top-up)
   * goes through this, differing only in the tx_ref prefix and what gets
   * persisted with the result.
   */
  private async initializeCheckout(
    txRef: string,
    customer: { email: string | null; phone: string; fullName: string | null },
    amountEtb: number,
    description: string,
    // "order" | "item" | "topup" — lets the fallback payment-return page
    // (see PublicTrackingController) send the customer back to the right
    // screen when expo-web-browser's in-app interception didn't catch the
    // redirect itself (Chapa's page bouncing out to the full external
    // browser, in particular). Without this, every flow landed on Home
    // regardless of where it actually started — a wallet top-up included.
    returnFlow: string,
    // Defaults to the account's own phone, but a top-up specifically can
    // override it — the mobile-money line someone's actually paying with
    // (Telebirr, CBE Birr, Amole) isn't always the same number their Dai
    // account is registered under, e.g. a family member's line. Pre-fills
    // Chapa's own hosted checkout page field, not used for anything else.
    phoneOverride?: string,
  ): Promise<{ checkoutUrl: string | null; failureMessage?: string }> {
    const backendUrl = this.config.get<string>("BACKEND_PUBLIC_URL", "");
    const res = await fetch(`${this.baseUrl}/transaction/initialize`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        amount: amountEtb,
        currency: "ETB",
        email: this.emailFor(customer),
        first_name: customer.fullName?.split(" ")[0] || "Dai",
        last_name: customer.fullName?.split(" ").slice(1).join(" ") || "Customer",
        phone_number: phoneOverride || customer.phone,
        tx_ref: txRef,
        callback_url: `${backendUrl}/escrow/webhook/chapa`,
        // Must be a real http(s) URL — Chapa's own validator rejects a
        // custom app scheme ("The return url must be a valid URL"), which
        // silently broke every checkout. The app intercepts navigation to
        // this page in-app (expo-web-browser's openAuthSessionAsync) before
        // it would ever actually need to load — see PublicTrackingController.
        return_url: `${backendUrl}/payment-return?flow=${returnFlow}`,
        customization: { title: "Dai", description },
      }),
    });
    const body = (await res.json()) as ChapaInitializeResponse;
    const checkoutUrl = body.status === "success" ? (body.data?.checkout_url ?? null) : null;
    if (!checkoutUrl) {
      const reason = typeof body.message === "string" ? body.message : JSON.stringify(body.message ?? {});
      this.logger.warn(`Chapa initialize failed for ${txRef} (HTTP ${res.status}): ${reason}`);
    }
    return { checkoutUrl, failureMessage: typeof body.message === "string" ? body.message : JSON.stringify(body.message) };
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
    const txRef = compactRef("ord", errandId);
    const { checkoutUrl } = await this.initializeCheckout(txRef, customer, amountHeldEtb, "Errand delivery fee", "order");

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

  /**
   * Retries the charge for an errand whose first attempt failed — updates
   * the existing EscrowTransaction row (errandId is @unique, so a second
   * initializeHold() would collide) instead of leaving the failed row
   * behind. See ErrandsService.retryPayment.
   */
  async retryHold(
    errandId: string,
    customer: { id: string; email: string | null; phone: string; fullName: string | null },
    amountHeldEtb: number,
  ) {
    const txRef = compactRef("ord", errandId);
    const { checkoutUrl } = await this.initializeCheckout(txRef, customer, amountHeldEtb, "Errand delivery fee", "order");

    await this.prisma.escrowTransaction.update({
      where: { errandId },
      data: {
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

  /**
   * Funds an errand's platform fee straight from the customer's wallet
   * balance instead of a Chapa checkout — synchronous and immediate, so
   * unlike initializeHold the errand can go straight to "requested" with
   * no webhook to wait for. Still creates an EscrowTransaction (provider
   * "wallet", not "chapa") so release/refund keep working the same way
   * regardless of how the fee was actually paid.
   */
  async payFromWallet(errandId: string, customerId: string, amountEtb: number) {
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: customerId },
        data: { walletBalanceEtb: { decrement: amountEtb } },
      }),
      this.prisma.escrowTransaction.create({
        data: {
          errandId,
          customerId,
          provider: "wallet",
          providerReference: `wallet-${errandId}`,
          amountHeldEtb: amountEtb,
          status: "held",
        },
      }),
    ]);
  }

  /** Same as payFromWallet, but for an errand whose first (Chapa) attempt already has a row — see retryHold. */
  async retryPayFromWallet(errandId: string, customerId: string, amountEtb: number) {
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: customerId },
        data: { walletBalanceEtb: { decrement: amountEtb } },
      }),
      this.prisma.escrowTransaction.update({
        where: { errandId },
        data: {
          provider: "wallet",
          providerReference: `wallet-${errandId}`,
          amountHeldEtb: amountEtb,
          status: "held",
          checkoutUrl: null,
        },
      }),
    ]);
  }

  /**
   * Refunds whatever was actually charged for this errand's platform fee —
   * a no-op if nothing was. A wallet-funded hold refunds straight back to
   * the balance it came from instead of calling Chapa, which never saw
   * that charge in the first place.
   */
  async refund(errandId: string) {
    const escrow = await this.prisma.escrowTransaction.findUnique({ where: { errandId } });
    if (!escrow || (escrow.status !== "held" && escrow.status !== "released")) {
      // Nothing was ever actually charged (still pending/failed) — there's
      // no real money to send back.
      return null;
    }

    if (escrow.provider === "wallet") {
      return this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: escrow.customerId },
          data: { walletBalanceEtb: { increment: escrow.amountHeldEtb } },
        }),
        this.prisma.escrowTransaction.update({
          where: { errandId },
          data: { status: "refunded", amountReleasedEtb: 0 },
        }),
      ]).then(([, updated]) => updated);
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
   * A hard-reject cancellation (see ErrandsService.rejectReceipt): the
   * runner already made the trip to source the item, so they keep
   * `keepAmountEtb` (the distance-fee portion, paid out separately via
   * payOutRunner) — only the rest of what was held goes back to the
   * customer. Chapa's refund endpoint takes an optional `amount` for
   * exactly this (a full refund if omitted, which is what the plain
   * refund() above relies on) — per their public docs, not verified
   * against a real partial refund yet, so keep an eye on the first few of
   * these in practice.
   */
  async partialRefund(errandId: string, keepAmountEtb: number) {
    const escrow = await this.prisma.escrowTransaction.findUnique({ where: { errandId } });
    if (!escrow || (escrow.status !== "held" && escrow.status !== "released")) {
      return null;
    }
    const refundAmountEtb = Math.max(0, Number(escrow.amountHeldEtb) - keepAmountEtb);

    if (escrow.provider === "wallet") {
      return this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: escrow.customerId },
          data: { walletBalanceEtb: { increment: refundAmountEtb } },
        }),
        this.prisma.escrowTransaction.update({
          where: { errandId },
          data: { status: "partially_refunded", amountReleasedEtb: keepAmountEtb },
        }),
      ]).then(([, updated]) => updated);
    }

    const res = await fetch(`${this.baseUrl}/refund/${encodeURIComponent(escrow.providerReference)}`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ reason: "Price rejected — partial refund", amount: refundAmountEtb }),
    });
    const body = (await res.json()) as ChapaRefundResponse;
    if (body.status !== "success") {
      this.logger.warn(`Chapa partial refund failed for errand ${errandId}: ${body.message ?? res.status}`);
      return null;
    }

    return this.prisma.escrowTransaction.update({
      where: { errandId },
      data: { status: "partially_refunded", amountReleasedEtb: keepAmountEtb },
    });
  }

  /**
   * The Flow B charge — only ever called once the customer has approved the
   * runner's declared receipt amount, so there's never a need to charge an
   * unconfirmed number. Lives on ReceiptProof, not EscrowTransaction — see
   * that model's own comment for why they're kept separate. Tries the
   * wallet first, same as the platform fee at errand creation — a
   * sufficient balance settles synchronously with no checkout to wait for.
   */
  async initializeItemCostCharge(
    errandId: string,
    customer: { id: string; email: string | null; phone: string; fullName: string | null; walletBalanceEtb: unknown },
    amountEtb: number,
  ) {
    if (Number(customer.walletBalanceEtb) >= amountEtb) {
      await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id: customer.id },
          data: { walletBalanceEtb: { decrement: amountEtb } },
        }),
        this.prisma.receiptProof.update({
          where: { errandId },
          data: {
            chargeTxRef: `wallet-item-${errandId}-${Date.now()}`,
            chargeProvider: "wallet",
            chargeStatus: "held",
            chargedAt: new Date(),
            chargeCheckoutUrl: null,
          },
        }),
      ]);
      return { checkoutUrl: null };
    }

    const txRef = compactRef("itm", errandId);
    const { checkoutUrl } = await this.initializeCheckout(txRef, customer, amountEtb, "Item cost reimbursement", "item");

    await this.prisma.receiptProof.update({
      where: { errandId },
      data: {
        chargeTxRef: txRef,
        chargeProvider: "chapa",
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
   * Starts a wallet top-up — not tied to any errand, unlike the other
   * charges here. The balance itself is only credited once the webhook
   * confirms this succeeded (see WalletService.confirmTopUp).
   */
  async initializeWalletTopUp(
    customer: { id: string; email: string | null; phone: string; fullName: string | null },
    amountEtb: number,
    phoneOverride?: string,
  ) {
    const txRef = compactRef("top", customer.id);
    const { checkoutUrl } = await this.initializeCheckout(
      txRef,
      customer,
      amountEtb,
      "Wallet top-up",
      "topup",
      phoneOverride,
    );

    await this.prisma.walletTopUp.create({
      data: {
        userId: customer.id,
        amountEtb,
        provider: "chapa",
        providerReference: txRef,
        checkoutUrl,
        status: checkoutUrl ? "pending" : "failed",
      },
    });

    return { checkoutUrl };
  }

  async markTopUpFailed(txRef: string) {
    return this.prisma.walletTopUp.updateMany({
      where: { providerReference: txRef, status: "pending" },
      data: { status: "failed", checkoutUrl: null },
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
