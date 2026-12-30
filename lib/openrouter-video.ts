const DEFAULT_OPENROUTER_ORIGIN = "https://openrouter.ai";
export const DEFAULT_OPENROUTER_VIDEO_MODEL = "google/veo-3.1-lite";

// App model IDs keep the existing 18-model price table. OpenRouter uses its own slugs.
export const OPENROUTER_VIDEO_MODEL_MAP: Record<string, string> = {
  "muse-video": "meta/muse-video-2",
  "veo-3.1-lite": "google/veo-3.1-lite",
  "doubao-seedance-2.0-mini": "bytedance/seedance-2.0-mini",
  "minimax-h3": "minimax/hailuo-3",
  "veo-3.1-fast": "google/veo-3.1-fast",
  "doubao-seedance-2.0-fast": "bytedance/seedance-2.0-fast",
  "grok-imagine-video-1.5": "x-ai/grok-imagine-video-1.5",
  "doubao-seedance-2.0": "bytedance/seedance-2.0",
  "wan3.0-video": "alibaba/wan-3.0",
  "doubao-seedance-2.5": "bytedance/seedance-2.5",
  "wan3.0-video-prime": "alibaba/wan-3.0-prime",
  "veo-3.1": "google/veo-3.1",
};

// Unmapped app models (for example kling-*) fall back to this light test model.
export function resolveOpenRouterVideoModel(appModel: string): string {
  const override = (process.env.OPENROUTER_VIDEO_MODEL || "").trim();
  if (override) return override;
  return OPENROUTER_VIDEO_MODEL_MAP[appModel.trim().toLowerCase()] || DEFAULT_OPENROUTER_VIDEO_MODEL;
}

export function getOpenRouterApiKey(): string {
  return (process.env.OPENROUTER_API_KEY || "").trim();
}

export function getOpenRouterOrigin(): string {
  const configured = (process.env.OPENROUTER_API_BASE_URL || process.env.OPENROUTER_API_ORIGIN || DEFAULT_OPENROUTER_ORIGIN).trim();
  const trimmed = configured.replace(/\/+$/, "");
  return trimmed.endsWith("/api/v1") ? trimmed.slice(0, -"/api/v1".length) : trimmed;
}

export function getOpenRouterHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    Authorization: `Bearer ${getOpenRouterApiKey()}`,
    ...extra,
  };
}

export type OpenRouterProviderError = {
  http_status: number | null;
  code: string | number | null;
  message: string;
  metadata?: unknown;
};

export type OpenRouterFailure = {
  httpStatus: number;
  code: string;
  error: string;
  provider_error: OpenRouterProviderError;
};

export function parseOpenRouterFailure(httpStatus: number, data: unknown, rawText?: string): OpenRouterFailure {
  const payload = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const rawError = payload.error;
  const errorObject = rawError && typeof rawError === "object" ? (rawError as Record<string, unknown>) : null;
  const providerCode =
    errorObject && (typeof errorObject.code === "string" || typeof errorObject.code === "number")
      ? errorObject.code
      : null;
  const providerMessage =
    typeof rawError === "string"
      ? rawError
      : errorObject && typeof errorObject.message === "string"
        ? errorObject.message
        : typeof payload.message === "string"
          ? payload.message
          : (rawText || "").trim().slice(0, 500) || `OpenRouter HTTP ${httpStatus}`;
  const provider_error: OpenRouterProviderError = {
    http_status: httpStatus,
    code: providerCode ?? httpStatus,
    message: providerMessage,
    ...(errorObject && errorObject.metadata !== undefined ? { metadata: errorObject.metadata } : {}),
  };

  let code = "provider_error";
  let message = "OpenRouter từ chối yêu cầu video.";

  if (httpStatus === 402) {
    code = "insufficient_credit";
    message = "OpenRouter không đủ credit hoặc hạn mức key không đủ để tạo video. Hãy nạp credit hoặc tăng hạn mức key.";
  } else if (
    (httpStatus === 400 || httpStatus === 404) &&
    /model|endpoint|slug|not supported|unsupported|no endpoint|unavailable/i.test(providerMessage)
  ) {
    code = "model_or_endpoint_unsupported";
    message = "OpenRouter không hỗ trợ model hoặc endpoint video này. Kiểm tra lại model đã cấu hình.";
  } else if (httpStatus === 404) {
    code = "model_or_endpoint_unsupported";
    message = "OpenRouter không tìm thấy model hoặc endpoint video này.";
  } else if (httpStatus === 400) {
    code = "invalid_request";
    message = "OpenRouter từ chối tham số tạo video.";
  } else if (httpStatus === 401) {
    code = "invalid_api_key";
    message = "OPENROUTER_API_KEY không hợp lệ hoặc đã bị thu hồi.";
  } else if (httpStatus === 403) {
    code = "forbidden";
    message = "OpenRouter không cho phép key này tạo video.";
  } else if (httpStatus === 409) {
    code = "conflict";
    message = "Yêu cầu video đang xung đột với một tác vụ khác.";
  } else if (httpStatus === 413) {
    code = "payload_too_large";
    message = "Mô tả hoặc dữ liệu gửi lên quá lớn.";
  } else if (httpStatus === 422) {
    code = "idempotency_conflict";
    message = "Mã yêu cầu đã được dùng với nội dung khác.";
  } else if (httpStatus === 429) {
    code = "rate_limited";
    message = "OpenRouter đang giới hạn tần suất. Hãy thử lại sau ít phút.";
  } else if (httpStatus === 503) {
    code = "provider_unavailable";
    message = "OpenRouter tạm thời không xử lý được yêu cầu video.";
  } else if (httpStatus >= 500) {
    code = "provider_internal_error";
    message = "OpenRouter gặp lỗi máy chủ khi xử lý video.";
  }

  return {
    httpStatus: httpStatus >= 400 && httpStatus < 500 ? httpStatus : 502,
    code,
    error: `${message} (${providerMessage})`,
    provider_error,
  };
}

