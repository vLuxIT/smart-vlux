import {
  PublicKey,
} from "@solana/web3.js";

import {
  getSolanaConnection,
} from "../client.js";

import type {
  SolanaLaunchEvent,
} from "../types.js";

const WRAPPED_SOL_MINT =
  "So11111111111111111111111111111111111111112";

const USDC_MINT =
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

const USDT_MINT =
  "Es9vMFrzaCERmJfrF4H2FYD7w4QxK2C6hVwJxKZ2Z2h";

export interface SolanaTokenLiquidity {
  poolAddress: string | null;
  baseVaultAddress: string | null;
  quoteVaultAddress: string | null;
  quoteMintAddress: string | null;
  baseReserve: number | null;
  quoteReserve: number | null;
  quoteSymbol: string | null;
  quotePriceUsd: number | null;
  liquidityUsd: number | null;
}

function readConfiguredSolPrice():
  number | null {
  const raw =
    process.env.SOL_PRICE_USD;

  if (!raw) {
    return null;
  }

  const value =
    Number(raw);

  return (
    Number.isFinite(
      value
    ) &&
    value > 0
  )
    ? value
    : null;
}

function resolveQuote(
  quoteMintAddress: string
): {
  symbol: string | null;
  priceUsd: number | null;
} {
  if (
    quoteMintAddress ===
      USDC_MINT ||
    quoteMintAddress ===
      USDT_MINT
  ) {
    return {
      symbol:
        quoteMintAddress ===
          USDC_MINT
          ? "USDC"
          : "USDT",

      priceUsd:
        1,
    };
  }

  if (
    quoteMintAddress ===
    WRAPPED_SOL_MINT
  ) {
    return {
      symbol:
        "WSOL",

      priceUsd:
        readConfiguredSolPrice(),
    };
  }

  return {
    symbol:
      null,

    priceUsd:
      null,
  };
}

export async function readSolanaTokenLiquidity(
  launch: SolanaLaunchEvent
): Promise<SolanaTokenLiquidity> {
  const {
    baseVaultAddress,
    quoteVaultAddress,
    quoteMintAddress,
  } = launch;

  if (
    !baseVaultAddress ||
    !quoteVaultAddress ||
    !quoteMintAddress
  ) {
    return {
      poolAddress:
        null,

      baseVaultAddress:
        baseVaultAddress ??
        null,

      quoteVaultAddress:
        quoteVaultAddress ??
        null,

      quoteMintAddress:
        quoteMintAddress ??
        null,

      baseReserve:
        null,

      quoteReserve:
        null,

      quoteSymbol:
        null,

      quotePriceUsd:
        null,

      liquidityUsd:
        null,
    };
  }

  const connection =
    getSolanaConnection();

  const [
    baseBalance,
    quoteBalance,
  ] =
    await Promise.all([
      connection.getTokenAccountBalance(
        new PublicKey(
          baseVaultAddress
        ),
        "confirmed"
      ),

      connection.getTokenAccountBalance(
        new PublicKey(
          quoteVaultAddress
        ),
        "confirmed"
      ),
    ]);

  const baseReserve =
    baseBalance.value.uiAmount;

  const quoteReserve =
    quoteBalance.value.uiAmount;

  const quote =
    resolveQuote(
      quoteMintAddress
    );

  const liquidityUsd =
    quoteReserve !== null &&
    quote.priceUsd !== null
      ? quoteReserve *
        quote.priceUsd *
        2
      : null;

  return {
    /*
     * LaunchLab is a bonding curve before graduation, so there may not
     * yet be a normal AMM pool address. The vault pair is the usable
     * live-liquidity source during this phase.
     */
    poolAddress:
      null,

    baseVaultAddress,
    quoteVaultAddress,
    quoteMintAddress,
    baseReserve,
    quoteReserve,

    quoteSymbol:
      quote.symbol,

    quotePriceUsd:
      quote.priceUsd,

    liquidityUsd,
  };
}
