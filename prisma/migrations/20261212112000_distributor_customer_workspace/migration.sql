BEGIN;
ALTER TABLE "Distributor" ADD COLUMN "customerWorkspaceEnabled" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "RetailCustomer" (
  "id" TEXT PRIMARY KEY,
  "distributorId" TEXT NOT NULL REFERENCES "Distributor"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "passwordHash" TEXT,
  "inviteHash" TEXT UNIQUE,
  "inviteExpiresAt" TIMESTAMP(3),
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("distributorId","email"),
  UNIQUE ("distributorId","id")
);
CREATE TABLE "RetailSession" (
  "id" TEXT PRIMARY KEY,
  "customerId" TEXT NOT NULL REFERENCES "RetailCustomer"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "RetailSession_customerId_idx" ON "RetailSession"("customerId");

CREATE TABLE "RetailPrice" (
  "distributorId" TEXT NOT NULL REFERENCES "Distributor"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "variantId" TEXT NOT NULL,
  "cents" INTEGER NOT NULL CHECK ("cents" BETWEEN 1 AND 99999999),
  "currency" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  PRIMARY KEY ("distributorId","variantId")
);
CREATE TABLE "RetailAnnouncement" (
  "id" TEXT PRIMARY KEY,
  "distributorId" TEXT NOT NULL REFERENCES "Distributor"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "RetailAnnouncement_distributorId_active_createdAt_idx" ON "RetailAnnouncement"("distributorId","active","createdAt");

CREATE TABLE "RetailRequest" (
  "id" TEXT PRIMARY KEY,
  "distributorId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "nonce" TEXT NOT NULL,
  "variantId" TEXT NOT NULL,
  "itemLabel" TEXT NOT NULL,
  "qty" INTEGER NOT NULL CHECK ("qty" BETWEEN 1 AND 10000),
  "unitCents" INTEGER NOT NULL CHECK ("unitCents" BETWEEN 1 AND 99999999),
  "currency" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'REQUESTED' CHECK ("status" IN ('REQUESTED','ACCEPTED','DECLINED')),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("customerId","nonce"),
  FOREIGN KEY ("distributorId","customerId") REFERENCES "RetailCustomer"("distributorId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "RetailRequest_distributorId_createdAt_idx" ON "RetailRequest"("distributorId","createdAt");
COMMIT;
