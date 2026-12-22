export type SolutionScore = {
  totalCost: number;
  violationMinutes: number;
};

const EPSILON = 1e-9;


export function isBetterSolution(
  candidate: SolutionScore,
  currentBest: SolutionScore,
): boolean {
  if (candidate.violationMinutes < currentBest.violationMinutes - EPSILON) {
    return true;
  }
  if (candidate.violationMinutes > currentBest.violationMinutes + EPSILON) {
    return false;
  }
  return candidate.totalCost < currentBest.totalCost - EPSILON;
}

export function sumScores(scores: SolutionScore[]): SolutionScore {
  return scores.reduce<SolutionScore>(
    (acc, s) => ({
      totalCost: acc.totalCost + s.totalCost,
      violationMinutes: acc.violationMinutes + s.violationMinutes,
    }),
    { totalCost: 0, violationMinutes: 0 },
  );
}
