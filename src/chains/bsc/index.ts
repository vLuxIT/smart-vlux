import {
  startPairCreatedListener,
  type PairCreatedEvent,
} from "../../listeners/pair-created-listener.js";

export interface StartBscParams {
  onPairCreated?: (
    event: PairCreatedEvent
  ) => Promise<void> | void;
}

export function startBsc(
  params: StartBscParams
): () => void {
  console.log("🟡 Starting BSC...");

  return startPairCreatedListener({
    onPairCreated: params.onPairCreated,
  });
}