CREATE TABLE IF NOT EXISTS app_service_credentials (
  user_id TEXT PRIMARY KEY,
  vercel_token_enc TEXT,
  vercel_team_id TEXT,
  inngest_key_enc TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
