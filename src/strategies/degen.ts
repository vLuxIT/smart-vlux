import type {
  StrategyConfig,
} from "./types.js";

export const degenStrategy: StrategyConfig = {
  name: "degen",

  minLiquidityUsd: 15_000,

  maxRiskScore: 16,

  baseInvestmentUsd: 0.25,

  initialStopLossPercent: 20,

  capitalRecoveryTriggerMultiple: 2,

  takeProfitMultiple: 4,

  estimatedExitCostPercent: 5,

  minimumRecoveryBufferPercent: 2,

  buySlippageAttempts: [
    5,
    10,
  ],

  sellSlippageAttempts: [
    5,
    10,
  ],

  unlockedLiquiditySizeMultiplier: 0.5,

  /*
   * Quote the planned recovery-sized sell with 5% tolerance.
   */
  preTradeSellQuoteSlippagePercent: 5,

  /*
   * Reject when the sell route returns less than 85% of the
   * tokens' current theoretical value.
   */
  minimumRecoverySellExecutionRatio: 0.85,

  /*
   * Reject when estimated route/tax/price-impact loss exceeds 15%.
   */
  maxRecoverySellImpactPercent: 15,
};
