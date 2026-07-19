export type SolanaLaunchVerificationStatus =
  | "VERIFIED"
  | "UNKNOWN";

export type SolanaLaunchVerificationDecision =
  | "PASS"
  | "FAIL";

export type SolanaBondingCurveStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "UNKNOWN";

export interface SolanaLaunchVerification {
  status: SolanaLaunchVerificationStatus;
  decision: SolanaLaunchVerificationDecision;
  verified: boolean;

  source: "Raydium LaunchLab" | "Unknown";
  programAddress: string | null;
  bondingCurveStatus: SolanaBondingCurveStatus;

  signature: string;
  checkedAt: number;
  reason: string;
}
