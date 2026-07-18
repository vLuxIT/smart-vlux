import {
  tradingMode,
} from "../config/trading-mode.js";

import {
  executeShadowSellPlan,
} from "../execution/shadow/index.js";

import {
  executeLiveSell,
} from "../execution/live/index.js";

import {
  savePaperTrade,
} from "../storage/paper-trade-csv.js";

import {
  applyCapitalRecovery,
  evaluateTradeManager,
} from "../trade/trade-manager.js";

import type {
  PaperPosition,
  PaperPositionExitReason,
} from "../types.js";

import type {
  StrategyConfig,
} from "../strategies/types.js";

export interface PositionMarketSnapshot {
  priceUsd: number;

  estimatedFdvUsd: number | null;
  liquidityUsd: number | null;

  blockNumber: bigint;
  timestamp: number;
}

export interface PositionUpdateResult {
  position: PaperPosition;

  capitalRecoveredNow: boolean;
  positionClosedNow: boolean;
}

function calculateHighestRoiPercent(
  position: PaperPosition
): number {
  if (
    !Number.isFinite(
      position.entryPriceUsd
    ) ||
    position.entryPriceUsd <= 0
  ) {
    return 0;
  }

  return (
    (
      position.highestPriceUsd /
      position.entryPriceUsd
    ) -
    1
  ) * 100;
}

async function runShadowSellPlan(params: {
  position: PaperPosition;
  strategy: StrategyConfig;
  tokenAmount: number;

  purpose:
    | "capital_recovery"
    | "take_profit"
    | "initial_stop"
    | "liquidity_collapse";
}): Promise<void> {
  if (
    tradingMode !== "shadow"
  ) {
    return;
  }

  try {
    await executeShadowSellPlan({
      position:
        params.position,

      strategy:
        params.strategy,

      tokenAmount:
        params.tokenAmount,

      purpose:
        params.purpose,
    });
  } catch (error) {
    /*
     * Shadow planning is diagnostic. A missing paper-token balance,
     * allowance, or account state should not prevent the simulator
     * from updating its paper position.
     */
    console.error(
      `Shadow sell plan failed for ${params.position.tokenSymbol}:`,
      error instanceof Error
        ? error.message
        : error
    );
  }
}

async function runLiveSell(params: {
  position: PaperPosition;
  strategy: StrategyConfig;
  tokenAmount: number;
}): Promise<void> {
  if (
    tradingMode !== "live"
  ) {
    return;
  }

  /*
   * Live-mode failures are deliberately not swallowed.
   * Local accounting must change only after the on-chain
   * sell transaction confirms.
   */
  await executeLiveSell({
    position:
      params.position,

    strategy:
      params.strategy,

    tokenAmount:
      params.tokenAmount,
  });
}

