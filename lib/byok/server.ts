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

export async function getActiveByokKey(admin: SupabaseClient, userId: string): Promise<ActiveByokKey | null> {
  try {
    const { data, error } = await admin
      .from(USER_API_KEYS_TABLE)
      .select("id,provider,encrypted_key,base_url,is_active,updated_at")
      .eq("user_id", userId)
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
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
    // Missing migration or missing encryption secret: fall back to the system key.
    return null;
  }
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
