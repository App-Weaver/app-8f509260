import "server-only";

const API = "https://api.vercel.com";
const MAX_PAGES = 20;

export type VercelDeployment = {
  uid: string;
  name: string;
  url: string | null;
  state: string;
  created: number;
  target: string | null;
  commitMessage: string | null;
  inspectorUrl: string | null;
};

export type VercelStats = {
  last24hCount: number;
  last24hCapped: boolean;
  latest: VercelDeployment | null;
};

export class ServiceError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

type RawDeployment = {
  uid: string;
  name: string;
  url?: string | null;
  state?: string;
  readyState?: string;
  created: number;
  createdAt?: number;
  target?: string | null;
  inspectorUrl?: string | null;
  meta?: Record<string, string | undefined>;
};

type ListResponse = {
  deployments: RawDeployment[];
  pagination?: { count: number; next: number | null; prev: number | null };
};

async function vercelGet(token: string, pathname: string, params: Record<string, string | undefined>) {
  const url = new URL(pathname, API);
  for (const [k, v] of Object.entries(params)) if (v) url.searchParams.set(k, v);
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    let detail = "";
    try {
      const body = (await res.json()) as { error?: { message?: string } };
      detail = body.error?.message ?? "";
    } catch {}
    if (res.status === 401 || res.status === 403) {
      throw new ServiceError("Vercel rejected the token. Check that it is valid and has access to the team ID you entered.", res.status);
    }
    throw new ServiceError(detail || `Vercel API error (HTTP ${res.status}).`, res.status);
  }
  return (await res.json()) as ListResponse;
}

function normalize(d: RawDeployment): VercelDeployment {
  return {
    uid: d.uid,
    name: d.name,
    url: d.url ?? null,
    state: (d.readyState ?? d.state ?? "UNKNOWN").toUpperCase(),
    created: d.created ?? d.createdAt ?? 0,
    target: d.target ?? null,
    commitMessage: d.meta?.githubCommitMessage ?? d.meta?.gitlabCommitMessage ?? d.meta?.bitbucketCommitMessage ?? null,
    inspectorUrl: d.inspectorUrl ?? null,
  };
}

export async function getVercelStats(token: string, teamId: string | null, now = Date.now()): Promise<VercelStats> {
  const since = now - 24 * 60 * 60 * 1000;
  const team = teamId || undefined;

  const latestPromise = vercelGet(token, "/v6/deployments", { limit: "1", teamId: team });

  let count = 0;
  let until: string | undefined;
  let capped = false;
  for (let page = 0; page < MAX_PAGES; page++) {
    const data = await vercelGet(token, "/v6/deployments", {
      limit: "100",
      since: String(since),
      until,
      teamId: team,
    });
    count += data.deployments.filter((d) => (d.created ?? 0) >= since).length;
    const next = data.pagination?.next;
    if (!next || data.deployments.length === 0) break;
    until = String(next);
    if (page === MAX_PAGES - 1) capped = true;
  }

  const latestData = await latestPromise;
  const latest = latestData.deployments[0] ? normalize(latestData.deployments[0]) : null;
  return { last24hCount: count, last24hCapped: capped, latest };
}

export const VERCEL_STATE_LABELS: Record<string, { label: string; tone: "ok" | "busy" | "bad" | "muted" }> = {
  READY: { label: "Deployed", tone: "ok" },
  BUILDING: { label: "Building", tone: "busy" },
  INITIALIZING: { label: "Initializing", tone: "busy" },
  QUEUED: { label: "Queued", tone: "busy" },
  ERROR: { label: "Failed", tone: "bad" },
  CANCELED: { label: "Canceled", tone: "muted" },
  DELETED: { label: "Deleted", tone: "muted" },
};
