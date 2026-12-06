import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

let key: Buffer | null = null;

function getKey(): Buffer {
  if (!key) {
    const material = process.env.CREDENTIALS_ENCRYPTION_KEY || process.env.NEON_AUTH_COOKIE_SECRET;
    if (!material) throw new Error("No encryption key material configured.");
    key = Buffer.from(hkdfSync("sha256", material, "deploy-pulse", "service-credentials-v1", 32));
  }
  return key;
}

export function encrypt(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), enc.toString("base64url")].join(".");
}

export function decrypt(payload: string): string | null {
  try {
    const [v, iv, tag, enc] = payload.split(".");
    if (v !== "v1" || !iv || !tag || !enc) return null;
    const decipher = createDecipheriv("aes-256-gcm", getKey(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(enc, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
