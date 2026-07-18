import {
  formatUnits,
  parseAbi,
} from "viem";

import { publicClient } from "../blockchain/client.js";

import {
  BASE_ASSETS,
  isUsdStablecoin,
} from "../opportunity/base-assets.js";

import {
  readTokenDecimals,
} from "./token-checker.js";

import type {
  Address,
  BaseAssetSymbol,
  LiquiditySnapshot,
} from "../types.js";

const PANCAKE_V2_FACTORY: Address =
  "0xca143ce32fe78f1f7019d7d551a6402fc5350c73";

const FACTORY_ABI = parseAbi([
  "function getPair(address tokenA, address tokenB) view returns (address pair)",
]);

const PAIR_ABI = parseAbi([
  "function token0() view returns (address)",
  "function token1() view returns (address)",
  "function getReserves() view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)",
]);

const ZERO_ADDRESS =
  "0x0000000000000000000000000000000000000000";

const WBNB_PRICE_CACHE_MS =
  30_000;

let cachedWbnbPrice:
  | {
      priceUsd: number;
      expiresAt: number;
    }
  | null = null;

interface PairReserveData {
  token0: Address;
  token1: Address;
  reserve0: bigint;
  reserve1: bigint;
}

async function readPairReserves(
  pairAddress: Address
): Promise<PairReserveData> {
  const [
    token0,
    token1,
    reserves,
  ] =
    await Promise.all([
      publicClient.readContract({
        address: pairAddress,
        abi: PAIR_ABI,
        functionName: "token0",
      }),

      publicClient.readContract({
        address: pairAddress,
        abi: PAIR_ABI,
        functionName: "token1",
      }),

      publicClient.readContract({
        address: pairAddress,
        abi: PAIR_ABI,
        functionName: "getReserves",
      }),
    ]);

  return {
    token0:
      token0.toLowerCase() as Address,

    token1:
      token1.toLowerCase() as Address,

    reserve0:
      reserves[0],

    reserve1:
      reserves[1],
  };
}

async function readWbnbPriceUsd(): Promise<number> {
  const wbnb =
    BASE_ASSETS.WBNB;

  const usdt =
    BASE_ASSETS.USDT;

  const pairAddress =
    await publicClient.readContract({
      address:
        PANCAKE_V2_FACTORY,

      abi:
        FACTORY_ABI,

      functionName:
        "getPair",

      args:
        [wbnb, usdt],
    });

  if (
    !pairAddress ||
    pairAddress.toLowerCase() ===
      ZERO_ADDRESS
  ) {
    throw new Error(
      "WBNB/USDT price pair was not found."
    );
  }

  const pair =
    await readPairReserves(
      pairAddress.toLowerCase() as Address
    );

  const [
    token0Decimals,
    token1Decimals,
  ] =
    await Promise.all([
      readTokenDecimals(
        pair.token0
      ),

      readTokenDecimals(
        pair.token1
      ),
    ]);

  const reserve0 =
    Number(
      formatUnits(
        pair.reserve0,
        token0Decimals
      )
    );

  const reserve1 =
    Number(
      formatUnits(
        pair.reserve1,
        token1Decimals
      )
    );

  if (
    reserve0 <= 0 ||
    reserve1 <= 0
  ) {
    throw new Error(
      "WBNB/USDT pair has no usable reserves."
    );
  }

  if (
    pair.token0 ===
    wbnb.toLowerCase()
  ) {
    return reserve1 / reserve0;
  }

  return reserve0 / reserve1;
}

async function getWbnbPriceUsd(): Promise<number> {
  const now = Date.now();

  if (
    cachedWbnbPrice &&
    cachedWbnbPrice.expiresAt > now
  ) {
    return cachedWbnbPrice.priceUsd;
  }

  const priceUsd =
    await readWbnbPriceUsd();

  cachedWbnbPrice = {
    priceUsd,
    expiresAt:
      now +
      WBNB_PRICE_CACHE_MS,
  };

  return priceUsd;
}

async function getBasePriceUsd(
  symbol: BaseAssetSymbol
): Promise<number> {
  if (
    isUsdStablecoin(symbol)
  ) {
    return 1;
  }

  if (symbol === "WBNB") {
    return getWbnbPriceUsd();
  }

  throw new Error(
    `Unsupported base asset: ${symbol}`
  );
}

