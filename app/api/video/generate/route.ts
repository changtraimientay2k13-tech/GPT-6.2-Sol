import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
import { priceForVideoModel, videoTokenCostForDuration } from "../../../../lib/video-pricing";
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

async function fileToDataUrl(file: File): Promise<string> {
  const bytes = Buffer.from(await file.arrayBuffer());
  return `data:${file.type || "image/jpeg"};base64,${bytes.toString("base64")}`;
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ status: "unauthorized", code: "unauthorized", provider_error: null, error: "Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại." }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const openRouterKey = getOpenRouterApiKey();
  if (!url || !service) return NextResponse.json({ status: "error", code: "missing_supabase_config", provider_error: null, error: "Máy chủ chưa cấu hình ví Supabase." }, { status: 503 });
  if (!openRouterKey) return NextResponse.json({ status: "error", code: "missing_openrouter_api_key", provider_error: null, error: "Máy chủ chưa cấu hình OPENROUTER_API_KEY." }, { status: 503 });

  const f = await req.formData();
  const model = String(f.get("model") || "");
  const prompt = String(f.get("prompt") || "").trim();
  const seconds = Number(f.get("seconds") || 5);
  const size = String(f.get("size") || "1280x720");
  const image = f.get("image");
  const mode = String(f.get("mode") || "text");
  const salePriceVnd = priceForVideoModel(model);

  if (!model || !prompt) return NextResponse.json({ status: "invalid_request", code: "missing_model_or_prompt", provider_error: null, error: "Vui lòng chọn model và nhập mô tả." }, { status: 400 });
  if (salePriceVnd === null) return NextResponse.json({ status: "invalid_request", code: "model_not_priced", provider_error: null, error: "Model này chưa có trong bảng giá 18 model đã chốt. Đã chặn tạo video để tránh trừ sai Token." }, { status: 409 });
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 60) return NextResponse.json({ status: "invalid_request", code: "invalid_duration", provider_error: null, error: "Thời lượng không hợp lệ." }, { status: 400 });
  if (!["text", "image"].includes(mode) || (mode === "image" && !(image instanceof File))) return NextResponse.json({ status: "invalid_request", code: "missing_reference_image", provider_error: null, error: "Chế độ Image-to-Video cần ảnh tham chiếu hợp lệ." }, { status: 400 });
  if (image instanceof File && (!image.type.startsWith("image/") || image.size > 10 * 1024 * 1024)) return NextResponse.json({ status: "invalid_request", code: "invalid_reference_image", provider_error: null, error: "Ảnh phải đúng định dạng hình ảnh và tối đa 10 MB." }, { status: 400 });

  const requestKey = req.headers.get("x-request-id") || "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestKey)) return NextResponse.json({ status: "invalid_request", code: "missing_request_id", provider_error: null, error: "Thiếu mã yêu cầu duy nhất. Vui lòng tải lại trang." }, { status: 400 });

  const tokenCost = videoTokenCostForDuration(salePriceVnd, seconds);
  const costVnd = tokenCost * 250;
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: reserve, error: reserveError } = await admin.rpc("reserve_video_tokens", { p_user_id: user.id, p_request_key: requestKey, p_model: model, p_prompt: prompt, p_cost_vnd: costVnd, p_token_cost: tokenCost });
  if (reserveError) {
    console.error("Video token reservation failed:", reserveError.message);
    return NextResponse.json({ status: "error", code: "wallet_reservation_failed", provider_error: null, error: "Không thể xác nhận số dư Token. Chưa gửi yêu cầu tạo video." }, { status: 503 });
  }
  if (reserve?.status === "insufficient") return NextResponse.json({ status: "insufficient_tokens", code: "insufficient_tokens", provider_error: null, error: `Không đủ Token. Cần ${tokenCost.toLocaleString("vi-VN")} Token; số dư hiện tại ${Number(reserve.token_balance || 0).toLocaleString("vi-VN")} Token.`, requiredToken: tokenCost, balanceToken: reserve.token_balance }, { status: 402 });
  if (reserve?.status === "no_wallet") return NextResponse.json({ status: "not_found", code: "no_wallet", provider_error: null, error: "Chưa tìm thấy ví thành viên." }, { status: 404 });
  if (reserve?.status === "conflict") return NextResponse.json({ status: "conflict", code: "request_key_conflict", provider_error: null, error: "Mã yêu cầu đã được sử dụng." }, { status: 409 });
  if (reserve?.status === "duplicate") {
    if (reserve.provider_job_id) return NextResponse.json({ status: reserve.job_status || "pending", code: "ok", provider_error: null, id: reserve.provider_job_id, recordId: reserve.job_id, duplicate: true, tokenCost: reserve.token_cost }, { status: 202 });
    return NextResponse.json({ status: "conflict", code: "request_in_progress", provider_error: null, error: "Yêu cầu này đang được gửi hoặc cần đối soát. Không gửi lại để tránh phát sinh phí trùng." }, { status: 409 });
  }

  const recordId = String(reserve?.job_id || "");
  if (!recordId) return NextResponse.json({ status: "error", code: "missing_job_record", provider_error: null, error: "Không xác định được bản ghi video đã giữ Token." }, { status: 503 });

  let sourceImagePath: string | null = null;
  if (image instanceof File) {
    sourceImagePath = user.id + "/" + requestKey + "-" + image.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
    const { error: uploadError } = await admin.storage.from("video-reference-images").upload(sourceImagePath, image, { contentType: image.type, upsert: false });
    if (uploadError) {
      await admin.rpc("refund_video_reservation", { p_request_key: requestKey, p_reason: "Không lưu được ảnh tham chiếu để bảo đảm khả năng tạo lại." });
      return NextResponse.json({ status: "error", code: "reference_upload_failed", provider_error: null, error: "Không lưu được ảnh tham chiếu. Token đã được hoàn lại." }, { status: 503 });
    }
  }

  const { error: metadataError } = await admin.from("video_jobs").update({ seconds, size, mode, source_image_path: sourceImagePath }).eq("id", recordId).eq("user_id", user.id);
  if (metadataError) {
    if (sourceImagePath) await admin.storage.from("video-reference-images").remove([sourceImagePath]);
    await admin.rpc("refund_video_reservation", { p_request_key: requestKey, p_reason: "Không lưu được thông tin tác vụ video." });
    return NextResponse.json({ status: "error", code: "job_metadata_failed", provider_error: null, error: "Không lưu được thông tin video. Token đã được hoàn lại." }, { status: 503 });
  }

  const openRouterModel = resolveOpenRouterVideoModel(model);
  const meta = await fetchOpenRouterVideoModelMeta(openRouterModel);
  const videoConfig = buildOpenRouterVideoConfig(openRouterModel, size, meta);
  const payload: Record<string, unknown> = {
    model: videoConfig.model,
    prompt,
    duration: videoConfig.duration,
    resolution: videoConfig.resolution,
    aspect_ratio: videoConfig.aspect_ratio,
    generate_audio: videoConfig.generate_audio,
  };
  if (image instanceof File) {
    payload.frame_images = [
      {
        type: "image_url",
        image_url: { url: await fileToDataUrl(image) },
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
      await admin.rpc("refund_video_reservation", { p_request_key: requestKey, p_reason: `OpenRouter HTTP ${response.status} (${failure.code})` });
      return NextResponse.json(
        {
          status: "failed",
          code: failure.code,
          provider_error: failure.provider_error,
          error: `${failure.error} Token đã được hoàn lại.`,
          recordId,
          openrouter_model: openRouterModel,
        },
        { status: failure.httpStatus },
      );
    }

    const providerId = String(data?.id || "");
    if (!providerId) {
      await admin.from("video_jobs").update({ status: "submission_unknown", error_message: "OpenRouter response did not contain a task id", updated_at: new Date().toISOString() }).eq("request_key", requestKey).eq("user_id", user.id);
      return NextResponse.json({ status: "submission_unknown", code: "missing_provider_job_id", provider_error: null, error: "OpenRouter không trả mã tác vụ. Token đang được giữ để đối soát; vui lòng không gửi lại yêu cầu.", recordId }, { status: 202 });
    }

    const providerStatus = String(data?.status || "pending");
    const finish = await admin.rpc("finish_video_submission", { p_request_key: requestKey, p_provider_job_id: providerId, p_status: providerStatus });
    if (finish.error) await admin.from("video_jobs").update({ provider_job_id: providerId, status: providerStatus, updated_at: new Date().toISOString() }).eq("request_key", requestKey).eq("user_id", user.id);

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
        retryNumber: 0,
        tokenCost,
        costVnd,
      },
      { status: 202 },
    );
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    await admin.from("video_jobs").update({ status: "submission_unknown", error_message: timeout ? "OpenRouter request timed out; provider acceptance is unknown" : "OpenRouter connection failed; provider acceptance is unknown", updated_at: new Date().toISOString() }).eq("request_key", requestKey).eq("user_id", user.id);
    return NextResponse.json(
      {
        status: "submission_unknown",
        code: timeout ? "provider_timeout" : "provider_connection_failed",
        provider_error: null,
        error: timeout ? "Hết thời gian chờ và chưa xác định OpenRouter đã nhận tác vụ hay chưa. Token đang được giữ để tránh gửi trùng; vui lòng liên hệ admin đối soát." : "Mất kết nối khi gửi yêu cầu; Token đang được giữ để đối soát, vui lòng không gửi lại ngay.",
      },
      { status: 504 },
    );
  }
}
