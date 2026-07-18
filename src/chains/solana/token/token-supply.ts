import {
  PublicKey,
} from "@solana/web3.js";

import {
  getSolanaConnection,
} from "../client.js";

export interface SolanaTokenSupply {
  mintAddress: string;
  decimals: number;
  rawAmount: string;
  uiAmount: number | null;
  uiAmountString: string | undefined;
}

export async function readSolanaTokenSupply(
  mintAddress: string
): Promise<SolanaTokenSupply> {
  const connection =
    getSolanaConnection();

  const mint =
    new PublicKey(
      mintAddress
    );

  const response =
    await connection.getTokenSupply(
      mint,
      "confirmed"
    );

  return {
    mintAddress,
    decimals:
      response.value.decimals,

    rawAmount:
      response.value.amount,

    uiAmount:
      response.value.uiAmount,

    uiAmountString:
      response.value.uiAmountString,
  };
}
