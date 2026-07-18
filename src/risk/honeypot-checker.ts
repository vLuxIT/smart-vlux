import type { Address } from "../types.js";

const HONEYPOT_API_URL =
  "https://api.honeypot.is/v2/IsHoneypot";

const REQUEST_TIMEOUT_MS = 20_000;

interface HoneypotApiResponse {
  simulationSuccess?: boolean;
  simulationError?: string;

  honeypotResult?: {
    isHoneypot?: boolean;
    honeypotReason?: string;
  };

  simulationResult?: {
    buyTax?: number;
    sellTax?: number;
    transferTax?: number;

    buyGas?: string;
    sellGas?: string;
  };

  summary?: {
    risk?: string;
    riskLevel?: number;
  };

  flags?: unknown[];
}

export interface TradeSafetyCheck {
  checked: boolean;

  simulationSuccess: boolean;
  canSell: boolean;
  isHoneypot: boolean | null;

  buyTaxPercent: number | null;
  sellTaxPercent: number | null;
  transferTaxPercent: number | null;

  buyGas: string | null;
  sellGas: string | null;

  risk: string | null;
  riskLevel: number | null;

  failureReason: string | null;
}

function safePercent(
  value: unknown
): number | null {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return null;
  }

  return value;
}

export async function checkTradeSafety(params: {
  tokenAddress: Address;
  pairAddress: Address;
  chainId?: number;
}): Promise<TradeSafetyCheck> {
  const controller =
    new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    REQUEST_TIMEOUT_MS
  );

  try {
    const url = new URL(
      HONEYPOT_API_URL
    );

    url.searchParams.set(
      "address",
      params.tokenAddress
    );

    url.searchParams.set(
      "chainID",
      String(params.chainId ?? 56)
    );

    url.searchParams.set(
      "pair",
      params.pairAddress
    );

    const response = await fetch(
      url.toString(),
      {
        method: "GET",
        headers: {
          accept: "application/json",
        },
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      return {
        checked: false,

        simulationSuccess: false,
        canSell: false,
        isHoneypot: null,

        buyTaxPercent: null,
        sellTaxPercent: null,
        transferTaxPercent: null,

        buyGas: null,
        sellGas: null,

        risk: null,
        riskLevel: null,

        failureReason:
          `Safety API returned HTTP ${response.status}.`,
      };
    }

    const data =
      (await response.json()) as HoneypotApiResponse;

    const simulationSuccess =
      data.simulationSuccess === true;

    const isHoneypot =
      typeof data.honeypotResult?.isHoneypot ===
      "boolean"
        ? data.honeypotResult.isHoneypot
        : null;

    const buyTaxPercent =
      safePercent(
        data.simulationResult?.buyTax
      );

    const sellTaxPercent =
      safePercent(
        data.simulationResult?.sellTax
      );

    const transferTaxPercent =
      safePercent(
        data.simulationResult?.transferTax
      );

    const canSell =
      simulationSuccess &&
      isHoneypot === false &&
      sellTaxPercent !== null;

    const failureReason =
      data.simulationError ??
      data.honeypotResult?.honeypotReason ??
      (
        canSell
          ? null
          : "Buy/sell simulation did not confirm sellability."
      );

    return {
      checked: true,

      simulationSuccess,
      canSell,
      isHoneypot,

      buyTaxPercent,
      sellTaxPercent,
      transferTaxPercent,

      buyGas:
        data.simulationResult?.buyGas ??
        null,

      sellGas:
        data.simulationResult?.sellGas ??
        null,

      risk:
        data.summary?.risk ??
        null,

      riskLevel:
        typeof data.summary?.riskLevel ===
        "number"
          ? data.summary.riskLevel
          : null,

      failureReason,
    };
  } catch (error) {
    const reason =
      error instanceof Error
        ? error.name === "AbortError"
          ? "Safety check timed out."
          : error.message
        : "Unknown safety-check error.";

    return {
      checked: false,

      simulationSuccess: false,
      canSell: false,
      isHoneypot: null,

      buyTaxPercent: null,
      sellTaxPercent: null,
      transferTaxPercent: null,

      buyGas: null,
      sellGas: null,

      risk: null,
      riskLevel: null,

      failureReason: reason,
    };
  } finally {
    clearTimeout(timeout);
  }
}