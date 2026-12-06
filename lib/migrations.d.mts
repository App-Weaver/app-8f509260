import type { Pool } from "@neondatabase/serverless";
export function runMigrations(pool: Pool, dir: string): Promise<string[]>;
