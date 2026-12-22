import { describe, expect, it } from "vitest";
import { routeCostEvaluator } from "@/domain/tps/evaluators/routeCostEvaluator";
import { Constraints } from "@/domain/types/Constraints";
import { Point } from "@/domain/types/Point";

describe("night shift (workEndMinutes earlier than workStartMinutes)", () => {
  const constraints: Constraints = {
    workStartMinutes: 1320,
    workEndMinutes: 360,
    maxWorkDurationMinutes: 600,
  };

  const points: Point[] = [
    { id: "depot", latitude: 0, longitude: 0 },
    { id: "A", latitude: 0, longitude: 0 },
  ];

  const evaluate = (route: number[], legMinutes: number, c = constraints) =>
    routeCostEvaluator(
      route,
      [
        [0, legMinutes],
        [legMinutes, 0],
      ],
      points,
      c,
      0,
    );

  it("treats an unused vehicle as feasible", () => {
    expect(evaluate([], 30).feasible).toBe(true);
  });

  it("accepts a route finishing after midnight but before the shift ends", () => {
    const result = evaluate([1], 480);

    expect(result.feasible).toBe(true);
    expect(result.breakdown.shiftEndPenalty).toBe(0);
  });

  it("flags only the minutes past the end of the shift", () => {
    const result = evaluate([1], 500);

    expect(result.feasible).toBe(false);
    expect(result.violationMinutes).toBe(20);
  });

  it("treats workEndMinutes 0 as midnight at the end of the shift", () => {
    const untilMidnight = { ...constraints, workEndMinutes: 0 };

    expect(evaluate([1], 120, untilMidnight).feasible).toBe(true);
    expect(evaluate([1], 121, untilMidnight).violationMinutes).toBe(1);
  });
});