export async function updatePaperPosition(
  position: PaperPosition,
  snapshot: PositionMarketSnapshot,
  strategy: StrategyConfig
): Promise<PositionUpdateResult> {
  if (
    position.status ===
    "closed"
  ) {
    return {
      position,
      capitalRecoveredNow:
        false,
      positionClosedNow:
        false,
    };
  }

  if (
    !Number.isFinite(
      snapshot.priceUsd
    ) ||
    snapshot.priceUsd < 0
  ) {
    return {
      position,
      capitalRecoveredNow:
        false,
      positionClosedNow:
        false,
    };
  }

  position.currentPriceUsd =
    snapshot.priceUsd;

  position.currentEstimatedFdvUsd =
    snapshot.estimatedFdvUsd;

  position.currentLiquidityUsd =
    snapshot.liquidityUsd;

  position.highestPriceUsd =
    Math.max(
      position.highestPriceUsd,
      snapshot.priceUsd
    );

  position.lowestPriceUsd =
    Math.min(
      position.lowestPriceUsd,
      snapshot.priceUsd
    );

  if (
    snapshot.estimatedFdvUsd !==
      null &&
    Number.isFinite(
      snapshot.estimatedFdvUsd
    )
  ) {
    position.peakEstimatedFdvUsd =
      Math.max(
        position.peakEstimatedFdvUsd ??
          0,
        snapshot.estimatedFdvUsd
      );
  }

  position.currentMultiple =
    position.entryPriceUsd <= 0
      ? 0
      : snapshot.priceUsd /
        position.entryPriceUsd;

  const remainingValueUsd =
    position.remainingTokenAmount *
    snapshot.priceUsd;

  position.pnlUsd =
    position.recoveredCapitalUsd +
    remainingValueUsd -
    position.investedUsd;

  position.pnlPercent =
    position.investedUsd <= 0
      ? 0
      : (
          position.pnlUsd /
          position.investedUsd
        ) * 100;

  const decision =
    evaluateTradeManager({
      position,
      snapshot,

      config: {
        capitalRecoveryTriggerMultiple:
          strategy.capitalRecoveryTriggerMultiple,

        takeProfitMultiple:
          strategy.takeProfitMultiple,

        estimatedExitCostPercent:
          strategy.estimatedExitCostPercent,

        minimumRecoveryBufferPercent:
          strategy.minimumRecoveryBufferPercent,
      },
    });

  let capitalRecoveredNow =
    false;

  if (
    decision.action ===
      "recover_capital" &&
    !position.capitalRecoveryExecuted &&
    !position.capitalRecoveryInProgress
  ) {
    position.capitalRecoveryInProgress =
      true;

    try {
      await runLiveSell({
        position,
        strategy,

        tokenAmount:
          decision.tokenAmountToSell,
      });

      await runShadowSellPlan({
        position,
        strategy,

        tokenAmount:
          decision.tokenAmountToSell,

        purpose:
          "capital_recovery",
      });

      applyCapitalRecovery({
        position,
        decision,
        snapshot,
      });

      capitalRecoveredNow =
        true;

      console.log("");
      console.log(
        `CAPITAL RECOVERY EXECUTED: ${position.tokenSymbol}`
      );
      console.log(
        `Sold tokens     : ${decision.tokenAmountToSell}`
      );
      console.log(
        `Net proceeds    : $${decision.estimatedNetProceedsUsd.toFixed(
          2
        )}`
      );
      console.log(
        `Recovered total : $${position.recoveredCapitalUsd.toFixed(
          2
        )}`
      );
      console.log(
        `Tokens remaining: ${position.remainingTokenAmount}`
      );
    } catch (error) {
      position.capitalRecoveryInProgress =
        false;

      throw error;
    }
  }

  if (
    decision.action ===
    "close_remaining"
  ) {
    await runLiveSell({
      position,
      strategy,

      tokenAmount:
        decision.tokenAmountToSell,
    });

    await runShadowSellPlan({
      position,
      strategy,

      tokenAmount:
        decision.tokenAmountToSell,

      purpose:
        "take_profit",
    });

    await closeRemainingPosition({
      position,
      snapshot,

      reason:
        decision.exitReason ??
        "take_profit",

      estimatedNetProceedsUsd:
        decision.estimatedNetProceedsUsd,
    });

    return {
      position,
      capitalRecoveredNow,
      positionClosedNow:
        true,
    };
  }

  if (
    !position.capitalRecoveryExecuted &&
    snapshot.priceUsd <=
      position.initialStopPriceUsd
  ) {
    await runLiveSell({
      position,
      strategy,

      tokenAmount:
        position.remainingTokenAmount,
    });

    await runShadowSellPlan({
      position,
      strategy,

      tokenAmount:
        position.remainingTokenAmount,

      purpose:
        snapshot.priceUsd === 0
          ? "liquidity_collapse"
          : "initial_stop",
    });

    await closeRemainingPosition({
      position,
      snapshot,

      reason:
        snapshot.priceUsd === 0
          ? "liquidity_collapse"
          : "initial_stop",

      estimatedNetProceedsUsd:
        position.remainingTokenAmount *
        snapshot.priceUsd,
    });

    return {
      position,
      capitalRecoveredNow,
      positionClosedNow:
        true,
    };
  }

  const highestRoiPercent =
    calculateHighestRoiPercent(
      position
    );

  console.log(
    [
      "MONITOR",
      position.tokenSymbol,
      `${position.currentMultiple.toFixed(
        2
      )}x`,
      `ROI ${position.pnlPercent.toFixed(
        2
      )}%`,
      `PEAK ${highestRoiPercent.toFixed(
        2
      )}%`,
      position.capitalRecoveryExecuted
        ? "RECOVERY COMPLETE"
        : position.capitalRecoveryInProgress
          ? "RECOVERY IN PROGRESS"
          : "CAPITAL AT RISK",
    ].join(" | ")
  );

  await savePaperTrade(
    position
  );

  return {
    position,
    capitalRecoveredNow,
    positionClosedNow:
      false,
  };
}

async function closeRemainingPosition(params: {
  position: PaperPosition;
  snapshot: PositionMarketSnapshot;
  reason: PaperPositionExitReason;
  estimatedNetProceedsUsd: number;
}): Promise<void> {
  const {
    position,
    snapshot,
    reason,
    estimatedNetProceedsUsd,
  } = params;

  if (
    position.status ===
    "closed"
  ) {
    return;
  }

  position.status =
    "closed";

  position.exitPriceUsd =
    snapshot.priceUsd;

  position.exitTimestamp =
    snapshot.timestamp;

  position.exitBlock =
    snapshot.blockNumber;

  position.exitReason =
    reason;

  position.recoveredCapitalUsd +=
    estimatedNetProceedsUsd;

  position.remainingTokenAmount =
    0;

  position.realizedPnlUsd =
    position.recoveredCapitalUsd -
    position.investedUsd;

  position.realizedPnlPercent =
    position.investedUsd <= 0
      ? 0
      : (
          position.realizedPnlUsd /
          position.investedUsd
        ) * 100;

  position.pnlUsd =
    position.realizedPnlUsd;

  position.pnlPercent =
    position.realizedPnlPercent;

  console.log("");
  console.log(
    "================================================="
  );
  console.log(
    "PAPER POSITION CLOSED"
  );
  console.log(
    "================================================="
  );
  console.log(
    `Token        : ${position.tokenSymbol}`
  );
  console.log(
    `Exit reason  : ${reason}`
  );
  console.log(
    `Recovered USD: $${position.recoveredCapitalUsd.toFixed(
      2
    )}`
  );
  console.log(
    `Realized P&L : $${position.realizedPnlUsd.toFixed(
      2
    )}`
  );
  console.log(
    `Realized ROI : ${position.realizedPnlPercent.toFixed(
      2
    )}%`
  );
  console.log(
    "================================================="
  );

  await savePaperTrade(
    position
  );
}