export async function readLiquiditySnapshot(params: {
  pairAddress: Address;
  candidateToken: Address;
  candidateDecimals: number;
  baseToken: Address;
  baseSymbol: BaseAssetSymbol;
}): Promise<LiquiditySnapshot | null> {
  const pair =
    await readPairReserves(
      params.pairAddress
    );

  const candidateAddress =
    params.candidateToken.toLowerCase();

  const baseAddress =
    params.baseToken.toLowerCase();

  const pairContainsExpectedTokens =
    (
      pair.token0 ===
        candidateAddress &&
      pair.token1 ===
        baseAddress
    ) ||
    (
      pair.token1 ===
        candidateAddress &&
      pair.token0 ===
        baseAddress
    );

  if (!pairContainsExpectedTokens) {
    throw new Error(
      `Pair ${params.pairAddress} does not contain the expected candidate/base tokens.`
    );
  }

  const baseDecimals =
    await readTokenDecimals(
      params.baseToken
    );

  const token0Decimals =
    pair.token0 ===
    candidateAddress
      ? params.candidateDecimals
      : baseDecimals;

  const token1Decimals =
    pair.token1 ===
    candidateAddress
      ? params.candidateDecimals
      : baseDecimals;

  const reserve0 =
    Number(
      formatUnits(
        pair.reserve0,
        token0Decimals
      )
    );

  const reserve1 =
    Number(
      formatUnits(
        pair.reserve1,
        token1Decimals
      )
    );

  let candidateReserve: number;
  let baseReserve: number;

  if (
    pair.token0 ===
    candidateAddress
  ) {
    candidateReserve =
      reserve0;

    baseReserve =
      reserve1;
  } else {
    candidateReserve =
      reserve1;

    baseReserve =
      reserve0;
  }

  /*
   * Null means the pool has no usable reserves. The opportunity
   * scanner waits, while the open-position monitor treats this
   * as a liquidity collapse and closes at zero.
   */
  if (
    !Number.isFinite(candidateReserve) ||
    !Number.isFinite(baseReserve) ||
    candidateReserve <= 0 ||
    baseReserve <= 0
  ) {
    return null;
  }

  const basePriceUsd =
    await getBasePriceUsd(
      params.baseSymbol
    );

  const tokenPriceUsd =
    (
      baseReserve *
      basePriceUsd
    ) /
    candidateReserve;

  const liquidityUsd =
    baseReserve *
    basePriceUsd *
    2;

  if (
    !Number.isFinite(tokenPriceUsd) ||
    !Number.isFinite(liquidityUsd) ||
    tokenPriceUsd <= 0 ||
    liquidityUsd <= 0
  ) {
    return null;
  }

  const analyzedBlock =
    await publicClient.getBlockNumber();

  return {
    pairAddress:
      params.pairAddress,

    candidateToken:
      params.candidateToken,

    baseToken:
      params.baseToken,

    baseSymbol:
      params.baseSymbol,

    candidateReserve,
    baseReserve,

    basePriceUsd,
    tokenPriceUsd,
    liquidityUsd,

    blockNumber:
      analyzedBlock,

    timestamp:
      Date.now(),
  };
}

export async function waitForLiquidity(params: {
  pairAddress: Address;
  candidateToken: Address;
  candidateDecimals: number;
  baseToken: Address;
  baseSymbol: BaseAssetSymbol;

  attempts?: number;
  delayMs?: number;
}): Promise<LiquiditySnapshot | null> {
  const attempts =
    params.attempts ?? 10;

  const delayMs =
    params.delayMs ?? 3_000;

  for (
    let attempt = 1;
    attempt <= attempts;
    attempt++
  ) {
    try {
      const snapshot =
        await readLiquiditySnapshot(
          params
        );

      if (snapshot) {
        return snapshot;
      }
    } catch (error) {
      console.warn(
        `Liquidity check ${attempt}/${attempts} failed:`,
        error instanceof Error
          ? error.message
          : error
      );
    }

    if (attempt < attempts) {
      await new Promise<void>(
        (resolve) => {
          setTimeout(
            resolve,
            delayMs
          );
        }
      );
    }
  }

  return null;
}
