import type {
  OpportunityRecommendation,
  OpportunityScore,
} from "../types.js";

export function recommendOpportunity(
  score: OpportunityScore
): OpportunityRecommendation {
  if (!score.criticalChecksPassed) {
    return "IGNORE";
  }

  if (score.percent >= 70) {
    return "PAPER_BUY";
  }

  if (score.percent >= 55) {
    return "WATCH";
  }

  return "IGNORE";
}