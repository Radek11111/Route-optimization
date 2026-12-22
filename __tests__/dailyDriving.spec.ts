import { describe, expect, it } from "vitest";
import { simulateRoute } from "@/domain/tps/engine/simulateRoute";
import { createSimulationState } from "@/domain/tps/factories/createSimulationState";
import { Constraints } from "@/domain/types/Constraints";
import { DEFAULT_EU_DRIVING_RULES } from "@/lib/drivingRules";

const constraints: Constraints = {
  workStartMinutes: 0,
  workEndMinutes: 100000,
  maxWorkDurationMinutes: 100000,
  drivingRules: DEFAULT_EU_DRIVING_RULES,
};

function driveLegs(legs: number[], overrides: Partial<Constraints> = {}) {
  const c = { ...constraints, ...overrides };
  const size = legs.length + 1;
  const points = Array.from({ length: size }, (_, i) => ({
    id: String(i),
    latitude: 0,
    longitude: 0,
  }));
  const matrix = points.map((_, from) =>
    points.map((_, to) => (to === from + 1 ? legs[from] : 0)),
  );
  const route = legs.map((_, i) => i + 1);

  return simulateRoute(
    route,
    matrix,
    points,
    c,
    0,
    createSimulationState(0, c),
  );
}

describe("extended daily driving limit across legs", () => {
  it("gives the same result for one 600 min leg and the same driving split into legs", () => {
    const single = driveLegs([600]);

    for (const legs of [
      [560, 40],
      [540, 60],
      [550, 20, 30],
    ]) {
      const split = driveLegs(legs);

      expect(split.totalRestTime).toBe(single.totalRestTime);
      expect(split.totalBreakTime).toBe(single.totalBreakTime);
      expect(split.exceptionsUsed).toBe(1);
    }
    expect(single.totalRestTime).toBe(0);
  });

  it("requires a daily rest once the extended limit is used up", () => {
    const state = driveLegs([560, 41]);

    expect(state.totalRestTime).toBe(540);
    expect(state.drivingSinceRestMinutes).toBe(1);
    expect(state.exceptionsUsed).toBe(1);
  });

  it("uses a separate exception for each day", () => {
    const state = driveLegs([560, 40, 560, 40]);

    expect(state.exceptionsUsed).toBe(2);
    expect(state.totalRestTime).toBe(540);
  });
});

describe("driving break right before a daily rest", () => {
  it("takes only the rest when both limits are reached together", () => {
    const state = driveLegs([541], {
      drivingRules: { ...DEFAULT_EU_DRIVING_RULES, maxExceptionsPerWeek: 0 },
    });

    expect(state.totalBreakTime).toBe(45);
    expect(state.totalRestTime).toBe(540);
  });

  it("still takes the break when the exception allows further driving", () => {
    const state = driveLegs([541]);

    expect(state.totalBreakTime).toBe(90);
    expect(state.totalRestTime).toBe(0);
  });
});
