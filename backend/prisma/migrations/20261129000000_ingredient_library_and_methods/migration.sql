ALTER TABLE "Dish"
  ADD COLUMN "defaultMethodName" VARCHAR(80) NOT NULL DEFAULT '默认做法',
  ADD COLUMN "alternativeMethods" JSONB NOT NULL DEFAULT '[]';

CREATE TABLE "LibraryIngredient" (
  "id" TEXT NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "nameKey" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  CONSTRAINT "LibraryIngredient_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "LibraryIngredient_ownerId_nameKey_key" ON "LibraryIngredient" ("ownerId", "nameKey");
ALTER TABLE "LibraryIngredient" ADD CONSTRAINT "LibraryIngredient_ownerId_fkey"
  FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
