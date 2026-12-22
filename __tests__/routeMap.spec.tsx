import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { getRouteGeometry } = vi.hoisted(() => ({ getRouteGeometry: vi.fn() }));
vi.mock("@/lib/osrm/getRouteGeometry", () => ({ getRouteGeometry }));

import RouteMap from "@/features/routes/components/map/RouteMap";

const depot = { id: "depot", name: "Depot", latitude: 52, longitude: 21 };
const vehicleRoutes = [
  {
    vehicleIndex: 0,
    stops: [{ id: "A", name: "A", latitude: 50, longitude: 20 }],
  },
];

describe("RouteMap", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it.each(["resolves", "fails"])(
    "does not draw on a removed map when OSRM %s late",
    async (outcome) => {
      const errors = vi.spyOn(console, "error").mockImplementation(() => {});
      const warnings = vi.spyOn(console, "warn").mockImplementation(() => {});

      let finish = () => {};
      getRouteGeometry.mockReturnValue(
        new Promise((resolve, reject) => {
          finish = () =>
            outcome === "resolves"
              ? resolve([
                  [21, 52],
                  [20, 50],
                ])
              : reject(new Error("OSRM unavailable"));
        }),
      );

      const { unmount } = render(
        <RouteMap depot={depot} vehicleRoutes={vehicleRoutes} returnToDepot />,
      );
      unmount();
      finish();
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(errors).not.toHaveBeenCalled();
      expect(warnings).not.toHaveBeenCalled();
    },
  );
});
