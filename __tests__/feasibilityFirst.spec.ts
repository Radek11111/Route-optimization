import { describe, expect, it } from "vitest";
import { multiStartSolver } from "@/domain/tps/solver/multiStartSolver";
import { routeCostEvaluator } from "@/domain/tps/evaluators/routeCostEvaluator";
import { isBetterSolution } from "@/domain/tps/utils/isBetterSolution";
import type { Point } from "@/domain/types/Point";
import type { Constraints } from "@/domain/types/Constraints";

describe("feasibility-first objective", () => {
  const matrix = [
    [0, 90, 20, 42, 102, 32, 27, 81],
    [90, 0, 71, 55, 15, 75, 74, 48],
    [20, 71, 0, 32, 84, 33, 13, 71],
    [42, 55, 32, 0, 64, 20, 43, 40],
    [102, 15, 84, 64, 0, 83, 88, 46],
    [32, 75, 33, 20, 83, 0, 46, 53],
    [27, 74, 13, 43, 88, 46, 0, 81],
    [81, 48, 71, 40, 46, 53, 81, 0],
  ];

  const points: Point[] = [
    { id: "0", latitude: 0, longitude: 0, serviceTimeMinutes: 0 },
    {
      id: "1",
      latitude: 0,
      longitude: 0,
      serviceTimeMinutes: 18,
      timeWindow: { start: 711, end: 831 },
    },
    {
      id: "2",
      latitude: 0,
      longitude: 0,
      serviceTimeMinutes: 19,
      timeWindow: { start: 812, end: 932 },
    },
    {
      id: "3",
      latitude: 0,
      longitude: 0,
      serviceTimeMinutes: 16,
      timeWindow: { start: 725, end: 845 },
    },
    {
      id: "4",
      latitude: 0,
      longitude: 0,
      serviceTimeMinutes: 37,
      timeWindow: { start: 615, end: 735 },
    },
    {
      id: "5",
      latitude: 0,
      longitude: 0,
      serviceTimeMinutes: 40,
      timeWindow: { start: 567, end: 687 },
    },
    { id: "6", latitude: 0, longitude: 0, serviceTimeMinutes: 27 },
    { id: "7", latitude: 0, longitude: 0, serviceTimeMinutes: 16 },
  ];

  const constraints: Constraints = {
    workStartMinutes: 480,
    workEndMinutes: 1020,
    maxWorkDurationMinutes: 540,
    returnToDepot: true,
  };

  it("weighted sum alone would prefer the infeasible consolidated route", () => {
    const consolidated = routeCostEvaluator(
      [5, 7, 4, 1, 3, 2, 6],
      matrix,
      points,
      constraints,
      0,
    );

    expect(consolidated.feasible).toBe(false);
    expect(consolidated.violationMinutes).toBeGreaterThan(0);
    expect(consolidated.totalCost).toBeLessThan(333); 
  });

  it("returns a feasible solution when one exists", () => {
    for (let run = 0; run < 10; run++) {
      const solution = multiStartSolver({
        matrix,
        points,
        constraints,
        depotIndex: 0,
        vehicleCount: 3,
      });

      expect(solution.feasible).toBe(true);
      expect(solution.violationMinutes).toBe(0);
      expect(solution.routes.flat().sort((a, b) => a - b)).toEqual([
        1, 2, 3, 4, 5, 6, 7,
      ]);
    }
  });
});

describe("isBetterSolution", () => {
  it("prefers fewer violation minutes regardless of cost", () => {
    expect(
      isBetterSolution(
        { totalCost: 1000, violationMinutes: 0 },
        { totalCost: 10, violationMinutes: 1 },
      ),
    ).toBe(true);
  });

  it("falls back to cost when violations are equal", () => {
    expect(
      isBetterSolution(
        { totalCost: 10, violationMinutes: 5 },
        { totalCost: 20, violationMinutes: 5 },
      ),
    ).toBe(true);
  });

  it("is strict (equal scores are not an improvement)", () => {
    const s = { totalCost: 10, violationMinutes: 0 };
    expect(isBetterSolution(s, { ...s })).toBe(false);
  });
});
