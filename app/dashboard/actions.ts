"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/server";
import { saveCredentials } from "@/lib/credentials";

export type SaveState = { ok: boolean; message: string } | null;

const MAX_LEN = 512;

function clean(value: FormDataEntryValue | null): string | undefined {
  const s = typeof value === "string" ? value.trim() : "";
  return s ? s : undefined;
}

export async function saveCredentialsAction(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Your session has expired. Please sign in again." };

  const vercelToken = clean(formData.get("vercelToken"));
  const inngestKey = clean(formData.get("inngestKey"));
  const teamRaw = formData.get("vercelTeamId");
  const vercelTeamId = typeof teamRaw === "string" ? teamRaw.trim() || null : undefined;

  for (const v of [vercelToken, inngestKey, vercelTeamId]) {
    if (v && (v.length > MAX_LEN || /\s/.test(v))) {
      return { ok: false, message: "Keys must be a single line without spaces." };
    }
  }

  try {
    await saveCredentials(user.id, { vercelToken, inngestKey, vercelTeamId });
  } catch {
    return { ok: false, message: "Could not save your keys. Please try again." };
  }
  revalidatePath("/dashboard");
  return { ok: true, message: "Saved." };
}

export async function clearCredentialAction(service: "vercel" | "inngest"): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  await saveCredentials(
    user.id,
    service === "vercel" ? { vercelToken: null, vercelTeamId: null } : { inngestKey: null },
  );
  revalidatePath("/dashboard");
}
