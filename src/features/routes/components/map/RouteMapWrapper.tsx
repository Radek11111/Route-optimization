"use client";
import { useMemo } from "react";
import dynamic from "next/dynamic";
import { useRoute } from "../../api/useRoute";
import { usePoints } from "../../api/usePoints";
import { useSolution } from "../../api/useSolution";
import { Stop } from "./types";

export const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-screen">
      Ładowanie mapy...
    </div>
  ),
});

type Props = {
  routeId: string;
  mode: "EDIT" | "SOLUTION";
};

function toStop({ id, name, latitude, longitude }: Stop): Stop {
  return { id, name, latitude, longitude };
}

export function RouteMapWrapper({ routeId, mode }: Props) {
  const { data: route } = useRoute(routeId);
  const { data: points } = usePoints(routeId);
  const { data: solution } = useSolution(routeId);

  // Stable references: new ones would remove the map and draw it from scratch.
  const depotPoint = route?.depotPoint;
  const depot = useMemo(
    () =>
      depotPoint && {
        id: depotPoint.id,
        name: depotPoint.name,
        latitude: depotPoint.latitude,
        longitude: depotPoint.longitude,
      },
    [depotPoint],
  );
  const editRoutes = useMemo(
    () => (points?.length ? [{ vehicleIndex: 0, stops: points.map(toStop) }] : []),
    [points],
  );
  const vehicleRoutes = useMemo(
    () =>
      (solution?.vehicleRoutes ?? []).map((vr: any) => ({
        vehicleIndex: vr.vehicleIndex,
        stops: vr.stops.map((stop: any) => toStop(stop.point)),
      })),
    [solution],
  );

  if (!route || !depot) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        Ustaw depot żeby wyświetlić mapę
      </div>
    );
  }

  if (mode === "EDIT") {
    return (
      <RouteMap
        depot={depot}
        vehicleRoutes={editRoutes}
        returnToDepot={false}
      />
    );
  }

  if (!solution) {
    return (
      <div className="flex items-center justify-center h-full text-muted-foreground">
        Brak rozwiązania
      </div>
    );
  }

  return (
    <RouteMap
      depot={depot}
      vehicleRoutes={vehicleRoutes}
      returnToDepot={route.returnToDepot}
    />
  );
}
