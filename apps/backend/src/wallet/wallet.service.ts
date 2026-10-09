import { BadRequestException, forwardRef, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { EscrowService } from "../escrow/escrow.service";

@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => EscrowService)) private readonly escrowService: EscrowService,
  ) {}

  async initiateTopUp(userId: string, amountEtb: number, phone?: string) {
    if (amountEtb <= 0) throw new BadRequestException("Top-up amount must be greater than zero");
    const customer = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!customer) throw new NotFoundException("User not found");
    return this.escrowService.initializeWalletTopUp(customer, amountEtb, phone);
  }

  /**
   * Called by the webhook once Chapa confirms the top-up actually succeeded
   * — credits the balance and marks the row settled in one transaction, so
   * a retried/duplicate webhook delivery (Chapa's own documented behavior)
   * can never double-credit: the `status: "pending"` guard on the update
   * means a second call matches zero rows.
   */
  async confirmTopUp(txRef: string) {
    const topUp = await this.prisma.walletTopUp.findUnique({ where: { providerReference: txRef } });
    if (!topUp || topUp.status !== "pending") return;

    await this.prisma.$transaction([
      // "held" here just means "charge succeeded, money accounted for" —
      // there's no later release step for a top-up the way there is for an
      // errand's fee, so unlike EscrowTransaction this status never moves
      // again after this.
      this.prisma.walletTopUp.update({
        where: { providerReference: txRef },
        data: { status: "held", settledAt: new Date(), checkoutUrl: null },
      }),
      this.prisma.user.update({
        where: { id: topUp.userId },
        data: { walletBalanceEtb: { increment: topUp.amountEtb } },
      }),
    ]);
  }

  /**
   * Same idea as ErrandsService.verifyPayment — re-checks every pending
   * top-up directly with Chapa instead of waiting on the webhook, which has
   * proven unreliable in practice. Called whenever the customer returns
   * from the in-app checkout or opens the Wallet screen.
   */
  async verifyPendingTopUps(userId: string) {
    const pending = await this.prisma.walletTopUp.findMany({ where: { userId, status: "pending" } });
    for (const topUp of pending) {
      const result = await this.escrowService.verify(topUp.providerReference);
      if (result.status === "success" && result.data?.status === "success") {
        await this.confirmTopUp(topUp.providerReference);
      }
    }
    return this.recentActivity(userId);
  }

  // Previously just top-ups — the wallet balance going DOWN (an errand paid
  // instantly from it) never showed up anywhere, so the activity list only
  // ever told half the story. Merges both into one feed, newest first.
  async recentActivity(userId: string) {
    const [topUps, purchases] = await Promise.all([
      this.prisma.walletTopUp.findMany({
        where: { userId, status: { in: ["held", "pending"] } },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      this.prisma.escrowTransaction.findMany({
        where: { customerId: userId, provider: "wallet" },
        include: { errand: { select: { type: true } } },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    const combined = [
      ...topUps.map((t) => ({
        kind: "topup" as const,
        id: t.id,
        amountEtb: t.amountEtb,
        status: t.status as string,
        createdAt: t.createdAt,
      })),
      ...purchases.map((p) => ({
        kind: "purchase" as const,
        id: p.id,
        amountEtb: p.amountHeldEtb,
        status: p.status as string,
        createdAt: p.createdAt,
        errandType: p.errand.type as string,
      })),
    ];

    return combined.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 20);
  }
}
