import {
  randomUUID,
} from "node:crypto";

import type {
  SolanaLaunchEvent,
} from "./types.js";

import {
  readSolanaTokenMetadata,
} from "./token/token-metadata.js";

import {
  readSolanaTokenSupply,
} from "./token/token-supply.js";

import {
  readSolanaTokenLiquidity,
} from "./token/token-liquidity.js";

import {
  calculateSolanaTokenValuation,
} from "./token/token-price.js";

import {
  formatSolanaLaunchVerification,
  verifyRaydiumLaunchLab,
} from "./risk/launch-verification/raydium-launchlab-verifier.js";

import type {
  SolanaLaunchVerification,
} from "./risk/launch-verification/types.js";

export interface SolanaOpportunityCandidate {
  chain: "solana";
  id: string;
  detectedAt: number;
  mintAddress: string;
  signature: string;
  slot: number;
  source:
    SolanaLaunchEvent["source"];

  token: {
    name: string | null;
    symbol: string | null;
    decimals: number;
    totalSupply: number | null;
    rawSupply: string;
    mintAuthority: string | null;
    freezeAuthority: string | null;
    tokenProgram: string | null;
  };

  liquidity: {
    poolAddress: string | null;
    baseVaultAddress: string | null;
    quoteVaultAddress: string | null;
    quoteMintAddress: string | null;
    baseReserve: number | null;
    quoteReserve: number | null;
    quoteSymbol: string | null;
    liquidityUsd: number | null;
  };

  valuation: {
    tokenPriceUsd: number | null;
    estimatedFdvUsd: number | null;
  };

  launchVerification:
    SolanaLaunchVerification;

  readyForScoring: boolean;
}

export async function analyzeSolanaOpportunity(
  launch: SolanaLaunchEvent
): Promise<SolanaOpportunityCandidate | null> {
  const [
    metadata,
    supply,
    liquidity,
  ] =
    await Promise.all([
      readSolanaTokenMetadata(
        launch.mintAddress
      ),

      readSolanaTokenSupply(
        launch.mintAddress
      ),

      readSolanaTokenLiquidity(
        launch
      ),
    ]);

  const launchVerification =
    await verifyRaydiumLaunchLab({
      launch,

      baseReserve:
        liquidity.baseReserve,

      quoteReserve:
        liquidity.quoteReserve,
    });

  console.log("");
  console.log(
    formatSolanaLaunchVerification(
      launchVerification
    )
  );
  console.log("");

  if (
    !launchVerification.verified
  ) {
    console.log(
      `Solana launch skipped: ${launch.mintAddress}`
    );

    return null;
  }

  const totalSupply =
    supply.uiAmount;

  const valuation =
    calculateSolanaTokenValuation({
      baseReserve:
        liquidity.baseReserve,

      quoteReserve:
        liquidity.quoteReserve,

      quotePriceUsd:
        liquidity.quotePriceUsd,

      totalSupply,
    });

  const readyForScoring =
    launchVerification.verified &&
    liquidity.baseReserve !==
      null &&
    liquidity.baseReserve >
      0 &&
    liquidity.quoteReserve !==
      null &&
    liquidity.quoteReserve >
      0 &&
    valuation.tokenPriceUsd !==
      null;

  return {
    chain:
      "solana",

    id:
      randomUUID(),

    detectedAt:
      launch.detectedAt,

    mintAddress:
      launch.mintAddress,

    signature:
      launch.signature,

    slot:
      launch.slot,

    source:
      launch.source,

    token: {
      name:
        metadata.name,

      symbol:
        metadata.symbol,

      decimals:
        supply.decimals,

      totalSupply,

      rawSupply:
        supply.rawAmount,

      mintAuthority:
        metadata.mintAuthority,

      freezeAuthority:
        metadata.freezeAuthority,

      tokenProgram:
        metadata.tokenProgram,
    },

    liquidity: {
      poolAddress:
        liquidity.poolAddress,

      baseVaultAddress:
        liquidity.baseVaultAddress,

      quoteVaultAddress:
        liquidity.quoteVaultAddress,

      quoteMintAddress:
        liquidity.quoteMintAddress,

      baseReserve:
        liquidity.baseReserve,

      quoteReserve:
        liquidity.quoteReserve,

      quoteSymbol:
        liquidity.quoteSymbol,

      liquidityUsd:
        liquidity.liquidityUsd,
    },

    valuation,
    launchVerification,
    readyForScoring,
  };
}
