import {
  getSolanaConnection,
} from "./client.js";

export interface SolanaWebsocket {
  stop(): void;
}

const HEARTBEAT_INTERVAL_MS =
  Number(
    process.env.SOLANA_WS_HEARTBEAT_MS ??
      60_000
  );

const ENABLE_HEARTBEAT =
  (
    process.env.SOLANA_WS_HEARTBEAT ??
    "true"
  ).toLowerCase() !== "false";

export function startSolanaWebsocket():
  SolanaWebsocket {

  const connection =
    getSolanaConnection();

  let lastHeartbeatAt = 0;

  const subscriptionId =
    connection.onSlotChange(
      (slotInfo) => {
        if (!ENABLE_HEARTBEAT) {
          return;
        }

        const now = Date.now();

        if (
          now - lastHeartbeatAt <
          HEARTBEAT_INTERVAL_MS
        ) {
          return;
        }

        lastHeartbeatAt = now;

        console.log(
          `🟣 Solana websocket active — slot ${slotInfo.slot}`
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
