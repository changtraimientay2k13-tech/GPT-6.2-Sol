import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
import { priceForVideoModel, videoTokenCost } from "../../../../lib/video-pricing";
export const runtime = "nodejs";
export const maxDuration = 300;
export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser(req);
  if (!user) return NextResponse.json({ error: "Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại." }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, service = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const key = process.env.A6API_API_KEY, base = (process.env.A6API_BASE_URL || "https://api.a6api.co/v1").replace(/\/+$/, "").replace(/^https?:\/\/api-a6api\.asia(?=\/|$)/i, "https://api.a6api.co");
  if (!url || !service) return NextResponse.json({ error: "Máy chủ chưa cấu hình ví Supabase." }, { status: 503 });
  if (!key) return NextResponse.json({ error: "Máy chủ chưa cấu hình A6API_API_KEY." }, { status: 503 });
  const f = await req.formData(), model = String(f.get("model") || ""), prompt = String(f.get("prompt") || "").trim();
  const seconds = Number(f.get("seconds") || 5), size = String(f.get("size") || "1280x720"), image = f.get("image"), mode = String(f.get("mode") || "text");
  const salePriceVnd = priceForVideoModel(model);
  if (!model || !prompt) return NextResponse.json({ error: "Vui lòng chọn model và nhập mô tả." }, { status: 400 });
  if (salePriceVnd === null) return NextResponse.json({ error: "Model này chưa có trong bảng giá 18 model đã chốt. Đã chặn tạo video để tránh trừ sai Token." }, { status: 409 });
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 60) return NextResponse.json({ error: "Thời lượng không hợp lệ." }, { status: 400 });
  if (!["text", "image"].includes(mode) || (mode === "image" && !(image instanceof File))) return NextResponse.json({ error: "Chế độ Image-to-Video cần ảnh tham chiếu hợp lệ." }, { status: 400 });
  if (image instanceof File && (!image.type.startsWith("image/") || image.size > 10 * 1024 * 1024)) return NextResponse.json({ error: "Ảnh phải đúng định dạng hình ảnh và tối đa 10 MB." }, { status: 400 });
  const requestKey = req.headers.get("x-request-id") || "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestKey)) return NextResponse.json({ error: "Thiếu mã yêu cầu duy nhất. Vui lòng tải lại trang." }, { status: 400 });
  const tokenCost = videoTokenCost(salePriceVnd), costVnd = tokenCost * 250;
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: reserve, error: reserveError } = await admin.rpc("reserve_video_tokens", { p_user_id: user.id, p_request_key: requestKey, p_model: model, p_prompt: prompt, p_cost_vnd: costVnd, p_token_cost: tokenCost });
  if (reserveError) { console.error("Video token reservation failed:", reserveError.message); return NextResponse.json({ error: "Không thể xác nhận số dư Token. Chưa gửi yêu cầu tạo video." }, { status: 503 }); }
  if (reserve?.status === "insufficient") return NextResponse.json({ error: `Không đủ Token. Cần ${tokenCost.toLocaleString("vi-VN")} Token; số dư hiện tại ${Number(reserve.token_balance || 0).toLocaleString("vi-VN")} Token.`, requiredToken: tokenCost, balanceToken: reserve.token_balance }, { status: 402 });
  if (reserve?.status === "no_wallet") return NextResponse.json({ error: "Chưa tìm thấy ví thành viên." }, { status: 404 });
  if (reserve?.status === "conflict") return NextResponse.json({ error: "Mã yêu cầu đã được sử dụng." }, { status: 409 });
  if (reserve?.status === "duplicate") {
    if (reserve.provider_job_id) return NextResponse.json({ id: reserve.provider_job_id, recordId: reserve.job_id, status: reserve.job_status || "queued", duplicate: true, tokenCost: reserve.token_cost }, { status: 202 });
    return NextResponse.json({ error: "Yêu cầu này đang được gửi hoặc cần đối soát. Không gửi lại để tránh phát sinh phí trùng." }, { status: 409 });
  }
  const recordId = String(reserve?.job_id || "");
  if (!recordId) return NextResponse.json({ error: "Không xác định được bản ghi video đã giữ Token." }, { status: 503 });
  let sourceImagePath: string | null = null;
  if (image instanceof File) {
    sourceImagePath = user.id + "/" + requestKey + "-" + image.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100);
    const { error: uploadError } = await admin.storage.from("video-reference-images").upload(sourceImagePath, image, { contentType: image.type, upsert: false });
    if (uploadError) {
      await admin.rpc("refund_video_reservation", { p_request_key: requestKey, p_reason: "Không lưu được ảnh tham chiếu để bảo đảm khả năng tạo lại." });
      return NextResponse.json({ error: "Không lưu được ảnh tham chiếu. Token đã được hoàn lại." }, { status: 503 });
    }
  }
  const { error: metadataError } = await admin.from("video_jobs").update({ seconds, size, mode, source_image_path: sourceImagePath }).eq("id", recordId).eq("user_id", user.id);
  if (metadataError) {
    if (sourceImagePath) await admin.storage.from("video-reference-images").remove([sourceImagePath]);
    await admin.rpc("refund_video_reservation", { p_request_key: requestKey, p_reason: "Không lưu được thông tin tác vụ video." });
    return NextResponse.json({ error: "Không lưu được thông tin video. Token đã được hoàn lại." }, { status: 503 });
  }
  const body = new FormData(); body.set("model", model); body.set("prompt", prompt); body.set("seconds", String(seconds)); body.set("size", size);
  if (image instanceof File) body.set("input_reference", image, image.name);
  try {
    const response = await fetch(base + "/videos", { method: "POST", headers: { Authorization: "Bearer " + key }, body, cache: "no-store", signal: AbortSignal.timeout(240000) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      await admin.rpc("refund_video_reservation", { p_request_key: requestKey, p_reason: "A6API HTTP " + response.status });
      return NextResponse.json({ error: data?.error?.message || data?.message || "A6API từ chối yêu cầu (HTTP " + response.status + "). Token đã được hoàn lại." }, { status: response.status >= 400 && response.status < 500 ? response.status : 502 });
    }
    const providerId = String(data.id || data.task_id || "");
    if (!providerId) {
      await admin.from("video_jobs").update({ status: "submission_unknown", error_message: "A6API response did not contain a task id", updated_at: new Date().toISOString() }).eq("request_key", requestKey).eq("user_id", user.id);
      return NextResponse.json({ error: "A6API không trả mã tác vụ. Token đang được giữ để đối soát; vui lòng không gửi lại yêu cầu." }, { status: 202 });
    }
    const finish = await admin.rpc("finish_video_submission", { p_request_key: requestKey, p_provider_job_id: providerId, p_status: String(data.status || "queued") });
    if (finish.error) await admin.from("video_jobs").update({ provider_job_id: providerId, status: String(data.status || "queued"), updated_at: new Date().toISOString() }).eq("request_key", requestKey).eq("user_id", user.id);
    return NextResponse.json({ ...data, id: providerId, recordId, retryNumber: 0, tokenCost, costVnd }, { status: 202 });
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    await admin.from("video_jobs").update({ status: "submission_unknown", error_message: timeout ? "A6API request timed out; provider acceptance is unknown" : "A6API connection failed; provider acceptance is unknown", updated_at: new Date().toISOString() }).eq("request_key", requestKey).eq("user_id", user.id);
    return NextResponse.json({ error: timeout ? "Hết thời gian chờ và chưa xác định A6API đã nhận tác vụ hay chưa. Token đang được giữ để tránh gửi trùng; vui lòng liên hệ admin đối soát." : "Mất kết nối khi gửi yêu cầu; Token đang được giữ để đối soát, vui lòng không gửi lại ngay." }, { status: 504 });
  }
}
