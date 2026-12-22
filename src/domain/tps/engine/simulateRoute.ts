import { Constraints, DrivingRules } from "@/domain/types/Constraints";
import { Point } from "@/domain/types/Point";
import { RouteSimulationState } from "@/domain/types/RouteSimulationState";
import { getMinutesSinceClose, getMinutesUntilOpen } from "../utils/timeWindow";
import { finalizeSimulation } from "./finalizeSimulation";
import {
  alignToShift,
  extendRest,
  fitsNewDay,
  getNextShiftStart,
  getRemainingDayMinutes,
  getRemainingWorkMinutes,
  getRestMinutes,
  hasDailyRests,
  isDayStart,
  MultiDayConstraints,
  takeDailyRest,
} from "./workDay";
import { wait } from "next/dist/lib/wait";

type advanceKind = "driving" | "shortBreak";

export function simulateRoute(
  route: number[],
  distanceMatrix: number[][],
  points: Point[],
  constraints: Constraints,
  depotIndex: number,
  state: RouteSimulationState,
) {
  for (const pointIndex of route) {
    const point = points[pointIndex];
    const legDuration = distanceMatrix[state.lastPointIndex]?.[pointIndex];

    if (legDuration === undefined) {
      throw new Error(
        `Matrix missing value ${state.lastPointIndex} -> ${pointIndex}`,
      );
    }

    consumeDriving(state, legDuration, constraints);

    if (hasDailyRests(constraints)) {
      prepareMultiDayStop(state, point, constraints);
    } else {
      handleTimeWindow(state, point);
    }
    applyServiceTime(state, point, constraints);
    state.lastPointIndex = pointIndex;
  }

  handleReturnToDepot(state, distanceMatrix, depotIndex, constraints, route);
  finalizeSimulation(state, constraints, depotIndex);
  return state;
}
function advanceTime(
  state: RouteSimulationState,
  minutes: number,
  kind: advanceKind,
) {
  state.currentTime += minutes;

  if (kind === "driving") {
    state.totalTravelTime += minutes;
    state.continuousDrivingMinutes += minutes;
    state.drivingSinceRestMinutes += minutes;
    return;
  }

  state.totalBreakTime += minutes;
  state.dayBreakMinutes += minutes;
  state.continuousDrivingMinutes = 0;
}

function consumeDriving(
  state: RouteSimulationState,
  totalMinutes: number,
  constraints: Constraints,
) {
  if (!hasDailyRests(constraints)) {
    consumeDrivingWithBreakRulesFallback(
      state,
      totalMinutes,
      constraints.breakRules,
    );
    return;
  }

  const { drivingRules } = constraints;
  let remaining = totalMinutes;

  while (remaining > 0) {
    // Checked before the break: a daily rest also resets continuous driving.
    const dailyCapacity = getDailyDrivingCapacity(state, drivingRules);

    // A day without any capacity must still make progress, or we would rest forever.
    const remainingWork = getRemainingWorkMinutes(state, constraints);
    const workCapacity =
      remainingWork <= 0 && isDayStart(state) ? Infinity : remainingWork;

    if (dailyCapacity <= 0 || workCapacity <= 0) {
      takeDailyRest(state, constraints);
      continue;
    }

    const continuousCapacity =
      drivingRules.maxContinuousDrivingMinutes - state.continuousDrivingMinutes;

    if (continuousCapacity <= 0) {
      const breakMinutes = drivingRules.drivingBreakMinutes;

      if (getRemainingDayMinutes(state, constraints) <= breakMinutes) {
        takeDailyRest(state, constraints);
      } else {
        advanceTime(state, breakMinutes, "shortBreak");
      }
      continue;
    }

    const chunk = Math.min(
      remaining,
      continuousCapacity,
      dailyCapacity,
      workCapacity,
    );
    advanceTime(state, chunk, "driving");
    remaining -= chunk;

    if (
      !state.exceptionUsedThisCycle &&
      state.drivingSinceRestMinutes > drivingRules.maxDailyDrivingMinutes
    ) {
      state.exceptionUsedThisCycle = true;
      state.exceptionsUsed++;
    }
  }
}

