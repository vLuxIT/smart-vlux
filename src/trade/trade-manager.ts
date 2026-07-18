import type {
  PaperPosition,
  PaperPositionExitReason,
} from "../types.js";

export interface TradeManagerConfig {
  capitalRecoveryTriggerMultiple: number;
  takeProfitMultiple: number;

  estimatedExitCostPercent: number;
  minimumRecoveryBufferPercent: number;
}

export interface TradeManagerSnapshot {
  priceUsd: number;
  blockNumber: bigint;
  timestamp: number;
}

export interface TradeManagerDecision {
  action:
    | "hold"
    | "recover_capital"
    | "close_remaining";

  reason:
    | "waiting_for_recovery_trigger"
    | "capital_recovery_triggered"
    | "holding_remaining_position"
    | "take_profit_triggered";

  tokenAmountToSell: number;
  estimatedGrossProceedsUsd: number;
  estimatedNetProceedsUsd: number;

  exitReason?: PaperPositionExitReason;
}

function clamp(
  value: number,
  minimum: number,
  maximum: number
): number {
  return Math.min(
    Math.max(value, minimum),
    maximum
  );
}

export function calculateTrueRecoveryTargetUsd(params: {
  investedUsd: number;
  alreadyRecoveredUsd: number;
  estimatedExitCostPercent: number;
  minimumRecoveryBufferPercent: number;
}): number {
  const unrecoveredCapitalUsd = Math.max(
    params.investedUsd -
      params.alreadyRecoveredUsd,
    0
  );

  if (unrecoveredCapitalUsd <= 0) {
    return 0;
  }

  const costRate =
    clamp(
      params.estimatedExitCostPercent,
      0,
      99
    ) / 100;

  const bufferRate =
    Math.max(
      params.minimumRecoveryBufferPercent,
      0
    ) / 100;

  return (
    unrecoveredCapitalUsd *
    (1 + bufferRate)
  ) / (1 - costRate);
}

export function evaluateTradeManager(params: {
  position: PaperPosition;
  snapshot: TradeManagerSnapshot;
  config: TradeManagerConfig;
}): TradeManagerDecision {
  const {
    position,
    snapshot,
    config,
  } = params;

  const currentMultiple =
    position.entryPriceUsd <= 0
      ? 0
      : snapshot.priceUsd /
        position.entryPriceUsd;

  /*
   * Capital recovery is a one-time transition.
   * Once executed, every future crossing of the trigger is ignored.
   */
  if (
    !position.capitalRecoveryExecuted &&
    !position.capitalRecoveryInProgress &&
    currentMultiple >=
      config.capitalRecoveryTriggerMultiple
  ) {
    const targetGrossUsd =
      calculateTrueRecoveryTargetUsd({
        investedUsd:
          position.investedUsd,

        alreadyRecoveredUsd:
          position.recoveredCapitalUsd,

        estimatedExitCostPercent:
          config.estimatedExitCostPercent,

        minimumRecoveryBufferPercent:
          config.minimumRecoveryBufferPercent,
      });

    const tokenAmountToSell =
      snapshot.priceUsd <= 0
        ? 0
        : Math.min(
            targetGrossUsd /
              snapshot.priceUsd,
            position.remainingTokenAmount
          );

    const estimatedGrossProceedsUsd =
      tokenAmountToSell *
      snapshot.priceUsd;

    const estimatedNetProceedsUsd =
      estimatedGrossProceedsUsd *
      (
        1 -
        config.estimatedExitCostPercent /
          100
      );

    return {
      action:
        "recover_capital",

      reason:
        "capital_recovery_triggered",

      tokenAmountToSell,
      estimatedGrossProceedsUsd,
      estimatedNetProceedsUsd,
    };
  }

  if (
    currentMultiple >=
    config.takeProfitMultiple
  ) {
    const tokenAmountToSell =
      position.remainingTokenAmount;

    const estimatedGrossProceedsUsd =
      tokenAmountToSell *
      snapshot.priceUsd;

    const estimatedNetProceedsUsd =
      estimatedGrossProceedsUsd *
      (
        1 -
        config.estimatedExitCostPercent /
          100
      );

    return {
      action:
        "close_remaining",

      reason:
        "take_profit_triggered",

      tokenAmountToSell,
      estimatedGrossProceedsUsd,
      estimatedNetProceedsUsd,

      exitReason:
        "take_profit",
    };
  }

  return {
    action:
      "hold",

    reason:
      position.capitalRecoveryExecuted
        ? "holding_remaining_position"
        : "waiting_for_recovery_trigger",

    tokenAmountToSell: 0,
    estimatedGrossProceedsUsd: 0,
    estimatedNetProceedsUsd: 0,
  };
}

export function applyCapitalRecovery(params: {
  position: PaperPosition;
  decision: TradeManagerDecision;
  snapshot: TradeManagerSnapshot;
}): void {
  const {
    position,
    decision,
    snapshot,
  } = params;

  if (
    decision.action !==
      "recover_capital" ||
    position.capitalRecoveryExecuted
  ) {
    return;
  }

  /*
   * Mark execution before mutating balances. This permanently
   * prevents a second recovery if price later crosses the trigger again.
   */
  position.capitalRecoveryExecuted =
    true;

  position.capitalRecoveryInProgress =
    false;

  position.remainingTokenAmount =
    Math.max(
      position.remainingTokenAmount -
        decision.tokenAmountToSell,
      0
    );

  position.recoveredCapitalUsd +=
    decision.estimatedNetProceedsUsd;

  position.capitalRecovered =
    position.recoveredCapitalUsd >=
    position.investedUsd;

  position.capitalRecoveredAt =
    snapshot.timestamp;

  position.capitalRecoveredBlock =
    snapshot.blockNumber;

  position.capitalRecoveryPriceUsd =
    snapshot.priceUsd;

  position.capitalRecoveryTokenAmountSold =
    decision.tokenAmountToSell;

  position.capitalRecoveryNetProceedsUsd =
    decision.estimatedNetProceedsUsd;
}
