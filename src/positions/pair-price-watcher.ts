import {
  parseAbiItem,
} from "viem";

import {
  publicClient,
} from "../blockchain/client.js";

import {
  readLiquiditySnapshot,
} from "../risk/liquidity-checker.js";

import {
  readTokenDecimals,
} from "../risk/token-checker.js";

import {
  savePaperTrade,
} from "../storage/paper-trade-csv.js";

import {
  degenStrategy,
} from "../strategies/degen.js";

import {
  updatePaperPosition,
} from "./position-monitor.js";

import type {
  PaperPosition,
} from "../types.js";

const SYNC_EVENT =
  parseAbiItem(
    "event Sync(uint112 reserve0, uint112 reserve1)"
  );

export interface PairPriceWatcher {
  positionId: string;
  pairAddress: string;
  stop: () => void;
}

export function startPairPriceWatcher(params: {
  position: PaperPosition;

  onPositionClosed?: (
    position: PaperPosition
  ) =>
    | Promise<void>
    | void;
}): PairPriceWatcher {
  const {
    position,
  } = params;

  let stopped = false;
  let updateRunning = false;
  let updateQueued = false;

  let candidateDecimals:
    | number
    | null =
    null;

  const refreshPosition =
    async (): Promise<void> => {
      if (
        stopped ||
        position.status ===
          "closed"
      ) {
        return;
      }

      if (updateRunning) {
        updateQueued = true;
        return;
      }

      updateRunning = true;

      try {
        do {
          updateQueued = false;

          if (
            candidateDecimals ===
            null
          ) {
            candidateDecimals =
              await readTokenDecimals(
                position.tokenAddress
              );
          }

          const liquidity =
            await readLiquiditySnapshot({
              pairAddress:
                position.pairAddress,

              candidateToken:
                position.tokenAddress,

              candidateDecimals,

              baseToken:
                position.baseTokenAddress,

              baseSymbol:
                position.baseSymbol,
            });

          if (!liquidity) {
            const blockNumber =
              await publicClient.getBlockNumber();

            console.warn(
              `LIQUIDITY COLLAPSE: ${position.tokenSymbol} has no usable reserves.`
            );

            const update =
              await updatePaperPosition(
                position,
                {
                  priceUsd: 0,
                  estimatedFdvUsd: 0,
                  liquidityUsd: 0,
                  blockNumber,
                  timestamp: Date.now(),
                },
                degenStrategy
              );

            await savePaperTrade(
              position
            );

            if (
              update.positionClosedNow
            ) {
              await params.onPositionClosed?.(
                position
              );
            }

            return;
          }

          const currentEstimatedFdvUsd =
            position.entryEstimatedFdvUsd ===
            null
              ? null
              : position.entryEstimatedFdvUsd *
                (
                  liquidity.tokenPriceUsd /
                  position.entryPriceUsd
                );

          const update =
            await updatePaperPosition(
              position,
              {
                priceUsd:
                  liquidity.tokenPriceUsd,

                estimatedFdvUsd:
                  currentEstimatedFdvUsd,

                liquidityUsd:
                  liquidity.liquidityUsd,

                blockNumber:
                  liquidity.blockNumber,

                timestamp:
                  liquidity.timestamp,
              },
              degenStrategy
            );

          await savePaperTrade(
            position
          );

          if (
            update.positionClosedNow
          ) {
            await params.onPositionClosed?.(
              position
            );

            return;
          }
        } while (
          updateQueued &&
          !stopped &&
          position.status ===
            "open"
        );
      } catch (error) {
        console.error(
          `Live price update failed for ${position.tokenSymbol}:`,
          error instanceof Error
            ? error.message
            : error
        );
      } finally {
        updateRunning = false;
      }
    };

  const unwatch =
    publicClient.watchEvent({
      address:
        position.pairAddress,

      event:
        SYNC_EVENT,

      onLogs: () => {
        void refreshPosition();
      },

      onError: (error) => {
        console.error(
          `Pair watcher error for ${position.tokenSymbol}:`,
          error instanceof Error
            ? error.message
            : error
        );
      },

      pollingInterval:
        1_000,
    });

  const stop =
    (): void => {
      if (stopped) {
        return;
      }

      stopped = true;
      unwatch();

      console.log(
        `Live watcher stopped: ${position.tokenSymbol}`
      );
    };

  console.log(
    `Live Sync watcher started: ${position.tokenSymbol} | ${position.pairAddress}`
  );

  /*
   * Check the position immediately rather than waiting for
   * the next Sync event.
   */
  void refreshPosition();

  return {
    positionId:
      position.id,

    pairAddress:
      position.pairAddress,

    stop,
  };
}