function consumeDrivingWithBreakRulesFallback(
  state: RouteSimulationState,
  totalMinutes: number,
  breakRules: Constraints["breakRules"],
) {
  if (!breakRules) {
    advanceTime(state, totalMinutes, "driving");
    return;
  }

  let remaining = totalMinutes;

  while (remaining > 0) {
    const capacity = breakRules.afterMinutes - state.workSinceBreakMinutes;

    if (capacity <= 0) {
      advanceTime(state, breakRules.breakDurationMinutes, "shortBreak");
      state.workSinceBreakMinutes = 0;
      continue;
    }
    const chunk = Math.min(remaining, capacity);
    advanceTime(state, chunk, "driving");
    state.workSinceBreakMinutes += chunk;
    remaining -= chunk;
  }
}

function getDailyDrivingCapacity(
  state: RouteSimulationState,
  rules: DrivingRules,
): number {
  const exceptionAvailable =
    state.exceptionUsedThisCycle ||
    state.exceptionsUsed < rules.maxExceptionsPerWeek;

  const limit = exceptionAvailable
    ? rules.maxDailyDrivingExceptionMinutes
    : rules.maxDailyDrivingMinutes;

  return limit - state.drivingSinceRestMinutes;
}

/** Waits or rests until the point can be served, on a later day if needed. */
function prepareMultiDayStop(
  state: RouteSimulationState,
  point: Point,
  constraints: MultiDayConstraints,
) {
  const service = point.serviceTimeMinutes ?? 0;
  const window = point.timeWindow;

  // At most: rest, move to the next shift start, move to the window opening.
  for (;;) {
    const now = state.currentTime;
    const waiting = window ? getMinutesUntilOpen(window, now) : 0;
    const opening = now + waiting;
    const opensDuringShift = alignToShift(opening, constraints) === opening;

    if (!isDayStart(state)) {
      const waitIsDailyRest =
        opensDuringShift &&
        waiting >= getRestMinutes(state, constraints.drivingRules);

      if (waitIsDailyRest) {
        takeDailyRest(state, constraints, opening);
        continue;
      }
      if (waiting + service > getRemainingWorkMinutes(state, constraints)) {
        takeDailyRest(state, constraints);
        continue;
      }
      state.currentTime += waiting;
      state.totalWaitingTime += waiting;
      return;
    }

    if (
      opensDuringShift &&
      fitsNewDay(opening, service, state, constraints)
    ) {
      extendRest(state, opening);
      return;
    }

    const nextShiftStart = getNextShiftStart(now, constraints);
    if (nextShiftStart > now) {
      extendRest(state, nextShiftStart);
      continue;
    }

    // Even a full day is not enough: serve anyway and report the violation.
    if (opensDuringShift) {
      extendRest(state, opening);
    } else if (window) {
      state.violations.timeWindows.push({
        pointId: point.id,
        violation: Math.max(1, getMinutesSinceClose(window, now)),
      });
    }
    return;
  }
}

function handleTimeWindow(state: RouteSimulationState, point: Point) {
  if (!point.timeWindow) return;

  const { start, end } = point.timeWindow;
  const arrival = state.currentTime % 1440;
  const isOvernight = start > end;

  const withinWindow = isOvernight
    ? arrival >= start || arrival <= end
    : arrival >= start && arrival <= end;

  if (withinWindow) return;

  if (isOvernight) {
    const waiting = start - arrival;
    state.currentTime += waiting;
    state.totalWaitingTime += waiting;
    return;
  }

  if (arrival < start) {
    const waiting = start - arrival;
    state.currentTime += waiting;
    state.totalWaitingTime += waiting;
    return;
  }

  state.violations.timeWindows.push({
    pointId: point.id,
    violation: arrival - end,
  });
}

function applyServiceTime(
  state: RouteSimulationState,
  point: Point,
  constraints: Constraints,
) {
  if (!point.serviceTimeMinutes) return;

  state.totalServiceTime += point.serviceTimeMinutes;
  state.currentTime += point.serviceTimeMinutes;

  if (!constraints.drivingRules && constraints.breakRules) {
    state.workSinceBreakMinutes += point.serviceTimeMinutes;
  }
}

function handleReturnToDepot(
  state: RouteSimulationState,
  matrix: number[][],
  depotIndex: number,
  constraints: Constraints,
  route: number[],
) {
  if (!constraints.returnToDepot) return;

  if (route.length === 0) return;

  if (state.lastPointIndex === depotIndex) return;

  const returnTime = matrix[state.lastPointIndex][depotIndex];
  consumeDriving(state, returnTime, constraints);

  state.lastPointIndex = depotIndex;
}
