export type EscrowStatus = "held" | "released" | "refunded" | "partially_refunded";

export interface EscrowTransaction {
  id: string;
  errandId: string;
  customerId: string;
  provider: "chapa";
  providerReference: string;
  amountHeldEtb: number;
  amountReleasedEtb?: number;
  status: EscrowStatus;
  createdAt: string;
  releasedAt?: string;
}

export interface RunnerPayout {
  id: string;
  runnerId: string;
  errandId: string;
  amountEtb: number;
  settledAt?: string;
}
