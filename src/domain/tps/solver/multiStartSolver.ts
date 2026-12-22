import { Constraints } from "@/domain/types/Constraints";
import { Point } from "@/domain/types/Point";
import { Solution } from "@/domain/types/Solution";
import { nearestNeighborMultiRandom } from "../heuristics/nearestNeighborMultiRandom";
import { localSearch } from "./localSearch";
import { createEmptySolution } from "../factories/createEmptySolution";
import { isBetterSolution, scoreSolution } from "../utils/isBetterSolution";

type Input = {
  matrix: number[][];
  points: Point[];
  constraints: Constraints;
  depotIndex: number;
  vehicleCount: number;
  iterations?: number;
  /** Source of randomness, replaceable for repeatable results. */
  rng?: () => number;
};

export function multiStartSolver(input: Input): Solution {
  if (input.points.length <= 1) {
    return createEmptySolution(input.vehicleCount);
  }

  const iterations = input.iterations ?? 20;

  let bestSolution: Solution | null = null;

  for (let i = 0; i < iterations; i++) {
    const initialSolution = nearestNeighborMultiRandom({
      pointCount: input.points.length,
      vehicleCount: input.vehicleCount,
      durationMatrix: input.matrix,
      depotIndex: input.depotIndex,
      randomness: 3,
      points: input.points,
      constraints: input.constraints,
      rng: input.rng,
    });
    const improvedSolution = localSearch(initialSolution, {
      matrix: input.matrix,
      points: input.points,
      constraints: input.constraints,
      depotIndex: input.depotIndex,
      maxIterations: 50,
    });

    const candidate = improvedSolution.solution;
    if (
      !bestSolution ||
      isBetterSolution(
        scoreSolution(candidate, input.points, input.constraints),
        scoreSolution(bestSolution, input.points, input.constraints),
      )
    ) {
      bestSolution = candidate;
    }
  }
  if (!bestSolution) {
    return createEmptySolution(input.vehicleCount);
  }

  return bestSolution;
}
