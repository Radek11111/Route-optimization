-- CreateEnum
CREATE TYPE "OptimizationGoal" AS ENUM ('CHEAPEST', 'FASTEST');

-- AlterTable
ALTER TABLE "Route" ADD COLUMN     "optimizationGoal" "OptimizationGoal" NOT NULL DEFAULT 'CHEAPEST';
