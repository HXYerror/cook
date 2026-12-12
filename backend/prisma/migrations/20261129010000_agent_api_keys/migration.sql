BEGIN;

CREATE TYPE "AgentKeyScope" AS ENUM ('READ_ONLY', 'READ_WRITE');

CREATE TABLE "AgentApiKey" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "prefix" VARCHAR(16) NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "scope" "AgentKeyScope" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "ownerId" TEXT NOT NULL,
    CONSTRAINT "AgentApiKey_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AgentApiKey_tokenHash_key" ON "AgentApiKey"("tokenHash");
CREATE INDEX "AgentApiKey_ownerId_idx" ON "AgentApiKey"("ownerId");
ALTER TABLE "AgentApiKey" ADD CONSTRAINT "AgentApiKey_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
