import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ComparisonTable } from "@/features/routes/components/solution/ComparisonTable";
import { getSolutionDuration } from "@/features/solutions/getSolutionDuration";

const unused = {
  totalWorkTime: 0,
  totalBreakTime: 0,
  totalRestTime: 0,
  stops: [],
};
const truck = {
  totalWorkTime: 1389,
  totalBreakTime: 135,
  totalRestTime: 1830,
  stops: [{}],
};

describe("getSolutionDuration", () => {
  it("includes work, breaks and rests", () => {
    expect(getSolutionDuration([unused, unused, truck])).toBe(55 * 60 + 54);
  });

  it("is the time of the longest route, as vehicles drive in parallel", () => {
    expect(
      getSolutionDuration([truck, { ...truck, totalWorkTime: 100 }]),
    ).toBe(3354);
  });

  it("handles solutions without vehicles or saved times", () => {
    expect(getSolutionDuration([])).toBe(0);
    expect(
      getSolutionDuration([
        { totalWorkTime: 60, totalBreakTime: null, totalRestTime: null },
      ]),
    ).toBe(60);
  });
});

describe("ComparisonTable vehicles", () => {
  afterEach(cleanup);

  const vehiclesRow = (vehicleRoutes: object[]) => {
    render(<ComparisonTable solution={{ vehicleRoutes }} />);
    const row = screen.getByText("Pojazdy").closest("tr")!;
    return Array.from(row.cells, (cell) => cell.textContent);
  };

  it("compares against a naive route driven by one vehicle", () => {
    expect(vehiclesRow([unused, unused, truck])).toEqual([
      "Pojazdy",
      "1",
      "1",
      "0",
    ]);
  });

  it("shows additional vehicles with a sign", () => {
    expect(vehiclesRow([truck, truck, truck])[3]).toBe("+2");
  });
});
