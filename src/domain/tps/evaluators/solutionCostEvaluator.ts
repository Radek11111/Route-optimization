import { Constraints } from "@/domain/types/Constraints";
import { Point } from "@/domain/types/Point";
import { routeCostEvaluator } from "./routeCostEvaluator";
import { createEmptyBreakdown } from "../factories/createEmptyBreakdown";
import { CostResult } from "@/domain/types/CostResult";

export function solutionCostEvaluator(
  routes: number[][],
  matrix: number[][],
  points: Point[],
  constraints: Constraints,
  depotIndex: number = 0,
): CostResult {
  let totalCost = 0;
  let feasible = true;
  let violationMinutes = 0;
  let durationMinutes = 0;

  const breakdown = createEmptyBreakdown();

  for (const route of routes) {
    const result = routeCostEvaluator(
      route,
      matrix,
      points,
      constraints,
      depotIndex,
    );
    totalCost += result.totalCost;
    violationMinutes += result.violationMinutes;
    durationMinutes = Math.max(durationMinutes, result.durationMinutes);

    breakdown.travelTime += result.breakdown.travelTime;
    breakdown.serviceTime += result.breakdown.serviceTime;
    breakdown.waitingTime += result.breakdown.waitingTime;
    breakdown.breakTime += result.breakdown.breakTime;
    breakdown.restTime += result.breakdown.restTime;

    breakdown.workTimePenalty += result.breakdown.workTimePenalty;
    breakdown.shiftEndPenalty += result.breakdown.shiftEndPenalty;
    breakdown.timeWindowPenalty += result.breakdown.timeWindowPenalty;
    breakdown.returnToDepotPenalty += result.breakdown.returnToDepotPenalty;
    breakdown.priorityPenalty += result.breakdown.priorityPenalty;
    breakdown.drivingRulesPenalty += result.breakdown.drivingRulesPenalty;

    if (!result.feasible) {
      feasible = false;
    }
  }

  return { totalCost, feasible, violationMinutes, durationMinutes, breakdown };
}
