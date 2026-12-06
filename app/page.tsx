import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");

  return (
    <main className="container">
      <nav className="nav">
        <span className="brand"><span className="brand-dot" />Deploy Pulse</span>
        <div className="nav-right">
          <Link href="/auth/sign-in">Sign in</Link>
          <Link className="btn btn-primary btn-sm" href="/auth/sign-up">Get started</Link>
        </div>
      </nav>
      <section className="hero">
        <h1>Your Vercel &amp; Inngest activity, at a glance</h1>
        <p>
          Connect a Vercel token and an Inngest API key to see deployments from the last 24 hours,
          the state of your latest deployment, and Inngest executions this calendar month.
        </p>
        <div className="row">
          <Link className="btn btn-primary" href="/auth/sign-up">Create an account</Link>
          <Link className="btn" href="/auth/sign-in">Sign in</Link>
        </div>
      </section>
      <section className="grid features">
        <div className="card"><h3>Deployments, last 24h</h3><p>Count of every Vercel deployment created in the past 24 hours.</p></div>
        <div className="card"><h3>Latest deployment state</h3><p>Building, queued, deployed, failed or canceled — live from Vercel.</p></div>
        <div className="card"><h3>Inngest executions</h3><p>Function runs and step executions since the start of this month.</p></div>
      </section>
      <p className="footer">Keys are stored encrypted on the server and never sent back to your browser.</p>
    </main>
  );
}
