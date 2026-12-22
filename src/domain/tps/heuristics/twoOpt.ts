import { Constraints } from "@/domain/types/Constraints";
import { Point } from "@/domain/types/Point";
import { routeCostEvaluator } from "../evaluators/routeCostEvaluator";
import { isBetterSolution, scoreRoutes } from "../utils/isBetterSolution";

type Input = {
  matrix: number[][];
  points: Point[];
  constraints: Constraints;
  depotIndex: number;
  /** Duration of the longest other route: shortening below it gains nothing. */
  longestOtherRouteMinutes?: number;
};

type TwoOptResult = {
  route: number[];
  improved: boolean;
};

export function twoOpt(route: number[], input: Input): TwoOptResult {
  validateRoute(route, input.points);

  let bestRoute = [...route];
  let bestCost = routeCostEvaluator(
    bestRoute,
    input.matrix,
    input.points,
    input.constraints,
    input.depotIndex,
  );

  const score = (cost: typeof bestCost) =>
    scoreRoutes([cost], input.constraints, {
      0: {
        ...cost,
        durationMinutes: Math.max(
          cost.durationMinutes,
          input.longestOtherRouteMinutes ?? 0,
        ),
      },
    });

  let improved = false;

  const n = route.length;

  for (let i = 0; i < n - 1; i++) {
    for (let k = i + 1; k < n; k++) {
      const newRoute = twoOptSwap(bestRoute, i, k);

      const newCost = routeCostEvaluator(
        newRoute,
        input.matrix,
        input.points,
        input.constraints,
        input.depotIndex,
      );

      if (isBetterSolution(score(newCost), score(bestCost))) {
        bestRoute = newRoute;
        bestCost = newCost;
        improved = true;
      }
    }
  }
  return {
    route: bestRoute,
    improved,
  };
}

function twoOptSwap(route: number[], i: number, k: number): number[] {
  return [
    ...route.slice(0, i),
    ...route.slice(i, k + 1).reverse(),
    ...route.slice(k + 1),
  ];
}

function validateRoute(route: number[], points: Point[]) {
  for (const index of route) {
    if (index < 0 || index >= points.length) {
      throw new Error(`Invalid point index in route: ${index}`);
    }
  }
}
