import type { TokenMetadata } from "../../types.js";
import type { ScoreComponent } from "./types.js";

export function scoreMetadata(
  token: TokenMetadata
): ScoreComponent {
  if (token.metadataComplete) {
    return {
      name: "Metadata",
      score: 5,
      maxScore: 5,
      status: "passed",
      reason:
        "Name, symbol, decimals and total supply were read successfully.",
    };
  }

  return {
    name: "Metadata",
    score: 1,
    maxScore: 5,
    status: "warning",
    reason:
      "One or more token metadata fields could not be read.",
  };
}