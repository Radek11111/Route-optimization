import { Constraints } from "@/domain/types/Constraints";
import { RouteSimulationState } from "@/domain/types/RouteSimulationState";
import { getShiftEndMinutes } from "../utils/getShiftEndMinutes";

export function finalizeSimulation(
  state: RouteSimulationState,
  constraints: Constraints,
  depotIndex: number,
) {
  const workedMinutes = state.currentTime - constraints.workStartMinutes;

  if (workedMinutes > constraints.maxWorkDurationMinutes) {
    state.violations.workTime =
      workedMinutes - constraints.maxWorkDurationMinutes;
  }

  const shiftEnd = getShiftEndMinutes(constraints);

  if (state.currentTime > shiftEnd) {
    state.violations.shiftEnd = state.currentTime - shiftEnd;
  }

  if (constraints.returnToDepot && state.lastPointIndex !== depotIndex) {
    state.violations.returnViolation = true;
  }
}
