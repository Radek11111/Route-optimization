import { Constraints, DrivingRules } from "@/domain/types/Constraints";
import { RouteSimulationState } from "@/domain/types/RouteSimulationState";
import { getShiftEndMinutes } from "../utils/getShiftEndMinutes";

const MINUTES_PER_DAY = 1440;

/** Constraints of a multi-day route: working days separated by daily rests. */
export type MultiDayConstraints = Constraints & { drivingRules: DrivingRules };

export function hasDailyRests(
  constraints: Constraints,
): constraints is MultiDayConstraints {
  return constraints.drivingRules !== undefined;
}

function getShiftLength(constraints: Constraints) {
  return getShiftEndMinutes(constraints) - constraints.workStartMinutes;
}

function getMinutesSinceShiftStart(time: number, constraints: Constraints) {
  return (time - constraints.workStartMinutes) % MINUTES_PER_DAY;
}

/** The given time if it falls within the shift, otherwise the next shift start. */
export function alignToShift(time: number, constraints: Constraints) {
  const shiftLength = getShiftLength(constraints);
  if (shiftLength >= MINUTES_PER_DAY) return time;

  const elapsed = getMinutesSinceShiftStart(time, constraints);
  return elapsed < shiftLength ? time : time + MINUTES_PER_DAY - elapsed;
}

export function getNextShiftStart(time: number, constraints: Constraints) {
  const elapsed = getMinutesSinceShiftStart(time, constraints);
  return elapsed === 0 ? time : time + MINUTES_PER_DAY - elapsed;
}

function getShiftEndOfDay(dayStart: number, constraints: Constraints) {
  const shiftLength = getShiftLength(constraints);
  if (shiftLength >= MINUTES_PER_DAY) return Infinity;

  return (
    dayStart - getMinutesSinceShiftStart(dayStart, constraints) + shiftLength
  );
}

export function getRestMinutes(
  state: RouteSimulationState,
  rules: DrivingRules,
) {
  return state.reducedRestUsed < rules.maxReducedRestCount
    ? rules.reducedDailyRestMinutes
    : rules.regularDailyRestMinutes;
}

/** The daily rest has to be completed within 24 h of the start of the day. */
function getLatestRestStart(
  dayStart: number,
  state: RouteSimulationState,
  rules: DrivingRules,
) {
  return dayStart + MINUTES_PER_DAY - getRestMinutes(state, rules);
}

function getWorkedMinutes(state: RouteSimulationState) {
  return state.currentTime - state.dayStartTime - state.dayBreakMinutes;
}

export function isDayStart(state: RouteSimulationState) {
  return state.currentTime === state.dayStartTime;
}

/** Minutes left until the day has to end, breaks included. */
export function getRemainingDayMinutes(
  state: RouteSimulationState,
  constraints: MultiDayConstraints,
) {
  return (
    Math.min(
      getShiftEndOfDay(state.dayStartTime, constraints),
      getLatestRestStart(state.dayStartTime, state, constraints.drivingRules),
    ) - state.currentTime
  );
}

/** Minutes of driving, service or waiting still allowed today. */
export function getRemainingWorkMinutes(
  state: RouteSimulationState,
  constraints: MultiDayConstraints,
) {
  return Math.min(
    getRemainingDayMinutes(state, constraints),
    constraints.maxWorkDurationMinutes - getWorkedMinutes(state),
  );
}

/** Whether the work would fit into a new day starting at the given time. */
export function fitsNewDay(
  dayStart: number,
  minutes: number,
  state: RouteSimulationState,
  constraints: MultiDayConstraints,
) {
  return (
    minutes <= constraints.maxWorkDurationMinutes &&
    dayStart + minutes <=
      Math.min(
        getShiftEndOfDay(dayStart, constraints),
        getLatestRestStart(dayStart, state, constraints.drivingRules),
      )
  );
}

/** Adds the violations of the current day; called once per working day. */
export function closeDay(
  state: RouteSimulationState,
  constraints: MultiDayConstraints,
) {
  const overWorkLimit =
    getWorkedMinutes(state) - constraints.maxWorkDurationMinutes;
  const overDayCycle =
    state.currentTime -
    getLatestRestStart(state.dayStartTime, state, constraints.drivingRules);
  const overShift =
    state.currentTime - getShiftEndOfDay(state.dayStartTime, constraints);

  state.violations.workTime += Math.max(0, overWorkLimit, overDayCycle);
  state.violations.shiftEnd += Math.max(0, overShift);
}

/** Ends the day and rests until the shift allows work, at least until `until`. */
export function takeDailyRest(
  state: RouteSimulationState,
  constraints: MultiDayConstraints,
  until = 0,
) {
  const { drivingRules } = constraints;
  closeDay(state, constraints);

  const restStart = state.currentTime;
  const restEnd = alignToShift(
    Math.max(restStart + getRestMinutes(state, drivingRules), until),
    constraints,
  );
  const cycleEnd = state.dayStartTime + MINUTES_PER_DAY;
  const restWithinCycle = Math.min(restEnd, cycleEnd) - restStart;

  if (restWithinCycle < drivingRules.regularDailyRestMinutes) {
    state.reducedRestUsed = Math.min(
      state.reducedRestUsed + 1,
      drivingRules.maxReducedRestCount,
    );
  }

  state.continuousDrivingMinutes = 0;
  state.drivingSinceRestMinutes = 0;
  state.exceptionUsedThisCycle = false;
  extendRest(state, restEnd);
}

/** Moves the start of a day that has not begun yet. */
export function extendRest(state: RouteSimulationState, until: number) {
  state.totalRestTime += until - state.currentTime;
  state.currentTime = until;
  state.dayStartTime = until;
  state.dayBreakMinutes = 0;
}
