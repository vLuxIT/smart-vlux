import type {
  ScoreComponent,
} from "./risk/scores/types.js";

import type {
  LiquidityLockReport,
} from "./risk/liquidity-lock/types.js";

export type Address = `0x${string}`;

export type SupportedChain =
  | "bsc"
  | "solana";

export interface BlockchainStatus {
  chainId: number;
  chainName: string;
  latestBlock: bigint;
  factoryAddress: Address;
  factoryFeeRecipient: Address;
  connected: boolean;
}

export type BaseAssetSymbol =
  | "WBNB"
  | "USDT"
  | "USDC"
  | "FDUSD";

export interface TokenMetadata {
  address: Address;
  name: string;
  symbol: string;
  decimals: number;
  totalSupplyRaw: bigint;
  totalSupply: number;
  metadataComplete: boolean;
}

export interface LiquiditySnapshot {
  pairAddress: Address;
  candidateToken: Address;
  baseToken: Address;
  baseSymbol: BaseAssetSymbol;
  candidateReserve: number;
  baseReserve: number;
  basePriceUsd: number;
  tokenPriceUsd: number;
  liquidityUsd: number;
  blockNumber: bigint;
  timestamp: number;
}

export interface TokenValuationSnapshot {
  tokenPriceUsd: number | null;
  totalSupply: number | null;
  estimatedFdvUsd: number | null;
  baseReserve: number | null;
  tokenReserve: number | null;
  liquidityUsd: number | null;
  blockNumber: bigint;
  timestamp: number;
}

export interface OpportunityScoreBreakdown {
  liquidity: ScoreComponent;
  fdv: ScoreComponent;
  age: ScoreComponent;
  metadata: ScoreComponent;
  poolReadiness: ScoreComponent;
}

export interface OpportunityScore {
  total: number;
  maximum: number;
  percent: number;
  breakdown: OpportunityScoreBreakdown;
  reasons: string[];
  criticalChecksPassed: boolean;
}

export type OpportunityRecommendation =
  | "PAPER_BUY"
  | "WATCH"
  | "IGNORE";

export interface OpportunityReport {
  id: string;
  detectedAt: number;
  pairAddress: Address;
  candidateToken: Address;
  baseToken: Address;
  baseSymbol: BaseAssetSymbol;
  creationBlock: bigint;
  analyzedBlock: bigint;
  transactionHash: `0x${string}`;
  token: TokenMetadata;
  valuation: TokenValuationSnapshot;
  liquidityLock: LiquidityLockReport;
  score: OpportunityScore;
  recommendation: OpportunityRecommendation;
  chain: SupportedChain;
}

export type PaperPositionStatus =
  | "open"
  | "closed";

export type PaperPositionExitReason =
  | "initial_stop"
  | "take_profit"
  | "break_even_stop"
  | "liquidity_collapse";

export interface PaperPosition {
  chain: SupportedChain;
  id: string;
  opportunityId: string;
  strategyName: string;
  tokenAddress: Address;
  tokenName: string;
  tokenSymbol: string;
  pairAddress: Address;
  baseTokenAddress: Address;
  baseSymbol: BaseAssetSymbol;
  entryBlock: bigint;
  entryTimestamp: number;
  entryPriceUsd: number;
  entryEstimatedFdvUsd: number | null;
  entryLiquidityUsd: number | null;
  investedUsd: number;
  tokenAmount: number;
  initialStopPriceUsd: number;
  stopPriceUsd: number;
  breakEvenTriggerPriceUsd: number;
  breakEvenActivated: boolean;
  breakEvenActivatedAt?: number;
  breakEvenActivatedBlock?: bigint;
  takeProfitPriceUsd: number;
  currentPriceUsd: number;
  currentEstimatedFdvUsd: number | null;
  currentLiquidityUsd: number | null;
  highestPriceUsd: number;
  peakEstimatedFdvUsd: number | null;
  lowestPriceUsd: number;
  currentMultiple: number;
  pnlUsd: number;
  pnlPercent: number;
  status: PaperPositionStatus;
  exitPriceUsd?: number;
  exitTimestamp?: number;
  exitBlock?: bigint;
  exitReason?: PaperPositionExitReason;
  realizedPnlUsd?: number;
  realizedPnlPercent?: number;
  remainingTokenAmount: number;
  recoveredCapitalUsd: number;
  capitalRecovered: boolean;
  capitalRecoveredAt?: number;
  capitalRecoveredBlock?: bigint;
  capitalRecoveryPriceUsd?: number;
  capitalRecoveryTokenAmountSold?: number;
  capitalRecoveryNetProceedsUsd?: number;
  capitalRecoveryExecuted: boolean;
  capitalRecoveryInProgress: boolean;
}
