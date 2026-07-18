import type {
  SolanaLaunchEvent,
} from "./types.js";

import type {
  RaydiumLaunchLabActivity,
} from "./raydium/launchlab-listener.js";

import type {
  SolanaTokenBalanceAccount,
} from "./transaction-parser.js";

import {
  parseSolanaLaunchTransaction,
} from "./transaction-parser.js";

const WRAPPED_SOL_MINT =
  "So11111111111111111111111111111111111111112";

const processedSignatures =
  new Set<string>();

const MAX_PROCESSED_SIGNATURES =
  10_000;

function rememberSignature(
  signature: string
): void {
  processedSignatures.add(
    signature
  );

  if (
    processedSignatures.size <=
    MAX_PROCESSED_SIGNATURES
  ) {
    return;
  }

  const oldestSignature =
    processedSignatures
      .values()
      .next()
      .value;

  if (
    typeof oldestSignature ===
    "string"
  ) {
    processedSignatures.delete(
      oldestSignature
    );
  }
}

function rawAmountAsBigInt(
  account: SolanaTokenBalanceAccount
): bigint {
  try {
    return BigInt(
      account.rawAmount
    );
  } catch {
    return 0n;
  }
}

function selectLargestAccount(
  accounts: SolanaTokenBalanceAccount[],
  mintAddress: string
): SolanaTokenBalanceAccount | null {
  return (
    accounts
      .filter(
        (account) =>
          account.mintAddress ===
          mintAddress
      )
      .sort(
        (left, right) => {
          const leftAmount =
            rawAmountAsBigInt(
              left
            );

          const rightAmount =
            rawAmountAsBigInt(
              right
            );

          return leftAmount ===
            rightAmount
            ? 0
            : leftAmount >
                rightAmount
              ? -1
              : 1;
        }
      )[0] ??
    null
  );
}

function findQuoteMint(
  accounts: SolanaTokenBalanceAccount[],
  baseMintAddress: string
): string | null {
  const quoteMints =
    [
      ...new Set(
        accounts
          .map(
            (account) =>
              account.mintAddress
          )
          .filter(
            (mintAddress) =>
              mintAddress !==
              baseMintAddress
          )
      ),
    ];

  if (
    quoteMints.includes(
      WRAPPED_SOL_MINT
    )
  ) {
    return WRAPPED_SOL_MINT;
  }

  return (
    quoteMints[0] ??
    null
  );
}

export async function detectRaydiumLaunch(
  activity: RaydiumLaunchLabActivity
): Promise<
  SolanaLaunchEvent[]
> {
  if (
    processedSignatures.has(
      activity.signature
    )
  ) {
    return [];
  }

  rememberSignature(
    activity.signature
  );

  const parsed =
    await parseSolanaLaunchTransaction(
      activity.signature
    );

  if (!parsed) {
    return [];
  }

  return parsed.candidateMintAddresses
    .filter(
      (mintAddress) =>
        mintAddress !==
        WRAPPED_SOL_MINT
    )
    .map(
      (
        mintAddress
      ): SolanaLaunchEvent => {
        const baseVault =
          selectLargestAccount(
            parsed.tokenBalanceAccounts,
            mintAddress
          );

        const quoteMintAddress =
          findQuoteMint(
            parsed.tokenBalanceAccounts,
            mintAddress
          );

        const quoteVault =
          quoteMintAddress
            ? selectLargestAccount(
                parsed.tokenBalanceAccounts,
                quoteMintAddress
              )
            : null;

        return {
          mintAddress,

          signature:
            activity.signature,

          slot:
            parsed.slot,

          detectedAt:
            activity.detectedAt,

          source:
            "raydium",

          baseVaultAddress:
            baseVault
              ?.accountAddress,

          quoteVaultAddress:
            quoteVault
              ?.accountAddress,

          quoteMintAddress:
            quoteMintAddress ??
            undefined,
        };
      }
    );
}
