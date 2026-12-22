import { CostBreakdown } from "./CostBreakdown";

export interface CostResult {
  totalCost: number;
  breakdown: CostBreakdown;
  feasible: boolean;
  violationMinutes: number;
  /** From the start until the end of the (longest) route, rests included. */
  durationMinutes: number;
}