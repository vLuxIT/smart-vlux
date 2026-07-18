import {
  getSolanaConnection,
} from "./client.js";

export interface SolanaWebsocket {
  stop(): void;
}

export function startSolanaWebsocket():
  SolanaWebsocket {

  const connection =
    getSolanaConnection();

  const subscriptionId =
    connection.onSlotChange(
      (slotInfo) => {
        console.log(
          `🟣 Solana slot ${slotInfo.slot}`
        );
      }
    );

  console.log(
    "🟣 Solana websocket connected."
  );

  return {
    stop() {
      void connection.removeSlotChangeListener(
        subscriptionId
      );

      console.log(
        "🟣 Solana websocket disconnected."
      );
    },
  };
}