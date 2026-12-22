import { Constraints } from "@/domain/types/Constraints";
import { Route } from "@/generated/prisma/client";
import { DEFAULT_EU_DRIVING_RULES } from "@/lib/drivingRules";

const MINUTES_PER_DAY = 1440;

export function mapConstraintsToDomain(route: Route): Constraints {
  const base: Constraints = {
    workStartMinutes: route.workStartMinutes,
    workEndMinutes: route.workEndMinutes,
    maxWorkDurationMinutes: route.maxWorkDurationMinutes,
    returnToDepot: route.returnToDepot,
    minimizeDuration: route.optimizationGoal === "FASTEST",
  };

  switch (route.driverMode) {
    case "TRUCK":
      // The working day of a truck driver is limited by EU rules alone, so the
      // saved shift end and work limit are ignored.
      return {
        ...base,
        workEndMinutes: route.workStartMinutes + MINUTES_PER_DAY,
        maxWorkDurationMinutes: MINUTES_PER_DAY,
        drivingRules: DEFAULT_EU_DRIVING_RULES,
      };
    case "COURIER":
      return {
        ...base,
        breakRules:
          route.courierBreakAfterMinutes != null &&
          route.courierBreakDurationMinutes != null
            ? {
                afterMinutes: route.courierBreakAfterMinutes,
                breakDurationMinutes: route.courierBreakDurationMinutes,
              }
            : undefined,
      };

    case "NONE":
      return base;
    default:
      throw new Error(
        `Unhandled driverMode: ${route.driverMode satisfies never}`,
      );
  }
}
