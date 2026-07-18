import type {
  ParsedInstruction,
  ParsedTransactionWithMeta,
  PartiallyDecodedInstruction,
} from "@solana/web3.js";

import {
  getSolanaConnection,
} from "./client.js";

export interface SolanaTokenBalanceAccount {
  accountAddress: string;
  mintAddress: string;
  ownerAddress: string | null;
  decimals: number;
  rawAmount: string;
  uiAmount: number | null;
}

export interface ParsedSolanaLaunchTransaction {
  signature: string;
  slot: number;
  blockTime: number | null;
  candidateMintAddresses: string[];
  tokenBalanceAccounts: SolanaTokenBalanceAccount[];
  feePayer: string | null;
  transaction: ParsedTransactionWithMeta;
}

function isParsedInstruction(
  instruction:
    | ParsedInstruction
    | PartiallyDecodedInstruction
): instruction is ParsedInstruction {
  return "parsed" in instruction;
}

function collectInitializedMints(
  transaction: ParsedTransactionWithMeta
): Set<string> {
  const mints =
    new Set<string>();

  for (
    const instruction of
    transaction.transaction.message.instructions
  ) {
    if (
      !isParsedInstruction(
        instruction
      )
    ) {
      continue;
    }

    const parsed =
      instruction.parsed;

    if (
      typeof parsed !== "object" ||
      parsed === null
    ) {
      continue;
    }

    const type =
      "type" in parsed &&
      typeof parsed.type === "string"
        ? parsed.type
        : null;

    if (
      type !== "initializeMint" &&
      type !== "initializeMint2"
    ) {
      continue;
    }

    const info =
      "info" in parsed &&
      typeof parsed.info === "object" &&
      parsed.info !== null
        ? parsed.info
        : null;

    if (
      info &&
      "mint" in info &&
      typeof info.mint === "string"
    ) {
      mints.add(
        info.mint
      );
    }
  }

  return mints;
}

function collectNewTokenBalanceMints(
  transaction: ParsedTransactionWithMeta
): Set<string> {
  const before =
    new Set(
      (
        transaction.meta
          ?.preTokenBalances ??
        []
      ).map(
        (balance) =>
          balance.mint
      )
    );

  const after =
    transaction.meta
      ?.postTokenBalances ??
    [];

  return new Set(
    after
      .map(
        (balance) =>
          balance.mint
      )
      .filter(
        (mint) =>
          !before.has(
            mint
          )
      )
  );
}

function collectTokenBalanceAccounts(
  transaction: ParsedTransactionWithMeta
): SolanaTokenBalanceAccount[] {
  const accountKeys =
    transaction.transaction.message.accountKeys;

  return (
    transaction.meta
      ?.postTokenBalances ??
    []
  )
    .map(
      (
        balance
      ): SolanaTokenBalanceAccount | null => {
        const account =
          accountKeys[
            balance.accountIndex
          ];

        if (!account) {
          return null;
        }

        return {
          accountAddress:
            account.pubkey.toBase58(),

          mintAddress:
            balance.mint,

          ownerAddress:
            balance.owner ??
            null,

          decimals:
            balance.uiTokenAmount.decimals,

          rawAmount:
            balance.uiTokenAmount.amount,

          uiAmount:
            balance.uiTokenAmount.uiAmount,
        };
      }
    )
    .filter(
      (
        value
      ): value is SolanaTokenBalanceAccount =>
        value !== null
    );
}

function getFeePayer(
  transaction: ParsedTransactionWithMeta
): string | null {
  const firstAccount =
    transaction.transaction.message.accountKeys[0];

  return firstAccount
    ? firstAccount.pubkey.toBase58()
    : null;
}

export async function parseSolanaLaunchTransaction(
  signature: string
): Promise<
  ParsedSolanaLaunchTransaction | null
> {
  const connection =
    getSolanaConnection();

  const transaction =
    await connection.getParsedTransaction(
      signature,
      {
        commitment:
          "confirmed",

        maxSupportedTransactionVersion:
          0,
      }
    );

  if (
    !transaction ||
    transaction.meta?.err
  ) {
    return null;
  }

  const candidateMints =
    new Set<string>([
      ...collectInitializedMints(
        transaction
      ),

      ...collectNewTokenBalanceMints(
        transaction
      ),
    ]);

  return {
    signature,

    slot:
      transaction.slot,

    blockTime:
      transaction.blockTime ??
      null,

    candidateMintAddresses:
      [
        ...candidateMints,
      ],

    tokenBalanceAccounts:
      collectTokenBalanceAccounts(
        transaction
      ),

    feePayer:
      getFeePayer(
        transaction
      ),

    transaction,
  };
}
