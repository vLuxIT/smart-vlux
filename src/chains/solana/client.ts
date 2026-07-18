import {
  Connection,
} from "@solana/web3.js";

import type {
  SolanaConnectionConfig,
} from "./types.js";

let connection:
  | Connection
  | null = null;

export function connectSolana(
  config: SolanaConnectionConfig
): Connection {
  if (connection) {
    return connection;
  }

  connection =
    new Connection(
      config.rpcUrl,
      {
        wsEndpoint:
          config.wsUrl,

        commitment:
          "confirmed",
      }
    );

  return connection;
}

export function getSolanaConnection():
  Connection {
  if (!connection) {
    throw new Error(
      "Solana connection has not been initialized."
    );
  }

  return connection;
}

export function disconnectSolana():
  void {
  connection = null;
}