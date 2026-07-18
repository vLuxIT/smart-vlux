import type {
  OpportunityReport,
  PaperPosition,
} from "../types.js";

import type {
  StrategyConfig,
} from "../strategies/types.js";

export interface OpenPositionParams {
  opportunity: OpportunityReport;
  strategy: StrategyConfig;
}

export interface TradeExecutor {
  mode:
    | "paper"
    | "shadow"
    | "live";

  openPosition(
    params: OpenPositionParams
  ): Promise<PaperPosition | null>;
}
