import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getSessionUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function Page() {
  if (await getSessionUser()) redirect("/dashboard");
  return (
    <main className="container">
      <nav className="nav">
        <Link className="brand" href="/"><span className="brand-dot" />Deploy Pulse</Link>
      </nav>
      <div className="auth-wrap">
        <h1>Welcome back</h1>
        <p className="sub">Sign in to view your Vercel and Inngest activity.</p>
        <AuthForm mode="sign-in" />
      </div>
    </main>
  );
}
