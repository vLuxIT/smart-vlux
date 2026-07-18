export interface DailyRiskLimits {
  maxDailyLossUsd: number;
  maxConsecutiveLosses: number;
  maxOpenPositions: number;
  maxCapitalDeployedUsd: number;
  maxFailedTransactions: number;
  maxLiquidityCollapses: number;
}

export const dailyRiskLimits: DailyRiskLimits = {
  /*
   * Pause new entries when realized P&L for the UTC day
   * falls to -$50 or lower.
   */
  maxDailyLossUsd: 50,

  /*
   * Pause after this many closed losing trades in a row.
   */
  maxConsecutiveLosses: 5,

  /*
   * Hard cap for simultaneously open positions.
   */
  maxOpenPositions: 20,

  /*
   * Maximum total entry capital currently deployed.
   */
  maxCapitalDeployedUsd: 500,

  /*
   * Pause after repeated failed live/shadow transaction attempts.
   */
  maxFailedTransactions: 5,

  /*
   * Pause after repeated liquidity-collapse exits.
   */
  maxLiquidityCollapses: 3,
};
