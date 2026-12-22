import { Constraints } from "@/domain/types/Constraints";
import { Point } from "@/domain/types/Point";
import { Solution } from "@/domain/types/Solution";

type RouteCost = {
  totalCost: number;
  violationMinutes: number;
  durationMinutes: number;
};

type Goal = Pick<Constraints, "minimizeDuration">;

export type SolutionScore = {
  totalCost: number;
  violationMinutes: number;
  /** Set only when the goal is to finish as early as possible. */
  longestRouteMinutes?: number;
  unassignedCount?: number;
  unassignedPriority?: number;
};

// Costs reach about 1e6, where rounding errors of a few additions are near 1e-9.
const EPSILON = 1e-6;

/**
 * Strict lexicographic comparison: violations, number of unassigned points,
 * their total priority, longest route (if minimized), cost. Equal scores are never an improvement.
 */
export function isBetterSolution(
  candidate: SolutionScore,
  currentBest: SolutionScore,
): boolean {
  const difference =
    compare(candidate.violationMinutes, currentBest.violationMinutes) ||
    compare(candidate.unassignedCount, currentBest.unassignedCount) ||
    compare(candidate.unassignedPriority, currentBest.unassignedPriority) ||
    compare(candidate.longestRouteMinutes, currentBest.longestRouteMinutes) ||
    compare(candidate.totalCost, currentBest.totalCost);

  return difference < 0;
}

function compare(a = 0, b = 0): number {
  return Math.abs(a - b) <= EPSILON ? 0 : a - b;
}

/** Score of all routes, optionally with some of them replaced by a candidate. */
export function scoreRoutes(
  routes: RouteCost[],
  goal: Goal,
  replacements: { [routeIndex: number]: RouteCost } = {},
): SolutionScore {
  let totalCost = 0;
  let violationMinutes = 0;
  let longestRouteMinutes = 0;

  for (let i = 0; i < routes.length; i++) {
    const route = replacements[i] ?? routes[i];
    totalCost += route.totalCost;
    violationMinutes += route.violationMinutes;

    if (goal.minimizeDuration && route.durationMinutes > longestRouteMinutes) {
      longestRouteMinutes = route.durationMinutes;
    }
  }

  return { totalCost, violationMinutes, longestRouteMinutes };
}

export function scoreSolution(
  solution: Solution,
  points: Point[],
  goal: Goal = {},
): SolutionScore {
  return {
    totalCost: solution.totalCost,
    violationMinutes: solution.violationMinutes,
    unassignedCount: solution.unassigned.length,
    unassignedPriority: solution.unassigned.reduce(
      (sum, index) => sum + (points[index].priority ?? 1),
      0,
    ),
    longestRouteMinutes: goal.minimizeDuration
      ? solution.durationMinutes
      : undefined,
  };
}
