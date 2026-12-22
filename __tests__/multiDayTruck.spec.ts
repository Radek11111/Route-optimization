import { describe, expect, it } from "vitest";
import { simulateRoute } from "@/domain/tps/engine/simulateRoute";
import { routeCostEvaluator } from "@/domain/tps/evaluators/routeCostEvaluator";
import { createSimulationState } from "@/domain/tps/factories/createSimulationState";
import { Constraints } from "@/domain/types/Constraints";
import { Point } from "@/domain/types/Point";
import { DEFAULT_EU_DRIVING_RULES } from "@/lib/drivingRules";

type Stop = {
  leg: number;
  service?: number;
  window?: { start: number; end: number };
};

const truck: Constraints = {
  workStartMinutes: 480,
  workEndMinutes: 1200,
  maxWorkDurationMinutes: 720,
  drivingRules: DEFAULT_EU_DRIVING_RULES,
};

const unlimitedShift = {
  workEndMinutes: 100000,
  maxWorkDurationMinutes: 100000,
};

function run(stops: Stop[], overrides: Partial<Constraints> = {}) {
  const constraints = { ...truck, ...overrides };
  const points: Point[] = [
    { id: "depot", latitude: 0, longitude: 0 },
    ...stops.map((stop, i) => ({
      id: String(i + 1),
      latitude: 0,
      longitude: 0,
      serviceTimeMinutes: stop.service ?? 0,
      timeWindow: stop.window,
    })),
  ];
  const matrix = points.map((_, from) =>
    points.map((_, to) => (to === from + 1 ? stops[from].leg : 0)),
  );
  const route = stops.map((_, i) => i + 1);

  return {
    state: simulateRoute(
      route,
      matrix,
      points,
      constraints,
      0,
      createSimulationState(0, constraints),
    ),
    cost: routeCostEvaluator(route, matrix, points, constraints, 0),
  };
}

describe("TRUCK working days", () => {
  it("spreads 2 x 600 min of driving over two feasible days", () => {
    const { state, cost } = run([{ leg: 600 }, { leg: 600 }]);

    expect(cost.feasible).toBe(true);
    expect(cost.breakdown.workTimePenalty).toBe(0);
    expect(cost.breakdown.shiftEndPenalty).toBe(0);
    // Day 1 ends at 19:30, day 2 starts at 8:00 and also ends at 19:30.
    expect(state.totalRestTime).toBe(750);
    expect(state.currentTime).toBe(1440 + 1170);
  });

  it("does not use up a reduced rest when the night is long enough", () => {
    const { state } = run([{ leg: 600 }, { leg: 600 }]);

    expect(state.reducedRestUsed).toBe(0);
  });

  it("rests within 24 h even when service, not driving, fills the day", () => {
    const stop = { leg: 60, service: 300 };
    const { state } = run([stop, stop, stop, stop], unlimitedShift);

    expect(state.totalRestTime).toBe(540);
  });

  it("ends the day when the daily work limit is reached", () => {
    const { state, cost } = run([{ leg: 200 }, { leg: 200 }], {
      maxWorkDurationMinutes: 300,
    });

    expect(cost.feasible).toBe(true);
    expect(state.currentTime).toBe(1440 + 480 + 100);
  });

  it("keeps the 10 h exception when the work limit ends the day first", () => {
    const { state } = run([{ leg: 540 }, { leg: 100 }], {
      maxWorkDurationMinutes: 540,
    });

    expect(state.exceptionsUsed).toBe(0);
  });

  it("supports night shifts repeated every day", () => {
    const { state, cost } = run([{ leg: 400 }, { leg: 400 }], {
      workStartMinutes: 1320,
      workEndMinutes: 360,
      maxWorkDurationMinutes: 480,
    });

    expect(cost.feasible).toBe(true);
    expect(state.totalRestTime).toBeGreaterThanOrEqual(540);
  });

  it("postpones a service that does not fit into the current day", () => {
    const { state, cost } = run([{ leg: 500, service: 200 }]);

    expect(cost.feasible).toBe(true);
    expect(state.currentTime).toBe(1440 + 480 + 200);
  });

  it("reports a service longer than a whole working day", () => {
    const { state, cost } = run([{ leg: 10, service: 800 }]);

    expect(cost.feasible).toBe(false);
    expect(state.violations.workTime).toBe(80);
    expect(state.violations.shiftEnd).toBe(80);
  });
});

