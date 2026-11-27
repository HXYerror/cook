ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "settings" JSONB;
ALTER TABLE "Dish" ADD COLUMN IF NOT EXISTS "coverImageUrl" TEXT;
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "relatedEntityId" TEXT;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'Notification' AND column_name = 'payload') THEN
    UPDATE "Notification" SET "relatedEntityId" = COALESCE("payload"->>'orderId', "payload"->>'menuId') WHERE "relatedEntityId" IS NULL;
    ALTER TABLE "Notification" DROP COLUMN "payload";
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS "OrderCollaborator" (
  "permission" "PermissionLevel" NOT NULL,
  "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "orderId" TEXT NOT NULL REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  PRIMARY KEY ("orderId", "userId")
);
CREATE TABLE IF NOT EXISTS "CalendarShare" (
  "ownerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "viewerId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  PRIMARY KEY ("ownerId", "viewerId")
);
CREATE INDEX IF NOT EXISTS "CalendarShare_viewerId_idx" ON "CalendarShare"("viewerId");
