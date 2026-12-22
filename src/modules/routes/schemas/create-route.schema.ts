import { z } from "zod";

export const routeSchemaShape = z.object({
  name: z.string().min(1).max(255),
  description: z.string().max(1000).optional(),
  vehicleCount: z.number().int().min(1).max(1000),
  workStartMinutes: z.number().int().min(0).max(1439),
  workEndMinutes: z.number().int().min(0).max(1440),
  maxWorkDurationMinutes: z.number().int().min(1),
  returnToDepot: z.boolean(),
  ratePerKm: z.number().optional(),

  driverMode: z.enum(["TRUCK", "COURIER", "NONE"]).default("TRUCK"),
  optimizationGoal: z.enum(["CHEAPEST", "FASTEST"]).default("CHEAPEST"),
  courierBreakAfterMinutes: z.number().int().min(1).optional(),
  courierBreakDurationMinutes: z.number().int().min(1).optional(),
});

function courierBreakRulesRefinement(
  data: Pick<
    z.infer<typeof routeSchemaShape>,
    "driverMode" | "courierBreakAfterMinutes" | "courierBreakDurationMinutes"
  >,
) {
  return (
    data.driverMode !== "COURIER" ||
    (data.courierBreakAfterMinutes != null &&
      data.courierBreakDurationMinutes != null)
  );
}

const REFINE_OPTIONS = {
  message: "Tryb kuriera wymaga podania przerwy po X minutach i jej długości",
  path: ["courierBreakAfterMinutes"]
};

export function shiftLengthRefinement(data: {
  driverMode?: "TRUCK" | "COURIER" | "NONE";
  workStartMinutes?: number;
  workEndMinutes?: number;
}) {
  return (
    data.driverMode === "TRUCK" ||
    data.workStartMinutes === undefined ||
    data.workStartMinutes !== data.workEndMinutes
  );
}

export const SHIFT_LENGTH_REFINE_OPTIONS = {
  message: "Początek i koniec zmiany nie mogą być takie same",
  path: ["workEndMinutes"],
};

export const createRouteSchema = routeSchemaShape
  .refine(courierBreakRulesRefinement, REFINE_OPTIONS)
  .refine(shiftLengthRefinement, SHIFT_LENGTH_REFINE_OPTIONS);

export type CreateRouteInput = z.infer<typeof createRouteSchema>;
