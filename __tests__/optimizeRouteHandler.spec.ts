import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  limit: vi.fn(),
  run: vi.fn(),
  save: vi.fn(),
  saveFailed: vi.fn(),
}));

vi.mock("@/lib/rateLimit", () => ({
  optimizeRateLimit: { limit: mocks.limit },
}));
vi.mock("@/shared/utils/require-route-owner", () => ({
  requireRouteOwner: async () => ({ ok: true, userId: "user-1", route: {} }),
}));
vi.mock("@/modules/routes/services/run-optimatization.service", () => ({
  runOptimizationService: mocks.run,
}));
vi.mock("@/modules/routes/services/save-OptimizationResult.service", () => ({
  saveOptimizationResultService: mocks.save,
}));
vi.mock("@/modules/optimization/repositories/optimization-repository", () => ({
  saveFailedSolution: mocks.saveFailed,
}));

import { POST } from "@/app/api/routes/[id]/optimize/route";

const post = () =>
  POST(new Request("http://localhost/optimize", { method: "POST" }), {
    params: Promise.resolve({ id: "route-1" }),
  });

describe("POST /api/routes/[id]/optimize rate limit", () => {
  beforeEach(() => {
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.run.mockResolvedValue({ dto: {} });
  });

  it("returns 429 without running the solver when the limit is exceeded", async () => {
    mocks.limit.mockResolvedValue({
      success: false,
      limit: 3,
      remaining: 0,
      reset: 1_000,
    });

    const response = await post();

    expect(response.status).toBe(429);
    expect(response.headers.get("X-RateLimit-Limit")).toBe("3");
    expect(response.headers.get("X-RateLimit-Reset")).toBe("1000");
    expect(mocks.run).not.toHaveBeenCalled();
    expect(mocks.saveFailed).not.toHaveBeenCalled();
  });

  it("runs the solver within the limit, counted per user", async () => {
    mocks.limit.mockResolvedValue({
      success: true,
      limit: 3,
      remaining: 2,
      reset: 1_000,
    });

    const response = await post();

    expect(response.status).toBe(200);
    expect(mocks.limit).toHaveBeenCalledWith("user-1");
    expect(mocks.run).toHaveBeenCalledTimes(1);
  });
});
