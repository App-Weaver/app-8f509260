import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "@neondatabase/serverless";
import { runMigrations } from "../lib/migrations.mjs";

if (!process.env.DATABASE_URL) {
  console.log("[migrate] DATABASE_URL not set; skipping migrations.");
  process.exit(0);
}

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "migrations");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  const applied = await runMigrations(pool, dir);
  console.log(applied.length ? `[migrate] Applied: ${applied.join(", ")}` : "[migrate] Up to date.");
} catch (err) {
  // Not fatal for builds: the app retries pending migrations on first DB access.
  console.warn("[migrate] Failed:", err instanceof Error ? err.message : err);
  if (process.env.MIGRATE_STRICT === "1") process.exitCode = 1;
} finally {
  await pool.end();
}
