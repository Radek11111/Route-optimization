import { cleanup, render, screen } from "@testing-library/react";
import { FormProvider } from "react-hook-form";
import { afterEach, describe, expect, it } from "vitest";
import { solutionCostEvaluator } from "@/domain/tps/evaluators/solutionCostEvaluator";
import { multiStartSolver } from "@/domain/tps/solver/multiStartSolver";
import { isBetterSolution } from "@/domain/tps/utils/isBetterSolution";
import { Constraints } from "@/domain/types/Constraints";
import { Point } from "@/domain/types/Point";
import { useRouteForm } from "@/features/hook/useRouteForm";
import { RouteFormFields } from "@/features/routes/components/RouteFormFields";
import { ComparisonTable } from "@/features/routes/components/solution/ComparisonTable";
import { DEFAULT_EU_DRIVING_RULES } from "@/lib/drivingRules";
import { mapConstraintsToDomain } from "@/modules/optimization/mappers/mapConstraintsToDomain";
import { createRouteSchema } from "@/modules/routes/schemas/create-route.schema";
import { updateRouteSchema } from "@/modules/routes/schemas/update-route-schema";
import { createSeededRandom } from "./helpers/seededRandom";

const truck: Constraints = {
  workStartMinutes: 480,
  workEndMinutes: 1920,
  maxWorkDurationMinutes: 1440,
  returnToDepot: true,
  drivingRules: DEFAULT_EU_DRIVING_RULES,
};

function solve(
  coordinates: number[][],
  minimizeDuration: boolean,
  serviceTimeMinutes = 60,
) {
  const constraints = { ...truck, minimizeDuration };
  const matrix = coordinates.map(([x1, y1]) =>
    coordinates.map(([x2, y2]) => Math.round(Math.hypot(x1 - x2, y1 - y2))),
  );
  const points: Point[] = coordinates.map((_, i) => ({
    id: String(i),
    latitude: 0,
    longitude: 0,
    serviceTimeMinutes: i === 0 ? 0 : serviceTimeMinutes,
  }));
  const solution = multiStartSolver({
    matrix,
    points,
    constraints,
    depotIndex: 0,
    vehicleCount: 3,
    rng: createSeededRandom(1),
  });
  const cost = solutionCostEvaluator(
    solution.routes,
    matrix,
    points,
    constraints,
    0,
  );

  return {
    usedVehicles: solution.routes.filter((route) => route.length > 0).length,
    duration: cost.durationMinutes,
    totalCost: cost.totalCost,
    feasible: cost.feasible,
  };
}

describe("optimization goal in the solver", () => {
  // Three clients next to each other, far from the depot.
  const cluster = [
    [0, 0],
    [200, 0],
    [205, 0],
    [210, 0],
  ];

  it("serves a distant cluster with one vehicle when minimizing cost", () => {
    expect(solve(cluster, false).usedVehicles).toBe(1);
  });

  it("uses all vehicles when that finishes earlier", () => {
    const fastest = solve(cluster, true);

    expect(fastest.usedVehicles).toBe(3);
    // The farthest client: 210 min there, break, 60 min of service, 210 back.
    expect(fastest.duration).toBe(210 + 60 + 210 + 45);
  });

  it("trades cost for duration on random routes", () => {
    const random = createSeededRandom(11);

    for (let i = 0; i < 5; i++) {
      const coordinates = Array.from({ length: 11 }, () => [
        random() * 400,
        random() * 400,
      ]);
      const cheapest = solve(coordinates, false);
      const fastest = solve(coordinates, true);

      expect(cheapest.feasible && fastest.feasible).toBe(true);
      expect(fastest.duration).toBeLessThanOrEqual(cheapest.duration);
      expect(cheapest.totalCost).toBeLessThanOrEqual(fastest.totalCost);
    }
  });

  it("compares the longest route after unassigned points and before cost", () => {
    const score = (longestRouteMinutes: number, unassignedCount: number) => ({
      violationMinutes: 0,
      unassignedCount,
      longestRouteMinutes,
      totalCost: 1000 - longestRouteMinutes,
    });

    expect(isBetterSolution(score(10, 0), score(20, 0))).toBe(true);
    expect(isBetterSolution(score(10, 1), score(20, 0))).toBe(false);
  });
});

const route = {
  name: "Route",
  vehicleCount: 1,
  workStartMinutes: 480,
  workEndMinutes: 1020,
  maxWorkDurationMinutes: 480,
  returnToDepot: true,
  driverMode: "TRUCK" as const,
};

describe("optimization goal of a route", () => {
  afterEach(cleanup);

  it("is CHEAPEST for a new route and untouched by unrelated updates", () => {
    expect(createRouteSchema.parse(route).optimizationGoal).toBe("CHEAPEST");
    expect(updateRouteSchema.parse({ name: "Renamed" })).toEqual({
      name: "Renamed",
    });
    expect(
      updateRouteSchema.parse({ optimizationGoal: "FASTEST" }).optimizationGoal,
    ).toBe("FASTEST");
  });

  it("is passed to the solver", () => {
    const toDomain = (optimizationGoal: string) =>
      mapConstraintsToDomain({ ...route, optimizationGoal } as Parameters<
        typeof mapConstraintsToDomain
      >[0]);

    expect(toDomain("FASTEST").minimizeDuration).toBe(true);
    expect(toDomain("CHEAPEST").minimizeDuration).toBe(false);
  });

  it("can be chosen in the form", () => {
    function Form() {
      const form = useRouteForm();
      return (
        <FormProvider {...form}>
          <RouteFormFields />
        </FormProvider>
      );
    }
    render(<Form />);

    expect(screen.getByText("Cel optymalizacji")).toBeTruthy();
  });
});

describe("solution longer than the naive route", () => {
  afterEach(cleanup);

  it("is not presented as a saving", () => {
    render(
      <ComparisonTable
        solution={{
          vehicleRoutes: [],
          naiveDistanceKm: 1000,
          totalDistanceKm: 1200,
          savedDistanceKm: -200,
          savedPercent: -20,
        }}
      />,
    );

    expect(screen.getByText("+200.0 km (+20%)")).toBeTruthy();
    expect(screen.queryByText(/Solver skrócił/)).toBeNull();
    expect(screen.getByText(/dłuższa o 200.0 km/)).toBeTruthy();
  });
});
