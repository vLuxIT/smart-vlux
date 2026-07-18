export type DailyRiskPauseReason =
  | "daily_loss_limit"
  | "consecutive_loss_limit"
  | "open_position_limit"
  | "capital_deployed_limit"
  | "failed_transaction_limit"
  | "liquidity_collapse_limit"
  | "manual_pause";

export interface DailyRiskOpenPosition {
  positionId: string;
  investedUsd: number;
  openedAt: number;
}

export interface DailyRiskState {
  dateUtc: string;

  realizedPnlUsd: number;
  wins: number;
  losses: number;
  consecutiveLosses: number;

  failedTransactions: number;
  liquidityCollapses: number;

  paused: boolean;
  pauseReason: DailyRiskPauseReason | null;

  openPositions: DailyRiskOpenPosition[];

  processedClosedPositionIds: string[];

  updatedAt: number;
}

export interface DailyRiskDecision {
  allowed: boolean;
  reason: string | null;

  state: DailyRiskState;

  openPositionCount: number;
  deployedCapitalUsd: number;
}
