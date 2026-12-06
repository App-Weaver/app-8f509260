import "server-only";
import { ServiceError } from "./vercel";

const API = "https://api.inngest.com/v2";
const GQL = "https://api.inngest.com/gql";
const MAX_RUN_PAGES = 30;

export type InngestStats = {
  monthStart: Date;
  runs: number | null;
  steps: number | null;
  total: number;
  capped: boolean;
  /** "billing" matches the Inngest billing page; the others are per-environment estimates. */
  source: "billing" | "insights" | "runs-api";
};

type ApiErrorBody = { errors?: { code?: string; message?: string }[] };

async function inngestFetch<T>(key: string, pathname: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${pathname}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    let detail = "";
    try {
      const body = (await res.json()) as ApiErrorBody;
      detail = body.errors?.map((e) => e.message).filter(Boolean).join("; ") ?? "";
    } catch {}
    if (res.status === 401 || res.status === 403) {
      throw new ServiceError("Inngest rejected the API key. Check that it is valid.", res.status);
    }
    throw new ServiceError(detail || `Inngest API error (HTTP ${res.status}).`, res.status);
  }
  return (await res.json()) as T;
}

type InsightsResponse = {
  data?: {
    rows?: { values?: unknown[] }[];
    diagnostics?: { severity?: string; message?: string }[];
  };
};

function toClickhouseDate(d: Date): string {
  return d.toISOString().slice(0, 19).replace("T", " ");
}

async function insightsCount(key: string, table: "runs" | "step_attempts", from: Date): Promise<number> {
  const query = `SELECT count(*) AS total FROM ${table} WHERE queued_at >= toDateTime('${toClickhouseDate(from)}')`;
  const body = await inngestFetch<InsightsResponse>(key, "/insights/query", {
    method: "POST",
    body: JSON.stringify({ query }),
  });
  const errors = body.data?.diagnostics?.filter((d) => d.severity?.toUpperCase().includes("ERROR"));
  if (errors?.length) throw new ServiceError(errors.map((e) => e.message).join("; "));
  const value = body.data?.rows?.[0]?.values?.[0];
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) throw new ServiceError("Unexpected Insights response.");
  return n;
}

type RunsResponse = {
  data?: unknown[];
  page?: { cursor?: string; hasMore?: boolean };
};

async function runsApiCount(key: string, from: Date, until: Date): Promise<{ count: number; capped: boolean }> {
  let cursor: string | undefined;
  let count = 0;
  for (let page = 0; page < MAX_RUN_PAGES; page++) {
    const params = new URLSearchParams({
      limit: "100",
      from: from.toISOString(),
      until: until.toISOString(),
      timeField: "queuedAt",
    });
    if (cursor) params.set("cursor", cursor);
    const body = await inngestFetch<RunsResponse>(key, `/runs?${params}`);
    count += body.data?.length ?? 0;
    if (!body.page?.hasMore || !body.page.cursor) return { count, capped: false };
    cursor = body.page.cursor;
  }
  return { count, capped: true };
}

type UsageSeries = { data?: { time: string; value: number | null }[] }[] | null;
type UsageResponse = {
  data?: { executions?: UsageSeries; runs?: UsageSeries; steps?: UsageSeries } | null;
  errors?: { message?: string; extensions?: { code?: string } }[];
};

const USAGE_QUERY = `
  query MonthlyUsage($month: Int!, $year: Int!) {
    executions: executionTimeSeries(timeOptions: { month: $month, year: $year }) { data { time value } }
    runs: runCountTimeSeries(timeOptions: { month: $month, year: $year }) { data { time value } }
    steps: billableStepTimeSeries(timeOptions: { month: $month, year: $year }) { data { time value } }
  }
`;

function sumSeries(series: UsageSeries | undefined): number | null {
  if (!series?.length) return null;
  let total = 0;
  for (const s of series) for (const point of s.data ?? []) total += point.value ?? 0;
  return Math.round(total);
}

/** Account-wide billable usage — the same series the Inngest billing page charts. */
async function billingUsage(key: string, monthStart: Date) {
  const res = await fetch(GQL, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: USAGE_QUERY,
      variables: { month: monthStart.getUTCMonth() + 1, year: monthStart.getUTCFullYear() },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new ServiceError(`Inngest usage API error (HTTP ${res.status}).`, res.status);
  const body = (await res.json()) as UsageResponse;
  const runs = sumSeries(body.data?.runs);
  const steps = sumSeries(body.data?.steps);
  const executions = sumSeries(body.data?.executions);
  const total = executions ?? (runs !== null || steps !== null ? (runs ?? 0) + (steps ?? 0) : null);
  if (total === null) {
    const unauthenticated = body.errors?.some((e) => e.extensions?.code === "UNAUTHENTICATED");
    throw new ServiceError(
      body.errors?.[0]?.message || "Inngest usage data unavailable.",
      unauthenticated ? 401 : undefined,
    );
  }
  return { runs, steps, total };
}

export function startOfUtcMonth(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

/**
 * Executions this calendar month (UTC) = function runs + steps.
 * Prefers Inngest's account-wide billing usage; if the key can't read it, falls back to
 * Insights / the runs API, which only cover the key's environment and plan retention.
 */
export async function getInngestStats(key: string, now = new Date()): Promise<InngestStats> {
  const monthStart = startOfUtcMonth(now);
  try {
    const usage = await billingUsage(key, monthStart);
    return { monthStart, ...usage, capped: false, source: "billing" };
  } catch {}
  try {
    const [runs, steps] = await Promise.all([
      insightsCount(key, "runs", monthStart),
      insightsCount(key, "step_attempts", monthStart),
    ]);
    return { monthStart, runs, steps, total: runs + steps, capped: false, source: "insights" };
  } catch (insightsError) {
    try {
      const { count, capped } = await runsApiCount(key, monthStart, now);
      return { monthStart, runs: count, steps: null, total: count, capped, source: "runs-api" };
    } catch (runsError) {
      throw runsError instanceof ServiceError ? runsError : insightsError;
    }
  }
}
