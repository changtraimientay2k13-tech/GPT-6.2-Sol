import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../../lib/supabase/verify-user";
import { getOpenRouterApiKey } from "../../../../../lib/openrouter-video";
import { getByokAdapter } from "../../../../../lib/byok/providers";
import { getUserKeyById } from "../../../../../lib/byok/server";
import { getPixazoApiKey, getPixazoVideoStatus, isPixazoProvider, PIXAZO_PROVIDER_ID } from "../../../../../lib/pixazo-video";

export const runtime = "nodejs";

const TERMINAL_STATUSES = new Set(["completed", "succeeded", "success", "failed", "cancelled", "expired"]);

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ status: "unauthorized", code: "unauthorized", provider_error: null, error: "Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại." }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return NextResponse.json({ status: "error", code: "missing_supabase_config", provider_error: null, error: "Máy chủ chưa cấu hình Supabase." }, { status: 503 });

  const { id } = await ctx.params;
  if (!id || id.includes("/")) return NextResponse.json({ status: "invalid_request", code: "invalid_job_id", provider_error: null, error: "Mã tác vụ không hợp lệ." }, { status: 400 });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  let job: { id: string; byok_provider?: string | null; byok_key_id?: string | null; polling_url?: string | null } | null = null;
  {
    const { data, error } = await admin.from("video_jobs").select("id,byok_provider,byok_key_id,polling_url").eq("provider_job_id", id).eq("user_id", user.id).maybeSingle();
    if (error) {
      // Older databases without the newer columns still work for existing jobs.
      const withByok = await admin.from("video_jobs").select("id,byok_provider,byok_key_id").eq("provider_job_id", id).eq("user_id", user.id).maybeSingle();
      if (withByok.error) {
        const legacy = await admin.from("video_jobs").select("id").eq("provider_job_id", id).eq("user_id", user.id).maybeSingle();
        job = legacy.data ? { id: String(legacy.data.id) } : null;
      } else {
        job = withByok.data;
      }
    } else {
      job = data;
    }
  }
  if (!job) return NextResponse.json({ status: "not_found", code: "job_not_found", provider_error: null, error: "Không tìm thấy tác vụ video của tài khoản này." }, { status: 404 });

  if (isPixazoProvider(job.byok_provider)) {
    const pixazoKey = getPixazoApiKey();
    if (!pixazoKey) {
      return NextResponse.json(
        { status: "error", code: "missing_pixazo_api_key", provider_error: null, error: "Máy chủ chưa cấu hình PIXAZO_API_KEY. Không thể kiểm tra trạng thái video Pixazo." },
        { status: 503 },
      );
    }
    const persistPixazoJob = async (patch: { status: string; video_url: string | null; error_message?: string | null; error_code?: string | null; provider_status?: string | null }) => {
      const updatedAt = new Date().toISOString();
      const first = await admin.from("video_jobs").update({ ...patch, updated_at: updatedAt }).eq("id", job.id).eq("user_id", user.id);
      if (!first.error) return;
      const { error_code, provider_status, ...base } = patch;
      const fallback = await admin.from("video_jobs").update({ ...base, updated_at: updatedAt }).eq("id", job.id).eq("user_id", user.id);
      if (fallback.error) console.error("[pixazo] status job update failed", fallback.error.message);
    };
    try {
      const result = await getPixazoVideoStatus({ apiKey: pixazoKey, providerJobId: id, pollingUrl: job.polling_url || null });
      if (!result.ok) {
        const failure = result.failure;
        // Record the real provider rejection so history shows the reason.
        await persistPixazoJob({
          status: "provider_error",
          video_url: null,
          error_message: `${failure.code}: ${failure.provider_error.message}`.slice(0, 500),
          error_code: String(failure.provider_error.code ?? failure.code),
          provider_status: "PROVIDER_ERROR",
        });
        return NextResponse.json(
          { status: "provider_error", code: failure.code, provider_error: failure.provider_error, error: failure.error, provider_status: null },
          { status: failure.httpStatus },
        );
      }
      const status = result.status;
      const providerError = result.providerError || (result.error ? { http_status: 200, code: result.errorCode || "generation_failed", message: result.error } : null);
      await persistPixazoJob({
        status,
        video_url: result.videoUrl,
        ...(result.error ? { error_message: result.error.slice(0, 500), error_code: result.errorCode || "generation_failed" } : {}),
        provider_status: result.providerStatus,
      });
      const terminal = status === "completed" || status === "failed";
      return NextResponse.json({
        status,
        code: status === "failed" ? (result.errorCode || "generation_failed") : "ok",
        error_code: result.errorCode,
        provider_status: result.providerStatus,
        provider_error: providerError,
        id,
        video_url: result.videoUrl,
        error: result.error,
        terminal,
        billing: "free",
        provider: PIXAZO_PROVIDER_ID,
      });
    } catch (error) {
      const timeout = error instanceof Error && error.name === "TimeoutError";
      console.error("[pixazo] status request threw", timeout ? "TimeoutError" : (error instanceof Error ? error.message : String(error)));
      return NextResponse.json(
        {
          status: "provider_error",
          code: timeout ? "provider_timeout" : "provider_connection_failed",
          provider_error: null,
          error: timeout ? "Hết thời gian chờ khi kiểm tra trạng thái video Pixazo." : "Không truy vấn được trạng thái video Pixazo.",
        },
        { status: 502 },
      );
    }
  }

  let apiKey = "";
  let baseUrl: string | null = null;
  let provider = "openrouter";
  const isByok = Boolean(job.byok_provider);
  if (isByok) {
    provider = String(job.byok_provider);
    const keyRow = job.byok_key_id ? await getUserKeyById(admin, user.id, String(job.byok_key_id)) : null;
    if (!keyRow) {
      return NextResponse.json({ status: "provider_error", code: "byok_key_unavailable", provider_error: null, error: "Key riêng đã dùng cho tác vụ này không còn khả dụng. Không thể kiểm tra trạng thái với provider.", provider_status: null }, { status: 409 });
    }
    if (!getByokAdapter(keyRow.provider)) {
      return NextResponse.json({ status: "provider_error", code: "unsupported_provider", provider_error: null, error: "Provider của key riêng chưa được hỗ trợ.", provider_status: null }, { status: 400 });
    }
    apiKey = keyRow.apiKey;
    baseUrl = keyRow.baseUrl;
    provider = keyRow.provider;
  } else {
    apiKey = getOpenRouterApiKey();
    if (!apiKey) return NextResponse.json({ status: "error", code: "missing_openrouter_api_key", provider_error: null, error: "Máy chủ chưa cấu hình OPENROUTER_API_KEY." }, { status: 503 });
  }
  const adapter = getByokAdapter(provider);
  if (!adapter) return NextResponse.json({ status: "provider_error", code: "unsupported_provider", provider_error: null, error: "Provider chưa được hỗ trợ.", provider_status: null }, { status: 400 });

  try {
    const result = await adapter.getVideoStatus({ apiKey, baseUrl, providerJobId: id });
    if (!result.ok) {
      const failure = result.failure;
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
    const data = result.data;

    const providerStatus = String(data?.status || "in_progress");
    const status = providerStatus === "expired" ? "failed" : providerStatus;
    const videoUrl = data?.urls?.[0] || data?.unsigned_urls?.[0] || data?.video_url || data?.url || data?.data?.[0]?.video_url || data?.data?.[0]?.url || data?.metadata?.video_url || data?.output?.url || null;
    const providerError = data?.error
      ? { http_status: 200, code: "generation_failed", message: String(data.error) }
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

    if (!isByok && ["failed", "error", "cancelled", "expired"].includes(providerStatus.toLowerCase())) {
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
      billing: isByok ? "byok" : "tokens",
      provider: isByok ? provider : "system",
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
