import type {
  SupportedChain,
} from "../types.js";

const DEFAULT_CHAINS:
  SupportedChain[] = [
    "bsc",
  ];

export function getEnabledChains():
  SupportedChain[] {
  const raw =
    process.env.ENABLED_CHAINS;

  if (!raw) {
    return [
      ...DEFAULT_CHAINS,
    ];
  }

  const enabledChains =
    raw
      .split(",")
      .map(
        (chain) =>
          chain
            .trim()
            .toLowerCase()
      )
      .filter(
        (
          chain
        ): chain is SupportedChain =>
          chain === "bsc" ||
          chain === "solana"
      );

  return [
    ...new Set(
      enabledChains
    ),
  ];
}

export function isChainEnabled(
  chain: SupportedChain
): boolean {
  return getEnabledChains().includes(
    chain
  );
}
