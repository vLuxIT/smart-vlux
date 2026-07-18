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
  OpportunityReport,
} from "../types.js";

export interface ShadowBuyQuote {
  routerAddress: Address;

  /*
   * Direct WBNB pair:
   * [WBNB, TOKEN]
   *
   * Stable-base pair:
   * [WBNB, USDT, TOKEN]
   */
  path:
    readonly Address[];

  inputTokenDecimals: number;
  candidateTokenDecimals: number;

  amountInBase: number;
  amountInRaw: bigint;

  expectedTokenAmount: number;
  expectedTokenAmountRaw: bigint;

  minimumTokenAmount: number;
  minimumTokenAmountRaw: bigint;

  slippagePercent: number;

  spotTokenAmount: number;
  estimatedPriceImpactPercent: number;

  inputAssetPriceUsd: number;
  investmentUsd: number;

  quotedAt: number;
  quotedBlock: bigint;
}

function clampPercent(
  value: number
): number {
  return Math.min(
    Math.max(value, 0),
    99
  );
}

function isWbnbPair(
  opportunity: OpportunityReport
): boolean {
  return (
    opportunity.baseSymbol ===
      "WBNB" ||
    opportunity.baseToken.toLowerCase() ===
      WBNB_ADDRESS.toLowerCase()
  );
}

export async function quoteShadowBuy(params: {
  opportunity: OpportunityReport;
  investmentUsd: number;
  slippagePercent: number;
}): Promise<ShadowBuyQuote> {
  const {
    opportunity,
  } = params;

  const baseReserve =
    opportunity.valuation.baseReserve;

  const liquidityUsd =
    opportunity.valuation.liquidityUsd;

  const tokenPriceUsd =
    opportunity.valuation.tokenPriceUsd;

  if (
    baseReserve === null ||
    baseReserve <= 0 ||
    liquidityUsd === null ||
    liquidityUsd <= 0 ||
    tokenPriceUsd === null ||
    tokenPriceUsd <= 0
  ) {
    throw new Error(
      "Opportunity does not contain usable reserve and valuation data."
    );
  }

  const [
    inputTokenDecimals,
    candidateTokenDecimals,
    pairBaseDecimals,
  ] =
    await Promise.all([
      readTokenDecimals(
        WBNB_ADDRESS
      ),

      readTokenDecimals(
        opportunity.candidateToken
      ),

      readTokenDecimals(
        opportunity.baseToken
      ),
    ]);

  let path:
    readonly Address[];

  let amountInRaw:
    bigint;

  let amountInBase:
    number;

  let inputAssetPriceUsd:
    number;

  if (
    isWbnbPair(
      opportunity
    )
  ) {
    /*
     * For TOKEN/WBNB, derive BNB/USD directly from the pool.
     */
    inputAssetPriceUsd =
      liquidityUsd /
      (
        2 *
        baseReserve
      );

    amountInBase =
      params.investmentUsd /
      inputAssetPriceUsd;

    amountInRaw =
      parseUnits(
        amountInBase.toFixed(
          Math.min(
            inputTokenDecimals,
            18
          )
        ),
        inputTokenDecimals
      );

    path = [
      WBNB_ADDRESS,
      opportunity.candidateToken,
    ];
  } else {
    /*
     * For TOKEN/USDT (or another stable/base pair), the wallet
     * still pays with native BNB.
     *
     * First calculate the desired base-token amount from USD.
     * Then ask PancakeSwap how much WBNB is required to obtain it.
     */
    const pairBasePriceUsd =
      liquidityUsd /
      (
        2 *
        baseReserve
      );

    if (
      !Number.isFinite(
        pairBasePriceUsd
      ) ||
      pairBasePriceUsd <= 0
    ) {
      throw new Error(
        "Could not derive the pair base-token USD price."
      );
    }

    const desiredBaseAmount =
      params.investmentUsd /
      pairBasePriceUsd;

    const desiredBaseAmountRaw =
      parseUnits(
        desiredBaseAmount.toFixed(
          Math.min(
            pairBaseDecimals,
            18
          )
        ),
        pairBaseDecimals
      );

    const inputAmounts =
      await publicClient.readContract({
        address:
          PANCAKE_V2_ROUTER,

        abi:
          PANCAKE_V2_ROUTER_ABI,

        functionName:
          "getAmountsIn",

        args: [
          desiredBaseAmountRaw,
          [
            WBNB_ADDRESS,
            opportunity.baseToken,
          ],
        ],
      });

    amountInRaw =
      inputAmounts[0];

    if (
      amountInRaw === undefined ||
      amountInRaw <= 0n
    ) {
      throw new Error(
        "PancakeSwap could not quote WBNB into the pair base token."
      );
    }

    amountInBase =
      Number(
        formatUnits(
          amountInRaw,
          inputTokenDecimals
        )
      );

    inputAssetPriceUsd =
      params.investmentUsd /
      amountInBase;

    path = [
      WBNB_ADDRESS,
      opportunity.baseToken,
      opportunity.candidateToken,
    ];
  }

  if (
    !Number.isFinite(
      amountInBase
    ) ||
    amountInBase <= 0
  ) {
    throw new Error(
      "Calculated BNB input amount is invalid."
    );
  }

  const amounts =
    await publicClient.readContract({
      address:
        PANCAKE_V2_ROUTER,

      abi:
        PANCAKE_V2_ROUTER_ABI,

      functionName:
        "getAmountsOut",

      args: [
        amountInRaw,
        [...path],
      ],
    });

  const expectedTokenAmountRaw =
    amounts[
      amounts.length -
      1
    ];

  if (
    expectedTokenAmountRaw ===
      undefined ||
    expectedTokenAmountRaw <= 0n
  ) {
    throw new Error(
      "PancakeSwap returned no usable token output."
    );
  }

  const expectedTokenAmount =
    Number(
      formatUnits(
        expectedTokenAmountRaw,
        candidateTokenDecimals
      )
    );

  const slippagePercent =
    clampPercent(
      params.slippagePercent
    );

  const minimumTokenAmountRaw =
    (
      expectedTokenAmountRaw *
      BigInt(
        Math.floor(
          (
            100 -
            slippagePercent
          ) *
          100
        )
      )
    ) /
    10_000n;

  const minimumTokenAmount =
    Number(
      formatUnits(
        minimumTokenAmountRaw,
        candidateTokenDecimals
      )
    );

  const spotTokenAmount =
    params.investmentUsd /
    tokenPriceUsd;

  const estimatedPriceImpactPercent =
    spotTokenAmount <= 0
      ? 0
      : Math.max(
          (
            1 -
            expectedTokenAmount /
            spotTokenAmount
          ) *
          100,
          0
        );

  return {
    routerAddress:
      PANCAKE_V2_ROUTER,

    path,

    inputTokenDecimals,
    candidateTokenDecimals,

    amountInBase,
    amountInRaw,

    expectedTokenAmount,
    expectedTokenAmountRaw,

    minimumTokenAmount,
    minimumTokenAmountRaw,

    slippagePercent,

    spotTokenAmount,
    estimatedPriceImpactPercent,

    inputAssetPriceUsd,
    investmentUsd:
      params.investmentUsd,

    quotedAt:
      Date.now(),

    quotedBlock:
      await publicClient.getBlockNumber(),
  };
}
