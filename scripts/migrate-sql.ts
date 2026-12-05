import fs from "node:fs";
import path from "node:path";
import { getPool } from "../src/infrastructure/database/connection";

async function runMigrations() {
  const pool = getPool();
  const migrationsDir = path.resolve(process.cwd(), "src/infrastructure/database/migrations");
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    console.log(`Applying ${file}...`);
    await pool.query(sql);
  }

  const res = await pool.query(
    "SELECT count(*)::int AS table_count FROM information_schema.tables WHERE table_schema = 'public';",
  );
  console.log(`Done! Public tables in DB: ${res.rows[0]?.table_count}`);
  await pool.end();
}

runMigrations().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
