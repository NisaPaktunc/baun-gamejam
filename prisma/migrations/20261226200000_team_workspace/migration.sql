-- AlterTable
ALTER TABLE "Team" ADD COLUMN "workspace" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Team_eventId_workspace_key" ON "Team"("eventId", "workspace");
