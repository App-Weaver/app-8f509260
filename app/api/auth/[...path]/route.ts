import { getAuth } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ path: string[] }> };

export async function GET(request: Request, ctx: Ctx) {
  return getAuth().handler().GET(request, ctx);
}

export async function POST(request: Request, ctx: Ctx) {
  return getAuth().handler().POST(request, ctx);
}