export type OpenRouterVideoModelMeta = {
  id: string;
  supported_resolutions?: string[];
  supported_aspect_ratios?: string[];
  supported_durations?: number[];
  generate_audio?: boolean | null;
  output_modalities?: Array<{
    type?: string;
    supported_parameters?: Record<string, { type?: string; values?: unknown[] } | unknown>;
  }>;
};

export async function fetchOpenRouterVideoModelMeta(modelId: string): Promise<OpenRouterVideoModelMeta | null> {
  try {
    const response = await fetch(`${getOpenRouterOrigin()}/api/v1/videos/models`, {
      headers: getOpenRouterHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return null;
    const data = await response.json().catch(() => ({}));
    const rows = Array.isArray(data?.data) ? (data.data as OpenRouterVideoModelMeta[]) : [];
    return rows.find((item) => item && String(item.id).toLowerCase() === modelId.toLowerCase()) || null;
  } catch {
    return null;
  }
}

const RESOLUTION_ORDER = ["480p", "720p", "768p", "1080p", "1K", "2K", "4K"];

export async function readOpenRouterResponse(response: Response): Promise<{ data: any; rawText: string }> {
  const rawText = await response.text();
  try {
    return { data: JSON.parse(rawText), rawText };
  } catch {
    return { data: null, rawText };
  }
}

export type OpenRouterVideoConfig = {
  model: string;
  duration: number;
  resolution: string;
  aspect_ratio: string;
  generate_audio: boolean;
};

export function buildOpenRouterVideoConfig(
  modelId: string,
  requestedSize: string,
  meta: OpenRouterVideoModelMeta | null,
  requestedSeconds?: number | string | null,
): OpenRouterVideoConfig {
  const envDuration = Number(process.env.OPENROUTER_VIDEO_DURATION || 0);
  const envResolution = (process.env.OPENROUTER_VIDEO_RESOLUTION || "").trim();
  const envAudio = (process.env.OPENROUTER_VIDEO_AUDIO || "").trim().toLowerCase() === "true";

  // The price is charged by the selected duration, so send that duration to the
  // provider. If the model supports only fixed durations, pick the closest one
  // that is not shorter than requested (never underpay the provider).
  const parsedRequested = Math.round(Number(requestedSeconds));
  const requested = Number.isFinite(parsedRequested) && parsedRequested > 0 ? Math.min(parsedRequested, 60) : 0;
  const supportedDurations = (meta?.supported_durations || []).filter((value) => Number.isInteger(value) && value > 0);
  const target = requested || (envDuration > 0 ? envDuration : 4);
  let duration = target;
  if (supportedDurations.length > 0) {
    if (supportedDurations.includes(target)) {
      duration = target;
    } else {
      const higher = supportedDurations.filter((value) => value > target).sort((a, b) => a - b)[0];
      duration = higher ?? Math.max(...supportedDurations);
    }
  }

  const supportedResolutions = meta?.supported_resolutions || [];
  const sortedResolutions = [...supportedResolutions].sort(
    (a, b) => RESOLUTION_ORDER.indexOf(a) - RESOLUTION_ORDER.indexOf(b),
  );
  let resolution = "720p";
  if (envResolution && (supportedResolutions.length === 0 || supportedResolutions.includes(envResolution))) {
    resolution = envResolution;
  } else if (sortedResolutions.length > 0 && sortedResolutions[0]) {
    resolution = sortedResolutions[0];
  }

  const requestedRatio = requestedSize === "720x1280" ? "9:16" : requestedSize === "1024x1024" ? "1:1" : "16:9";
  const supportedRatios = meta?.supported_aspect_ratios || [];
  let aspect_ratio = requestedRatio;
  if (supportedRatios.length > 0 && !supportedRatios.includes(requestedRatio)) {
    aspect_ratio = supportedRatios.includes("16:9") ? "16:9" : supportedRatios[0] || "16:9";
  }

  const supportedParameters =
    meta?.output_modalities?.find((item) => item?.type === "video")?.supported_parameters || {};
  const audioSupported = Boolean(meta?.generate_audio) && Boolean(supportedParameters.generate_audio);
  const generate_audio = audioSupported ? envAudio : false;

  return { model: modelId, duration, resolution, aspect_ratio, generate_audio };
}
