export interface StrategyConfig {
  name: string;

  minLiquidityUsd: number;

  maxRiskScore: number;

  baseInvestmentUsd: number;

  initialStopLossPercent: number;

  capitalRecoveryTriggerMultiple: number;
  takeProfitMultiple: number;

  estimatedExitCostPercent: number;
  minimumRecoveryBufferPercent: number;

  buySlippageAttempts: readonly number[];
  sellSlippageAttempts: readonly number[];

  unlockedLiquiditySizeMultiplier: number;

  /*
   * Pre-entry break-even-sized sell stress test.
   */
  preTradeSellQuoteSlippagePercent: number;
  minimumRecoverySellExecutionRatio: number;
  maxRecoverySellImpactPercent: number;
}
