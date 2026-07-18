import {
  encodeFunctionData,
} from "viem";

import {
  PANCAKE_V2_ROUTER,
  PANCAKE_V2_ROUTER_ABI,
} from "../../pancakeswap/router-abi.js";

import type {
  Address,
  OpportunityReport,
} from "../../types.js";

import type {
  ShadowBuyQuote,
} from "../../pancakeswap/quote-service.js";

import type {
  ContractTransactionPlan,
} from "./types.js";

const DEFAULT_DEADLINE_SECONDS =
  60;

export function buildBuyTransactionPlan(params: {
  opportunity: OpportunityReport;
  quote: ShadowBuyQuote;

  recipient: Address | null;

  deadlineSeconds?: number;
}): ContractTransactionPlan {
  const deadline =
    BigInt(
      Math.floor(
        Date.now() / 1_000
      ) +
      (
        params.deadlineSeconds ??
        DEFAULT_DEADLINE_SECONDS
      )
    );

  /*
   * Every buy is now funded with native BNB.
   *
   * TOKEN/WBNB:
   * [WBNB, TOKEN]
   *
   * TOKEN/USDT:
   * [WBNB, USDT, TOKEN]
   */
  const args = [
    params.quote.minimumTokenAmountRaw,
    [...params.quote.path],
    params.recipient ??
      "0x0000000000000000000000000000000000000001",
    deadline,
  ] as const;

  const data =
    encodeFunctionData({
      abi:
        PANCAKE_V2_ROUTER_ABI,

      functionName:
        "swapExactETHForTokensSupportingFeeOnTransferTokens",

      args,
    });

  return {
    kind:
      "buy",

    to:
      PANCAKE_V2_ROUTER,

    from:
      params.recipient,

    functionName:
      "swapExactETHForTokensSupportingFeeOnTransferTokens",

    args,
    data,

    value:
      params.quote.amountInRaw,

    deadline,

    tokenAddress:
      params.opportunity.candidateToken,

    baseTokenAddress:
      params.opportunity.baseToken,

    baseSymbol:
      params.opportunity.baseSymbol,

    amountInRaw:
      params.quote.amountInRaw,

    minimumAmountOutRaw:
      params.quote.minimumTokenAmountRaw,

    slippagePercent:
      params.quote.slippagePercent,

    createdAt:
      Date.now(),
  };
}
