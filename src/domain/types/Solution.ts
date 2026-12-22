export type Solution = {
  routes: number[][];
  unassigned: number[];
  totalCost: number;
  feasible: boolean;
  violationMinutes: number;
  durationMinutes?: number;
};
