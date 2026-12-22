"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { addDepotMarker } from "./helpers/addDepotMarker";
import { addVehicleMarkers } from "./helpers/addVehicleMarkers";
import { Stop, VehicleRoute } from "./types";
import { addVehicleRoute } from "./helpers/addVehicleRoute";

type Props = {
  depot: Stop;
  vehicleRoutes: VehicleRoute[];
  returnToDepot: boolean;
};

export default function RouteMap({
  depot,
  vehicleRoutes,
  returnToDepot,
}: Props) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current).setView(
      [depot.latitude, depot.longitude],
      12,
    );

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);

    addDepotMarker(depot, map);
    addVehicleMarkers(map, vehicleRoutes);

    const abortController = new AbortController();

    const drawRoutes = async () => {
      for (const vr of vehicleRoutes) {
        if (abortController.signal.aborted) return;
        await addVehicleRoute(
          map,
          vr,
          returnToDepot,
          depot,
          abortController.signal,
        );
      }
    };

    drawRoutes().catch(console.error);

    mapRef.current = map;

    return () => {
      abortController.abort();
      map.remove();
      mapRef.current = null;
    };
  }, [depot, vehicleRoutes, returnToDepot]);

  return <div ref={containerRef} style={{ height: "100%", width: "100%" }} />;
}
