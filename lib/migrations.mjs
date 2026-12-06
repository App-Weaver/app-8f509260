import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const MIGRATIONS_LOCK_ID = 846_150_926;

/**
 * Applies pending SQL files from /migrations in filename order.
 * Only touches app-owned tables in the public schema (never neon_auth).
 * @param {import("@neondatabase/serverless").Pool} pool
 * @param {string} dir
 */
export async function runMigrations(pool, dir) {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATIONS_LOCK_ID]);
    await client.query(
      `CREATE TABLE IF NOT EXISTS public.app_schema_migrations (
         name TEXT PRIMARY KEY,
         applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
       )`,
    );
    const { rows } = await client.query("SELECT name FROM public.app_schema_migrations");
    const applied = new Set(rows.map((r) => r.name));
    const newlyApplied = [];
    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = await readFile(path.join(dir, file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO public.app_schema_migrations (name) VALUES ($1)", [file]);
        await client.query("COMMIT");
        newlyApplied.push(file);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    }
    return newlyApplied;
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [MIGRATIONS_LOCK_ID]).catch(() => {});
    client.release();
  }
}
