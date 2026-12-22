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
    const sameTime = {
      driverMode: "NONE",
      workStartMinutes: 480,
      workEndMinutes: 480,
    };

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

describe("route update and driverMode", () => {
  it("does not touch driverMode when it is not part of the update", () => {
    expect(updateRouteSchema.parse({ name: "Renamed" })).toEqual({
      name: "Renamed",
    });
  });

  it("keeps an explicitly sent driverMode", () => {
    expect(updateRouteSchema.parse({ driverMode: "NONE" }).driverMode).toBe(
      "NONE",
    );
  });

  it("still defaults a new route to TRUCK", () => {
    const { driverMode, ...withoutMode } = validRoute;

    expect(createRouteSchema.parse(withoutMode).driverMode).toBe(driverMode);
  });
});