describe("TRUCK time windows", () => {
  it("waits for the next day when the window is already closed", () => {
    const { state, cost } = run([
      { leg: 220, window: { start: 480, end: 600 } },
    ]);

    expect(cost.feasible).toBe(true);
    expect(state.totalRestTime).toBeGreaterThanOrEqual(540);
    expect(state.currentTime).toBe(1440 + 480);
  });

  it("starts the next day later when waiting would exceed the work limit", () => {
    const { state, cost } = run(
      [{ leg: 100, service: 30, window: { start: 1000, end: 1060 } }],
      { maxWorkDurationMinutes: 400 },
    );

    expect(cost.feasible).toBe(true);
    expect(state.currentTime).toBe(1440 + 1000 + 30);
  });

  it("reports a window that never overlaps the shift", () => {
    const { state, cost } = run([
      { leg: 30, window: { start: 300, end: 420 } },
    ]);

    expect(cost.feasible).toBe(false);
    expect(state.violations.timeWindows).toHaveLength(1);
  });

  it("serves a window that opens before the shift but is still open at its start", () => {
    const { cost } = run([{ leg: 200, window: { start: 300, end: 540 } }]);

    expect(cost.feasible).toBe(true);
  });

  it("counts waiting as long as a daily rest as the daily rest", () => {
    const { state } = run(
      [{ leg: 270, window: { start: 1380, end: 1430 } }, { leg: 1 }],
      { ...unlimitedShift, workStartMinutes: 0 },
    );

    expect(state.totalRestTime).toBe(1110);
    expect(state.totalWaitingTime).toBe(0);
    expect(state.totalBreakTime).toBe(0);
  });
});

describe("work limit and breaks without EU driving rules", () => {
  const courier: Partial<Constraints> = {
    drivingRules: undefined,
    breakRules: { afterMinutes: 50, breakDurationMinutes: 30 },
    maxWorkDurationMinutes: 100,
  };

  it("does not count breaks towards maxWorkDurationMinutes", () => {
    const { state, cost } = run([{ leg: 100 }], courier);

    expect(state.totalBreakTime).toBe(30);
    expect(cost.feasible).toBe(true);
  });

  it("still counts breaks towards the end of the shift", () => {
    const { state } = run([{ leg: 100 }], { ...courier, workEndMinutes: 600 });

    expect(state.violations.shiftEnd).toBe(10);
  });
});

describe("simulation robustness", () => {
  it("finishes even when the stored limits leave no working time", () => {
    for (const limits of [
      { maxWorkDurationMinutes: 0 },
      { workEndMinutes: 480 },
    ]) {
      const { cost } = run([{ leg: 700, service: 30 }], limits);

      expect(cost.feasible).toBe(false);
    }
  });

  it("accounts for every minute on random routes", () => {
    let seed = 7;
    const random = (max: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % max;
    };

    for (let i = 0; i < 2000; i++) {
      const stops = Array.from({ length: 1 + random(8) }, () => ({
        leg: random(700),
        service: random(200),
        window:
          random(2) === 0
            ? { start: random(1441), end: random(1441) }
            : undefined,
      }));
      const workStartMinutes = random(1440);
      const { state } = run(stops, {
        workStartMinutes,
        workEndMinutes: random(1441),
        maxWorkDurationMinutes: 1 + random(900),
      });

      expect(state.totalTravelTime).toBe(
        stops.reduce((sum, s) => sum + s.leg, 0),
      );
      expect(state.totalServiceTime).toBe(
        stops.reduce((sum, s) => sum + s.service, 0),
      );
      expect(state.currentTime - workStartMinutes).toBe(
        state.totalTravelTime +
          state.totalServiceTime +
          state.totalWaitingTime +
          state.totalBreakTime +
          state.totalRestTime,
      );
      expect(state.violations.workTime).toBeGreaterThanOrEqual(0);
      expect(state.violations.shiftEnd).toBeGreaterThanOrEqual(0);
    }
  });
});
