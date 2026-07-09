import { existsSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const dbPath = 'prisma/dev.db';
const migrationDir = 'prisma/migrations';

if (existsSync(dbPath)) {
  console.log(`${dbPath} bestaat al. Geen migratie toegepast.`);
  process.exit(0);
}

const migrations = readdirSync(migrationDir)
  .filter((entry) => entry !== '.DS_Store')
  .sort()
  .map((entry) => `${migrationDir}/${entry}/migration.sql`);

for (const migrationPath of migrations) {
  const result = spawnSync('sqlite3', [dbPath, `.read ${migrationPath}`], { stdio: 'inherit' });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log(`${dbPath} is aangemaakt.`);
