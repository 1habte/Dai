import { BadRequestException, forwardRef, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { EscrowService } from "../escrow/escrow.service";

@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => EscrowService)) private readonly escrowService: EscrowService,
  ) {}

  async initiateTopUp(userId: string, amountEtb: number) {
    if (amountEtb <= 0) throw new BadRequestException("Top-up amount must be greater than zero");
    const customer = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!customer) throw new NotFoundException("User not found");
    return this.escrowService.initializeWalletTopUp(customer, amountEtb);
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

  recentActivity(userId: string) {
    return this.prisma.walletTopUp.findMany({
      where: { userId, status: { in: ["held", "pending"] } },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
  }
}
