import { getInngestStats } from "@/lib/inngest";
import { ServiceError, VERCEL_STATE_LABELS, getVercelStats } from "@/lib/vercel";

const nf = new Intl.NumberFormat("en-US");

function errorMessage(err: unknown, service: string): string {
  if (err instanceof ServiceError) return err.message;
  return `Could not reach ${service}. Please try again.`;
}

function relativeTime(ms: number): string {
  const diff = Math.round((Date.now() - ms) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function SkeletonCard({ label }: { label: string }) {
  return (
    <div className="card">
      <div className="stat-label">{label}</div>
      <div className="skeleton" />
      <div className="stat-foot">Loading…</div>
    </div>
  );
}

function NotConnected({ label, service }: { label: string; service: string }) {
  return (
    <div className="card">
      <div className="stat-label">{label}</div>
      <p className="empty">Add your {service} key below to see this.</p>
    </div>
  );
}

function ErrorCard({ label, message }: { label: string; message: string }) {
  return (
    <div className="card">
      <div className="stat-label">{label}</div>
      <div className="alert alert-error" style={{ marginTop: 10 }}>{message}</div>
    </div>
  );
}

export async function VercelCards({ token, teamId }: { token: string | null; teamId: string | null }) {
  if (!token) {
    return (
      <>
        <NotConnected label="Vercel deployments · last 24h" service="Vercel" />
        <NotConnected label="Latest Vercel deployment" service="Vercel" />
      </>
    );
  }
  let stats;
  try {
    stats = await getVercelStats(token, teamId);
  } catch (err) {
    const message = errorMessage(err, "Vercel");
    return (
      <>
        <ErrorCard label="Vercel deployments · last 24h" message={message} />
        <ErrorCard label="Latest Vercel deployment" message={message} />
      </>
    );
  }
  const latest = stats.latest;
  const state = latest ? VERCEL_STATE_LABELS[latest.state] ?? { label: latest.state, tone: "muted" as const } : null;
  return (
    <>
      <div className="card">
        <div className="stat-label">Vercel deployments · last 24h</div>
        <div className="stat-value">{nf.format(stats.last24hCount)}{stats.last24hCapped ? "+" : ""}</div>
        <div className="stat-foot">{teamId ? `Team ${teamId}` : "Personal account"}</div>
      </div>
      <div className="card">
        <div className="stat-label">Latest Vercel deployment</div>
        {latest && state ? (
          <>
            <div style={{ marginTop: 10 }}>
              <span className={`badge tone-${state.tone}`}>{state.label}</span>
            </div>
            <div className="deploy-name">{latest.name}</div>
            <div className="meta">
              {latest.target === "production" ? "Production" : "Preview"} · {relativeTime(latest.created)}
              {latest.url && (
                <>
                  {" · "}
                  <a href={latest.inspectorUrl ?? `https://${latest.url}`} target="_blank" rel="noreferrer">{latest.url}</a>
                </>
              )}
            </div>
            {latest.commitMessage && <div className="meta" style={{ marginTop: 4 }}>“{latest.commitMessage.split("\n")[0]}”</div>}
          </>
        ) : (
          <p className="empty">No deployments found.</p>
        )}
      </div>
    </>
  );
}

export async function InngestCard({ apiKey }: { apiKey: string | null }) {
  const label = "Inngest executions · this month";
  if (!apiKey) return <NotConnected label={label} service="Inngest" />;
  let stats;
  try {
    stats = await getInngestStats(apiKey);
  } catch (err) {
    return <ErrorCard label={label} message={errorMessage(err, "Inngest")} />;
  }
  const month = stats.monthStart.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <div className="card">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{nf.format(stats.total)}{stats.capped ? "+" : ""}</div>
      <div className="stat-foot">
        {[
          stats.runs !== null ? `${nf.format(stats.runs)} runs` : null,
          stats.steps !== null ? `${nf.format(stats.steps)} steps` : null,
        ]
          .filter(Boolean)
          .join(" + ") || "Runs + steps"}
        {` · ${month} (UTC)`}
      </div>
      {stats.source !== "billing" && (
        <div className="stat-foot" style={{ marginTop: 4 }}>
          Estimate: this key can&apos;t read billing usage, so this counts only its environment
          {stats.source === "runs-api" ? " (runs only)" : ""} within your plan&apos;s history retention.
        </div>
      )}
    </div>
  );
}
