import {
  startBsc,
} from "./chains/bsc/index.js";

import {
  startSolana,
} from "./chains/solana/index.js";

import {
  getEnabledChains,
  isChainEnabled,
} from "./config/enabled-chains.js";
import {
  analyzePairOpportunity,
} from "./opportunity/opportunity-scanner.js";

import {
  getTradeExecutor,
} from "./execution/executor-factory.js";

import {
  startPairPriceWatcher,
} from "./positions/pair-price-watcher.js";

import {
  loadOpenPaperTrades,
  savePaperTrade,
} from "./storage/paper-trade-csv.js";

import {
  degenStrategy,
} from "./strategies/degen.js";

import {
  checkTokenMetadata,
} from "./risk/token-metadata-filter.js";

import {
  dailyRiskLimits,
} from "./config/daily-risk-limits.js";

import {
  DailyRiskManager,
} from "./risk/daily-risk/index.js";

import type {
  OpportunityReport,
  PaperPosition,
} from "./types.js";

import type {
  PairPriceWatcher,
} from "./positions/pair-price-watcher.js";

const openPositions =
  new Map<
    string,
    PaperPosition
  >();

const positionWatchers =
  new Map<
    string,
    PairPriceWatcher
  >();


const tradeExecutor =
  getTradeExecutor();

const dailyRiskManager =
  new DailyRiskManager(
    dailyRiskLimits
  );

function formatUsd(
  value: number | null
): string {
  if (
    value === null ||
    !Number.isFinite(value)
  ) {
    return "Unavailable";
  }

  if (value >= 1_000_000) {
    return `$${(
      value / 1_000_000
    ).toFixed(2)}M`;
  }

  if (value >= 1_000) {
    return `$${(
      value / 1_000
    ).toFixed(2)}K`;
  }

  if (value >= 1) {
    return `$${value.toFixed(4)}`;
  }

  return `$${value.toPrecision(8)}`;
}

function printOpportunity(
  opportunity: OpportunityReport
): void {
  const ageInBlocks =
    opportunity.analyzedBlock -
    opportunity.creationBlock;

  console.log("");
  console.log(
    "================================================="
  );
  console.log("NEW OPPORTUNITY");
  console.log(
    "================================================="
  );

  console.log("");
  console.log("Opportunity");
  console.log("-------------------------");
  console.log(
    `ID            : ${opportunity.id}`
  );

  console.log("");
  console.log("Token");
  console.log("-------------------------");
  console.log(
    `Name          : ${opportunity.token.name}`
  );
  console.log(
    `Symbol        : ${opportunity.token.symbol}`
  );
  console.log(
    `Address       : ${opportunity.candidateToken}`
  );
  console.log(
    `Supply        : ${opportunity.token.totalSupply.toLocaleString()}`
  );

  console.log("");
  console.log("Pair");
  console.log("-------------------------");
  console.log(
    `Base Asset    : ${opportunity.baseSymbol}`
  );
  console.log(
    `Pair          : ${opportunity.pairAddress}`
  );

  console.log("");
  console.log("Valuation");
  console.log("-------------------------");
  console.log(
    `Liquidity     : ${formatUsd(
      opportunity.valuation.liquidityUsd
    )}`
  );
  console.log(
    `Price         : ${formatUsd(
      opportunity.valuation.tokenPriceUsd
    )}`
  );
  console.log(
    `Estimated FDV : ${formatUsd(
      opportunity.valuation.estimatedFdvUsd
    )}`
  );

  console.log("");
  console.log("Detection");
  console.log("-------------------------");
  console.log(
    `Age           : ${ageInBlocks.toString()} block(s)`
  );
  console.log(
    `Created Block : ${opportunity.creationBlock.toString()}`
  );
  console.log(
    `Analyzed Block: ${opportunity.analyzedBlock.toString()}`
  );

  console.log("");
  console.log("Opportunity Score");
  console.log("-------------------------");

  const scoreItems = [
    opportunity.score.breakdown.liquidity,
    opportunity.score.breakdown.fdv,
    opportunity.score.breakdown.age,
    opportunity.score.breakdown.metadata,
    opportunity.score.breakdown.poolReadiness,
  ];

  for (
    const component of
    scoreItems
  ) {
    console.log(
      `${component.name.padEnd(15)}: ${component.score}/${component.maxScore}`
    );
  }

  console.log("");
  console.log(
    `Total          : ${opportunity.score.total}/${opportunity.score.maximum}`
  );
  console.log(
    `Score          : ${opportunity.score.percent.toFixed(
      1
    )}%`
  );
  console.log(
    `Critical checks: ${
      opportunity.score.criticalChecksPassed
        ? "PASSED"
        : "FAILED"
    }`
  );

  console.log("");
  console.log("Recommendation");
  console.log("-------------------------");
  console.log(
    opportunity.recommendation
  );

  console.log(
    "================================================="
  );
}

