import { beforeEach, describe, expect, it, vi } from "vitest";

const { queryRaw } = vi.hoisted(() => ({ queryRaw: vi.fn() }));

vi.mock("@/lib/prisma", () => ({ default: { $queryRaw: queryRaw } }));

import { createRateLimit } from "@/lib/rateLimit";

describe("createRateLimit", () => {
  const rateLimit = createRateLimit({
    prefix: "optimize",
    limit: 3,
    windowSeconds: 60,
  });

  const respondWith = (count: number) =>
    queryRaw.mockResolvedValueOnce([{ count, resetMs: 1_000 }]);

  beforeEach(() => queryRaw.mockReset());

  it("allows requests up to and including the limit", async () => {
    respondWith(1);
    expect(await rateLimit.limit("user-1")).toEqual({
      success: true,
      limit: 3,
      remaining: 2,
      reset: 1_000,
    });

    respondWith(3);
    expect(await rateLimit.limit("user-1")).toMatchObject({
      success: true,
      remaining: 0,
    });
  });

  it("rejects requests above the limit without negative remaining", async () => {
    respondWith(5);

    expect(await rateLimit.limit("user-1")).toMatchObject({
      success: false,
      remaining: 0,
    });
  });

  it("counts each user separately under the limiter prefix", async () => {
    respondWith(1);
    await rateLimit.limit("user-1");

    expect(queryRaw.mock.calls[0]).toContain("optimize:user-1");
  });
});
