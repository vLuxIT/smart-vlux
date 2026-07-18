import {
  PublicKey,
} from "@solana/web3.js";

import {
  getSolanaConnection,
} from "../client.js";

export interface SolanaTokenMetadata {
  mintAddress: string;
  name: string | null;
  symbol: string | null;
  decimals: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  tokenProgram: string | null;
}

/**
 * Reads metadata available directly from the mint account.
 *
 * Standard SPL mint accounts do not contain a token name or symbol.
 * Those fields remain null until the Metaplex/Token-2022 metadata
 * decoder is added in a later milestone.
 */
export async function readSolanaTokenMetadata(
  mintAddress: string
): Promise<SolanaTokenMetadata> {
  const connection =
    getSolanaConnection();

  const mint =
    new PublicKey(
      mintAddress
    );

  const account =
    await connection.getParsedAccountInfo(
      mint,
      "confirmed"
    );

  if (!account.value) {
    throw new Error(
      `Solana mint account not found: ${mintAddress}`
    );
  }

  const data =
    account.value.data;

  let decimals:
    number | null = null;

  let mintAuthority:
    string | null = null;

  let freezeAuthority:
    string | null = null;

  if (
    typeof data === "object" &&
    "parsed" in data
  ) {
    const parsed =
      data.parsed;

    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "info" in parsed &&
      typeof parsed.info === "object" &&
      parsed.info !== null
    ) {
      const info =
        parsed.info as Record<
          string,
          unknown
        >;

      decimals =
        typeof info.decimals ===
        "number"
          ? info.decimals
          : null;

      mintAuthority =
        typeof info.mintAuthority ===
        "string"
          ? info.mintAuthority
          : null;

      freezeAuthority =
        typeof info.freezeAuthority ===
        "string"
          ? info.freezeAuthority
          : null;
    }
  }

  return {
    mintAddress,
    name:
      null,

    symbol:
      null,

    decimals,

    mintAuthority,

    freezeAuthority,

    tokenProgram:
      account.value.owner.toBase58(),
  };
}
