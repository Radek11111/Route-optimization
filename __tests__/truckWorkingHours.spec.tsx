import { cleanup, render, screen } from "@testing-library/react";
import { FormProvider } from "react-hook-form";
import { afterEach, describe, expect, it } from "vitest";
import { routeCostEvaluator } from "@/domain/tps/evaluators/routeCostEvaluator";
import { useRouteForm } from "@/features/hook/useRouteForm";
import { RouteFormFields } from "@/features/routes/components/RouteFormFields";
import { mapConstraintsToDomain } from "@/modules/optimization/mappers/mapConstraintsToDomain";
import { createRouteSchema } from "@/modules/routes/schemas/create-route.schema";
import { RouteType } from "@/types/RouteType";

type DriverMode = RouteType["driverMode"];

const route = (driverMode: DriverMode, workStartMinutes = 480) => ({
  name: "Route",
  vehicleCount: 1,
  workStartMinutes,
  workEndMinutes: 1020,
  maxWorkDurationMinutes: 480,
  returnToDepot: true,
  driverMode,
  courierBreakAfterMinutes: 240,
  courierBreakDurationMinutes: 30,
});

const toDomain = (driverMode: DriverMode, workStartMinutes?: number) =>
  mapConstraintsToDomain(
    route(driverMode, workStartMinutes) as Parameters<
      typeof mapConstraintsToDomain
    >[0],
  );

describe("TRUCK working hours in the solver", () => {
  // Six stops and 19.5 h of driving, like a typical long-distance route.
  const points = Array.from({ length: 7 }, (_, i) => ({
    id: String(i),
    latitude: 0,
    longitude: 0,
    serviceTimeMinutes: i === 0 ? 0 : 37,
  }));
  const matrix = points.map((_, i) => points.map((_, j) => (i === j ? 0 : 167)));

  it("is limited by EU rules only, not by the saved shift", () => {
    for (const start of [0, 480, 1320]) {
      const { feasible, breakdown } = routeCostEvaluator(
        [1, 2, 3, 4, 5, 6],
        matrix,
        points,
        toDomain("TRUCK", start),
      );

      expect(feasible).toBe(true);
      expect(breakdown.restTime).toBe(540);
    }
  });

  it("keeps the shift and the work limit for the other modes", () => {
    for (const mode of ["COURIER", "NONE"] as const) {
      expect(toDomain(mode)).toMatchObject({
        workStartMinutes: 480,
        workEndMinutes: 1020,
        maxWorkDurationMinutes: 480,
      });
    }
  });
});

describe("TRUCK working hours in the form", () => {
  afterEach(cleanup);

  function Form({ driverMode }: { driverMode: DriverMode }) {
    const form = useRouteForm({
      ...route(driverMode),
      id: "1",
    } as unknown as RouteType);
    return (
      <FormProvider {...form}>
        <RouteFormFields />
      </FormProvider>
    );
  }

  it("asks a truck only for the start of the route", async () => {
    render(<Form driverMode="TRUCK" />);

    expect(await screen.findByText("Początek trasy")).toBeTruthy();
    expect(screen.queryByText("Koniec zmiany")).toBeNull();
    expect(screen.queryByText("Maks. aktywny czas pracy (minuty)")).toBeNull();
  });

  it("asks a courier for the whole shift", async () => {
    render(<Form driverMode="COURIER" />);

    expect(await screen.findByText("Początek zmiany")).toBeTruthy();
    expect(screen.getByText("Koniec zmiany")).toBeTruthy();
    expect(screen.getByText("Maks. aktywny czas pracy (minuty)")).toBeTruthy();
  });

  it("does not block a truck because of the hidden end of the shift", () => {
    const sameHours = (mode: DriverMode) =>
      createRouteSchema.safeParse(route(mode, 1020)).success;

    expect(sameHours("TRUCK")).toBe(true);
    expect(sameHours("COURIER")).toBe(false);
  });
});
