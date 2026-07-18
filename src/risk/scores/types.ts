export interface ScoreComponent {
  name: string;

  score: number;
  maxScore: number;

  status:
    | "passed"
    | "warning"
    | "failed"
    | "pending";

  reason: string;
}