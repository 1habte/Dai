import { apiGet, apiPatch, apiPost } from "./api";

// A top-up (money in) or an errand paid instantly from the wallet balance
// (money out) — merged into one feed server-side so the activity list
// actually shows the whole picture instead of just top-ups.
export type WalletActivityRecord =
  | { kind: "topup"; id: string; amountEtb: string; status: string; createdAt: string }
  | { kind: "purchase"; id: string; amountEtb: string; status: string; createdAt: string; errandType: string };

// `phone` pre-fills Chapa's own hosted checkout page — the mobile-money
// line being paid with (Telebirr/CBE Birr/Amole) isn't always the same
// number the account itself is registered under.
export function topUpWallet(amountEtb: number, phone?: string) {
  return apiPost<{ checkoutUrl: string | null }>("/wallet/topup", { amountEtb, phone });
}

export function getWalletActivity() {
  return apiGet<WalletActivityRecord[]>("/wallet/activity");
}

// Re-checks every pending top-up directly with Chapa instead of waiting on
// the webhook, which has proven unreliable — called right after the in-app
// checkout browser closes, and again on every focus as a safety net.
export function verifyPendingTopUps() {
  return apiPatch<WalletActivityRecord[]>("/wallet/verify-pending", {});
}
