import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
import { encryptApiKey, maskApiKey } from "../../../../lib/api-key-crypto";
import { getByokAdapter, listByokProviders } from "../../../../lib/byok/providers";
import { USER_API_KEYS_TABLE, listUserKeyRows } from "../../../../lib/byok/server";

export const runtime = "nodejs";

function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return null;
  return { url, service };
}

function authFail() {
  return NextResponse.json({ status: "unauthorized", code: "unauthorized", error: "Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại." }, { status: 401 });
}

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return authFail();
  const config = supabaseConfig();
  if (!config) return NextResponse.json({ status: "error", code: "missing_supabase_config", error: "Máy chủ chưa cấu hình Supabase." }, { status: 503 });
  const admin = createClient(config.url, config.service, { auth: { persistSession: false, autoRefreshToken: false } });
  const rows = await listUserKeyRows(admin, user.id);
  if (rows === null) {
    return NextResponse.json({ status: "error", code: "missing_migration", error: "Chưa áp dụng migration lưu khóa API riêng (user_api_keys)." }, { status: 503 });
  }
  const byProvider = new Map(rows.map((row) => [row.provider, row]));
  const providers = listByokProviders().map((adapter) => {
    const row = byProvider.get(adapter.id);
    return {
      provider: adapter.id,
      label: adapter.label,
      description: adapter.description,
      requiresBaseUrl: adapter.requiresBaseUrl,
      supportsVideo: adapter.supportsVideo,
      defaultBaseUrl: adapter.defaultBaseUrl || null,
      configured: Boolean(row),
      maskedKey: row ? (row.key_mask || null) : null,
      baseUrl: row?.base_url || null,
      isActive: Boolean(row?.is_active),
      updatedAt: row?.updated_at || null,
    };
  });
  return NextResponse.json({ status: "ok", code: "ok", providers });
}

export async function PUT(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return authFail();
  const config = supabaseConfig();
  if (!config) return NextResponse.json({ status: "error", code: "missing_supabase_config", error: "Máy chủ chưa cấu hình Supabase." }, { status: 503 });
  let body: { provider?: unknown; apiKey?: unknown; baseUrl?: unknown; isActive?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ status: "invalid_request", code: "invalid_body", error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }
  const provider = String(body.provider || "").trim().toLowerCase();
  const adapter = getByokAdapter(provider);
  if (!adapter) {
    return NextResponse.json({ status: "invalid_request", code: "unsupported_provider", error: "Provider chưa được hỗ trợ." }, { status: 400 });
  }
  const apiKey = String(body.apiKey || "").trim();
  const rawBaseUrl = body.baseUrl === undefined || body.baseUrl === null ? null : String(body.baseUrl).trim();
  const isActive = body.isActive === undefined ? true : Boolean(body.isActive);
  const admin = createClient(config.url, config.service, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: existing, error: readError } = await admin
    .from(USER_API_KEYS_TABLE)
    .select("id,encrypted_key,base_url")
    .eq("user_id", user.id)
    .eq("provider", provider)
    .maybeSingle();
  if (readError) {
    return NextResponse.json({ status: "error", code: "missing_migration", error: "Chưa áp dụng migration lưu khóa API riêng (user_api_keys)." }, { status: 503 });
  }

  // A blank Base URL keeps the saved one for providers that require it.
  const effectiveBaseUrl = rawBaseUrl || (adapter.requiresBaseUrl && existing?.base_url ? String(existing.base_url) : null);
  if (adapter.requiresBaseUrl && !effectiveBaseUrl) {
    return NextResponse.json({ status: "invalid_request", code: "missing_base_url", error: "Provider này cần Base URL." }, { status: 400 });
  }
  let baseUrl: string | null = null;
  if (effectiveBaseUrl) {
    try {
      baseUrl = adapter.normalizeBaseUrl(effectiveBaseUrl);
    } catch (error) {
      return NextResponse.json({ status: "invalid_request", code: "invalid_base_url", error: error instanceof Error ? error.message : "Base URL không hợp lệ." }, { status: 400 });
    }
  } else if (!adapter.requiresBaseUrl) {
    baseUrl = null;
  }
  if (!apiKey && !existing) {
    return NextResponse.json({ status: "invalid_request", code: "missing_api_key", error: "Vui lòng nhập API Key." }, { status: 400 });
  }
  if (apiKey && (apiKey.length < 8 || apiKey.length > 400 || /\s/.test(apiKey))) {
    return NextResponse.json({ status: "invalid_request", code: "invalid_api_key_format", error: "API Key không hợp lệ." }, { status: 400 });
  }
  if (adapter.requiresBaseUrl && !baseUrl && !existing?.base_url) {
    return NextResponse.json({ status: "invalid_request", code: "missing_base_url", error: "Provider này cần Base URL." }, { status: 400 });
  }

  let encryptedKey: string;
  let maskedKey: string;
  try {
    if (apiKey) {
      encryptedKey = encryptApiKey(apiKey);
      maskedKey = maskApiKey(apiKey);
    } else if (existing?.encrypted_key) {
      encryptedKey = String(existing.encrypted_key);
      maskedKey = "";
    } else {
      return NextResponse.json({ status: "invalid_request", code: "missing_api_key", error: "Vui lòng nhập API Key." }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ status: "error", code: "encryption_unavailable", error: "Máy chủ chưa cấu hình khóa mã hóa API key." }, { status: 503 });
  }

  if (isActive) {
    await admin.from(USER_API_KEYS_TABLE).update({ is_active: false, updated_at: new Date().toISOString() }).eq("user_id", user.id).neq("provider", provider);
  }
  const row: Record<string, unknown> = {
    user_id: user.id,
    provider,
    encrypted_key: encryptedKey,
    base_url: baseUrl,
    is_active: isActive,
    updated_at: new Date().toISOString(),
  };
  if (apiKey) row.key_mask = maskedKey;
  const { data: saved, error: saveError } = await admin
    .from(USER_API_KEYS_TABLE)
    .upsert(row, { onConflict: "user_id,provider" })
    .select("id,provider,key_mask,base_url,is_active,updated_at")
    .single();
  if (saveError) {
    return NextResponse.json({ status: "error", code: "save_failed", error: "Không lưu được API Key." }, { status: 503 });
  }
  return NextResponse.json({
    status: "ok",
    code: "ok",
    provider: {
      provider: saved.provider,
      label: adapter.label,
      configured: true,
      maskedKey: saved.key_mask || null,
      baseUrl: saved.base_url || null,
      isActive: Boolean(saved.is_active),
      updatedAt: saved.updated_at,
    },
  });
}

export async function DELETE(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return authFail();
  const config = supabaseConfig();
  if (!config) return NextResponse.json({ status: "error", code: "missing_supabase_config", error: "Máy chủ chưa cấu hình Supabase." }, { status: 503 });
  const provider = String(req.nextUrl.searchParams.get("provider") || "").trim().toLowerCase();
  if (!getByokAdapter(provider)) {
    return NextResponse.json({ status: "invalid_request", code: "unsupported_provider", error: "Provider chưa được hỗ trợ." }, { status: 400 });
  }
  const admin = createClient(config.url, config.service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await admin.from(USER_API_KEYS_TABLE).delete().eq("user_id", user.id).eq("provider", provider);
  if (error) {
    return NextResponse.json({ status: "error", code: "delete_failed", error: "Không xóa được API Key." }, { status: 503 });
  }
  return NextResponse.json({ status: "ok", code: "ok", provider });
}
