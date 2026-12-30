import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptApiKey } from "../api-key-crypto";

export const USER_API_KEYS_TABLE = "user_api_keys";

export type ActiveByokKey = {
  id: string;
  provider: string;
  apiKey: string;
  baseUrl: string | null;
};

export type SavedKeyRow = {
  id: string;
  provider: string;
  encrypted_key: string;
  key_mask: string | null;
  base_url: string | null;
  is_active: boolean;
  updated_at: string;
};

export type ActiveByokResult =
  | { status: "none" }
  | { status: "ok"; key: ActiveByokKey }
  | { status: "error"; code: string; message: string };

// Resolve the active BYOK key without hiding failures. When a key row exists
// but cannot be decrypted, the caller must stop instead of silently falling
// back to the system key and charging the user's Token.
export async function resolveActiveByokKey(admin: SupabaseClient, userId: string): Promise<ActiveByokResult> {
  const { data, error } = await admin
    .from(USER_API_KEYS_TABLE)
    .select("id,provider,encrypted_key,base_url,is_active,updated_at")
    .eq("user_id", userId)
    .eq("is_active", true)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    // Older databases without the BYOK migration have no saved keys.
    const code = String((error as { code?: string }).code || "");
    if (code === "42P01") return { status: "none" };
    return { status: "error", code: "byok_lookup_failed", message: "Không kiểm tra được key riêng đã lưu. Chưa tạo video để tránh trừ Token." };
  }
  if (!data || !data.encrypted_key) return { status: "none" };
  try {
    const apiKey = decryptApiKey(String(data.encrypted_key));
    if (!apiKey) throw new Error("Empty decrypted key");
    return {
      status: "ok",
      key: {
        id: String(data.id),
        provider: String(data.provider),
        apiKey,
        baseUrl: data.base_url ? String(data.base_url) : null,
      },
    };
  } catch {
    return {
      status: "error",
      code: "byok_decrypt_failed",
      message: "Không giải mã được key riêng đã lưu (máy chủ thiếu hoặc đổi khóa mã hóa). Hãy lưu lại key hoặc xóa key trước khi tạo video.",
    };
  }
}

export async function getActiveByokKey(admin: SupabaseClient, userId: string): Promise<ActiveByokKey | null> {
  const result = await resolveActiveByokKey(admin, userId);
  return result.status === "ok" ? result.key : null;
}

export async function getUserKeyById(admin: SupabaseClient, userId: string, keyId: string): Promise<ActiveByokKey | null> {
  try {
    const { data, error } = await admin
      .from(USER_API_KEYS_TABLE)
      .select("id,provider,encrypted_key,base_url")
      .eq("id", keyId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error || !data || !data.encrypted_key) return null;
    const apiKey = decryptApiKey(String(data.encrypted_key));
    if (!apiKey) return null;
    return {
      id: String(data.id),
      provider: String(data.provider),
      apiKey,
      baseUrl: data.base_url ? String(data.base_url) : null,
    };
  } catch {
    return null;
  }
}

export async function listUserKeyRows(admin: SupabaseClient, userId: string): Promise<SavedKeyRow[] | null> {
  try {
    const { data, error } = await admin
      .from(USER_API_KEYS_TABLE)
      .select("id,provider,encrypted_key,key_mask,base_url,is_active,updated_at")
      .eq("user_id", userId);
    if (error) return null;
    return (data || []) as SavedKeyRow[];
  } catch {
    return null;
  }
}
