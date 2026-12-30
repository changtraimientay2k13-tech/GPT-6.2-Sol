import { isPixazoProvider, isPixazoVideoModel, PIXAZO_PROVIDER_ID, PIXAZO_VIDEO_MODEL_ID, PIXAZO_VIDEO_MODEL_LABEL, PIXAZO_VIDEO_SECONDS } from "./video-pricing";

export { isPixazoProvider, isPixazoVideoModel, PIXAZO_PROVIDER_ID, PIXAZO_VIDEO_MODEL_ID, PIXAZO_VIDEO_MODEL_LABEL, PIXAZO_VIDEO_SECONDS };

const DEFAULT_PIXAZO_CREATE_URL = "https://gateway.pixazo.ai/ltx-video/v1/text-to-video";
const DEFAULT_PIXAZO_STATUS_BASE = "https://gateway.pixazo.ai/v2/requests/status";
const DEFAULT_PIXAZO_ORIGIN = "https://gateway.pixazo.ai";
const LOG_BODY_LIMIT = 4000;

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

function maskSecret(text: string, secret: string): string {
  if (!text || !secret) return text;
  return text.split(secret).join("***");
}

function truncate(text: string, limit: number): string {
  return text.length > limit ? `${text.slice(0, limit)}...` : text;
}

// Full server-side log line for Pixazo debugging. The API key is always masked.
export function logPixazo(event: string, details: Record<string, unknown>, apiKey: string): void {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(details)) {
    if (typeof value === "string") safe[key] = truncate(maskSecret(value, apiKey), LOG_BODY_LIMIT);
    else safe[key] = value;
  }
  try {
    console.error(`[pixazo] ${event} ${JSON.stringify(safe)}`);
  } catch {
    console.error(`[pixazo] ${event}`);
  }
}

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
  return String(status ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/-/g, "_");
}

const PIXAZO_SUCCESS_STATUSES = new Set(["completed", "complete", "succeeded", "success", "done", "finished", "ready"]);
const PIXAZO_FAILED_STATUSES = new Set([
  "failed",
  "fail",
  "failure",
  "error",
  "errored",
  "cancelled",
  "canceled",
  "rejected",
  "expired",
  "timeout",
  "timed_out",
  "aborted",
  "stopped",
]);
const PIXAZO_IN_PROGRESS_STATUSES = new Set([
  "queued",
  "queue",
  "pending",
  "submitted",
  "starting",
  "processing",
  "in_progress",
  "inprogress",
  "running",
  "generating",
  "waiting",
]);

function mapPixazoStatus(status: unknown): "in_progress" | "completed" | "failed" {
  const normalized = normalizeProviderStatus(status);
  if (PIXAZO_SUCCESS_STATUSES.has(normalized)) return "completed";
  if (PIXAZO_FAILED_STATUSES.has(normalized)) return "failed";
  if (PIXAZO_IN_PROGRESS_STATUSES.has(normalized)) return "in_progress";
  return "in_progress";
}

function asHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/")) return `${DEFAULT_PIXAZO_ORIGIN}${trimmed}`;
  return null;
}

