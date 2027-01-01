-- CreateEnum
CREATE TYPE "event_category" AS ENUM ('study', 'social', 'sports', 'arts', 'community', 'other');

-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "organizer_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "event_category" NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "location" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "registration_count" INTEGER NOT NULL DEFAULT 0,
    "registration_deadline" TIMESTAMPTZ(3) NOT NULL,
    "image_key" TEXT,
    "canceled_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "events_starts_at_id_idx" ON "events"("starts_at", "id");

-- CreateIndex
CREATE INDEX "events_organizer_id_starts_at_id_idx" ON "events"("organizer_id", "starts_at", "id");

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_organizer_id_fkey" FOREIGN KEY ("organizer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- schema.prisma に書けない CHECK 制約（docs/04_database.md の3章）
ALTER TABLE "events"
    ADD CONSTRAINT "events_title_length" CHECK (char_length("title") BETWEEN 1 AND 60),
    ADD CONSTRAINT "events_description_length" CHECK (char_length("description") BETWEEN 1 AND 2000),
    ADD CONSTRAINT "events_location_length" CHECK (char_length("location") BETWEEN 1 AND 100),
    ADD CONSTRAINT "events_period" CHECK ("ends_at" > "starts_at"),
    ADD CONSTRAINT "events_deadline" CHECK ("registration_deadline" <= "starts_at"),
    ADD CONSTRAINT "events_capacity_range" CHECK ("capacity" BETWEEN 1 AND 1000),
    ADD CONSTRAINT "events_registration_count_range" CHECK ("registration_count" BETWEEN 0 AND "capacity");
