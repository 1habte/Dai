import { apiGet, apiPost } from "./api";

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