function extractVideoUrl(data: unknown): string | null {
  const directKeys = [
    "video_url",
    "videoUrl",
    "output_video_url",
    "outputVideoUrl",
    "output_url",
    "outputUrl",
    "download_url",
    "downloadUrl",
    "result_url",
    "resultUrl",
    "url",
  ];
  const seen = new Set<unknown>();
  const search = (node: unknown, depth: number): string | null => {
    if (!node || depth > 6 || typeof node !== "object" || seen.has(node)) return null;
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        const found = asHttpUrl(item) || search(item, depth + 1);
        if (found) return found;
      }
      return null;
    }
    const record = node as Record<string, unknown>;
    for (const key of directKeys) {
      const found = asHttpUrl(record[key]);
      if (found) return found;
    }
    // Support {"videos": [{"url": ...}]} and similar lists first.
    for (const listKey of ["videos", "outputs", "results", "data", "result", "output"]) {
      const value = record[listKey];
      if (Array.isArray(value)) {
        for (const item of value) {
          const found = asHttpUrl(item) || search(item, depth + 1);
          if (found) return found;
        }
      }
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

function extractProviderStatus(data: unknown): string {
  const record = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const containers = [record, record.data, record.result, record.output]
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item));
  for (const container of containers) {
    for (const key of ["status", "state", "request_status", "requestStatus", "job_status", "jobStatus"]) {
      const value = container[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }
  return "";
}

function extractErrorMessage(data: unknown): { message: string; code: string | number | null } | null {
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  const containers = [record, record.data, record.result, record.output]
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object" && !Array.isArray(item));
  for (const container of containers) {
    const rawError = container.error;
    if (typeof rawError === "string" && rawError.trim()) {
      const code = typeof container.error_code === "string" || typeof container.error_code === "number" ? container.error_code : null;
      return { message: rawError.trim(), code };
    }
    if (rawError && typeof rawError === "object") {
      const errorObject = rawError as Record<string, unknown>;
      const message = errorObject.message;
      if (typeof message === "string" && message.trim()) {
        const code = typeof errorObject.code === "string" || typeof errorObject.code === "number" ? errorObject.code : null;
        return { message: message.trim(), code };
      }
      if (typeof errorObject.code === "string" || typeof errorObject.code === "number") {
        return { message: `Pixazo error ${errorObject.code}`, code: errorObject.code };
      }
    }
    for (const key of ["error_message", "errorMessage", "failure_reason", "failureReason", "failureReasonMessage", "reason", "detail"]) {
      const value = container[key];
      if (typeof value === "string" && value.trim()) {
        const code = typeof container.error_code === "string" || typeof container.error_code === "number" ? container.error_code : null;
        return { message: value.trim(), code };
      }
    }
  }
  return null;
}

function normalizePollingUrl(value: unknown): string {
  const url = asHttpUrl(value);
  return url || "";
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
  const requestId = String(data?.request_id || data?.requestId || data?.id || "");
  const statusBase = (process.env.PIXAZO_VIDEO_STATUS_BASE_URL || DEFAULT_PIXAZO_STATUS_BASE).trim().replace(/\/+$/, "");
  const pollingUrl =
    normalizePollingUrl(data?.polling_url) ||
    normalizePollingUrl(data?.pollingUrl) ||
    normalizePollingUrl(data?.status_url) ||
    normalizePollingUrl(data?.statusUrl) ||
    (requestId ? `${statusBase}/${encodeURIComponent(requestId)}` : "");
  logPixazo(
    "create",
    {
      url: createUrl,
      http_status: response.status,
      response_body: rawText,
      request_id: requestId || null,
      polling_url: pollingUrl || null,
    },
    input.apiKey,
  );
  if (!response.ok) return { ok: false, failure: parsePixazoFailure(response.status, data, rawText) };

  const providerStatus = extractProviderStatus(data) || "QUEUED";
  return {
    ok: true,
    requestId,
    status: mapPixazoStatus(providerStatus),
    providerStatus,
    pollingUrl,
  };
}

export type PixazoStatusResult =
  | {
      ok: true;
      status: "in_progress" | "completed" | "failed";
      providerStatus: string;
      videoUrl: string | null;
      error: string | null;
      errorCode: string | null;
      providerError: PixazoProviderError | null;
    }
  | { ok: false; failure: PixazoFailure };

export async function getPixazoVideoStatus(input: { apiKey: string; providerJobId: string; pollingUrl?: string | null }): Promise<PixazoStatusResult> {
  const statusBase = (process.env.PIXAZO_VIDEO_STATUS_BASE_URL || DEFAULT_PIXAZO_STATUS_BASE).trim().replace(/\/+$/, "");
  const statusUrl = normalizePollingUrl(input.pollingUrl) || `${statusBase}/${encodeURIComponent(input.providerJobId)}`;
  const response = await fetch(statusUrl, {
    method: "GET",
    headers: { "Ocp-Apim-Subscription-Key": input.apiKey },
    cache: "no-store",
    signal: AbortSignal.timeout(50000),
  });
  const { data, rawText } = await readJson(response);
  const providerStatus = extractProviderStatus(data) || "UNKNOWN";
  const videoUrl = extractVideoUrl(data);
  const extractedError = extractErrorMessage(data);
  logPixazo(
    "status",
    {
      url: statusUrl,
      provider_job_id: input.providerJobId,
      http_status: response.status,
      provider_status: providerStatus,
      video_url: videoUrl || null,
      response_body: rawText,
    },
    input.apiKey,
  );
  if (!response.ok) return { ok: false, failure: parsePixazoFailure(response.status, data, rawText) };

  let mapped = mapPixazoStatus(providerStatus);
  // Some providers return HTTP 200 with an error body and no status field.
  if (mapped === "in_progress" && (!extractProviderStatus(data) || normalizeProviderStatus(providerStatus) === "unknown") && extractedError) {
    mapped = "failed";
  }
  const errorMessage = extractedError?.message || null;
  const errorCode = extractedError?.code !== null && extractedError?.code !== undefined ? String(extractedError.code) : null;

  if (mapped === "completed") {
    if (videoUrl) {
      return { ok: true, status: "completed", providerStatus, videoUrl, error: null, errorCode: null, providerError: null };
    }
    const message = `Pixazo báo hoàn tất (${providerStatus}) nhưng không trả link video MP4.`;
    return {
      ok: true,
      status: "failed",
      providerStatus,
      videoUrl: null,
      error: errorMessage ? `${message} ${errorMessage}` : message,
      errorCode: "pixazo_missing_video_url",
      providerError: { http_status: 200, code: "pixazo_missing_video_url", message },
    };
  }
  if (mapped === "failed") {
    const code = errorCode || "pixazo_generation_failed";
    const message = errorMessage || `Pixazo báo lỗi tạo video (${providerStatus}).`;
    return {
      ok: true,
      status: "failed",
      providerStatus,
      videoUrl: null,
      error: message,
      errorCode: code,
      providerError: { http_status: 200, code, message },
    };
  }
  return { ok: true, status: "in_progress", providerStatus, videoUrl: null, error: null, errorCode: null, providerError: null };
}
