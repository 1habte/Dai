import { apiGet, apiPatch, apiPost } from "./api";


export interface WalletTopUpRecord {
  id: string;
  amountEtb: string;
  status: "pending" | "held" | "failed";
  createdAt: string;
  settledAt: string | null;
}

export function topUpWallet(amountEtb: number) {
  return apiPost<{ checkoutUrl: string | null }>("/wallet/topup", { amountEtb });
}

export function getWalletActivity() {
  return apiGet<WalletTopUpRecord[]>("/wallet/activity");
}

// Re-checks every pending top-up directly with Chapa instead of waiting on
// the webhook, which has proven unreliable — called right after the in-app
// checkout browser closes, and again on every focus as a safety net.
export function verifyPendingTopUps() {
  return apiPatch<WalletTopUpRecord[]>("/wallet/verify-pending", {});
}
