import {
  tradingMode,
} from "../config/trading-mode.js";

import {
  openPaperPosition,
} from "./paper-executor.js";

import {
  shadowExecutor,
} from "./shadow-executor.js";

import {
  liveExecutor,
} from "./live/live-executor.js";

import type {
  TradeExecutor,
} from "./types.js";

const paperExecutor:
  TradeExecutor = {
  mode:
    "paper",

  async openPosition({
    opportunity,
    strategy,
  }) {
    return openPaperPosition({
      opportunity,
      strategy,

      riskScore:
        0,

      liquidityLocked:
        null,
    });
  },
};

export function getTradeExecutor():
  TradeExecutor {
  if (
    tradingMode === "shadow"
  ) {
    return shadowExecutor;
  }

  if (
    tradingMode === "live"
  ) {
    return liveExecutor;
  }

  return paperExecutor;
}
