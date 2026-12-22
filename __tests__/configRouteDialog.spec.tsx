import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfigRouteDialog } from "@/features/routes/components/ConfigRouteDialog";

const savedRoute = {
  id: "route-1",
  name: "Route",
  description: null,
  vehicleCount: 3,
  workStartMinutes: 480,
  workEndMinutes: 1020,
  maxWorkDurationMinutes: 480,
  returnToDepot: true,
  ratePerKm: 3.4,
  driverMode: "TRUCK",
  optimizationGoal: "CHEAPEST",
  courierBreakAfterMinutes: null,
  courierBreakDurationMinutes: null,
};

const zIndexOf = (element: Element | null) =>
  Number(element?.className.match(/(?:^|\s)z-\[?(\d+)\]?/)?.[1]);

describe("ConfigRouteDialog", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  async function openDialog(overrides: object = {}) {
    let route = { ...savedRoute, ...overrides };
    const updates: Record<string, unknown>[] = [];

    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method === "PATCH") {
          const body = JSON.parse(String(init.body));
          updates.push(body);
          route = { ...route, ...body };
        }
        return { ok: true, json: async () => ({ data: route }) };
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ConfigRouteDialog routeId="route-1" />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByText(/Konfiguruj trasę/));
    await screen.findByDisplayValue("Route");

    return updates;
  }

  const chooseGoal = async (current: string, next: string) => {
    fireEvent.click(screen.getByText(current).closest("button")!);
    const option = await screen.findByRole("option", { name: next });
    fireEvent.pointerDown(option, { pointerType: "mouse" });
    fireEvent.click(option);
    await waitFor(() =>
      expect(
        document.querySelector('[data-slot="select-value"]')!.textContent,
      ).toBe(next),
    );
  };

  it("opens the list of goals above the dialog", async () => {
    await openDialog();
    fireEvent.click(screen.getByText("Najtaniej").closest("button")!);
    await screen.findByRole("option", { name: "Najszybciej" });

    const list = document.querySelector('[data-slot="select-content"]');
    const dialog = document.querySelector('[data-slot="dialog-content"]');

    expect(zIndexOf(list!.parentElement)).toBeGreaterThan(zIndexOf(dialog));
  });

  it.each([3.4, null])(
    "saves a changed goal (rate per km: %s)",
    async (ratePerKm) => {
      const updates = await openDialog({ ratePerKm });

      await chooseGoal("Najtaniej", "Najszybciej");
      fireEvent.click(screen.getByText("Zapisz zmiany"));

      await waitFor(() => expect(updates).toHaveLength(1));
      expect(updates[0].optimizationGoal).toBe("FASTEST");
    },
  );

  it("lets the goal be changed back", async () => {
    const updates = await openDialog({ optimizationGoal: "FASTEST" });

    await chooseGoal("Najszybciej", "Najtaniej");
    fireEvent.click(screen.getByText("Zapisz zmiany"));

    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0].optimizationGoal).toBe("CHEAPEST");
  });
});
