import { describe, expect, it } from "vitest";
import { createRouteSchema } from "@/modules/routes/schemas/create-route.schema";
import { updateRouteSchema } from "@/modules/routes/schemas/update-route-schema";

const validRoute = {
  name: "Route",
  vehicleCount: 1,
  workStartMinutes: 480,
  workEndMinutes: 1020,
  maxWorkDurationMinutes: 480,
  returnToDepot: true,
  driverMode: "TRUCK",
};

const createIsValid = (overrides: object) =>
  createRouteSchema.safeParse({ ...validRoute, ...overrides }).success;

describe("route working hours validation", () => {
  it("accepts day and night shifts", () => {
    expect(createIsValid({})).toBe(true);
    expect(createIsValid({ workStartMinutes: 1320, workEndMinutes: 360 })).toBe(
      true,
    );
  });

  it("accepts a shift covering the whole day", () => {
    expect(createIsValid({ workStartMinutes: 0, workEndMinutes: 1440 })).toBe(
      true,
    );
  });

  it("rejects hours outside of a single day", () => {
    expect(createIsValid({ workStartMinutes: 1440 })).toBe(false);
    expect(createIsValid({ workEndMinutes: 1441 })).toBe(false);
  });

  it("rejects a shift that starts and ends at the same time", () => {
    const sameTime = { workStartMinutes: 480, workEndMinutes: 480 };

    expect(createIsValid(sameTime)).toBe(false);
    expect(updateRouteSchema.safeParse(sameTime).success).toBe(false);
  });

  it("rejects zero working time", () => {
    expect(createIsValid({ maxWorkDurationMinutes: 0 })).toBe(false);
  });

  it("still allows updating only one end of the shift", () => {
    expect(updateRouteSchema.safeParse({ workEndMinutes: 480 }).success).toBe(
      true,
    );
  });
});
