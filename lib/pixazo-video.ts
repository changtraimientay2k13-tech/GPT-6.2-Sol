import { isPixazoProvider, isPixazoVideoModel, PIXAZO_PROVIDER_ID, PIXAZO_VIDEO_MODEL_ID, PIXAZO_VIDEO_MODEL_LABEL, PIXAZO_VIDEO_SECONDS } from "./video-pricing";

export { isPixazoProvider, isPixazoVideoModel, PIXAZO_PROVIDER_ID, PIXAZO_VIDEO_MODEL_ID, PIXAZO_VIDEO_MODEL_LABEL, PIXAZO_VIDEO_SECONDS };

const DEFAULT_PIXAZO_CREATE_URL = "https://gateway.pixazo.ai/ltx-video/v1/text-to-video";
const DEFAULT_PIXAZO_STATUS_BASE = "https://gateway.pixazo.ai/v2/requests/status";

export function getPixazoApiKey(): string {
  return (process.env.PIXAZO_API_KEY || "").trim();
}

export type PixazoProviderError = {
  http_status: number | null;
  code: string | number | null;
  message: string;
};

export type PixazoFailure = {
  httpStatus: number;
  code: string;
  error: string;
  provider_error: PixazoProviderError;
};

function parsePixazoFailure(httpStatus: number, data: unknown, rawText: string): PixazoFailure {
  const payload = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const rawError = payload.error;
  const errorObject = rawError && typeof rawError === "object" ? (rawError as Record<string, unknown>) : null;
  const providerCode =
    errorObject && (typeof errorObject.code === "string" || typeof errorObject.code === "number")
      ? errorObject.code
      : (typeof payload.code === "string" || typeof payload.code === "number" ? payload.code : null);
  const providerMessage =
    typeof rawError === "string"
      ? rawError
      : errorObject && typeof errorObject.message === "string"
        ? errorObject.message
        : typeof payload.message === "string"
          ? payload.message
          : typeof payload.detail === "string"
            ? payload.detail
            : (rawText || "").trim().slice(0, 500) || `Pixazo HTTP ${httpStatus}`;
  const provider_error: PixazoProviderError = {
    http_status: httpStatus,
    code: providerCode ?? httpStatus,
    message: providerMessage,
  };

  let code = "pixazo_provider_error";
  let message = "Pixazo từ chối yêu cầu tạo video.";
  if (httpStatus === 401 || httpStatus === 403) {
    code = "invalid_pixazo_api_key";
    message = "PIXAZO_API_KEY không hợp lệ hoặc không có quyền dùng model này.";
  } else if (httpStatus === 402) {
    code = "pixazo_insufficient_quota";
    message = "Pixazo báo hết credit hoặc hạn mức gói miễn phí.";
  } else if (httpStatus === 429) {
    code = "pixazo_quota_exhausted";
    message = "Pixazo đang giới hạn tần suất hoặc hết quota miễn phí. Vui lòng thử lại sau.";
  } else if (httpStatus === 400 || httpStatus === 422) {
    code = "invalid_request";
    message = "Pixazo từ chối tham số tạo video.";
  } else if (httpStatus === 404) {
    code = "pixazo_endpoint_not_found";
    message = "Pixazo không tìm thấy endpoint hoặc tác vụ video.";
  } else if (httpStatus >= 500) {
    code = "pixazo_provider_unavailable";
    message = "Pixazo tạm thời không xử lý được yêu cầu video.";
  }

  return {
    httpStatus: httpStatus >= 400 && httpStatus < 500 ? httpStatus : 502,
    code,
    error: `${message} (${providerMessage})`,
    provider_error,
  };
}

async function readJson(response: Response): Promise<{ data: any; rawText: string }> {
  const rawText = await response.text();
  try {
    return { data: JSON.parse(rawText), rawText };
  } catch {
    return { data: null, rawText };
  }
}

function normalizeProviderStatus(status: unknown): string {
  return String(status || "").trim().toLowerCase();
}

const PIXAZO_SUCCESS_STATUSES = new Set(["completed", "complete", "succeeded", "success", "done", "finished"]);
const PIXAZO_FAILED_STATUSES = new Set(["failed", "failure", "error", "cancelled", "canceled", "rejected", "expired", "timeout", "timed_out"]);

function mapPixazoStatus(status: unknown): "in_progress" | "completed" | "failed" {
  const normalized = normalizeProviderStatus(status);
  if (PIXAZO_SUCCESS_STATUSES.has(normalized)) return "completed";
  if (PIXAZO_FAILED_STATUSES.has(normalized)) return "failed";
  return "in_progress";
}

