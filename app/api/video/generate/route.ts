import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
import { isPixazoVideoModel, priceForVideoModel, videoTokenCostForDuration } from "../../../../lib/video-pricing";
import { createPixazoVideo, getPixazoApiKey, PIXAZO_PROVIDER_ID, PIXAZO_VIDEO_SECONDS } from "../../../../lib/pixazo-video";
import { getOpenRouterApiKey } from "../../../../lib/openrouter-video";
import { getByokAdapter } from "../../../../lib/byok/providers";
import { resolveActiveByokKey } from "../../../../lib/byok/server";

export const runtime = "nodejs";
export const maxDuration = 300;

async function fileToDataUrl(file: File): Promise<string> {
  const bytes = Buffer.from(await file.arrayBuffer());
  return `data:${file.type || "image/jpeg"};base64,${bytes.toString("base64")}`;
}

type PixazoJobPatch = {
  status?: string;
  error_message?: string | null;
  error_code?: string | null;
  polling_url?: string | null;
  provider_status?: string | null;
};

// Writes Pixazo debug columns when the migration is applied. Older databases
// without error_code/polling_url/provider_status still get status + error_message.
async function updatePixazoJob(admin: SupabaseClient, recordId: string, userId: string, patch: PixazoJobPatch) {
  const updatedAt = new Date().toISOString();
  const first = await admin.from("video_jobs").update({ ...patch, updated_at: updatedAt }).eq("id", recordId).eq("user_id", userId);
  if (!first.error) return;
  const { error_code, polling_url, provider_status, ...base } = patch;
  if (!error_code && !polling_url && !provider_status) return;
  const fallback = await admin.from("video_jobs").update({ ...base, updated_at: updatedAt }).eq("id", recordId).eq("user_id", userId);
  if (fallback.error) console.error("[pixazo] job update failed", fallback.error.message);
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ status: "unauthorized", code: "unauthorized", provider_error: null, error: "Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại." }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return NextResponse.json({ status: "error", code: "missing_supabase_config", provider_error: null, error: "Máy chủ chưa cấu hình ví Supabase." }, { status: 503 });
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  const f = await req.formData();
  const model = String(f.get("model") || "");
  const prompt = String(f.get("prompt") || "").trim();
  const seconds = Number(f.get("seconds") || 5);
  const size = String(f.get("size") || "1280x720");
  const image = f.get("image");
  const mode = String(f.get("mode") || "text");
  const salePriceVnd = priceForVideoModel(model);
  const isPixazo = isPixazoVideoModel(model);

  if (!model || !prompt) return NextResponse.json({ status: "invalid_request", code: "missing_model_or_prompt", provider_error: null, error: "Vui lòng chọn model và nhập mô tả." }, { status: 400 });
  if (salePriceVnd === null && !isPixazo) return NextResponse.json({ status: "invalid_request", code: "model_not_priced", provider_error: null, error: "Model này chưa có trong bảng giá 18 model đã chốt. Đã chặn tạo video để tránh trừ sai Token." }, { status: 409 });
  if (isPixazo && (mode !== "text" || image instanceof File)) return NextResponse.json({ status: "invalid_request", code: "pixazo_text_only", provider_error: null, error: "LTX Video 2.5 (Pixazo - 5s Free) chỉ hỗ trợ Text-to-Video, không nhận ảnh tham chiếu." }, { status: 400 });
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 60) return NextResponse.json({ status: "invalid_request", code: "invalid_duration", provider_error: null, error: "Thời lượng không hợp lệ." }, { status: 400 });
  if (!["text", "image"].includes(mode) || (mode === "image" && !(image instanceof File))) return NextResponse.json({ status: "invalid_request", code: "missing_reference_image", provider_error: null, error: "Chế độ Image-to-Video cần ảnh tham chiếu hợp lệ." }, { status: 400 });
  const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
  if (image instanceof File && (!allowedImageTypes.has(image.type) || image.size > 4 * 1024 * 1024)) return NextResponse.json({ status: "invalid_request", code: "invalid_reference_image", provider_error: null, error: "Ảnh phải là JPG, PNG, WEBP hoặc GIF và tối đa 4 MB." }, { status: 400 });

  const requestKey = req.headers.get("x-request-id") || "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestKey)) return NextResponse.json({ status: "invalid_request", code: "missing_request_id", provider_error: null, error: "Thiếu mã yêu cầu duy nhất. Vui lòng tải lại trang." }, { status: 400 });

  // Pixazo free model: always use the server PIXAZO_API_KEY and never charge
  // internal Token or fall back to OpenRouter.
  if (isPixazo) {
    const pixazoKey = getPixazoApiKey();
    if (!pixazoKey) {
      return NextResponse.json(
        { status: "error", code: "missing_pixazo_api_key", provider_error: null, error: "Máy chủ chưa cấu hình PIXAZO_API_KEY. Model LTX Video 2.5 (Pixazo - 5s Free) tạm thời không dùng được." },
        { status: 503 },
      );
    }
    const { data: existing, error: existingError } = await admin
      .from("video_jobs")
      .select("id,user_id,provider_job_id,status")
      .eq("request_key", requestKey)
      .maybeSingle();
    if (existingError) {
      return NextResponse.json({ status: "error", code: "job_lookup_failed", provider_error: null, error: "Không kiểm tra được mã yêu cầu video." }, { status: 503 });
    }
    if (existing) {
      if (existing.user_id !== user.id) return NextResponse.json({ status: "conflict", code: "request_key_conflict", provider_error: null, error: "Mã yêu cầu đã được sử dụng." }, { status: 409 });
      if (existing.provider_job_id) {
        return NextResponse.json(
          { status: existing.status || "pending", code: "ok", provider_error: null, id: existing.provider_job_id, recordId: existing.id, duplicate: true, tokenCost: 0, costVnd: 0, billing: "free", provider: PIXAZO_PROVIDER_ID },
          { status: 202 },
        );
      }
      return NextResponse.json({ status: "conflict", code: "request_in_progress", provider_error: null, error: "Yêu cầu này đang được gửi. Không gửi lại để tránh tạo trùng." }, { status: 409 });
    }
    const { data: inserted, error: insertError } = await admin
      .from("video_jobs")
      .insert({
        user_id: user.id,
        request_key: requestKey,
        model,
        prompt,
        status: "submitting",
        cost_vnd: 0,
        token_cost: 0,
        seconds: PIXAZO_VIDEO_SECONDS,
        size,
        mode: "text",
        byok_provider: PIXAZO_PROVIDER_ID,
      })
      .select("id")
      .single();
    if (insertError || !inserted?.id) {
      const duplicate = insertError?.code === "23505";
      return NextResponse.json(
        { status: duplicate ? "conflict" : "error", code: duplicate ? "request_key_conflict" : "job_create_failed", provider_error: null, error: duplicate ? "Mã yêu cầu đã được sử dụng." : "Không tạo được bản ghi video. Chưa gửi yêu cầu tạo video." },
        { status: duplicate ? 409 : 503 },
      );
    }
    const pixazoRecordId = String(inserted.id);
    try {
      const result = await createPixazoVideo({ apiKey: pixazoKey, prompt });
      if (!result.ok) {
        const failure = result.failure;
        const detail = `${failure.code}: ${failure.provider_error.message}`;
        await updatePixazoJob(admin, pixazoRecordId, user.id, {
          status: "failed",
          error_message: detail.slice(0, 500),
          error_code: String(failure.provider_error.code ?? failure.code),
        });
        return NextResponse.json(
          { status: "failed", code: failure.code, provider_error: failure.provider_error, error: failure.error, recordId: pixazoRecordId, billing: "free", provider: PIXAZO_PROVIDER_ID, model },
          { status: failure.httpStatus },
        );
      }
      const providerId = result.requestId;
      if (!providerId) {
        await updatePixazoJob(admin, pixazoRecordId, user.id, {
          status: "submission_unknown",
          error_message: "Pixazo response did not contain a request_id",
          error_code: "missing_provider_job_id",
          polling_url: result.pollingUrl || null,
          provider_status: result.providerStatus,
        });
        return NextResponse.json(
          { status: "submission_unknown", code: "missing_provider_job_id", provider_error: null, error: "Pixazo không trả mã tác vụ. Vui lòng không gửi lại yêu cầu.", recordId: pixazoRecordId },
          { status: 202 },
        );
      }
      const finish = await admin.rpc("finish_video_submission", { p_request_key: requestKey, p_provider_job_id: providerId, p_status: result.status });
      if (finish.error) {
        await admin
          .from("video_jobs")
          .update({ provider_job_id: providerId, status: result.status, updated_at: new Date().toISOString() })
          .eq("id", pixazoRecordId)
          .eq("user_id", user.id);
      }
      await updatePixazoJob(admin, pixazoRecordId, user.id, {
        polling_url: result.pollingUrl || null,
        provider_status: result.providerStatus,
      });
      return NextResponse.json(
        {
          status: result.status,
          code: "ok",
          provider_error: null,
          id: providerId,
          polling_url: result.pollingUrl,
          recordId: pixazoRecordId,
          retryNumber: 0,
          tokenCost: 0,
          costVnd: 0,
          billing: "free",
          provider: PIXAZO_PROVIDER_ID,
          duration: PIXAZO_VIDEO_SECONDS,
          model,
        },
        { status: 202 },
      );
    } catch (error) {
      const timeout = error instanceof Error && error.name === "TimeoutError";
      await updatePixazoJob(admin, pixazoRecordId, user.id, {
        status: "submission_unknown",
        error_message: timeout ? "Pixazo request timed out; provider acceptance is unknown" : (error instanceof Error ? `Pixazo connection failed: ${error.message}` : "Pixazo connection failed; provider acceptance is unknown"),
        error_code: timeout ? "provider_timeout" : "provider_connection_failed",
      });
      console.error("[pixazo] create request threw", timeout ? "TimeoutError" : (error instanceof Error ? error.message : String(error)));
      return NextResponse.json(
        {
          status: "submission_unknown",
          code: timeout ? "provider_timeout" : "provider_connection_failed",
          provider_error: null,
          error: timeout ? "Pixazo hết thời gian chờ và chưa xác định đã nhận tác vụ hay chưa. Vui lòng không gửi lại yêu cầu." : "Mất kết nối khi gửi yêu cầu đến Pixazo. Vui lòng không gửi lại ngay.",
        },
        { status: 504 },
      );
    }
  }

  if (salePriceVnd === null) return NextResponse.json({ status: "invalid_request", code: "model_not_priced", provider_error: null, error: "Model này chưa có trong bảng giá 18 model đã chốt. Đã chặn tạo video để tránh trừ sai Token." }, { status: 409 });

  // BYOK: use the user's active provider key and skip internal Token charges.
  // If a key exists but cannot be read/decrypted, stop instead of silently
  // charging Token with the system key.
  const byokResult = await resolveActiveByokKey(admin, user.id);
  if (byokResult.status === "error") {
    return NextResponse.json({ status: "error", code: byokResult.code, provider_error: null, error: byokResult.message }, { status: 503 });
  }
  const byok = byokResult.status === "ok" ? byokResult.key : null;
  if (byok && !getByokAdapter(byok.provider)) {
    return NextResponse.json({ status: "error", code: "unsupported_provider", provider_error: null, error: "Provider của key riêng chưa được hỗ trợ." }, { status: 400 });
  }
  const adapter = getByokAdapter(byok ? byok.provider : "openrouter");
  const apiKey = byok ? byok.apiKey : getOpenRouterApiKey();
  if (!adapter) return NextResponse.json({ status: "error", code: "unsupported_provider", provider_error: null, error: "Provider của key riêng chưa được hỗ trợ." }, { status: 400 });
  if (!apiKey) return NextResponse.json({ status: "error", code: "missing_openrouter_api_key", provider_error: null, error: "Máy chủ chưa cấu hình OPENROUTER_API_KEY." }, { status: 503 });

  let tokenCost = 0;
  let costVnd = 0;
  let recordId = "";

  if (byok) {
    const { data: existing, error: existingError } = await admin
      .from("video_jobs")
      .select("id,user_id,provider_job_id,status,token_cost")
      .eq("request_key", requestKey)
      .maybeSingle();
    if (existingError) {
      return NextResponse.json({ status: "error", code: "job_lookup_failed", provider_error: null, error: "Không kiểm tra được mã yêu cầu video." }, { status: 503 });
    }
    if (existing) {
      if (existing.user_id !== user.id) return NextResponse.json({ status: "conflict", code: "request_key_conflict", provider_error: null, error: "Mã yêu cầu đã được sử dụng." }, { status: 409 });
      if (existing.provider_job_id) return NextResponse.json({ status: existing.status || "pending", code: "ok", provider_error: null, id: existing.provider_job_id, recordId: existing.id, duplicate: true, tokenCost: 0 }, { status: 202 });
      return NextResponse.json({ status: "conflict", code: "request_in_progress", provider_error: null, error: "Yêu cầu này đang được gửi hoặc cần đối soát. Không gửi lại để tránh phát sinh phí trùng." }, { status: 409 });
    }
    const { data: inserted, error: insertError } = await admin
      .from("video_jobs")
      .insert({
        user_id: user.id,
        request_key: requestKey,
        model,
        prompt,
        status: "submitting",
        cost_vnd: 0,
        token_cost: 0,
        seconds,
        size,
        mode,
        byok_provider: byok.provider,
        byok_key_id: byok.id,
      })
      .select("id")
      .single();
    if (insertError || !inserted?.id) {
      const duplicate = insertError?.code === "23505";
      return NextResponse.json({ status: duplicate ? "conflict" : "error", code: duplicate ? "request_key_conflict" : "job_create_failed", provider_error: null, error: duplicate ? "Mã yêu cầu đã được sử dụng." : "Không tạo được bản ghi video. Chưa gửi yêu cầu tạo video." }, { status: duplicate ? 409 : 503 });
    }
    recordId = String(inserted.id);
  } else {
    tokenCost = videoTokenCostForDuration(salePriceVnd, seconds);
    costVnd = tokenCost * 250;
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
    recordId = String(reserve?.job_id || "");
    if (!recordId) return NextResponse.json({ status: "error", code: "missing_job_record", provider_error: null, error: "Không xác định được bản ghi video đã giữ Token." }, { status: 503 });
  }

  let sourceImagePath: string | null = null;
  if (image instanceof File) {
    sourceImagePath = user.id + "/" + requestKey + "-" + image.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
    const { error: uploadError } = await admin.storage.from("video-reference-images").upload(sourceImagePath, image, { contentType: image.type, upsert: false });
    if (uploadError) {
      if (byok) await admin.from("video_jobs").update({ status: "failed", error_message: "Không lưu được ảnh tham chiếu.", updated_at: new Date().toISOString() }).eq("id", recordId).eq("user_id", user.id);
      else await admin.rpc("refund_video_reservation", { p_request_key: requestKey, p_reason: "Không lưu được ảnh tham chiếu để bảo đảm khả năng tạo lại." });
      return NextResponse.json({ status: "error", code: "reference_upload_failed", provider_error: null, error: byok ? "Không lưu được ảnh tham chiếu. Chưa gửi yêu cầu tạo video." : "Không lưu được ảnh tham chiếu. Token đã được hoàn lại." }, { status: 503 });
    }
  }

  if (!byok) {
    const { error: metadataError } = await admin.from("video_jobs").update({ seconds, size, mode, source_image_path: sourceImagePath }).eq("id", recordId).eq("user_id", user.id);
    if (metadataError) {
      if (sourceImagePath) await admin.storage.from("video-reference-images").remove([sourceImagePath]);
      await admin.rpc("refund_video_reservation", { p_request_key: requestKey, p_reason: "Không lưu được thông tin tác vụ video." });
      return NextResponse.json({ status: "error", code: "job_metadata_failed", provider_error: null, error: "Không lưu được thông tin video. Token đã được hoàn lại." }, { status: 503 });
    }
  } else if (sourceImagePath) {
    const { error: metadataError } = await admin.from("video_jobs").update({ source_image_path: sourceImagePath }).eq("id", recordId).eq("user_id", user.id);
    if (metadataError) {
      await admin.storage.from("video-reference-images").remove([sourceImagePath]);
      await admin.from("video_jobs").update({ status: "failed", error_message: "Không lưu được thông tin tác vụ video.", updated_at: new Date().toISOString() }).eq("id", recordId).eq("user_id", user.id);
      return NextResponse.json({ status: "error", code: "job_metadata_failed", provider_error: null, error: "Không lưu được thông tin video. Chưa gửi yêu cầu tạo video." }, { status: 503 });
    }
  }

  let referenceImageDataUrl: string | null = null;
  if (image instanceof File) referenceImageDataUrl = await fileToDataUrl(image);

  try {
    const result = await adapter.createVideo({
      apiKey,
      baseUrl: byok ? byok.baseUrl : null,
      appModel: model,
      prompt,
      seconds,
      size,
      referenceImageDataUrl,
    });

    if (!result.ok) {
      const failure = result.failure;
      if (byok) {
        await admin.from("video_jobs").update({ status: "failed", error_message: `BYOK ${byok.provider}: ${failure.code}`, updated_at: new Date().toISOString() }).eq("request_key", requestKey).eq("user_id", user.id);
      } else {
        await admin.rpc("refund_video_reservation", { p_request_key: requestKey, p_reason: `OpenRouter HTTP ${failure.httpStatus} (${failure.code})` });
      }
      return NextResponse.json(
        {
          status: "failed",
          code: failure.code,
          provider_error: failure.provider_error,
          error: byok ? failure.error : `${failure.error} Token đã được hoàn lại.`,
          recordId,
          billing: byok ? "byok" : "tokens",
          provider: byok ? byok.provider : "system",
          model,
        },
        { status: failure.httpStatus },
      );
    }

    const providerId = String(result.providerJobId || "");
    if (!providerId) {
      await admin.from("video_jobs").update({ status: "submission_unknown", error_message: `${adapter.label} response did not contain a task id`, updated_at: new Date().toISOString() }).eq("request_key", requestKey).eq("user_id", user.id);
      return NextResponse.json({ status: "submission_unknown", code: "missing_provider_job_id", provider_error: null, error: byok ? `${adapter.label} không trả mã tác vụ. Yêu cầu cần được đối soát; vui lòng không gửi lại yêu cầu.` : "OpenRouter không trả mã tác vụ. Token đang được giữ để đối soát; vui lòng không gửi lại yêu cầu.", recordId }, { status: 202 });
    }

    const providerStatus = String(result.status || "pending");
    const finish = await admin.rpc("finish_video_submission", { p_request_key: requestKey, p_provider_job_id: providerId, p_status: providerStatus });
    if (finish.error) await admin.from("video_jobs").update({ provider_job_id: providerId, status: providerStatus, updated_at: new Date().toISOString() }).eq("request_key", requestKey).eq("user_id", user.id);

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
        retryNumber: 0,
        tokenCost: byok ? 0 : tokenCost,
        costVnd: byok ? 0 : costVnd,
        billing: byok ? "byok" : "tokens",
        provider: byok ? byok.provider : "system",
      },
      { status: 202 },
    );
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    await admin.from("video_jobs").update({ status: "submission_unknown", error_message: timeout ? `${adapter.label} request timed out; provider acceptance is unknown` : `${adapter.label} connection failed; provider acceptance is unknown`, updated_at: new Date().toISOString() }).eq("request_key", requestKey).eq("user_id", user.id);
    return NextResponse.json(
      {
        status: "submission_unknown",
        code: timeout ? "provider_timeout" : "provider_connection_failed",
        provider_error: null,
        error: timeout
          ? (byok ? `${adapter.label} hết thời gian chờ và chưa xác định đã nhận tác vụ hay chưa. Vui lòng không gửi lại yêu cầu.` : "Hết thời gian chờ và chưa xác định OpenRouter đã nhận tác vụ hay chưa. Token đang được giữ để tránh gửi trùng; vui lòng liên hệ admin đối soát.")
          : (byok ? `${adapter.label} mất kết nối khi gửi yêu cầu; vui lòng không gửi lại ngay.` : "Mất kết nối khi gửi yêu cầu; Token đang được giữ để đối soát, vui lòng không gửi lại ngay."),
      },
      { status: 504 },
    );
  }
}
