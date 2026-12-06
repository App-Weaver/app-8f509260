import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CredentialsForm } from "@/components/credentials-form";
import { SignOutButton } from "@/components/sign-out-button";
import { InngestCard, SkeletonCard, VercelCards } from "@/components/stat-cards";
import { getSessionUser } from "@/lib/auth/server";
import { getCredentials } from "@/lib/credentials";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/auth/sign-in");

  const creds = await getCredentials(user.id);

  return (
    <main className="container">
      <nav className="nav">
        <Link className="brand" href="/dashboard"><span className="brand-dot" />Deploy Pulse</Link>
        <div className="nav-right">
          <span>{user.email}</span>
          <SignOutButton />
        </div>
      </nav>

      <div className="page-title">
        <h1>Activity</h1>
        <Link className="btn btn-sm" href="/dashboard">Refresh</Link>
      </div>

      <section className="grid">
        <Suspense
          fallback={
            <>
              <SkeletonCard label="Vercel deployments · last 24h" />
              <SkeletonCard label="Latest Vercel deployment" />
            </>
          }
        >
          <VercelCards token={creds.vercelToken} teamId={creds.vercelTeamId} />
        </Suspense>
        <Suspense fallback={<SkeletonCard label="Inngest executions · this month" />}>
          <InngestCard apiKey={creds.inngestKey} />
        </Suspense>
      </section>

      <section className="section">
        <h2>API keys</h2>
        <CredentialsForm
          hasVercelToken={Boolean(creds.vercelToken)}
          vercelTeamId={creds.vercelTeamId}
          hasInngestKey={Boolean(creds.inngestKey)}
        />
      </section>

      <p className="footer">Keys are encrypted at rest and only used on the server to call the Vercel and Inngest APIs.</p>
    </main>
  );
}
