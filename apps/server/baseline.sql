-- Generated from the live Turso database.

-- CreateTable
CREATE TABLE "Achievement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "earnedAt" DATETIME NOT NULL,
    "habitId" TEXT,
    CONSTRAINT "Achievement_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "Habit" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Assignment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "assignmentType" TEXT NOT NULL,
    "courseId" TEXT,
    CONSTRAINT "Assignment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Assignment_id_fkey" FOREIGN KEY ("id") REFERENCES "Item" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Course" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "name" TEXT NOT NULL,
            "instructor" TEXT,
            "location" TEXT,
            "icon" TEXT NOT NULL,
            "recurrenceId" TEXT NOT NULL,
            CONSTRAINT "Course_recurrenceId_fkey" FOREIGN KEY ("recurrenceId") REFERENCES "Recurrence" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
        );

-- CreateTable
CREATE TABLE "DayEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" DATETIME NOT NULL,
    "mood" TEXT,
    "photo" TEXT,
    "focus" TEXT,
    "songInfoId" TEXT,
    CONSTRAINT "DayEntry_songInfoId_fkey" FOREIGN KEY ("songInfoId") REFERENCES "SongInfo" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Deadline" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "category" TEXT NOT NULL,
    CONSTRAINT "Deadline_id_fkey" FOREIGN KEY ("id") REFERENCES "Item" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Habit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "currentStreak" INTEGER NOT NULL,
    "longestStreak" INTEGER NOT NULL,
    "recurrenceId" TEXT NOT NULL, "targetQuantity" INTEGER, "unit" TEXT,
    CONSTRAINT "Habit_recurrenceId_fkey" FOREIGN KEY ("recurrenceId") REFERENCES "Recurrence" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "HabitCompletion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "completedAt" DATETIME NOT NULL,
    "habitId" TEXT NOT NULL, "quantity" INTEGER,
    CONSTRAINT "HabitCompletion_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "Habit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Highlight" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "title" TEXT NOT NULL,
            "detail" TEXT,
            "icon" TEXT NOT NULL,
            "weeklyRecapId" TEXT NOT NULL,
            CONSTRAINT "Highlight_weeklyRecapId_fkey" FOREIGN KEY ("weeklyRecapId") REFERENCES "WeeklyRecap" ("id") ON DELETE CASCADE ON UPDATE CASCADE
        );

-- CreateTable
CREATE TABLE "Item" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "startDate" DATETIME NOT NULL,
    "time" DATETIME,
    "status" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "recurrenceId" TEXT,
    CONSTRAINT "Item_recurrenceId_fkey" FOREIGN KEY ("recurrenceId") REFERENCES "Recurrence" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Person" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Recurrence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "frequency" TEXT NOT NULL,
    "interval" INTEGER NOT NULL,
    "daysOfWeek" TEXT,
    "endCondition" TEXT NOT NULL,
    "endDate" DATETIME,
    "occurrenceCount" INTEGER,
    "time" DATETIME
);

-- CreateTable
CREATE TABLE "SocialEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "endDate" DATETIME NOT NULL,
    "location" TEXT,
    CONSTRAINT "SocialEvent_id_fkey" FOREIGN KEY ("id") REFERENCES "Item" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SongInfo" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "spotifyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "artist" TEXT NOT NULL,
    "albumArtUrl" TEXT
);

-- CreateTable
CREATE TABLE "WeeklyRecap" (
            "id" TEXT NOT NULL PRIMARY KEY,
            "weekStartDate" DATETIME NOT NULL,
            "moodTrend" TEXT,
            "completionRate" REAL NOT NULL,
            "tasksCompletedCount" INTEGER NOT NULL,
            "highlightPhoto" TEXT,
            "songInfoId" TEXT,
            CONSTRAINT "WeeklyRecap_songInfoId_fkey" FOREIGN KEY ("songInfoId") REFERENCES "SongInfo" ("id") ON DELETE SET NULL ON UPDATE CASCADE
        );

-- CreateTable
CREATE TABLE "_PersonToSocialEvent" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_PersonToSocialEvent_A_fkey" FOREIGN KEY ("A") REFERENCES "Person" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_PersonToSocialEvent_B_fkey" FOREIGN KEY ("B") REFERENCES "SocialEvent" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Course_recurrenceId_key" ON "Course"("recurrenceId");

-- CreateIndex
CREATE UNIQUE INDEX "DayEntry_songInfoId_key" ON "DayEntry"("songInfoId");

-- CreateIndex
CREATE UNIQUE INDEX "HabitCompletion_habitId_completedAt_key" ON "HabitCompletion"("habitId", "completedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Habit_recurrenceId_key" ON "Habit"("recurrenceId");

-- CreateIndex
CREATE UNIQUE INDEX "Item_recurrenceId_key" ON "Item"("recurrenceId");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyRecap_songInfoId_key" ON "WeeklyRecap"("songInfoId");

-- CreateIndex
CREATE UNIQUE INDEX "_PersonToSocialEvent_AB_unique" ON "_PersonToSocialEvent"("A", "B");

-- CreateIndex
CREATE INDEX "_PersonToSocialEvent_B_index" ON "_PersonToSocialEvent"("B");
