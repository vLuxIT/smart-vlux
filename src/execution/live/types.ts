import type {
  Address,
  BaseAssetSymbol,
} from "../../types.js";

export type PlannedContractFunction =
  | "swapExactETHForTokensSupportingFeeOnTransferTokens"
  | "swapExactTokensForTokensSupportingFeeOnTransferTokens"
  | "swapExactTokensForETHSupportingFeeOnTransferTokens"
  | "approve";

export interface ContractTransactionPlan {
  kind:
    | "buy"
    | "sell"
    | "approval";

  to: Address;
  from: Address | null;

  functionName:
    PlannedContractFunction;

  args: readonly unknown[];

  data: `0x${string}`;

  value: bigint;

  deadline?: bigint;

  tokenAddress?: Address;
  baseTokenAddress?: Address;
  baseSymbol?: BaseAssetSymbol;

  amountInRaw?: bigint;
  minimumAmountOutRaw?: bigint;

  slippagePercent?: number;

  createdAt: number;
}

export interface ShadowSimulationResult {
  attempted: boolean;
  success: boolean;

  skippedReason: string | null;
  error: string | null;

  estimatedGas: bigint | null;
}
