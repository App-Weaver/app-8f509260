"use client";

import { useActionState } from "react";
import { clearCredentialAction, saveCredentialsAction, type SaveState } from "@/app/dashboard/actions";

type Props = {
  hasVercelToken: boolean;
  vercelTeamId: string | null;
  hasInngestKey: boolean;
};

export function CredentialsForm({ hasVercelToken, vercelTeamId, hasInngestKey }: Props) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveCredentialsAction, null);

  return (
    <form action={action} className="card" key={`${hasVercelToken}-${hasInngestKey}-${vercelTeamId ?? ""}`}>
      {state && <div className={`alert ${state.ok ? "alert-ok" : "alert-error"}`} role="status">{state.message}</div>}
      <div className="grid">
        <div>
          <div className="field">
            <label htmlFor="vercelToken">
              Vercel token {hasVercelToken && <span className="saved">● saved</span>}
            </label>
            <input
              id="vercelToken"
              name="vercelToken"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder={hasVercelToken ? "•••••••• (leave blank to keep)" : "Paste a Vercel access token"}
            />
            <span className="hint">
              Create one at <a href="https://vercel.com/account/tokens" target="_blank" rel="noreferrer">vercel.com/account/tokens</a>.
            </span>
          </div>
          <div className="field">
            <label htmlFor="vercelTeamId">Vercel team ID (optional)</label>
            <input
              id="vercelTeamId"
              name="vercelTeamId"
              type="text"
              autoComplete="off"
              spellCheck={false}
              defaultValue={vercelTeamId ?? ""}
              placeholder="team_… — leave blank for your personal account"
            />
          </div>
        </div>
        <div>
          <div className="field">
            <label htmlFor="inngestKey">
              Inngest API key {hasInngestKey && <span className="saved">● saved</span>}
            </label>
            <input
              id="inngestKey"
              name="inngestKey"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder={hasInngestKey ? "•••••••• (leave blank to keep)" : "sk-inn-api-… or signkey-prod-…"}
            />
            <span className="hint">
              Create one in the <a href="https://app.inngest.com/settings/api-keys" target="_blank" rel="noreferrer">Inngest dashboard</a>.
            </span>
          </div>
        </div>
      </div>
      <div className="inline">
        <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save keys"}</button>
        {hasVercelToken && (
          <button type="button" className="btn btn-ghost btn-danger btn-sm" onClick={() => clearCredentialAction("vercel")}>
            Remove Vercel token
          </button>
        )}
        {hasInngestKey && (
          <button type="button" className="btn btn-ghost btn-danger btn-sm" onClick={() => clearCredentialAction("inngest")}>
            Remove Inngest key
          </button>
        )}
      </div>
    </form>
  );
}
