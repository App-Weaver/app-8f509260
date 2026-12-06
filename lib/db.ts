import "server-only";
import path from "node:path";
import { Pool } from "@neondatabase/serverless";
import { runMigrations } from "./migrations.mjs";

let pool: Pool | null = null;
let migrated: Promise<unknown> | null = null;

function getPool(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not configured.");
    pool = new Pool({ connectionString });
  }
  return pool;
}

export async function db(): Promise<Pool> {
  const p = getPool();
  if (!migrated) {
    migrated = runMigrations(p, path.join(process.cwd(), "migrations")).catch((err) => {
      migrated = null;
      throw err;
    });
  }
  await migrated;
  return p;
}
