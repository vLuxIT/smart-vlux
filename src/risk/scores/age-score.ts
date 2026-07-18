import type { ScoreComponent } from "./types.js";

export function scoreAge(
  ageInBlocks: bigint
): ScoreComponent {
  if (ageInBlocks <= 5n) {
    return {
      name: "Age",
      score: 10,
      maxScore: 10,
      status: "passed",
      reason: `Opportunity was analyzed after ${ageInBlocks.toString()} block(s).`,
    };
  }

  if (ageInBlocks <= 20n) {
    return {
      name: "Age",
      score: 8,
      maxScore: 10,
      status: "passed",
      reason: `Opportunity was analyzed after ${ageInBlocks.toString()} blocks.`,
    };
  }

  if (ageInBlocks <= 50n) {
    return {
      name: "Age",
      score: 5,
      maxScore: 10,
      status: "warning",
      reason: `Opportunity was analyzed after ${ageInBlocks.toString()} blocks.`,
    };
  }

  return {
    name: "Age",
    score: 2,
    maxScore: 10,
    status: "warning",
    reason: `Opportunity was already ${ageInBlocks.toString()} blocks old when analyzed.`,
  };
}