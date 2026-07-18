import {
  formatUnits,
  parseUnits,
} from "viem";

import {
  publicClient,
} from "../blockchain/client.js";

import {
  readTokenDecimals,
} from "../risk/token-checker.js";

import {
  PANCAKE_V2_ROUTER,
  PANCAKE_V2_ROUTER_ABI,
} from "./router-abi.js";

import {
  WBNB_ADDRESS,
} from "./route-config.js";

import type {
  Address,
  BaseAssetSymbol,
} from "../types.js";

export interface ShadowSellQuote {
  path:
    readonly Address[];

  tokenDecimals: number;
  outputTokenDecimals: number;

  tokenAmount: number;
  tokenAmountRaw: bigint;

  expectedBaseAmount: number;
  expectedBaseAmountRaw: bigint;

  minimumBaseAmount: number;
  minimumBaseAmountRaw: bigint;

  slippagePercent: number;

  quotedAt: number;
  quotedBlock: bigint;
}

function clampSlippage(
  value: number
): number {
  return Math.min(
    Math.max(value, 0),
    99
  );
}

function isWbnbBase(params: {
  baseTokenAddress: Address;
  baseSymbol: BaseAssetSymbol;
}): boolean {
  return (
    params.baseSymbol ===
      "WBNB" ||
    params.baseTokenAddress.toLowerCase() ===
      WBNB_ADDRESS.toLowerCase()
  );
}

export async function quoteShadowSell(params: {
  tokenAddress: Address;
  baseTokenAddress: Address;
  baseSymbol: BaseAssetSymbol;

  tokenAmount: number;
  slippagePercent: number;
}): Promise<ShadowSellQuote> {
  if (
    !Number.isFinite(
      params.tokenAmount
    ) ||
    params.tokenAmount <= 0
  ) {
    throw new Error(
      "Shadow sell token amount must be greater than zero."
    );
  }

  const [
    tokenDecimals,
    outputTokenDecimals,
  ] =
    await Promise.all([
      readTokenDecimals(
        params.tokenAddress
      ),

      readTokenDecimals(
        WBNB_ADDRESS
      ),
    ]);

  const tokenAmountRaw =
    parseUnits(
      params.tokenAmount.toFixed(
        Math.min(
          tokenDecimals,
          18
        )
      ),
      tokenDecimals
    );

  /*
   * Always exit into native BNB.
   *
   * TOKEN/WBNB:
   * [TOKEN, WBNB]
   *
   * TOKEN/USDT:
   * [TOKEN, USDT, WBNB]
   */
  const path:
    readonly Address[] =
    isWbnbBase(params)
      ? [
          params.tokenAddress,
          WBNB_ADDRESS,
        ]
      : [
          params.tokenAddress,
          params.baseTokenAddress,
          WBNB_ADDRESS,
        ];

  const amounts =
    await publicClient.readContract({
      address:
        PANCAKE_V2_ROUTER,

      abi:
        PANCAKE_V2_ROUTER_ABI,

      functionName:
        "getAmountsOut",

      args: [
        tokenAmountRaw,
        [...path],
      ],
    });

  const expectedBaseAmountRaw =
    amounts[
      amounts.length -
      1
    ];

  if (
    expectedBaseAmountRaw ===
      undefined ||
    expectedBaseAmountRaw <= 0n
  ) {
    throw new Error(
      "PancakeSwap returned no usable sell output."
    );
  }

  const slippagePercent =
    clampSlippage(
      params.slippagePercent
    );

  const basisPoints =
    BigInt(
      Math.floor(
        (
          100 -
          slippagePercent
        ) *
        100
      )
    );

  const minimumBaseAmountRaw =
    (
      expectedBaseAmountRaw *
      basisPoints
    ) /
    10_000n;

  return {
    path,

    tokenDecimals,
    outputTokenDecimals,

    tokenAmount:
      params.tokenAmount,

    tokenAmountRaw,

    expectedBaseAmount:
      Number(
        formatUnits(
          expectedBaseAmountRaw,
          outputTokenDecimals
        )
      ),

    expectedBaseAmountRaw,

    minimumBaseAmount:
      Number(
        formatUnits(
          minimumBaseAmountRaw,
          outputTokenDecimals
        )
      ),

    minimumBaseAmountRaw,

    slippagePercent,

    quotedAt:
      Date.now(),

    quotedBlock:
      await publicClient.getBlockNumber(),
  };
}
