import { parseAbiItem } from "viem";

import { publicClient } from "../blockchain/client.js";
import type { Address } from "../types.js";

const PANCAKE_V2_FACTORY: Address =
  "0xca143ce32fe78f1f7019d7d551a6402fc5350c73";

const PAIR_CREATED_EVENT = parseAbiItem(
  "event PairCreated(address indexed token0, address indexed token1, address pair, uint256)"
);

export interface PairCreatedEvent {
  token0: Address;
  token1: Address;
  pairAddress: Address;
  pairIndex: bigint;
  blockNumber: bigint;
  transactionHash: `0x${string}`;
}

export function startPairCreatedListener(params?: {
  onPairCreated?: (event: PairCreatedEvent) => Promise<void> | void;
}): () => void {
  console.log("Watching PancakeSwap V2 PairCreated events...");
  console.log(`Factory: ${PANCAKE_V2_FACTORY}`);

  const unwatch = publicClient.watchEvent({
    address: PANCAKE_V2_FACTORY,
    event: PAIR_CREATED_EVENT,

    onLogs: async (logs) => {
  for (const log of logs) {
    const [
      token0,
      token1,
      pairAddress,
      pairIndex,
    ] = log.args as readonly [
      Address,
      Address,
      Address,
      bigint,
    ];

    if (
      !token0 ||
      !token1 ||
      !pairAddress ||
      log.blockNumber === null ||
      !log.transactionHash
    ) {
      console.warn(
        "Skipped incomplete PairCreated event:",
        log.transactionHash
      );

      continue;
    }

    const event: PairCreatedEvent = {
      token0: token0.toLowerCase() as Address,
      token1: token1.toLowerCase() as Address,
      pairAddress: pairAddress.toLowerCase() as Address,
      pairIndex,
      blockNumber: log.blockNumber,
      transactionHash: log.transactionHash,
    };

    console.log("");
    console.log("New PancakeSwap V2 pair detected");
    console.log("--------------------------------");
    console.log(`Token 0: ${event.token0}`);
    console.log(`Token 1: ${event.token1}`);
    console.log(`Pair: ${event.pairAddress}`);
    console.log(`Pair index: ${event.pairIndex.toString()}`);
    console.log(`Block: ${event.blockNumber.toString()}`);
    console.log(`Transaction: ${event.transactionHash}`);

    try {
      await params?.onPairCreated?.(event);
    } catch (error) {
      console.error(
        "PairCreated callback failed:",
        error instanceof Error ? error.message : error
      );
    }
  }
},

    onError: (error) => {
      console.error(
        "PairCreated listener error:",
        error instanceof Error ? error.message : error
      );
    },

    pollingInterval: 3_000,
  });

  return unwatch;
}