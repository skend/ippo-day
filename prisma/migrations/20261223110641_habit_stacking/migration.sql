-- AlterTable
ALTER TABLE "Habit" ADD COLUMN     "stackedAfterId" TEXT,
ALTER COLUMN "reward" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Habit" ADD CONSTRAINT "Habit_stackedAfterId_fkey" FOREIGN KEY ("stackedAfterId") REFERENCES "Habit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
