# Deploy Pulse

A Next.js (App Router) app that shows, for the signed-in user:

- the number of **Vercel deployments** created in the last 24 hours,
- the **state of the latest Vercel deployment** (queued, building, deployed, failed, canceled),
- the number of **Inngest executions** in the current calendar month (UTC): function runs plus steps, read from the same account-wide usage series as the Inngest billing page. If the key cannot read billing usage, the app shows a per-environment estimate from Inngest Insights or the runs API and labels it as an estimate.

Users sign up or sign in with email/password or "Continue with Google" through Neon Auth. Each user's Vercel token and Inngest API key are encrypted (AES-256-GCM) and stored in the app's Neon Postgres database. They are only read on the server.

## Environment variables (server only)

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection string |
| `NEON_AUTH_BASE_URL` | Neon Auth base URL |
| `NEON_AUTH_COOKIE_SECRET` | Session cookie secret (32+ chars). Also used to derive the key that encrypts stored keys, unless `CREDENTIALS_ENCRYPTION_KEY` is set |
| `CREDENTIALS_ENCRYPTION_KEY` | Optional dedicated key material for encrypting stored keys |

## Database

The SQL migrations in `migrations/` are applied in order and recorded in `public.app_schema_migrations`. They run during `npm run build` when `DATABASE_URL` is set, and again on the first database access at runtime. The managed `neon_auth` schema is never modified.

## Development

```bash
npm install
npm run dev
```
