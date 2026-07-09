PRAGMA foreign_keys=OFF;

BEGIN TRANSACTION;

CREATE TABLE "User_new" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT UNIQUE,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'EDITOR',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

INSERT INTO "User_new" ("id", "name", "email", "passwordHash", "role", "active", "createdAt", "updatedAt")
SELECT "id", "name", "email", "passwordHash", "role", "active", "createdAt", "updatedAt"
FROM "User";

DROP TABLE "User";
ALTER TABLE "User_new" RENAME TO "User";

COMMIT;

PRAGMA foreign_keys=ON;
