import { afterEach, describe, expect, it, vi } from "vitest";
import { solutionCostEvaluator } from "@/domain/tps/evaluators/solutionCostEvaluator";
import { multiStartSolver } from "@/domain/tps/solver/multiStartSolver";
import {
  isBetterSolution,
  scoreSolution,
} from "@/domain/tps/utils/isBetterSolution";
import { Constraints } from "@/domain/types/Constraints";
import { Point } from "@/domain/types/Point";
import { createSeededRandom } from "./helpers/seededRandom";

const score = (overrides: object) => ({
  totalCost: 100,
  violationMinutes: 0,
  unassignedCount: 1,
  unassignedPriority: 5,
  ...overrides,
});

describe("solution comparison order", () => {
  const isStrictlyBetter = (a: object, b: object) =>
    isBetterSolution(score(a), score(b)) &&
    !isBetterSolution(score(b), score(a));

  it("puts violations before unassigned points", () => {
    expect(
      isStrictlyBetter({ unassignedCount: 9 }, { violationMinutes: 1 }),
    ).toBe(true);
  });

  it("puts the number of unassigned points before their priority", () => {
    expect(
      isStrictlyBetter(
        { unassignedCount: 1, unassignedPriority: 10 },
        { unassignedCount: 2, unassignedPriority: 2 },
      ),
    ).toBe(true);
  });

  it("puts the priority of unassigned points before cost", () => {
    expect(
      isStrictlyBetter(
        { unassignedPriority: 1, totalCost: 9999 },
        { unassignedPriority: 10 },
      ),
    ).toBe(true);
  });

  it("ignores rounding noise in large costs", () => {
    const noisy = 1_000_000.1 - 500_000.2 + 500_000.2;

    expect(
      isBetterSolution(
        score({ totalCost: noisy - 1e-7 }),
        score({ totalCost: 1_000_000.1 }),
      ),
    ).toBe(false);
  });

  it("reads unassigned points from the solution", () => {
    const points = [{ priority: 1 }, { priority: 7 }, {}] as Point[];
    const solution = {
      routes: [],
      unassigned: [1, 2],
      totalCost: 3,
      feasible: true,
      violationMinutes: 0,
    };

    expect(scoreSolution(solution, points)).toEqual({
      totalCost: 3,
      violationMinutes: 0,
      unassignedCount: 2,
      unassignedPriority: 8,
    });
  });
});

describe("multiStartSolver with an injected rng", () => {
  afterEach(() => vi.restoreAllMocks());

  const random = createSeededRandom(5);
  const coordinates = Array.from({ length: 16 }, () => [
    random() * 200,
    random() * 200,
  ]);
  const matrix = coordinates.map(([x1, y1]) =>
    coordinates.map(([x2, y2]) => Math.round(Math.hypot(x1 - x2, y1 - y2))),
  );
  const points: Point[] = coordinates.map((_, i) => ({
    id: String(i),
    latitude: 0,
    longitude: 0,
    serviceTimeMinutes: 10,
    priority: 1 + (i % 10),
  }));
  const constraints: Constraints = {
    workStartMinutes: 480,
    workEndMinutes: 1200,
    maxWorkDurationMinutes: 720,
    returnToDepot: true,
  };
  const solve = (seed: number) =>
    multiStartSolver({
      matrix,
      points,
      constraints,
      depotIndex: 0,
      vehicleCount: 3,
      iterations: 3,
      rng: createSeededRandom(seed),
    });

  it("is repeatable and does not use Math.random", () => {
    vi.spyOn(Math, "random").mockImplementation(() => {
      throw new Error("Math.random must not be used");
    });

    expect(solve(1)).toEqual(solve(1));
  });

  it("keeps every point once and a cost equal to a fresh evaluation", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const solution = solve(seed);
      const served = [...solution.routes.flat(), ...solution.unassigned];

      expect(served.sort((a, b) => a - b)).toEqual(
        Array.from({ length: 15 }, (_, i) => i + 1),
      );
      expect(solution.totalCost).toBeCloseTo(
        solutionCostEvaluator(solution.routes, matrix, points, constraints, 0)
          .totalCost,
      );
    }
  });
});
