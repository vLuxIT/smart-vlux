import type {
  ContractTransactionPlan,
  ShadowSimulationResult,
} from "../live/types.js";

export type ShadowSellPurpose =
  | "capital_recovery"
  | "take_profit"
  | "initial_stop"
  | "liquidity_collapse";

export interface ShadowApprovalResult {
  required: boolean;
  currentAllowanceRaw: bigint | null;

  plan: ContractTransactionPlan | null;
  simulation: ShadowSimulationResult | null;
}

export interface ShadowSellAttempt {
  slippagePercent: number;

  expectedBaseAmount: number;
  expectedBaseAmountRaw: bigint;

  minimumBaseAmount: number;
  minimumBaseAmountRaw: bigint;

  plan: ContractTransactionPlan;
  simulation: ShadowSimulationResult;
}

export interface ShadowSellExecutionResult {
  purpose: ShadowSellPurpose;

  tokenAmount: number;
  tokenAmountRaw: bigint;

  approval: ShadowApprovalResult;

  attempts: ShadowSellAttempt[];

  selectedAttempt:
    | ShadowSellAttempt
    | null;

  quotedAt: number;
  quotedBlock: bigint;
}