function hasOpenPositionForPair(
  pairAddress: string
): boolean {
  return [
    ...openPositions.values(),
  ].some(
    (position) =>
      position.status ===
        "open" &&
      position.pairAddress.toLowerCase() ===
        pairAddress.toLowerCase()
  );
}

async function removeClosedPosition(
  position: PaperPosition
): Promise<void> {
  const watcher =
    positionWatchers.get(
      position.id
    );

  watcher?.stop();

  positionWatchers.delete(
    position.id
  );

  openPositions.delete(
    position.id
  );

  await savePaperTrade(
    position
  );

  await dailyRiskManager.registerClosedPosition(
    position
  );

  console.log(
    `Open paper positions: ${openPositions.size}`
  );
}

function startWatcherForPosition(
  position: PaperPosition
): void {
  const existingWatcher =
    positionWatchers.get(
      position.id
    );

  if (existingWatcher) {
    return;
  }

  const watcher =
    startPairPriceWatcher({
      position,

      onPositionClosed:
        removeClosedPosition,
    });

  positionWatchers.set(
    position.id,
    watcher
  );
}

async function restoreOpenPositions():
  Promise<void> {
  console.log(
    "Restoring open paper positions..."
  );

  const restoredPositions =
    await loadOpenPaperTrades();

  let restoredCount = 0;

  for (
    const position of
    restoredPositions
  ) {
    if (
      hasOpenPositionForPair(
        position.pairAddress
      )
    ) {
      console.warn(
        `Skipped duplicate restored pair: ${position.tokenSymbol} | ${position.pairAddress}`
      );

      continue;
    }

    openPositions.set(
      position.id,
      position
    );

    await dailyRiskManager.registerOpenPosition(
      position
    );

    /*
     * Save immediately to migrate older CSV rows to the current
     * schema and clear any stale "recovery in progress" state.
     */
    await savePaperTrade(
      position
    );

    startWatcherForPosition(
      position
    );

    restoredCount += 1;

    console.log(
      [
        "RESTORED",
        position.tokenSymbol,
        `${position.currentMultiple.toFixed(
          2
        )}x`,
        position.capitalRecoveryExecuted
          ? "RECOVERY COMPLETE"
          : "CAPITAL AT RISK",
      ].join(" | ")
    );
  }

  console.log(
    `Restored open positions: ${restoredCount}`
  );
}

async function handleOpportunity(
  opportunity: OpportunityReport
): Promise<void> {
  const metadataCheck =
    checkTokenMetadata({
      name:
        opportunity.token.name,

      symbol:
        opportunity.token.symbol,
    });

  if (!metadataCheck.allowed) {
    console.log("");
    console.log(
      "TOKEN FILTERED"
    );
    console.log(
      "-------------------------"
    );
    console.log(
      `Name    : ${opportunity.token.name}`
    );
    console.log(
      `Symbol  : ${opportunity.token.symbol}`
    );
    console.log(
      `Address : ${opportunity.candidateToken}`
    );
    console.log(
      `Reason  : ${metadataCheck.reason}`
    );

    return;
  }

  printOpportunity(
    opportunity
  );

  if (
    opportunity.recommendation !==
    "PAPER_BUY"
  ) {
    return;
  }

  if (
    hasOpenPositionForPair(
      opportunity.pairAddress
    )
  ) {
    console.log(
      `Paper entry skipped: ${opportunity.token.symbol} already has an open position.`
    );

    return;
  }

  const riskDecision =
    dailyRiskManager.canOpenPosition(
      degenStrategy.baseInvestmentUsd
    );

  if (!riskDecision.allowed) {
    console.log(
      `Trade blocked by daily risk manager: ${riskDecision.reason}`
    );

    return;
  }

  const position =
    await tradeExecutor.openPosition({
      opportunity,
      strategy: degenStrategy,
    });

  if (!position) {
    return;
  }

  openPositions.set(
    position.id,
    position
  );

  await savePaperTrade(
    position
  );

  await dailyRiskManager.registerOpenPosition(
    position
  );

  startWatcherForPosition(
    position
  );

  console.log(
    `Paper trade saved for ${position.chain}`
  );
  console.log(
    `Open paper positions: ${openPositions.size}`
  );
}

