export function calculateEstimatedFdvUsd(params: {
  tokenPriceUsd: number;
  totalSupply: number;
}): number | null {
  if (
    !Number.isFinite(params.tokenPriceUsd) ||
    !Number.isFinite(params.totalSupply) ||
    params.tokenPriceUsd <= 0 ||
    params.totalSupply <= 0
  ) {
    return null;
  }

  return (
    params.tokenPriceUsd *
    params.totalSupply
  );
}