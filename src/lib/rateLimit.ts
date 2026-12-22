import prisma from "@/lib/prisma";

type RateLimitOptions = {
  prefix: string;
  limit: number;
  windowSeconds: number;
};

export type RateLimitResult = {
  success: boolean;
  limit: number;
  remaining: number;

  reset: number;
};


export function createRateLimit({
  prefix,
  limit,
  windowSeconds,
}: RateLimitOptions) {
  return {
    async limit(identifier: string): Promise<RateLimitResult> {
      const key = `${prefix}:${identifier}`;

      const [row] = await prisma.$queryRaw<
        { count: number; resetMs: number }[]
      >`
        INSERT INTO "RateLimit" AS r ("key", "count", "resetAt")
        VALUES (${key}, 1, now() + make_interval(secs => ${windowSeconds}::double precision))
        ON CONFLICT ("key") DO UPDATE SET
          "count" = CASE WHEN r."resetAt" <= now() THEN 1 ELSE r."count" + 1 END,
          "resetAt" = CASE WHEN r."resetAt" <= now() THEN EXCLUDED."resetAt" ELSE r."resetAt" END
        RETURNING
          "count",
          (EXTRACT(EPOCH FROM "resetAt") * 1000)::double precision AS "resetMs"
      `;

      return {
        success: row.count <= limit,
        limit,
        remaining: Math.max(0, limit - row.count),
        reset: Math.round(row.resetMs),
      };
    },
  };
}

export const optimizeRateLimit = createRateLimit({
  prefix: "optimize",
  limit: 3,
  windowSeconds: 60,
});
