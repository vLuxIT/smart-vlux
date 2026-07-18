import {
  appendFile,
  mkdir,
} from "node:fs/promises";

import { dirname } from "node:path";

import type {
  PaperPosition,
} from "../types.js";

const RESULTS_FILE =
  "data/trade-results.json";

export interface StoredTradeResult {
  id: string;
  opportunityId: string;

  strategyName: string;

  tokenAddress: string;
  tokenName: string;
  tokenSymbol: string;

  pairAddress: string;
  baseTokenAddress: string;
  baseSymbol: string;

  entryBlock: string;
  entryTimestamp: number;
  entryPriceUsd: number;
  entryEstimatedFdvUsd: number | null;
  entryLiquidityUsd: number | null;

  investedUsd: number;
  tokenAmount: number;

  initialStopPriceUsd: number;
  breakEvenTriggerPriceUsd: number;
  breakEvenActivated: boolean;
  breakEvenActivatedAt: number | null;
  breakEvenActivatedBlock: string | null;

  takeProfitPriceUsd: number;

  highestPriceUsd: number;
  lowestPriceUsd: number;
  peakEstimatedFdvUsd: number | null;

  exitBlock: string;
  exitTimestamp: number;
  exitPriceUsd: number;
  exitReason: string;

  finalMultiple: number;
  realizedPnlUsd: number;
  realizedPnlPercent: number;

  holdTimeMs: number;

  recordedAt: number;
}

export async function saveClosedTradeResult(
  position: PaperPosition
): Promise<void> {
  if (
    position.status !== "closed" ||
    position.exitBlock === undefined ||
    position.exitTimestamp === undefined ||
    position.exitPriceUsd === undefined ||
    position.exitReason === undefined ||
    position.realizedPnlUsd === undefined ||
    position.realizedPnlPercent === undefined
  ) {
    throw new Error(
      `Cannot save open or incomplete position ${position.id}.`
    );
  }

  const result: StoredTradeResult = {
    id: position.id,
    opportunityId: position.opportunityId,

    strategyName: position.strategyName,

    tokenAddress: position.tokenAddress,
    tokenName: position.tokenName,
    tokenSymbol: position.tokenSymbol,

    pairAddress: position.pairAddress,
    baseTokenAddress: position.baseTokenAddress,
    baseSymbol: position.baseSymbol,

    entryBlock: position.entryBlock.toString(),
    entryTimestamp: position.entryTimestamp,
    entryPriceUsd: position.entryPriceUsd,
    entryEstimatedFdvUsd:
      position.entryEstimatedFdvUsd,
    entryLiquidityUsd:
      position.entryLiquidityUsd,

    investedUsd: position.investedUsd,
    tokenAmount: position.tokenAmount,

    initialStopPriceUsd:
      position.initialStopPriceUsd,

    breakEvenTriggerPriceUsd:
      position.breakEvenTriggerPriceUsd,

    breakEvenActivated:
      position.breakEvenActivated,

    breakEvenActivatedAt:
      position.breakEvenActivatedAt ?? null,

    breakEvenActivatedBlock:
      position.breakEvenActivatedBlock?.toString() ??
      null,

    takeProfitPriceUsd:
      position.takeProfitPriceUsd,

    highestPriceUsd:
      position.highestPriceUsd,

    lowestPriceUsd:
      position.lowestPriceUsd,

    peakEstimatedFdvUsd:
      position.peakEstimatedFdvUsd,

    exitBlock:
      position.exitBlock.toString(),

    exitTimestamp:
      position.exitTimestamp,

    exitPriceUsd:
      position.exitPriceUsd,

    exitReason:
      position.exitReason,

    finalMultiple:
      position.currentMultiple,

    realizedPnlUsd:
      position.realizedPnlUsd,

    realizedPnlPercent:
      position.realizedPnlPercent,

    holdTimeMs:
      position.exitTimestamp -
      position.entryTimestamp,

    recordedAt: Date.now(),
  };

  await mkdir(
    dirname(RESULTS_FILE),
    {
      recursive: true,
    }
  );

  await appendFile(
    RESULTS_FILE,
    `${JSON.stringify(result)}\n`,
    "utf8"
  );

  console.log(
    `Trade result saved: ${RESULTS_FILE}`
  );
}