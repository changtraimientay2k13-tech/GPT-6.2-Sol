import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../../lib/supabase/verify-user";
import {
  getOpenRouterApiKey,
  getOpenRouterHeaders,
  getOpenRouterOrigin,
  parseOpenRouterFailure,
  readOpenRouterResponse,
} from "../../../../../lib/openrouter-video";

export const runtime = "nodejs";

const TERMINAL_STATUSES = new Set(["completed", "failed", "cancelled", "expired"]);

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ status: "unauthorized", code: "unauthorized", provider_error: null, error: "Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại." }, { status: 401 });

  const key = getOpenRouterApiKey();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return NextResponse.json({ status: "error", code: "missing_openrouter_api_key", provider_error: null, error: "Máy chủ chưa cấu hình OPENROUTER_API_KEY." }, { status: 503 });
  if (!url || !service) return NextResponse.json({ status: "error", code: "missing_supabase_config", provider_error: null, error: "Máy chủ chưa cấu hình Supabase." }, { status: 503 });

  const { id } = await ctx.params;
  if (!id || id.includes("/")) return NextResponse.json({ status: "invalid_request", code: "invalid_job_id", provider_error: null, error: "Mã tác vụ không hợp lệ." }, { status: 400 });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: job } = await admin.from("video_jobs").select("id").eq("provider_job_id", id).eq("user_id", user.id).maybeSingle();
  if (!job) return NextResponse.json({ status: "not_found", code: "job_not_found", provider_error: null, error: "Không tìm thấy tác vụ video của tài khoản này." }, { status: 404 });

  try {
    const response = await fetch(`${getOpenRouterOrigin()}/api/v1/videos/${encodeURIComponent(id)}`, {
      headers: getOpenRouterHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(50000),
    });
    const { data, rawText } = await readOpenRouterResponse(response);
    if (!response.ok) {
      const failure = parseOpenRouterFailure(response.status, data, rawText);
      return NextResponse.json(
        {
          status: "provider_error",
          code: failure.code,
          provider_error: failure.provider_error,
          error: failure.error,
          provider_status: null,
        },
        { status: failure.httpStatus },
      );
    }

    const providerStatus = String(data?.status || "in_progress");
    const status = providerStatus === "expired" ? "failed" : providerStatus;
    const videoUrl = data?.urls?.[0] || data?.unsigned_urls?.[0] || data?.video_url || data?.metadata?.video_url || data?.data?.[0]?.video_url || data?.output?.url || null;
    const providerError = data?.error
      ? { http_status: response.status, code: "generation_failed", message: String(data.error) }
      : null;

    await admin
      .from("video_jobs")
      .update({
        status,
        video_url: videoUrl,
        ...(providerError ? { error_message: String(data.error).slice(0, 500) } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", job.id)
      .eq("user_id", user.id);

    if (["failed", "error", "cancelled", "expired"].includes(providerStatus.toLowerCase())) {
      await admin.rpc("refund_failed_video_job", { p_provider_job_id: id, p_reason: `OpenRouter xác nhận tác vụ thất bại (${providerStatus}).` });
    }

    const terminal = TERMINAL_STATUSES.has(providerStatus.toLowerCase());
    const failed = ["failed", "cancelled", "expired"].includes(providerStatus.toLowerCase());
    return NextResponse.json({
      status,
      code: failed ? "generation_failed" : "ok",
      provider_status: providerStatus,
      provider_error: providerError,
      id: String(data?.id || id),
      video_url: videoUrl,
      urls: data?.urls,
      unsigned_urls: data?.unsigned_urls,
      usage: data?.usage,
      error: providerError ? providerError.message : null,
      terminal,
    });
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return NextResponse.json(
      {
        status: "provider_error",
        code: timeout ? "provider_timeout" : "provider_connection_failed",
        provider_error: null,
        error: timeout ? "Hết thời gian chờ khi kiểm tra trạng thái video." : "Không truy vấn được trạng thái video.",
      },
      { status: 502 },
    );
  }
}
