import "server-only";
import { db } from "./db";
import { decrypt, encrypt } from "./crypto";

export type StoredCredentials = {
  vercelToken: string | null;
  vercelTeamId: string | null;
  inngestKey: string | null;
  updatedAt: Date | null;
};

type Row = {
  vercel_token_enc: string | null;
  vercel_team_id: string | null;
  inngest_key_enc: string | null;
  updated_at: Date;
};

export async function getCredentials(userId: string): Promise<StoredCredentials> {
  const pool = await db();
  const { rows } = await pool.query<Row>(
    "SELECT vercel_token_enc, vercel_team_id, inngest_key_enc, updated_at FROM app_service_credentials WHERE user_id = $1",
    [userId],
  );
  const row = rows[0];
  if (!row) return { vercelToken: null, vercelTeamId: null, inngestKey: null, updatedAt: null };
  return {
    vercelToken: row.vercel_token_enc ? decrypt(row.vercel_token_enc) : null,
    vercelTeamId: row.vercel_team_id,
    inngestKey: row.inngest_key_enc ? decrypt(row.inngest_key_enc) : null,
    updatedAt: row.updated_at,
  };
}

/** `undefined` keeps the existing value, `null` clears it. */
export async function saveCredentials(
  userId: string,
  input: { vercelToken?: string | null; vercelTeamId?: string | null; inngestKey?: string | null },
): Promise<void> {
  const pool = await db();
  const enc = (v: string | null | undefined) => (v === undefined ? undefined : v === null ? null : encrypt(v));
  const vt = enc(input.vercelToken);
  const ik = enc(input.inngestKey);
  await pool.query(
    `INSERT INTO app_service_credentials (user_id, vercel_token_enc, vercel_team_id, inngest_key_enc)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET
       vercel_token_enc = CASE WHEN $5 THEN EXCLUDED.vercel_token_enc ELSE app_service_credentials.vercel_token_enc END,
       vercel_team_id   = CASE WHEN $6 THEN EXCLUDED.vercel_team_id   ELSE app_service_credentials.vercel_team_id END,
       inngest_key_enc  = CASE WHEN $7 THEN EXCLUDED.inngest_key_enc  ELSE app_service_credentials.inngest_key_enc END,
       updated_at = now()`,
    [
      userId,
      vt ?? null,
      input.vercelTeamId ?? null,
      ik ?? null,
      vt !== undefined,
      input.vercelTeamId !== undefined,
      ik !== undefined,
    ],
  );
}
