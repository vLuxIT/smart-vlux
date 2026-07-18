import {
  openPaperPosition,
} from "../paper-executor.js";

import {
  executeLiveBuy,
} from "./live-buy-executor.js";

import type {
  TradeExecutor,
} from "../types.js";

export const liveExecutor:
  TradeExecutor = {
  mode:
    "live",

  async openPosition({
    opportunity,
    strategy,
  }) {
    /*
     * The transaction must confirm before the local position
     * is created and monitored.
     */
    const buyResult =
      await executeLiveBuy({
        opportunity,
        strategy,
      });

    const position =
      openPaperPosition({
        opportunity,
        strategy,

        riskScore:
          0,

        liquidityLocked:
          null,
      });

    if (!position) {
      throw new Error(
        "Live buy confirmed, but the local position could not be created."
      );
    }

    /*
     * Urgent correctness fix:
     *
     * Never manage a live trade using the estimated
     * investedUsd / scannerPrice token quantity.
     *
     * Use the confirmed wallet balance increase and derive the
     * effective entry price from the real tokens received.
     */
    position.investedUsd =
      buyResult.investmentUsd;

    position.tokenAmount =
      buyResult.actualTokenAmount;

    position.remainingTokenAmount =
      buyResult.actualTokenAmount;

    position.entryPriceUsd =
      buyResult.effectiveEntryPriceUsd;

    position.entryBlock =
      buyResult.blockNumber;

    position.entryTimestamp =
      Date.now();

    position.initialStopPriceUsd =
      position.entryPriceUsd *
      (
        1 -
        strategy.initialStopLossPercent /
          100
      );

    position.stopPriceUsd =
      position.initialStopPriceUsd;

    position.breakEvenTriggerPriceUsd =
      position.entryPriceUsd *
      strategy.capitalRecoveryTriggerMultiple;

    position.takeProfitPriceUsd =
      position.entryPriceUsd *
      strategy.takeProfitMultiple;

    position.currentPriceUsd =
      position.entryPriceUsd;

    position.highestPriceUsd =
      position.entryPriceUsd;

    position.lowestPriceUsd =
      position.entryPriceUsd;

    position.currentMultiple =
      1;

    position.pnlUsd =
      0;

    position.pnlPercent =
      0;

    console.log("");
    console.log(
      "LIVE POSITION INITIALIZED"
    );
    console.log(
      "-------------------------"
    );
    console.log(
      `Token amount   : ${position.tokenAmount}`
    );
    console.log(
      `Entry price    : $${position.entryPriceUsd.toPrecision(
        8
      )}`
    );
    console.log(
      `Recovery price : $${position.breakEvenTriggerPriceUsd.toPrecision(
        8
      )}`
    );
    console.log(
      `Take profit    : $${position.takeProfitPriceUsd.toPrecision(
        8
      )}`
    );

    return position;
  },
};
