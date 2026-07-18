import {
  formatUnits,
  parseAbi,
} from "viem";

import { publicClient } from "../blockchain/client.js";

import type {
  Address,
  TokenMetadata,
} from "../types.js";

const TOKEN_ABI = parseAbi([
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
]);

async function safeRead<T>(
  action: () => Promise<T>,
  fallback: T
): Promise<T> {
  try {
    return await action();
  } catch {
    return fallback;
  }
}

export async function readTokenMetadata(
  tokenAddress: Address
): Promise<TokenMetadata> {
  const [name, symbol, decimals, totalSupplyRaw] =
    await Promise.all([
      safeRead(
        () =>
          publicClient.readContract({
            address: tokenAddress,
            abi: TOKEN_ABI,
            functionName: "name",
          }),
        "Unknown Token"
      ),

      safeRead(
        () =>
          publicClient.readContract({
            address: tokenAddress,
            abi: TOKEN_ABI,
            functionName: "symbol",
          }),
        "UNKNOWN"
      ),

      safeRead(
        () =>
          publicClient.readContract({
            address: tokenAddress,
            abi: TOKEN_ABI,
            functionName: "decimals",
          }),
        18
      ),

      safeRead(
        () =>
          publicClient.readContract({
            address: tokenAddress,
            abi: TOKEN_ABI,
            functionName: "totalSupply",
          }),
        0n
      ),
    ]);

  const safeDecimals = Number(decimals);

  const totalSupply = Number(
    formatUnits(totalSupplyRaw, safeDecimals)
  );

  return {
    address: tokenAddress,

    name,
    symbol,
    decimals: safeDecimals,

    totalSupplyRaw,
    totalSupply,

    metadataComplete:
      name !== "Unknown Token" &&
      symbol !== "UNKNOWN" &&
      totalSupplyRaw > 0n,
  };
}

export async function readTokenDecimals(
  tokenAddress: Address
): Promise<number> {
  return Number(
    await safeRead(
      () =>
        publicClient.readContract({
          address: tokenAddress,
          abi: TOKEN_ABI,
          functionName: "decimals",
        }),
      18
    )
  );
}