import {
  BadRequestException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { PricingService } from "../pricing/pricing.service";
import { NotificationsService } from "../notifications/notifications.service";
import { TrackingGateway } from "../tracking/tracking.gateway";
import { SupabaseService } from "../auth/supabase.service";
import { compactRef, EscrowService } from "../escrow/escrow.service";
import { Prisma, type PricingConfig } from "@prisma/client";
import { CreateErrandDto } from "./dto/create-errand.dto";
import type { ErrandStatus, ErrandType } from "@prisma/client";
import { randomUUID } from "crypto";

// Mirrors RunnersService's own ACTIVE_STATUSES (kept local rather than
// exported/shared — small enough that duplicating it beats wiring up a
// cross-module import for one const).
const RUNNER_ACTIVE_STATUSES: ErrandStatus[] = [
  "runner_assigned",
  "sourcing",
  "awaiting_customer_approval",
  "purchased",
  "en_route",
];

// Every status a push is worth sending for — silence for the ones with no
// clear customer-facing meaning (e.g. escrow_held is an implementation
// detail of "requested"). Kept next to STATUS_LABELS-equivalents in every
// client app, but intentionally not shared — this is the notification copy,
// not the UI label.
const STATUS_NOTIFICATION_TEXT: Partial<Record<ErrandStatus, string>> = {
  runner_assigned: "An envoy has been assigned to your errand!",
  sourcing: "Your envoy has arrived and is finding your item.",
  awaiting_customer_approval: "Please review your receipt.",
  en_route: "Your envoy is on the way!",
  delivered: "Your errand has been delivered.",
  cancelled: "Your errand was cancelled.",
  disputed: "There's an issue with your errand — we're on it.",
};

// Same coordinate the client apps fall back to for a default map center.
// Used as a synthetic origin for Find & Buy (custom_procurement) distance
// pricing below — that errand type has no fixed pickup (the runner sources
// the item themselves), so there's no second stop to measure a real trip
// distance from the way every other errand type has.
const ADDIS_ABABA_CENTER = { lat: 9.005, lng: 38.7635 };

// Mirrors the customer app's Do/Find/Send grouping (apps/customer/lib/errands.ts)
// so each errand type is priced by the rates for the pillar it actually
// belongs to, instead of one flat rate for everything.
const TYPE_TO_PILLAR: Record<ErrandType, "do" | "find" | "send"> = {
  queue_holding: "do",
  document_service: "do",
  service_dropoff: "do",
  multi_stop: "do",
  custom_procurement: "find",
  forgotten_essentials: "find",
  business_order: "find",
  parcel_transport: "send",
};

function ratesForType(pricing: PricingConfig, type: ErrandType): { baseFeeEtb: number; feePerKmEtb: number } {
  const pillar = TYPE_TO_PILLAR[type];
  if (pillar === "do") {
    return { baseFeeEtb: Number(pricing.doBaseFeeEtb), feePerKmEtb: Number(pricing.doFeePerKmEtb) };
  }
  if (pillar === "send") {
    return { baseFeeEtb: Number(pricing.sendBaseFeeEtb), feePerKmEtb: Number(pricing.sendFeePerKmEtb) };
  }
  return { baseFeeEtb: Number(pricing.findBaseFeeEtb), feePerKmEtb: Number(pricing.findFeePerKmEtb) };
}

const DETAIL_INCLUDE = {
  customer: true,
  inputs: true,
  stops: true,
  receipt: true,
  escrow: true,
  chatMessages: true,
  statusEvents: { orderBy: { createdAt: "asc" as const } },
  runner: { include: { user: true } },
  business: true,
  orderItems: { include: { product: true } },
};

function generateHandoffCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

@Injectable()
export class ErrandsService {
  private readonly logger = new Logger(ErrandsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingService: PricingService,
    private readonly notificationsService: NotificationsService,
    private readonly trackingGateway: TrackingGateway,
    private readonly supabaseService: SupabaseService,
    @Inject(forwardRef(() => EscrowService)) private readonly escrowService: EscrowService,
  ) {}

  /**
   * Uploads a voice note recorded on the New Errand form — there's no
   * errand to scope this to yet (it's still being filled out), so unlike
   * uploadChatMedia this just needs the uploader's own id for the storage
   * path. The resulting URL goes straight into CreateErrandDto.inputs as a
   * voice_note input once the form is actually submitted.
   */
  async uploadVoiceNote(supabaseUserId: string, file: Express.Multer.File) {
    const ext = file.originalname.split(".").pop() || "m4a";
    const path = `${supabaseUserId}/voice-note-${randomUUID()}.${ext}`;
    const url = await this.supabaseService.uploadChatMedia(path, file.buffer, file.mimetype);
    return { url };
  }

  /** Uploads a chat image/voice attachment for a participant and returns its public URL. */
  async uploadChatMedia(errandId: string, supabaseUserId: string, file: Express.Multer.File) {
    const errand = await this.prisma.errand.findUnique({
      where: { id: errandId },
      include: { runner: true },
    });
    if (!errand) throw new NotFoundException("Errand not found");
    const isCustomer = errand.customerId === supabaseUserId;
    const isRunner = errand.runner?.userId === supabaseUserId;
    if (!isCustomer && !isRunner) throw new ForbiddenException("You're not part of this errand");

    const ext = file.originalname.split(".").pop() || "bin";
    const path = `${errandId}/${randomUUID()}.${ext}`;
    const url = await this.supabaseService.uploadChatMedia(path, file.buffer, file.mimetype);
    return { url };
  }

  /**
   * The runner's declared price for a Find & Buy item (e.g. "this medicine
   * is 400 ETB") — a photo of the price plus the amount, submitted once
   * they've located the item but BEFORE spending anything on it. Moves the
   * errand to awaiting_customer_approval; the customer has to approve (and
   * that approval has to actually charge, see ErrandsService.approveReceipt)
   * before the runner is allowed to mark the job "purchased" — see the gate
   * in updateStatus below. Only custom_procurement/forgotten_essentials ever
   * reach here — business_order already knows its item cost at creation.
   */
  async submitReceipt(
    errandId: string,
    supabaseUserId: string,
    file: Express.Multer.File,
    declaredAmountEtb: number,
  ) {
    const errand = await this.prisma.errand.findUnique({ where: { id: errandId }, include: { runner: true } });
    if (!errand) throw new NotFoundException("Errand not found");
    if (errand.runner?.userId !== supabaseUserId) {
      throw new ForbiddenException("You can only submit a price for your own job");
    }
    if (errand.status !== "sourcing") {
      throw new BadRequestException("You can only submit a price while sourcing the item");
    }
    if (!Number.isFinite(declaredAmountEtb) || declaredAmountEtb <= 0) {
      throw new BadRequestException("Enter a valid amount");
    }

    const ext = file.originalname.split(".").pop() || "jpg";
    const path = `${errandId}/receipt-${randomUUID()}.${ext}`;
    const photoUrl = await this.supabaseService.uploadChatMedia(path, file.buffer, file.mimetype);

    await this.prisma.$transaction([
      this.prisma.receiptProof.upsert({
        where: { errandId },
        create: { errandId, photoUrl, declaredAmountEtb },
        update: {
          photoUrl,
          declaredAmountEtb,
          approvedByCustomer: false,
          approvedAt: null,
          chargeTxRef: null,
          chargeCheckoutUrl: null,
          chargeStatus: null,
          chargedAt: null,
          chargeProvider: "chapa",
        },
      }),
      this.prisma.errand.update({
        where: { id: errandId },
        data: { status: "awaiting_customer_approval", statusEvents: { create: { status: "awaiting_customer_approval" } } },
      }),
    ]);

    const updated = await this.findOne(errandId);
    this.notifyStatus(updated.id, updated.customerId, "awaiting_customer_approval", updated.createdAt);
    return updated;
  }

  /**
   * (Re-)charges the platform fee for an errand still waiting on payment —
   * reuses the SAME errand and updates its existing EscrowTransaction
   * instead of the client creating a brand-new errand each time. Originally
   * just the retry-after-failure path (new-errand.tsx used to call create()
   * again on failure, leaving the failed attempt behind and risking
   * duplicate live orders if a later attempt then succeeded) — also called
   * from the payment-review screen's Pay button even when a Chapa checkout
   * is already pending, specifically to re-check the wallet balance fresh
   * right before paying (e.g. a top-up that landed in the meantime) rather
   * than blindly opening a Chapa checkout that's no longer necessary.
   */
  async retryPayment(errandId: string, customerId: string) {
    const errand = await this.findOne(errandId);
    if (errand.customerId !== customerId) {
      throw new ForbiddenException("You can only retry payment on your own errand");
    }
    if (errand.status !== "escrow_held" || !errand.escrow || !["failed", "pending"].includes(errand.escrow.status)) {
      throw new BadRequestException("Nothing to pay on this errand");
    }

    const customer = await this.prisma.user.findUniqueOrThrow({ where: { id: customerId } });
    const itemsCostEtb = errand.orderItems.reduce((sum, item) => sum + item.quantity * Number(item.unitPriceEtb), 0);
    const totalFeeEtb =
      Number(errand.baseSourcingFeeEtb) + Number(errand.distanceFeeEtb) + Number(errand.serviceFeeEtb) + itemsCostEtb;

    if (Number(customer.walletBalanceEtb) >= totalFeeEtb) {
      await this.escrowService.retryPayFromWallet(errandId, customerId, totalFeeEtb);
      await this.updateStatus(errandId, "requested");
      this.notifyRunnersOfNewJob();
    } else {
      await this.escrowService.retryHold(errandId, customer, totalFeeEtb);
    }
    return this.findOne(errandId);
  }

  async create(customerId: string, dto: CreateErrandDto) {
    const pricing = await this.pricingService.getConfig();
    const rates = ratesForType(pricing, dto.type);
    // custom_procurement (Find & Buy) only ever submits a single stop (the
    // drop-off) — there's no fixed pickup since the runner sources the item
    // themselves, so estimateDistanceFee's normal stop-to-stop math has
    // nothing to measure and silently priced it as 0 regardless of how far
    // the drop-off actually was. Pricing it from a fixed city-center
    // reference point instead — same approach every other errand type
    // already uses, just with a synthetic first stop instead of a real one.
    const distanceStops =
      dto.type === "custom_procurement" && dto.stops.length === 1
        ? [{ ...ADDIS_ABABA_CENTER, order: dto.stops[0].order - 1 }, ...dto.stops]
        : dto.stops;
    const distanceFeeEtb = this.estimateDistanceFee(distanceStops, rates.feePerKmEtb);
    const customer = await this.prisma.user.findUniqueOrThrow({ where: { id: customerId } });
    const totalFeeEtb = rates.baseFeeEtb + distanceFeeEtb + Number(pricing.serviceFeeEtb);
    // A sufficient wallet balance pays for the whole fee immediately — no
    // partial/mixed payment with Chapa for the shortfall, at least for now.
    const payFromWallet = Number(customer.walletBalanceEtb) >= totalFeeEtb;

    // Starts in escrow_held, not requested, when it still needs a Chapa
    // checkout — findAvailable() only shows "requested" errands to runners,
    // so nobody sees this (or can accept it) until the webhook confirms the
    // charge actually went through. A wallet-funded errand skips that wait
    // entirely, since the payment already happened synchronously below.
    const errand = await this.prisma.errand.create({
      data: {
        customerId,
        type: dto.type,
        maxBudgetEtb: dto.maxBudgetEtb,
        baseSourcingFeeEtb: rates.baseFeeEtb,
        distanceFeeEtb,
        serviceFeeEtb: pricing.serviceFeeEtb,
        status: payFromWallet ? "requested" : "escrow_held",
        inputs: { create: dto.inputs },
        stops: {
          create: dto.stops.map((stop) => ({
            ...stop,
            handoffCode: stop.type === "dropoff" ? generateHandoffCode() : undefined,
          })),
        },
        statusEvents: { create: { status: payFromWallet ? "requested" : "escrow_held" } },
      },
      include: DETAIL_INCLUDE,
    });

    if (payFromWallet) {
      await this.escrowService.payFromWallet(errand.id, customerId, totalFeeEtb);
      this.notifyRunnersOfNewJob();
    } else {
      await this.escrowService.initializeHold(errand.id, customer, totalFeeEtb);
    }
    // Re-fetch so the returned errand carries the escrow record the client
    // needs (checkout_url for Chapa, or just a settled "held" status for a
    // wallet-funded one) — it didn't exist yet when `errand` above was
    // created.
    return this.findOne(errand.id);
  }

  findAll(customerId?: string) {
    return this.prisma.errand.findMany({
      // `removed` only filters the requesting customer's own list — the
      // dashboard's unscoped view (customerId undefined, see
      // ErrandsController.findAllForAdmin) still sees everything.
      where: customerId ? { customerId, removed: false } : undefined,
      // Light — this powers list views only (the customer's Orders screen,
      // the admin Dispatch dashboard), neither of which renders chat
      // history, receipt/escrow records, every status event, or item/
      // product detail. Reusing findOne()'s full DETAIL_INCLUDE here used
      // to pull all of that for every row in a customer's entire order
      // history on every single Orders screen load — the heaviest, most
      // repeated query in the app, fetching the least of what it needed.
      include: {
        customer: { select: { fullName: true, phone: true } },
        runner: { include: { user: { select: { fullName: true, phone: true } } } },
        stops: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async findOne(id: string) {
    const errand = await this.prisma.errand.findUnique({
      where: { id },
      include: DETAIL_INCLUDE,
    });
    if (!errand) throw new NotFoundException(`Errand ${id} not found`);
    return errand;
  }

  /**
   * Generates (or returns the existing) share token for this errand's
   * "Share Trip" link — idempotent, so tapping Share again just hands back
   * the same URL instead of invalidating the last one someone already sent.
   */
  async share(errandId: string, customerId: string) {
    const errand = await this.findOne(errandId);
    if (errand.customerId !== customerId) {
      throw new ForbiddenException("You can only share your own errands");
    }
    if (errand.shareToken) return { shareToken: errand.shareToken };
    const { shareToken } = await this.prisma.errand.update({
      where: { id: errandId },
      data: { shareToken: randomUUID() },
      select: { shareToken: true },
    });
    return { shareToken: shareToken! };
  }

  /**
   * Backs the public, unauthenticated "Share Trip" link — deliberately a
   * much narrower payload than findOne/DETAIL_INCLUDE: no customer identity,
   * no stop contact name/phone, no handoff code (that's what actually
   * confirms delivery — leaking it would let a link-holder complete the
   * handoff themselves), no chat/receipt/escrow. Just enough to render a
   * live status + map for whoever the link was sent to.
   */
  async getPublicTracking(shareToken: string) {
    const errand = await this.prisma.errand.findUnique({
      where: { shareToken },
      select: {
        status: true,
        type: true,
        createdAt: true,
        stops: {
          select: { order: true, type: true, lat: true, lng: true, label: true, completedAt: true },
          orderBy: { order: "asc" },
        },
        runner: {
          select: {
            vehicleType: true,
            rating: true,
            currentLat: true,
            currentLng: true,
            user: { select: { fullName: true, photoUrl: true } },
          },
        },
      },
    });
    if (!errand) throw new NotFoundException("This tracking link isn't valid — it may have expired.");
    return errand;
  }

  /**
   * Places an order against a registered business's catalog. Reuses the same
   * Errand fulfillment backbone as custom_procurement — status events, runner
   * assignment, handoff codes, tracking — so nothing downstream needs to know
   * this order came from a catalog rather than a runner sourcing it freehand.
   */
  async createBusinessOrder(
    customerId: string,
    businessId: string,
    items: { productId: string; quantity: number }[],
    dropoff: { lat: number; lng: number; label?: string },
  ) {
    if (items.length === 0) throw new BadRequestException("Order must have at least one item");

    const business = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!business || business.applicationStatus !== "approved") {
      throw new NotFoundException(`Business ${businessId} not found`);
    }

    const products = await this.prisma.product.findMany({
      where: { id: { in: items.map((i) => i.productId) }, businessId },
    });
    for (const item of items) {
      const product = products.find((p) => p.id === item.productId);
      if (!product) throw new BadRequestException(`Product ${item.productId} not found`);
      if (!product.inStock) throw new BadRequestException(`${product.name} is out of stock`);
    }

    const pricing = await this.pricingService.getConfig();
    const rates = ratesForType(pricing, "business_order");
    const distanceFeeEtb = this.estimateDistanceFee(
      [
        { lat: business.lat, lng: business.lng, order: 1 },
        { lat: dropoff.lat, lng: dropoff.lng, order: 2 },
      ],
      rates.feePerKmEtb,
    );
    const customer = await this.prisma.user.findUniqueOrThrow({ where: { id: customerId } });
    const itemsCostEtb = items.reduce((sum, item) => {
      const product = products.find((p) => p.id === item.productId)!;
      return sum + item.quantity * Number(product.priceEtb);
    }, 0);
    const totalFeeEtb = rates.baseFeeEtb + distanceFeeEtb + Number(pricing.serviceFeeEtb) + itemsCostEtb;
    const payFromWallet = Number(customer.walletBalanceEtb) >= totalFeeEtb;

    const errand = await this.prisma.errand.create({
      data: {
        customerId,
        businessId,
        type: "business_order",
        baseSourcingFeeEtb: rates.baseFeeEtb,
        distanceFeeEtb,
        serviceFeeEtb: pricing.serviceFeeEtb,
        status: payFromWallet ? "requested" : "escrow_held",
        stops: {
          create: [
            { order: 1, type: "pickup", lat: business.lat, lng: business.lng, label: business.name },
            {
              order: 2,
              type: "dropoff",
              lat: dropoff.lat,
              lng: dropoff.lng,
              label: dropoff.label,
              handoffCode: generateHandoffCode(),
            },
          ],
        },
        orderItems: {
          create: items.map((item) => {
            const product = products.find((p) => p.id === item.productId)!;
            return { productId: item.productId, quantity: item.quantity, unitPriceEtb: product.priceEtb };
          }),
        },
        statusEvents: { create: { status: payFromWallet ? "requested" : "escrow_held" } },
      },
      include: DETAIL_INCLUDE,
    });

    // Unlike a runner's own freeform purchase, a business order's item cost
    // is known upfront — it rides in the same platform-fee charge instead of
    // waiting on a separate receipt-approval step.
    if (payFromWallet) {
      await this.escrowService.payFromWallet(errand.id, customerId, totalFeeEtb);
      this.notifyRunnersOfNewJob();
    } else {
      await this.escrowService.initializeHold(errand.id, customer, totalFeeEtb);
    }
    return this.findOne(errand.id);
  }

  /**
   * Fire-and-forget, same as notifyStatus — every currently-online, approved
   * runner gets pinged that a new job is available. There was previously no
   * push trigger for this at all: a runner only ever found out by having
   * Jobs open and polling, so a new request went unnoticed the moment the
   * app was backgrounded.
   */
  private async notifyRunnersOfNewJob() {
    try {
      const runners = await this.prisma.runnerProfile.findMany({
        where: { isOnline: true, applicationStatus: "approved" },
        select: { userId: true },
      });
      await Promise.all(
        runners.map((r) =>
          this.notificationsService.sendToUser(r.userId, {
            title: "Dai Pro",
            body: "A new job is available nearby.",
            data: { type: "new_job" },
          }),
        ),
      );
    } catch (error) {
      this.logger.warn(
        `Failed to notify runners of a new job: ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  findAvailable() {
    return this.prisma.errand.findMany({
      where: { status: "requested", runnerId: null },
      // Only the customer's name, not their phone — a runner shouldn't be
      // able to call/text someone before actually accepting the job.
      include: { inputs: true, stops: true, customer: { select: { fullName: true } } },
      orderBy: { createdAt: "asc" },
    });
  }

  /**
   * The runner app's own "what am I working on right now" check — needed so
   * reopening the app (after being killed mid-job, say) lands back on the
   * active job instead of the available-jobs list with no memory of it.
   */
  async findMyActiveForRunner(supabaseUserId: string) {
    const profile = await this.prisma.runnerProfile.findUnique({ where: { userId: supabaseUserId } });
    if (!profile) return null;
    return this.prisma.errand.findFirst({
      where: { runnerId: profile.id, status: { in: RUNNER_ACTIVE_STATUSES } },
      include: DETAIL_INCLUDE,
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * The Jobs screen's history list — every errand this runner has ever been
   * assigned, newest first. Same lighter include as findAvailable (no chat/
   * receipt/escrow payload); the active job itself is excluded since it's
   * already shown in full via findMyActiveForRunner above.
   */
  async findMyHistoryForRunner(supabaseUserId: string) {
    const profile = await this.prisma.runnerProfile.findUnique({ where: { userId: supabaseUserId } });
    if (!profile) return [];
    return this.prisma.errand.findMany({
      where: { runnerId: profile.id, status: { notIn: RUNNER_ACTIVE_STATUSES } },
      include: { inputs: true, stops: true, customer: { select: { fullName: true } } },
      orderBy: { createdAt: "desc" },
    });
  }

  /** Assigns the calling Supabase user's OWN approved runner profile — never a client-supplied id. */
  async assignSelfAsRunner(errandId: string, supabaseUserId: string) {
    const runnerProfile = await this.prisma.runnerProfile.findUnique({
      where: { userId: supabaseUserId },
    });
    if (!runnerProfile || runnerProfile.applicationStatus !== "approved") {
      throw new ForbiddenException("You need an approved runner profile to accept errands");
    }

    const errand = await this.findOne(errandId);
    if (errand.runnerId) throw new ForbiddenException("This errand has already been assigned");

    const updated = await this.prisma.errand.update({
      where: { id: errandId },
      data: {
        runnerId: runnerProfile.id,
        status: "runner_assigned",
        statusEvents: { create: { status: "runner_assigned" } },
      },
      include: DETAIL_INCLUDE,
    });
    this.notifyStatus(updated.id, updated.customerId, "runner_assigned");
    return updated;
  }

  async updateStatus(id: string, status: ErrandStatus) {
    // The runner is never allowed to buy the item on the strength of their
    // own declared price alone — only once the customer's approval has
    // actually charged (wallet or Chapa) for it. Checked here, not just
    // gated by which buttons the runner app shows, since this endpoint has
    // no other transition guard and a stale/rebuilt client could otherwise
    // skip straight to "purchased" before the charge clears.
    if (status === "purchased") {
      const current = await this.prisma.errand.findUnique({ where: { id }, include: { receipt: true } });
      if (current?.receipt?.chargeStatus !== "held") {
        throw new BadRequestException("Can't mark as purchased until the item cost charge has cleared");
      }
    }
    const updated = await this.prisma.errand.update({
      where: { id },
      data: { status, statusEvents: { create: { status } } },
      include: DETAIL_INCLUDE,
    });
    if (status === "delivered" && updated.runnerId) {
      // Folds in the item-cost reimbursement only if the customer's separate
      // charge for it already succeeded — see ReceiptProof.chargeStatus. If
      // that charge is still pending (a slow payment), confirmItemChargeAndPayout
      // below sends the runner that difference as its own follow-up transfer
      // once it does succeed.
      const itemCostEtb =
        updated.receipt?.chargeStatus === "held" ? updated.receipt.declaredAmountEtb : null;
      await this.payOutRunner(
        updated.runnerId,
        updated.id,
        updated.baseSourcingFeeEtb,
        updated.distanceFeeEtb,
        updated.waitTimeFeeEtb,
        itemCostEtb,
      );
      await this.escrowService.release(updated.id);
    }
    this.notifyStatus(updated.id, updated.customerId, status, updated.createdAt);
    return updated;
  }

  /**
   * Credits the runner for a delivered errand — a RunnerPayout record, the
   * matching bump to their running floatBalanceEtb (shown on the runner
   * app's Profile screen), and an actual Chapa bank transfer if they've set
   * up payout details. Guarded by RunnerPayout's unique errandId: if
   * updateStatus somehow runs twice for the same errand, the second attempt
   * hits that constraint and is swallowed rather than double-paying.
   */
  private async payOutRunner(
    runnerId: string,
    errandId: string,
    baseSourcingFeeEtb: Prisma.Decimal,
    distanceFeeEtb: Prisma.Decimal,
    waitTimeFeeEtb: Prisma.Decimal | null,
    itemCostEtb: Prisma.Decimal | null,
  ) {
    const amountEtb = baseSourcingFeeEtb.plus(distanceFeeEtb).plus(waitTimeFeeEtb ?? 0).plus(itemCostEtb ?? 0);
    try {
      await this.prisma.$transaction([
        this.prisma.runnerPayout.create({ data: { runnerId, errandId, amountEtb } }),
        this.prisma.runnerProfile.update({
          where: { id: runnerId },
          data: { floatBalanceEtb: { increment: amountEtb } },
        }),
      ]);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return;
      throw err;
    }

    const runner = await this.prisma.runnerProfile.findUnique({ where: { id: runnerId } });
    if (!runner) return;
    const result = await this.escrowService.payoutToRunner(runner, Number(amountEtb), compactRef("pay", errandId));
    await this.prisma.runnerPayout.update({
      where: { errandId },
      data: result.sent
        ? { settledAt: new Date(), transferReference: result.reference }
        : { transferFailedAt: new Date() },
    });
  }

  /**
   * Called by the Chapa webhook once the platform-fee checkout actually
   * succeeds — flips the errand from escrow_held to requested so it becomes
   * visible/acceptable to runners for the first time.
   */
  /**
   * Re-checks payment directly with Chapa instead of waiting on the
   * webhook — called the moment the customer returns from the in-app
   * checkout (see new-errand.tsx's WebBrowser.openAuthSessionAsync), since
   * the webhook alone has proven unreliable in practice (a transaction can
   * genuinely succeed on Chapa's side with no callback ever arriving here).
   * A no-op if there's nothing pending, so it's always safe to call.
   */
  async verifyPayment(errandId: string, customerId: string) {
    const errand = await this.findOne(errandId);
    if (errand.customerId !== customerId) {
      throw new ForbiddenException("You can only verify payment on your own errand");
    }
    if (!errand.escrow || errand.escrow.status !== "pending") return errand;

    const result = await this.escrowService.verify(errand.escrow.providerReference);
    if (result.status === "success" && result.data?.status === "success") {
      await this.escrowService.markHeld(errand.escrow.providerReference);
      await this.confirmPaymentAndPublish(errand.escrow.providerReference);
      return this.findOne(errandId);
    }
    return errand;
  }

  async confirmPaymentAndPublish(txRef: string) {
    const escrow = await this.prisma.escrowTransaction.findUnique({ where: { providerReference: txRef } });
    if (!escrow) return;
    const errand = await this.prisma.errand.findUnique({ where: { id: escrow.errandId } });
    if (!errand || errand.status !== "escrow_held") return;
    await this.updateStatus(escrow.errandId, "requested");
    this.notifyRunnersOfNewJob();
  }

  /** Same idea as verifyPayment above, but for the item-cost reimbursement charge. */
  async verifyItemCharge(errandId: string, customerId: string) {
    const errand = await this.findOne(errandId);
    if (errand.customerId !== customerId) {
      throw new ForbiddenException("You can only verify payment on your own errand");
    }
    if (!errand.receipt?.chargeTxRef || errand.receipt.chargeStatus !== "pending") return errand;

    const result = await this.escrowService.verify(errand.receipt.chargeTxRef);
    if (result.status === "success" && result.data?.status === "success") {
      await this.escrowService.markItemChargeSettled(errand.receipt.chargeTxRef);
      await this.confirmItemChargeAndPayout(errand.receipt.chargeTxRef);
      return this.findOne(errandId);
    }
    return errand;
  }

  /**
   * Called by the Chapa webhook once the item-cost reimbursement charge
   * succeeds. If delivery already happened (payOutRunner ran without this
   * amount, since the charge was still pending at that point), sends the
   * runner the difference as a standalone follow-up transfer.
   */
  async confirmItemChargeAndPayout(txRef: string) {
    const receipt = await this.prisma.receiptProof.findUnique({ where: { chargeTxRef: txRef } });
    if (!receipt) return;
    const payout = await this.prisma.runnerPayout.findUnique({ where: { errandId: receipt.errandId } });
    if (!payout) return; // Not delivered yet — updateStatus will fold this in when it is.

    const errand = await this.prisma.errand.findUnique({
      where: { id: receipt.errandId },
      include: { runner: true },
    });
    if (!errand?.runner) return;
    const result = await this.escrowService.payoutToRunner(
      errand.runner,
      Number(receipt.declaredAmountEtb),
      compactRef("pyi", receipt.errandId),
    );
    if (result.sent) {
      await this.prisma.runnerPayout.update({
        where: { errandId: receipt.errandId },
        data: { amountEtb: { increment: receipt.declaredAmountEtb } },
      });
    }
  }

  /**
   * Fire-and-forget on both counts — a push notification (see
   * NotificationsService.sendToUser) and a live socket event to whoever's
   * already joined this errand's room (the customer's tracking screen,
   * joined the moment it opens) so status changes — an envoy accepting in
   * particular — show up immediately instead of only on the next manual
   * refresh.
   */
  private notifyStatus(errandId: string, customerId: string, status: ErrandStatus, requestedAt?: Date) {
    this.trackingGateway.broadcastStatus({ errandId, status, timestamp: new Date().toISOString() });
    // "Delivered" gets a dynamic body with the actual elapsed time instead of
    // the static copy every other status uses — the number is the whole
    // point of this particular notification.
    const body =
      status === "delivered" && requestedAt
        ? `Done! Your order arrived in ${Math.max(1, Math.round((Date.now() - requestedAt.getTime()) / 60000))} minutes. Enjoy!`
        : STATUS_NOTIFICATION_TEXT[status];
    if (!body) return;
    void this.notificationsService.sendToUser(customerId, {
      title: "Dai",
      body,
      data: { type: "tracking", errandId },
    });
  }

  // "Pickup" if it's the only one, otherwise "pickup 1"/"pickup 2" etc — same
  // ordinal-among-same-type scheme the runner app's own stop list uses, kept
  // in sync by hand since this is the only other place it's computed.
  private stopProgressLabel(stops: { id: string; type: string; order: number }[], stop: { id: string; type: string }) {
    const base = stop.type === "pickup" ? "pickup" : stop.type === "dropoff" ? "drop-off" : "stop";
    const sameType = stops.filter((s) => s.type === stop.type).sort((a, b) => a.order - b.order);
    if (sameType.length <= 1) return base;
    const idx = sameType.findIndex((s) => s.id === stop.id) + 1;
    return `${base} ${idx}`;
  }

  // Fire-and-forget, same as notifyStatus — a per-stop update alongside the
  // overall status ones, since "your envoy reached drop-off 2 of 3" isn't
  // information any single ErrandStatus carries on its own.
  private notifyStopProgress(
    errandId: string,
    customerId: string,
    stops: { id: string; type: string; order: number }[],
    stop: { id: string; type: string },
  ) {
    const label = this.stopProgressLabel(stops, stop);
    const body =
      stop.type === "pickup"
        ? `Your envoy picked up your item.`
        : stop.type === "dropoff"
          ? `Your envoy arrived at ${label}.`
          : `Your envoy completed the ${label}.`;
    void this.notificationsService.sendToUser(customerId, {
      title: "Dai",
      body,
      data: { type: "tracking", errandId },
    });
  }

  /**
   * Distinct from notifyStopProgress above, which announces a stop being
   * DONE — this fires for markArrived, before anything's actually happened
   * at the stop yet, so "picked up"/"completed" would be flatly untrue.
   */
  private notifyArrivedAtStop(
    errandId: string,
    customerId: string,
    stops: { id: string; type: string; order: number }[],
    stop: { id: string; type: string },
  ) {
    const label = this.stopProgressLabel(stops, stop);
    const body =
      stop.type === "pickup"
        ? `Your envoy has arrived to pick up your item.`
        : stop.type === "dropoff"
          ? `Your envoy has arrived at ${label}.`
          : `Your envoy has arrived at the ${label}.`;
    void this.notificationsService.sendToUser(customerId, {
      title: "Dai",
      body,
      data: { type: "tracking", errandId },
    });
  }

  private readonly CANCELLABLE_STATUSES: ErrandStatus[] = [
    "requested",
    "escrow_held",
    "runner_assigned",
    "sourcing",
  ];

  /** Only the owning customer can cancel, and only before a runner is already out delivering. */
  async cancel(errandId: string, customerId: string) {
    const errand = await this.findOne(errandId);
    if (errand.customerId !== customerId) {
      // Temporary diagnostic — a real production account has hit this
      // rejection repeatedly on an errand the database confirms it owns.
      // Logging the actual mismatched ids on the next occurrence is the only
      // way to tell whether the token's sub, the errand's stored customerId,
      // or something else entirely is the surprise here.
      this.logger.warn(
        `cancel() ownership mismatch — errand ${errandId} owned by ${errand.customerId}, request from ${customerId}`,
      );
      throw new ForbiddenException("You can only cancel your own errands");
    }
    if (!this.CANCELLABLE_STATUSES.includes(errand.status)) {
      throw new BadRequestException(`An errand that is "${errand.status}" can no longer be cancelled`);
    }
    const cancelled = await this.updateStatus(errandId, "cancelled");
    // A no-op if nothing was actually charged yet (still pending/failed) —
    // see EscrowService.refund.
    await this.escrowService.refund(errandId);
    return cancelled;
  }

  /** Removes a cancelled order from the owning customer's own Orders list — the record itself is untouched. */
  async removeFromHistory(errandId: string, customerId: string) {
    const errand = await this.findOne(errandId);
    if (errand.customerId !== customerId) {
      this.logger.warn(
        `removeFromHistory() ownership mismatch — errand ${errandId} owned by ${errand.customerId}, request from ${customerId}`,
      );
      throw new ForbiddenException("You can only remove your own errands");
    }
    if (errand.status !== "cancelled") {
      this.logger.warn(`removeFromHistory() blocked — errand ${errandId} has status "${errand.status}", not cancelled`);
      throw new BadRequestException("Only cancelled orders can be removed");
    }
    await this.prisma.errand.update({
      where: { id: errandId },
      data: { removed: true },
    });
  }

  /**
   * Only the owning customer can approve their own receipt. Also doubles as
   * the retry path: if a prior charge attempt failed (declined card, etc.),
   * approvedByCustomer is already true but chargeStatus is "failed" — this
   * re-initiates the charge rather than treating it as a no-op, so the
   * customer can just tap the same button again.
   */
  async approveReceipt(errandId: string, customerId: string) {
    const errand = await this.findOne(errandId);
    if (errand.customerId !== customerId) {
      throw new ForbiddenException("You can only approve receipts on your own errands");
    }
    if (!errand.receipt) throw new NotFoundException("This errand has no receipt to approve");
    // Already paid, or a payment is currently in flight — nothing to do.
    if (errand.receipt.chargeStatus === "held" || errand.receipt.chargeStatus === "pending") return errand;

    if (!errand.receipt.approvedByCustomer) {
      await this.prisma.receiptProof.update({
        where: { errandId },
        data: { approvedByCustomer: true, approvedAt: new Date() },
      });
    }

    // Only ever charges the amount the customer just confirmed — never
    // before approval, since that number isn't real until this moment.
    const customer = await this.prisma.user.findUniqueOrThrow({ where: { id: customerId } });
    await this.escrowService.initializeItemCostCharge(
      errandId,
      customer,
      Number(errand.receipt.declaredAmountEtb),
    );
    return this.findOne(errandId);
  }

  /**
   * A straightforward price disagreement, not a rejection — sends the
   * runner back to sourcing instead of cancelling anything. submitReceipt
   * already upserts (and already guards on status === "sourcing"), so the
   * runner's next submission just overwrites this one; nothing here needs
   * to touch the existing ReceiptProof row directly.
   */
  async requestDifferentStore(errandId: string, customerId: string) {
    const errand = await this.findOne(errandId);
    if (errand.customerId !== customerId) {
      throw new ForbiddenException("You can only do this on your own errand");
    }
    if (errand.status !== "awaiting_customer_approval" || !errand.receipt) {
      throw new BadRequestException("There's no price submission to act on right now");
    }

    await this.prisma.errand.update({
      where: { id: errandId },
      data: { status: "sourcing", statusEvents: { create: { status: "sourcing" } } },
    });
    const updated = await this.findOne(errandId);
    this.trackingGateway.broadcastStatus({ errandId, status: "sourcing", timestamp: new Date().toISOString() });
    if (updated.runner) {
      void this.notificationsService.sendToUser(updated.runner.userId, {
        title: "Dai",
        body: "The customer asked you to check another store for a better price.",
        data: { type: "tracking", errandId },
      });
    }
    return updated;
  }

  /**
   * A hard reject — an active decision to cancel, not just a price
   * disagreement (that's requestDifferentStore, above, and is offered
   * first). The runner already made the trip to source the item, so they
   * keep the distance-fee portion of what was held; the base and service
   * fee go back to the customer. Never touches the declared item cost —
   * that's only ever charged once the customer approves, so there's
   * nothing to unwind there.
   */
  async rejectReceipt(errandId: string, customerId: string) {
    const errand = await this.findOne(errandId);
    if (errand.customerId !== customerId) {
      throw new ForbiddenException("You can only reject receipts on your own errands");
    }
    if (!errand.receipt) throw new NotFoundException("This errand has no receipt to reject");
    if (errand.status !== "awaiting_customer_approval") {
      throw new BadRequestException("There's no price submission to act on right now");
    }

    await this.updateStatus(errandId, "cancelled");
    await this.escrowService.partialRefund(errandId, Number(errand.distanceFeeEtb));
    if (errand.runnerId) {
      await this.payOutRunner(
        errand.runnerId,
        errandId,
        new Prisma.Decimal(0),
        errand.distanceFeeEtb,
        null,
        null,
      );
    }

    return this.findOne(errandId);
  }

  private readonly RATEABLE_STATUSES: ErrandStatus[] = ["delivered", "completed"];

  /** One rating per errand — folds into the runner's running average rather than overwriting it. */
  async rateRunner(errandId: string, customerId: string, rating: number) {
    if (rating < 1 || rating > 5) throw new BadRequestException("Rating must be between 1 and 5");

    const errand = await this.findOne(errandId);
    if (errand.customerId !== customerId) {
      throw new ForbiddenException("You can only rate your own errands");
    }
    if (!errand.runnerId) throw new BadRequestException("This errand has no assigned envoy to rate");
    if (!this.RATEABLE_STATUSES.includes(errand.status)) {
      throw new BadRequestException("You can only rate an envoy after the errand is delivered");
    }
    if (errand.customerRating != null) {
      throw new BadRequestException("You've already rated this errand");
    }

    const runner = await this.prisma.runnerProfile.findUniqueOrThrow({ where: { id: errand.runnerId } });
    const newCount = runner.ratingCount + 1;
    const newAverage = (runner.rating * runner.ratingCount + rating) / newCount;

    await this.prisma.$transaction([
      this.prisma.runnerProfile.update({
        where: { id: runner.id },
        data: { rating: newAverage, ratingCount: newCount },
      }),
      this.prisma.errand.update({ where: { id: errandId }, data: { customerRating: rating } }),
    ]);

    return this.findOne(errandId);
  }

  /**
   * Called by the assigned runner to confirm a handoff at a stop (e.g. the
   * customer reads out the code on delivery). Advances the errand to
   * "delivered" when the dropoff stop is confirmed.
   */
  async verifyHandoff(errandId: string, stopId: string, code: string, supabaseUserId: string) {
    const runnerProfile = await this.prisma.runnerProfile.findUnique({
      where: { userId: supabaseUserId },
    });
    const errand = await this.findOne(errandId);
    if (!runnerProfile || errand.runnerId !== runnerProfile.id) {
      throw new ForbiddenException("You are not the assigned runner for this errand");
    }

    const stop = errand.stops.find((s) => s.id === stopId);
    if (!stop) throw new NotFoundException(`Stop ${stopId} not found on this errand`);
    if (!stop.handoffCode) throw new BadRequestException("This stop has no handoff code to verify");
    if (stop.completedAt) throw new BadRequestException("This stop's handoff was already confirmed");
    if (stop.handoffCode !== code) throw new ForbiddenException("Incorrect handoff code");

    await this.prisma.errandStop.update({
      where: { id: stopId },
      data: { completedAt: new Date() },
    });

    if (stop.type === "dropoff") {
      // notifyStatus's own "Done! Your order arrived…" already covers this
      // exact moment with better copy (the elapsed time) — a separate
      // "arrived at drop-off" push here would just be a redundant second
      // notification for the same event.
      return this.updateStatus(errandId, "delivered");
    }
    this.notifyStopProgress(errandId, errand.customerId, errand.stops, stop);
    return this.findOne(errandId);
  }

  /**
   * For ANY stop — pickup included, not just a code-having drop-off — this
   * doesn't complete the stop (that's still markStopComplete/verifyHandoff's
   * job); it just tells whoever's on the other end that the runner has
   * physically shown up. Previously there was no signal at all between
   * "en route" and the stop actually being confirmed, which could be a real
   * wait if the runner has to find parking, locate the right door, etc. —
   * and for a pickup specifically, whoever's handing the item over had no
   * way to know to come to the door until it already happened.
   */
  async markArrived(errandId: string, stopId: string, supabaseUserId: string) {
    const runnerProfile = await this.prisma.runnerProfile.findUnique({
      where: { userId: supabaseUserId },
    });
    const errand = await this.findOne(errandId);
    if (!runnerProfile || errand.runnerId !== runnerProfile.id) {
      throw new ForbiddenException("You are not the assigned runner for this errand");
    }

    const stop = errand.stops.find((s) => s.id === stopId);
    if (!stop) throw new NotFoundException(`Stop ${stopId} not found on this errand`);
    if (stop.completedAt) throw new BadRequestException("This stop was already confirmed");

    await this.prisma.errandStop.update({
      where: { id: stopId },
      data: { arrivedAt: new Date() },
    });

    this.notifyArrivedAtStop(errandId, errand.customerId, errand.stops, stop);
    return this.findOne(errandId);
  }

  /**
   * For stops with no handoff code to verify (pickups, service locations) —
   * the runner just confirms they've done it. Dropoffs always go through
   * verifyHandoff instead, so this rejects anything that has a code.
   */
  async markStopComplete(errandId: string, stopId: string, supabaseUserId: string) {
    const runnerProfile = await this.prisma.runnerProfile.findUnique({
      where: { userId: supabaseUserId },
    });
    const errand = await this.findOne(errandId);
    if (!runnerProfile || errand.runnerId !== runnerProfile.id) {
      throw new ForbiddenException("You are not the assigned runner for this errand");
    }

    const stop = errand.stops.find((s) => s.id === stopId);
    if (!stop) throw new NotFoundException(`Stop ${stopId} not found on this errand`);
    if (stop.handoffCode) throw new BadRequestException("This stop needs its handoff code verified instead");
    if (stop.completedAt) throw new BadRequestException("This stop was already confirmed");

    await this.prisma.errandStop.update({
      where: { id: stopId },
      data: { completedAt: new Date() },
    });

    // Confirming a stop is itself the status-driving action for a
    // pickup/dropoff (or single-location) job — there's no separate manual
    // "next" button for these the way sourcing/en_route works for a Find
    // job, so the customer only ever sees real progress once it happened.
    const refreshed = await this.findOne(errandId);
    const allStopsDone = refreshed.stops.every((s) => s.completedAt != null);
    if (allStopsDone) {
      // Same reasoning as verifyHandoff — "Done!" already announces this
      // exact moment, so skip the separate stop-progress push here.
      return this.updateStatus(errandId, "delivered");
    }
    this.notifyStopProgress(errandId, errand.customerId, errand.stops, stop);
    if (stop.type === "pickup" && refreshed.status === "runner_assigned") {
      return this.updateStatus(errandId, "en_route");
    }
    return refreshed;
  }

  /** Sum of haversine distances between each consecutive stop, priced per km via the admin-configured rate. */
  // A tap on the map while zoomed out to a world/continent view (a real
  // thing that happened during testing — a stop landed on the other side of
  // Africa) produced a legitimate-looking but absurd fee (44,000+ ETB) with
  // nothing anywhere validating that stops are actually within the city
  // this service operates in.
  private static readonly MAX_LEG_KM = 100;

  private estimateDistanceFee(
    stops: { lat: number; lng: number; order: number }[],
    feePerKmEtb: number,
  ): number {
    if (stops.length < 2) return 0;
    const sorted = [...stops].sort((a, b) => a.order - b.order);
    let totalKm = 0;
    for (let i = 1; i < sorted.length; i++) {
      const legKm = this.haversineKm(sorted[i - 1].lat, sorted[i - 1].lng, sorted[i].lat, sorted[i].lng);
      if (legKm > ErrandsService.MAX_LEG_KM) {
        throw new BadRequestException(
          `That stop is ${Math.round(legKm)}km from the previous one — check the pin is actually on the right spot.`,
        );
      }
      totalKm += legKm;
    }
    return Math.round(totalKm * feePerKmEtb);
  }

  private haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371;
    const dLat = this.toRad(lat2 - lat1);
    const dLng = this.toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(this.toRad(lat1)) * Math.cos(this.toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  private toRad(deg: number): number {
    return (deg * Math.PI) / 180;
  }
}
