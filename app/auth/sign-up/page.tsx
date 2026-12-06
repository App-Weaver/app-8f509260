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
        <h1>Create your account</h1>
        <p className="sub">Sign up to connect Vercel and Inngest.</p>
        <AuthForm mode="sign-up" />
      </div>
    </main>
  );
}
