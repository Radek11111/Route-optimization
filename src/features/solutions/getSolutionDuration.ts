type VehicleTimes = {
  totalWorkTime: number | null;
  totalBreakTime: number | null;
  totalRestTime: number | null;
};

/**
 * Minutes from the common start until the last vehicle finishes.
 * totalWorkTime already covers driving, service and waiting.
 */
export function getSolutionDuration(vehicleRoutes: VehicleTimes[]): number {
  return Math.max(
    0,
    ...vehicleRoutes.map(
      (route) =>
        (route.totalWorkTime ?? 0) +
        (route.totalBreakTime ?? 0) +
        (route.totalRestTime ?? 0),
    ),
  );
}
