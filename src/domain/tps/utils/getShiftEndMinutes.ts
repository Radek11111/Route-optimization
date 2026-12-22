import { Constraints } from "@/domain/types/Constraints";

const MINUTES_PER_DAY = 1440;

/** End of the shift on the time axis of its start: a night shift ends the next day. */
export function getShiftEndMinutes(
  constraints: Pick<Constraints, "workStartMinutes" | "workEndMinutes">,
): number {
  const { workStartMinutes, workEndMinutes } = constraints;

  return workEndMinutes < workStartMinutes
    ? workEndMinutes + MINUTES_PER_DAY
    : workEndMinutes;
}
