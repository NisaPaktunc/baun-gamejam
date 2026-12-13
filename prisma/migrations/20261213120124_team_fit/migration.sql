-- CreateEnum
CREATE TYPE "SkillLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- AlterTable
ALTER TABLE "Application" ADD COLUMN     "flexibleRole" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "primaryArchetype" TEXT,
ADD COLUMN     "secondaryArchetype" TEXT,
ADD COLUMN     "skillLevel" "SkillLevel",
ADD COLUMN     "teamFitConsentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "TeamGeneration" ADD COLUMN     "insights" JSONB;