function registerShutdownHandlers(
  stopFunctions: Array<() => void>
): void {
  let shuttingDown =
    false;

  const shutdown = (
    signal: string
  ): void => {
    if (shuttingDown) {
      return;
    }

    shuttingDown =
      true;

    console.log("");
    console.log(
      `Received ${signal}. Stopping simulator...`
    );

    for (
      const stop of
      stopFunctions
    ) {
      stop();
    }

    for (
      const watcher of
      positionWatchers.values()
    ) {
      watcher.stop();
    }

    positionWatchers.clear();

    console.log(
      "Simulator stopped."
    );

    process.exit(0);
  };

  process.once(
    "SIGINT",
    () =>
      shutdown("SIGINT")
  );

  process.once(
    "SIGTERM",
    () =>
      shutdown("SIGTERM")
  );
}

async function main():
  Promise<void> {
  console.log(
    "Vlux Sniper Simulator"
  );
  console.log(
    "===================="
  );
  console.log(
  `Mode: ${tradeExecutor.mode}`
);
  console.log(
    "Price monitor: pair Sync events"
  );
  console.log("");

  await dailyRiskManager.initialize();

  /*
   * Restore and restart watchers before listening for new pairs.
   */
  await restoreOpenPositions();

  const enabledChains =
    getEnabledChains();

  console.log(
    `Enabled chains: ${enabledChains.join(", ")}`
  );

  const stopFunctions:
    Array<() => void> = [];

  if (
    isChainEnabled("bsc")
  ) {
    const stopBsc =
      startBsc({
        onPairCreated:
          async (event) => {
            try {
              const opportunity =
                await analyzePairOpportunity(
                  event
                );

              if (!opportunity) {
                console.log(
                  "Pair ignored or still has no usable liquidity."
                );

                return;
              }

              await handleOpportunity(
                opportunity
              );
            } catch (error) {
              console.error(
                "Opportunity analysis failed:",
                error instanceof Error
                  ? error.message
                  : error
              );
            }
          },
      });

    stopFunctions.push(
      stopBsc
    );
  }

  if (
    isChainEnabled("solana")
  ) {
    const stopSolana =
      startSolana({
        onLaunchDetected:
          async (event) => {
            console.log("");
            console.log(
              "Solana launch detected"
            );
            console.log(
              "-------------------------"
            );
            console.log(
              `Source   : ${event.source}`
            );
            console.log(
              `Mint     : ${event.mintAddress}`
            );
            console.log(
              `Slot     : ${event.slot}`
            );
            console.log(
              `Signature: ${event.signature}`
            );
          },
      });

    stopFunctions.push(
      stopSolana
    );
  }

  if (
    stopFunctions.length === 0
  ) {
    throw new Error(
      "No supported chains are enabled. Set ENABLED_CHAINS to bsc, solana, or bsc,solana."
    );
  }

  registerShutdownHandlers(
    stopFunctions
  );
}

main().catch((error) => {
  console.error(
    "Application failed:",
    error instanceof Error
      ? error.message
      : error
  );

  for (
    const watcher of
    positionWatchers.values()
  ) {
    watcher.stop();
  }

  process.exitCode =
    1;
});
