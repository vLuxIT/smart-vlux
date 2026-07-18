export interface CalculateSolanaValuationParams {
  baseReserve: number | null;
  quoteReserve: number | null;
  quotePriceUsd: number | null;
  totalSupply: number | null;
}

export interface SolanaTokenValuation {
  tokenPriceUsd: number | null;
  estimatedFdvUsd: number | null;
}

function isPositiveFinite(
  value: number | null
): value is number {
  return (
    value !== null &&
    Number.isFinite(
      value
    ) &&
    value > 0
  );
}

export function calculateSolanaTokenValuation(
  params: CalculateSolanaValuationParams
): SolanaTokenValuation {
  const {
    baseReserve,
    quoteReserve,
    quotePriceUsd,
    totalSupply,
  } = params;

  if (
    !isPositiveFinite(
      baseReserve
    ) ||
    !isPositiveFinite(
      quoteReserve
    ) ||
    !isPositiveFinite(
      quotePriceUsd
    )
  ) {
    return {
      tokenPriceUsd:
        null,

      estimatedFdvUsd:
        null,
    };
  }

  const tokenPriceUsd =
    (
      quoteReserve /
      baseReserve
    ) *
    quotePriceUsd;

  const estimatedFdvUsd =
    isPositiveFinite(
      totalSupply
    )
      ? tokenPriceUsd *
        totalSupply
      : null;

  return {
    tokenPriceUsd,
    estimatedFdvUsd,
  };
}
