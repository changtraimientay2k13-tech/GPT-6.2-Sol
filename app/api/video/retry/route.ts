import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
import { retryTokenCost } from "../../../../lib/video-pricing";
import { isPixazoProvider } from "../../../../lib/pixazo-video";
import { getByokAdapter } from "../../../../lib/byok/providers";
import { getActiveByokKey, getUserKeyById, type ActiveByokKey } from "../../../../lib/byok/server";
import {
  buildOpenRouterVideoConfig,
  fetchOpenRouterVideoModelMeta,
  getOpenRouterApiKey,
  getOpenRouterHeaders,
  getOpenRouterOrigin,
  parseOpenRouterFailure,
  readOpenRouterResponse,
  resolveOpenRouterVideoModel,
} from "../../../../lib/openrouter-video";

export const runtime = "nodejs";
export const maxDuration = 300;

const TERMINAL_STATUSES = new Set(["completed", "succeeded", "success", "failed", "error", "cancelled"]);

async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = Buffer.from(await blob.arrayBuffer());
  return `data:${blob.type || "image/jpeg"};base64,${bytes.toString("base64")}`;
}

async function runByokRetry(params: {
  admin: SupabaseClient;
  userId: string;
  source: { id: string; retry_parent_id?: string | null; byok_provider?: string | null; byok_key_id?: string | null };
  requestKey: string;
}) {
  const { admin, userId, source, requestKey } = params;

  let keyRow: ActiveByokKey | null = source.byok_key_id
    ? await getUserKeyById(admin, userId, String(source.byok_key_id))
    : null;
  if (!keyRow) keyRow = await getActiveByokKey(admin, userId);
  if (!keyRow) {
    return NextResponse.json(
      {
        status: "conflict",
        code: "byok_key_unavailable",
        provider_error: null,
        error: "Key riêng đã dùng cho tác vụ này không còn khả dụng. Hãy thêm lại key trong mục Tích hợp API để tạo lại video.",
      },
      { status: 409 },
    );
  }
  const adapter = getByokAdapter(keyRow.provider);
  if (!adapter) {
    return NextResponse.json(
      { status: "invalid_request", code: "unsupported_provider", provider_error: null, error: "Provider của key riêng chưa được hỗ trợ." },
      { status: 400 },
    );
  }

  const rootId = source.retry_parent_id || source.id;
  const { data: root, error: rootError } = await admin
    .from("video_jobs")
    .select("id,model,prompt,seconds,size,mode,source_image_path,status,retry_number")
    .eq("id", rootId)
    .eq("user_id", userId)
    .maybeSingle();
  if (rootError) {
    return NextResponse.json({ status: "error", code: "job_lookup_failed", provider_error: null, error: "Không đọc được video gốc để tạo lại." }, { status: 503 });
  }
  if (!root) {
    return NextResponse.json({ status: "not_found", code: "job_not_found", provider_error: null, error: "Không tìm thấy video thuộc tài khoản này." }, { status: 404 });
  }

  const { data: family, error: familyError } = await admin
    .from("video_jobs")
    .select("id,status,retry_number,created_at")
    .or(`id.eq.${rootId},retry_parent_id.eq.${rootId}`)
    .order("retry_number", { ascending: false })
    .order("created_at", { ascending: false });
  if (familyError) {
    return NextResponse.json({ status: "error", code: "job_lookup_failed", provider_error: null, error: "Không kiểm tra được các lượt tạo lại." }, { status: 503 });
  }
  const rows = (family || []) as Array<{ id: string; status: string; retry_number: number }>;
  const latest = rows[0];
  if (!latest || !TERMINAL_STATUSES.has(String(latest.status).toLowerCase())) {
    return NextResponse.json({ status: "conflict", code: "job_in_progress", provider_error: null, error: "Video gần nhất vẫn đang xử lý." }, { status: 409 });
  }
  const retryNumber = rows.filter((row) => row.id !== rootId).length + 1;
  if (retryNumber > 4) {
    return NextResponse.json({ status: "conflict", code: "retry_exhausted", provider_error: null, error: "Video đã dùng hết 4 lượt tạo lại." }, { status: 409 });
  }

  const { data: existing, error: existingError } = await admin
    .from("video_jobs")
    .select("id,user_id,provider_job_id,status,retry_number")
    .eq("request_key", requestKey)
    .maybeSingle();
  if (existingError) {
    return NextResponse.json({ status: "error", code: "job_lookup_failed", provider_error: null, error: "Không kiểm tra được mã yêu cầu tạo lại." }, { status: 503 });
  }
  if (existing) {
    if (existing.user_id !== userId) {
      return NextResponse.json({ status: "conflict", code: "request_key_conflict", provider_error: null, error: "Mã yêu cầu đã được sử dụng." }, { status: 409 });
    }
    if (existing.provider_job_id) {
      return NextResponse.json(
        {
          status: existing.status || "pending",
          code: "ok",
          provider_error: null,
          id: existing.provider_job_id,
          recordId: existing.id,
          retryNumber: existing.retry_number,
          tokenCost: 0,
          billing: "byok",
          provider: keyRow.provider,
          duplicate: true,
        },
        { status: 202 },
      );
    }
    return NextResponse.json({ status: "conflict", code: "job_in_progress", provider_error: null, error: "Yêu cầu tạo lại này đang được gửi. Không gửi lại để tránh phí trùng." }, { status: 409 });
  }

  const { data: inserted, error: insertError } = await admin
    .from("video_jobs")
    .insert({
      user_id: userId,
      request_key: requestKey,
      retry_parent_id: rootId,
      retry_number: retryNumber,
      model: root.model,
      prompt: root.prompt,
      status: "submitting",
      cost_vnd: 0,
      token_cost: 0,
      seconds: Number(root.seconds || 5),
      size: String(root.size || "1280x720"),
      mode: String(root.mode || "text"),
      source_image_path: root.source_image_path || null,
      byok_provider: keyRow.provider,
      byok_key_id: keyRow.id,
    })
    .select("id")
    .single();
  if (insertError || !inserted?.id) {
    const duplicate = insertError?.code === "23505";
    return NextResponse.json(
      {
        status: duplicate ? "conflict" : "error",
        code: duplicate ? "request_key_conflict" : "job_create_failed",
        provider_error: null,
        error: duplicate ? "Mã yêu cầu đã được sử dụng." : "Không tạo được bản ghi video tạo lại. Chưa gửi yêu cầu.",
      },
      { status: duplicate ? 409 : 503 },
    );
  }
  const recordId = String(inserted.id);

  let referenceImageDataUrl: string | null = null;
  if (root.source_image_path) {
    const { data: blob, error: downloadError } = await admin.storage.from("video-reference-images").download(String(root.source_image_path));
    if (downloadError || !blob) {
      await admin.from("video_jobs").update({ status: "failed", error_message: "Không tải được ảnh tham chiếu khi tạo lại.", updated_at: new Date().toISOString() }).eq("id", recordId).eq("user_id", userId);
      return NextResponse.json({ status: "error", code: "reference_download_failed", provider_error: null, error: "Không lấy lại được ảnh tham chiếu. Chưa gửi yêu cầu tạo lại." }, { status: 503 });
    }
    referenceImageDataUrl = await blobToDataUrl(blob);
  }

  const seconds = Number(root.seconds || 5);
  try {
    const result = await adapter.createVideo({
      apiKey: keyRow.apiKey,
      baseUrl: keyRow.baseUrl,
      appModel: String(root.model || ""),
      prompt: String(root.prompt || ""),
      seconds,
      size: String(root.size || "1280x720"),
      referenceImageDataUrl,
    });
    if (!result.ok) {
      const failure = result.failure;
      await admin
        .from("video_jobs")
        .update({ status: "failed", error_message: `BYOK ${keyRow.provider}: ${failure.code}`, updated_at: new Date().toISOString() })
        .eq("id", recordId)
        .eq("user_id", userId);
      return NextResponse.json(
        {
          status: "failed",
          code: failure.code,
          provider_error: failure.provider_error,
          error: failure.error,
          recordId,
          billing: "byok",
          provider: keyRow.provider,
        },
        { status: failure.httpStatus },
      );
    }

    const providerId = String(result.providerJobId || "");
    if (!providerId) {
      await admin
        .from("video_jobs")
        .update({ status: "submission_unknown", error_message: `${adapter.label} response did not contain a task id`, updated_at: new Date().toISOString() })
        .eq("id", recordId)
        .eq("user_id", userId);
      return NextResponse.json(
        {
          status: "submission_unknown",
          code: "missing_provider_job_id",
          provider_error: null,
          error: `${adapter.label} không trả mã tác vụ. Yêu cầu cần được đối soát; vui lòng không gửi lại yêu cầu.`,
          recordId,
        },
        { status: 202 },
      );
    }

    const providerStatus = String(result.status || "pending");
    const finish = await admin.rpc("finish_video_submission", { p_request_key: requestKey, p_provider_job_id: providerId, p_status: providerStatus });
    if (finish.error) {
      await admin
        .from("video_jobs")
        .update({ provider_job_id: providerId, status: providerStatus, updated_at: new Date().toISOString() })
        .eq("id", recordId)
        .eq("user_id", userId);
    }

    return NextResponse.json(
      {
        status: providerStatus,
        code: "ok",
        provider_error: null,
        id: providerId,
        polling_url: result.pollingUrl,
        openrouter_model: result.model,
        resolution: result.resolution,
        duration: result.duration,
        aspect_ratio: result.aspect_ratio,
        generate_audio: result.generate_audio,
        recordId,
        retryNumber,
        tokenCost: 0,
        nextRetryCost: 0,
        billing: "byok",
        provider: keyRow.provider,
      },
      { status: 202 },
    );
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    await admin
      .from("video_jobs")
      .update({
        status: "submission_unknown",
        error_message: timeout ? `${adapter.label} retry request timed out; provider acceptance is unknown` : `${adapter.label} retry connection failed; provider acceptance is unknown`,
        updated_at: new Date().toISOString(),
      })
      .eq("id", recordId)
      .eq("user_id", userId);
    return NextResponse.json(
      {
        status: "submission_unknown",
        code: timeout ? "provider_timeout" : "provider_connection_failed",
        provider_error: null,
        error: timeout
          ? `${adapter.label} hết thời gian chờ và chưa xác định đã nhận lượt tạo lại hay chưa. Vui lòng không gửi lại yêu cầu.`
          : `${adapter.label} mất kết nối khi gửi lượt tạo lại; vui lòng không gửi lại ngay.`,
      },
      { status: 504 },
    );
  }
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ status: "unauthorized", code: "unauthorized", provider_error: null, error: "Phiên đăng nhập hết hạn." }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return NextResponse.json({ status: "error", code: "missing_supabase_config", provider_error: null, error: "Máy chủ chưa cấu hình Supabase." }, { status: 503 });

  let body: { jobId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ status: "invalid_request", code: "invalid_body", provider_error: null, error: "Dữ liệu tạo lại không hợp lệ." }, { status: 400 });
  }
  const jobId = typeof body.jobId === "string" ? body.jobId : "";
  const requestKey = req.headers.get("x-request-id") || "";
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuid.test(jobId) || !uuid.test(requestKey)) return NextResponse.json({ status: "invalid_request", code: "invalid_request_id", provider_error: null, error: "Mã video hoặc mã yêu cầu không hợp lệ." }, { status: 400 });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  type SourceJob = { id: string; retry_parent_id?: string | null; byok_provider?: string | null; byok_key_id?: string | null };
  let source: SourceJob | null = null;
  {
    const { data, error } = await admin
      .from("video_jobs")
      .select("id,retry_parent_id,byok_provider,byok_key_id")
      .eq("id", jobId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) {
      const legacy = await admin.from("video_jobs").select("id,retry_parent_id").eq("id", jobId).eq("user_id", user.id).maybeSingle();
      source = legacy.data ? (legacy.data as SourceJob) : null;
    } else {
      source = data ? (data as SourceJob) : null;
    }
  }
  if (!source) return NextResponse.json({ status: "not_found", code: "job_not_found", provider_error: null, error: "Không tìm thấy video thuộc tài khoản này." }, { status: 404 });

  if (isPixazoProvider(source.byok_provider)) {
    return NextResponse.json(
      { status: "conflict", code: "retry_not_supported", provider_error: null, error: "Model LTX Video 2.5 (Pixazo - 5s Free) chưa hỗ trợ tạo lại tự động. Vui lòng tạo video mới." },
      { status: 409 },
    );
  }
  if (source.byok_provider) {
    return runByokRetry({ admin, userId: user.id, source, requestKey });
  }

  const openRouterKey = getOpenRouterApiKey();
  if (!openRouterKey) return NextResponse.json({ status: "error", code: "missing_openrouter_api_key", provider_error: null, error: "Máy chủ chưa cấu hình OPENROUTER_API_KEY." }, { status: 503 });

  const { data: r, error } = await admin.rpc("reserve_video_retry", { p_user_id: user.id, p_source_job_id: jobId, p_request_key: requestKey });
  if (error) return NextResponse.json({ status: "error", code: "wallet_reservation_failed", provider_error: null, error: "Chưa áp dụng migration Video AI mới hoặc không thể giữ lượt tạo lại." }, { status: 503 });
  if (r?.status === "insufficient") return NextResponse.json({ status: "insufficient_tokens", code: "insufficient_tokens", provider_error: null, error: "Không đủ Token. Cần " + r.token_cost + " Token; số dư " + r.token_balance + " Token." }, { status: 402 });
  if (r?.status === "in_progress") return NextResponse.json({ status: "conflict", code: "job_in_progress", provider_error: null, error: "Video gần nhất vẫn đang xử lý." }, { status: 409 });
  if (r?.status === "exhausted") return NextResponse.json({ status: "conflict", code: "retry_exhausted", provider_error: null, error: "Video đã dùng hết 4 lượt tạo lại." }, { status: 409 });
  if (r?.status === "no_job") return NextResponse.json({ status: "not_found", code: "job_not_found", provider_error: null, error: "Không tìm thấy video thuộc tài khoản này." }, { status: 404 });
  if (r?.status === "no_wallet") return NextResponse.json({ status: "not_found", code: "no_wallet", provider_error: null, error: "Chưa tìm thấy ví thành viên." }, { status: 404 });
  if (r?.status === "duplicate" && r.provider_job_id) return NextResponse.json({ status: r.job_status || "pending", code: "ok", provider_error: null, id: r.provider_job_id, recordId: r.job_id, retryNumber: r.retry_number, tokenCost: r.token_cost }, { status: 202 });
  if (r?.status !== "reserved") return NextResponse.json({ status: "conflict", code: "retry_reservation_failed", provider_error: null, error: "Không thể giữ lượt tạo lại an toàn." }, { status: 409 });

  const recordId = String(r.job_id || "");
  let referenceBlob: Blob | null = null;
  if (r.source_image_path) {
    const { data: blob, error: downloadError } = await admin.storage.from("video-reference-images").download(String(r.source_image_path));
    if (downloadError || !blob) {
      await admin.rpc("refund_video_reservation", { p_request_key: requestKey, p_reason: "Không tải được ảnh tham chiếu khi tạo lại." });
      return NextResponse.json({ status: "error", code: "reference_download_failed", provider_error: null, error: "Không lấy lại được ảnh tham chiếu. Token đã được hoàn." }, { status: 503 });
    }
    referenceBlob = blob;
  }

  const appModel = String(r.model || "");
  const openRouterModel = resolveOpenRouterVideoModel(appModel);
  const meta = await fetchOpenRouterVideoModelMeta(openRouterModel);
  const requestedSeconds = Number(r.seconds || 5);
  const videoConfig = buildOpenRouterVideoConfig(openRouterModel, String(r.size || "1280x720"), meta, requestedSeconds);
  const payload: Record<string, unknown> = {
    model: videoConfig.model,
    prompt: String(r.prompt || ""),
    duration: videoConfig.duration,
    resolution: videoConfig.resolution,
    aspect_ratio: videoConfig.aspect_ratio,
    generate_audio: videoConfig.generate_audio,
  };
  if (referenceBlob) {
    payload.frame_images = [
      {
        type: "image_url",
        image_url: { url: await blobToDataUrl(referenceBlob) },
        frame_type: "first_frame",
      },
    ];
  }

  const origin = getOpenRouterOrigin();
  try {
    const response = await fetch(`${origin}/api/v1/videos`, {
      method: "POST",
      headers: getOpenRouterHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(240000),
    });
    const { data, rawText } = await readOpenRouterResponse(response);
    if (!response.ok) {
      const failure = parseOpenRouterFailure(response.status, data, rawText);
      await admin.rpc("refund_video_reservation", { p_request_key: requestKey, p_reason: `OpenRouter retry HTTP ${response.status} (${failure.code})` });
      return NextResponse.json(
        {
          status: "failed",
          code: failure.code,
          provider_error: failure.provider_error,
          error: `${failure.error} Token đã được hoàn.`,
          recordId,
          openrouter_model: openRouterModel,
        },
        { status: failure.httpStatus },
      );
    }

    const providerId = String(data?.id || "");
    if (!providerId) {
      await admin.from("video_jobs").update({ status: "submission_unknown", error_message: "Retry response missing provider task id", updated_at: new Date().toISOString() }).eq("id", recordId).eq("user_id", user.id);
      return NextResponse.json({ status: "submission_unknown", code: "missing_provider_job_id", provider_error: null, error: "OpenRouter không trả mã tác vụ. Token đang được giữ để đối soát; không gửi lại.", recordId }, { status: 202 });
    }

    const providerStatus = String(data?.status || "pending");
    const finish = await admin.rpc("finish_video_submission", { p_request_key: requestKey, p_provider_job_id: providerId, p_status: providerStatus });
    if (finish.error) await admin.from("video_jobs").update({ provider_job_id: providerId, status: providerStatus, updated_at: new Date().toISOString() }).eq("id", recordId).eq("user_id", user.id);

    return NextResponse.json(
      {
        status: providerStatus,
        code: "ok",
        provider_error: null,
        id: providerId,
        polling_url: String(data?.polling_url || `${origin}/api/v1/videos/${encodeURIComponent(providerId)}`),
        openrouter_model: videoConfig.model,
        resolution: videoConfig.resolution,
        duration: videoConfig.duration,
        aspect_ratio: videoConfig.aspect_ratio,
        generate_audio: videoConfig.generate_audio,
        recordId,
        retryNumber: r.retry_number,
        tokenCost: r.token_cost,
        nextRetryCost: retryTokenCost(Number(r.retry_number) + 1),
      },
      { status: 202 },
    );
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    await admin.from("video_jobs").update({ status: "submission_unknown", error_message: "Retry request outcome unknown; provider acceptance must be reconciled", updated_at: new Date().toISOString() }).eq("id", recordId).eq("user_id", user.id);
    return NextResponse.json(
      {
        status: "submission_unknown",
        code: timeout ? "provider_timeout" : "provider_connection_failed",
        provider_error: null,
        error: timeout ? "Hết thời gian chờ và chưa xác định OpenRouter đã nhận lượt tạo lại hay chưa. Token đang được giữ để đối soát; không gửi lại." : "Chưa xác định OpenRouter đã nhận lượt tạo lại hay chưa. Token đang được giữ để đối soát; không gửi lại.",
      },
      { status: 504 },
    );
  }
}