function extractVideoUrl(data: unknown): string | null {
  const urlKeys = ["video_url", "videoUrl", "output_url", "outputUrl", "download_url", "downloadUrl", "url"];
  const seen = new Set<unknown>();
  const search = (node: unknown, depth: number): string | null => {
    if (!node || depth > 6 || typeof node !== "object" || seen.has(node)) return null;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = search(item, depth + 1);
        if (found) return found;
      }
      return null;
    }
    const record = node as Record<string, unknown>;
    for (const key of urlKeys) {
      const value = record[key];
      if (typeof value === "string" && /^https?:\/\//i.test(value.trim())) return value.trim();
    }
    for (const value of Object.values(record)) {
      if (value && typeof value === "object") {
        const found = search(value, depth + 1);
        if (found) return found;
      }
    }
    return null;
  };
  return search(data, 0);
}

function extractErrorMessage(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  const rawError = record.error;
  if (typeof rawError === "string" && rawError.trim()) return rawError.trim();
  if (rawError && typeof rawError === "object") {
    const message = (rawError as Record<string, unknown>).message;
    if (typeof message === "string" && message.trim()) return message.trim();
  }
  for (const key of ["error_message", "errorMessage", "failure_reason", "failureReason", "message", "detail"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim() && key !== "message") return value.trim();
  }
  return null;
}

export type PixazoCreateResult =
  | { ok: true; requestId: string; status: string; providerStatus: string; pollingUrl: string }
  | { ok: false; failure: PixazoFailure };

export async function createPixazoVideo(input: { apiKey: string; prompt: string }): Promise<PixazoCreateResult> {
  const createUrl = (process.env.PIXAZO_VIDEO_CREATE_URL || DEFAULT_PIXAZO_CREATE_URL).trim();
  const response = await fetch(createUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Ocp-Apim-Subscription-Key": input.apiKey,
    },
    body: JSON.stringify({ prompt: input.prompt }),
    cache: "no-store",
    signal: AbortSignal.timeout(60000),
  });
  const { data, rawText } = await readJson(response);
  if (!response.ok) return { ok: false, failure: parsePixazoFailure(response.status, data, rawText) };

  const requestId = String(data?.request_id || data?.requestId || data?.id || "");
  const statusBase = (process.env.PIXAZO_VIDEO_STATUS_BASE_URL || DEFAULT_PIXAZO_STATUS_BASE).trim().replace(/\/+$/, "");
  const pollingUrl = String(data?.polling_url || data?.pollingUrl || (requestId ? `${statusBase}/${encodeURIComponent(requestId)}` : ""));
  const providerStatus = String(data?.status || "QUEUED");
  return {
    ok: true,
    requestId,
    status: mapPixazoStatus(providerStatus),
    providerStatus,
    pollingUrl,
  };
}

export type PixazoStatusResult =
  | { ok: true; status: "in_progress" | "completed" | "failed"; providerStatus: string; videoUrl: string | null; error: string | null }
  | { ok: false; failure: PixazoFailure };

export async function getPixazoVideoStatus(input: { apiKey: string; providerJobId: string; pollingUrl?: string | null }): Promise<PixazoStatusResult> {
  const statusBase = (process.env.PIXAZO_VIDEO_STATUS_BASE_URL || DEFAULT_PIXAZO_STATUS_BASE).trim().replace(/\/+$/, "");
  const statusUrl = input.pollingUrl || `${statusBase}/${encodeURIComponent(input.providerJobId)}`;
  const response = await fetch(statusUrl, {
    method: "GET",
    headers: { "Ocp-Apim-Subscription-Key": input.apiKey },
    cache: "no-store",
    signal: AbortSignal.timeout(50000),
  });
  const { data, rawText } = await readJson(response);
  if (!response.ok) return { ok: false, failure: parsePixazoFailure(response.status, data, rawText) };

  const providerStatus = String(data?.status || data?.state || data?.request_status || "").trim() || "UNKNOWN";
  const mapped = mapPixazoStatus(providerStatus);
  const videoUrl = extractVideoUrl(data);
  const errorMessage = extractErrorMessage(data);

  if (mapped === "completed") {
    if (videoUrl) return { ok: true, status: "completed", providerStatus, videoUrl, error: null };
    return {
      ok: true,
      status: "failed",
      providerStatus,
      videoUrl: null,
      error: "Pixazo báo hoàn tất nhưng không trả link video MP4.",
    };
  }
  if (mapped === "failed") {
    return {
      ok: true,
      status: "failed",
      providerStatus,
      videoUrl: null,
      error: errorMessage || `Pixazo báo lỗi tạo video (${providerStatus}).`,
    };
  }
  return { ok: true, status: "in_progress", providerStatus, videoUrl: null, error: null };
}
