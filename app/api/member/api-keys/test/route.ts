import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../../lib/supabase/verify-user";
import { decryptApiKey } from "../../../../../lib/api-key-crypto";
import { getByokAdapter } from "../../../../../lib/byok/providers";
import { USER_API_KEYS_TABLE } from "../../../../../lib/byok/server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ status: "unauthorized", code: "unauthorized", error: "Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại." }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return NextResponse.json({ status: "error", code: "missing_supabase_config", error: "Máy chủ chưa cấu hình Supabase." }, { status: 503 });

  let body: { provider?: unknown; apiKey?: unknown; baseUrl?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ status: "invalid_request", code: "invalid_body", error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }
  const provider = String(body.provider || "").trim().toLowerCase();
  const adapter = getByokAdapter(provider);
  if (!adapter) return NextResponse.json({ status: "invalid_request", code: "unsupported_provider", error: "Provider chưa được hỗ trợ." }, { status: 400 });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: saved, error: readError } = await admin
    .from(USER_API_KEYS_TABLE)
    .select("encrypted_key,base_url")
    .eq("user_id", user.id)
    .eq("provider", provider)
    .maybeSingle();
  if (readError) {
    return NextResponse.json({ status: "error", code: "missing_migration", message: "Chưa áp dụng migration lưu khóa API riêng (user_api_keys)." }, { status: 503 });
  }

  let apiKey = String(body.apiKey || "").trim();
  if (!apiKey && saved?.encrypted_key) {
    try {
      apiKey = decryptApiKey(String(saved.encrypted_key));
    } catch {
      return NextResponse.json({ status: "error", code: "decrypt_failed", message: "Không giải mã được key đã lưu. Hãy nhập và lưu lại key." }, { status: 500 });
    }
  }
  if (!apiKey) {
    return NextResponse.json({ status: "invalid_request", code: "missing_api_key", message: "Vui lòng nhập API Key hoặc lưu key trước khi kiểm tra." }, { status: 400 });
  }
  const rawBaseUrl = body.baseUrl === undefined || body.baseUrl === null || String(body.baseUrl).trim() === "" ? saved?.base_url || null : String(body.baseUrl).trim();
  if (adapter.requiresBaseUrl && !rawBaseUrl) {
    return NextResponse.json({ status: "invalid_request", code: "missing_base_url", message: "Provider này cần Base URL." }, { status: 400 });
  }

  const result = await adapter.testKey({ apiKey, baseUrl: rawBaseUrl });
  return NextResponse.json({ status: result.status, code: result.code, message: result.message, provider_error: result.provider_error ?? null, provider });
}
