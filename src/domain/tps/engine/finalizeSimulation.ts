import { Constraints } from "@/domain/types/Constraints";
import { RouteSimulationState } from "@/domain/types/RouteSimulationState";
import { getShiftEndMinutes } from "../utils/getShiftEndMinutes";
import { closeDay, hasDailyRests } from "./workDay";

export function finalizeSimulation(
  state: RouteSimulationState,
  constraints: Constraints,
  depotIndex: number,
) {
  if (hasDailyRests(constraints)) {
    closeDay(state, constraints);
  } else {
    closeSingleShift(state, constraints);
  }

  if (constraints.returnToDepot && state.lastPointIndex !== depotIndex) {
    state.violations.returnViolation = true;
  }
}

function closeSingleShift(
  state: RouteSimulationState,
  constraints: Constraints,
) {
  const workedMinutes =
    state.currentTime - constraints.workStartMinutes - state.totalBreakTime;

  state.violations.workTime = Math.max(
    0,
    workedMinutes - constraints.maxWorkDurationMinutes,
  );
  state.violations.shiftEnd = Math.max(
    0,
    state.currentTime - getShiftEndMinutes(constraints),
  );
}
