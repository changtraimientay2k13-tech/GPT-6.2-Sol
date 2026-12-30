import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

const VERSION = "v1";

function getEncryptionKey(): Buffer {
  const secret = (
    process.env.API_KEY_ENCRYPTION_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ""
  ).trim();
  if (!secret) throw new Error("Missing API key encryption secret");
  return createHash("sha256").update(secret).digest();
}

export function encryptApiKey(plainKey: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainKey, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VERSION}:${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptApiKey(stored: string): string {
  const parts = String(stored || "").split(":");
  if (parts.length !== 4 || parts[0] !== VERSION) throw new Error("Unsupported encrypted key format");
  const key = getEncryptionKey();
  const iv = Buffer.from(parts[1], "base64");
  const tag = Buffer.from(parts[2], "base64");
  const encrypted = Buffer.from(parts[3], "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

export function maskApiKey(plainKey: string): string {
  const key = String(plainKey || "").trim();
  if (!key) return "";
  if (key.length <= 8) return "••••" + key.slice(-2);
  if (key.length <= 14) return key.slice(0, 3) + "••••" + key.slice(-3);
  return key.slice(0, 6) + "••••••" + key.slice(-4);
}
