import type {
  Address,
  BaseAssetSymbol,
} from "../types.js";

export const BASE_ASSETS: Record<
  BaseAssetSymbol,
  Address
> = {
  WBNB:
    "0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c",

  USDT:
    "0x55d398326f99059ff775485246999027b3197955",

  USDC:
    "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d",

  FDUSD:
    "0xc5f0f7b66764f6ec8c8dff7ba683102295e16409",
};

export interface IdentifiedPairAssets {
  candidateToken: Address;
  baseToken: Address;
  baseSymbol: BaseAssetSymbol;
}

export function identifyPairAssets(
  token0: Address,
  token1: Address
): IdentifiedPairAssets | null {
  const normalizedToken0 = token0.toLowerCase();
  const normalizedToken1 = token1.toLowerCase();

  for (const [symbol, address] of Object.entries(
    BASE_ASSETS
  ) as [BaseAssetSymbol, Address][]) {
    if (normalizedToken0 === address.toLowerCase()) {
      return {
        candidateToken: token1,
        baseToken: token0,
        baseSymbol: symbol,
      };
    }

    if (normalizedToken1 === address.toLowerCase()) {
      return {
        candidateToken: token0,
        baseToken: token1,
        baseSymbol: symbol,
      };
    }
  }

  return null;
}

export function isUsdStablecoin(
  symbol: BaseAssetSymbol
): boolean {
  return (
    symbol === "USDT" ||
    symbol === "USDC" ||
    symbol === "FDUSD"
  );
}