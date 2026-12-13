-- CreateTable
CREATE TABLE "Avatar" (
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "base" TEXT NOT NULL,
    "skin" TEXT NOT NULL,
    "hair" TEXT NOT NULL,
    "hairColor" TEXT NOT NULL,
    "eyes" TEXT NOT NULL,
    "brows" TEXT NOT NULL,
    "top" TEXT NOT NULL,
    "topColor" TEXT NOT NULL,
    "bottom" TEXT NOT NULL,
    "bottomColor" TEXT NOT NULL,
    "shoes" TEXT NOT NULL,
    "accessory" TEXT NOT NULL,
    "accessoryColor" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Avatar_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "CosmeticUnlock" (
    "itemKey" TEXT NOT NULL,
    "requiredLevel" INTEGER NOT NULL,

    CONSTRAINT "CosmeticUnlock_pkey" PRIMARY KEY ("itemKey")
);

-- CreateTable
CREATE TABLE "ProgressionConfig" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "xpPerAttendance" INTEGER NOT NULL DEFAULT 10,
    "xpPerTeam" INTEGER NOT NULL DEFAULT 50,
    "xpPerGame" INTEGER NOT NULL DEFAULT 100,
    "xpPerCertificate" INTEGER NOT NULL DEFAULT 30,
    "levelThresholds" INTEGER[],
    "titles" JSONB NOT NULL,

    CONSTRAINT "ProgressionConfig_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Avatar" ADD CONSTRAINT "Avatar_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
