import {
  buildOpenRouterVideoConfig,
  fetchOpenRouterVideoModelMeta,
  getOpenRouterOrigin,
  parseOpenRouterFailure,
  readOpenRouterResponse,
  resolveOpenRouterVideoModel,
  type OpenRouterFailure,
  type OpenRouterProviderError,
} from "../openrouter-video";

export type KeyTestStatus = "valid" | "insufficient_credit" | "invalid_key" | "error";

export type KeyTestResult = {
  status: KeyTestStatus;
  code: string;
  message: string;
  provider_error?: OpenRouterProviderError | null;
};

export type VideoCreateInput = {
  apiKey: string;
  baseUrl?: string | null;
  appModel: string;
  prompt: string;
  seconds: number;
  size: string;
  referenceImageDataUrl?: string | null;
};

export type VideoCreateResult =
  | {
      ok: true;
      providerJobId: string;
      status: string;
      pollingUrl: string | null;
      model: string;
      resolution?: string;
      duration?: number;
      aspect_ratio?: string;
      generate_audio?: boolean;
    }
  | { ok: false; failure: OpenRouterFailure };

export type VideoStatusInput = {
  apiKey: string;
  baseUrl?: string | null;
  providerJobId: string;
};

export type VideoStatusResult =
  | { ok: true; data: any }
  | { ok: false; failure: OpenRouterFailure };

export interface ByokProviderAdapter {
  id: string;
  label: string;
  description: string;
  requiresBaseUrl: boolean;
  supportsVideo: boolean;
  defaultBaseUrl?: string;
  normalizeBaseUrl(baseUrl?: string | null): string;
  createVideo(input: VideoCreateInput): Promise<VideoCreateResult>;
  getVideoStatus(input: VideoStatusInput): Promise<VideoStatusResult>;
  testKey(input: { apiKey: string; baseUrl?: string | null }): Promise<KeyTestResult>;
}

function cleanBaseUrl(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

function isPrivateHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return true;
  if (host === "metadata.google.internal" || host === "metadata") return true;
  if (host === "::1" || host === "0:0:0:0:0:0:0:1") return true;
  if (host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:")) return true; // IPv6 unique local / link-local
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const parts = ipv4.slice(1).map(Number);
    if (parts.some((part) => part > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    return false;
  }
  // IPv6 literal (contains a colon) other than the blocked cases above: block it.
  if (host.includes(":")) return true;
  return host.indexOf(".") === -1; // bare intranet host names
}

// BYOK custom Base URL is fetched by the server. Require a public HTTPS URL
// with no embedded credentials to prevent SSRF into internal services.
export function assertSafeBaseUrl(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(cleanBaseUrl(value));
  } catch {
    throw new Error("Base URL không hợp lệ.");
  }
  if (parsed.protocol !== "https:") throw new Error("Base URL phải dùng https://.");
  if (parsed.username || parsed.password) throw new Error("Base URL không được chứa thông tin đăng nhập.");
  if (isPrivateHostname(parsed.hostname)) throw new Error("Base URL không được trỏ đến địa chỉ nội bộ.");
  return parsed.toString().replace(/\/+$/, "");
}

function providerLabeledFailure(label: string, httpStatus: number, data: unknown, rawText: string): OpenRouterFailure {
  const failure = parseOpenRouterFailure(httpStatus, data, rawText);
  return { ...failure, error: failure.error.replaceAll("OpenRouter", label) };
}

function normalizeUrlToOrigin(value: string): string {
  const cleaned = cleanBaseUrl(value);
  return cleaned.endsWith("/api/v1") ? cleaned.slice(0, -"/api/v1".length) : cleaned;
}

async function readJson(response: Response): Promise<{ data: any; rawText: string }> {
  return readOpenRouterResponse(response);
}

const openRouterAdapter: ByokProviderAdapter = {
  id: "openrouter",
  label: "OpenRouter",
  description: "Dùng OpenRouter Video API. Hỗ trợ các model video trong bảng giá hiện tại.",
  requiresBaseUrl: false,
  supportsVideo: true,
  defaultBaseUrl: "https://openrouter.ai",
  normalizeBaseUrl(baseUrl) {
    const trimmed = (baseUrl || "").trim();
    return trimmed ? normalizeUrlToOrigin(assertSafeBaseUrl(trimmed)) : getOpenRouterOrigin();
  },
  async createVideo(input) {
    const origin = this.normalizeBaseUrl(input.baseUrl);
    const headers = { Authorization: `Bearer ${input.apiKey}` };
    const model = resolveOpenRouterVideoModel(input.appModel);
    let meta = null;
    try {
      const metaRes = await fetch(`${origin}/api/v1/videos/models`, {
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (metaRes.ok) {
        const data = await metaRes.json().catch(() => ({}));
        const rows = Array.isArray(data?.data) ? (data.data as any[]) : [];
        meta = rows.find((item) => item && String(item.id).toLowerCase() === model.toLowerCase()) || null;
      }
    } catch {
      meta = null;
    }
    if (!meta) meta = await fetchOpenRouterVideoModelMeta(model);
    const videoConfig = buildOpenRouterVideoConfig(model, input.size, meta || null, input.seconds);
    const payload: Record<string, unknown> = {
      model: videoConfig.model,
      prompt: input.prompt,
      duration: videoConfig.duration,
      resolution: videoConfig.resolution,
      aspect_ratio: videoConfig.aspect_ratio,
      generate_audio: videoConfig.generate_audio,
    };
    if (input.referenceImageDataUrl) {
      payload.frame_images = [
        {
          type: "image_url",
          image_url: { url: input.referenceImageDataUrl },
          frame_type: "first_frame",
        },
      ];
    }
    try {
      const response = await fetch(`${origin}/api/v1/videos`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal: AbortSignal.timeout(240000),
      });
      const { data, rawText } = await readJson(response);
      if (!response.ok) return { ok: false, failure: parseOpenRouterFailure(response.status, data, rawText) };
      const providerJobId = String(data?.id || "");
      return {
        ok: true,
        providerJobId,
        status: String(data?.status || "pending"),
        pollingUrl: String(data?.polling_url || `${origin}/api/v1/videos/${encodeURIComponent(providerJobId)}`),
        model: videoConfig.model,
        resolution: videoConfig.resolution,
        duration: videoConfig.duration,
        aspect_ratio: videoConfig.aspect_ratio,
        generate_audio: videoConfig.generate_audio,
      };
    } catch (error) {
      throw error;
    }
  },
  async getVideoStatus(input) {
    const origin = this.normalizeBaseUrl(input.baseUrl);
    const response = await fetch(`${origin}/api/v1/videos/${encodeURIComponent(input.providerJobId)}`, {
      headers: { Authorization: `Bearer ${input.apiKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(50000),
    });
    const { data, rawText } = await readJson(response);
    if (!response.ok) return { ok: false, failure: parseOpenRouterFailure(response.status, data, rawText) };
    return { ok: true, data };
  },
  async testKey(input) {
    const origin = this.normalizeBaseUrl(input.baseUrl);
    const authorization = `Bearer ${input.apiKey}`;
    let keyRes: Response;
    try {
      keyRes = await fetch(`${origin}/api/v1/key`, {
        headers: { Authorization: authorization },
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      });
    } catch (error) {
      return { status: "error", code: "connection_failed", message: "Không kết nối được OpenRouter để kiểm tra key.", provider_error: null };
    }
    const keyBody = await readJson(keyRes);
    if (!keyRes.ok) {
      const failure = parseOpenRouterFailure(keyRes.status, keyBody.data, keyBody.rawText);
      if (keyRes.status === 401) return { status: "invalid_key", code: "invalid_key", message: "Key OpenRouter không hợp lệ hoặc đã bị thu hồi.", provider_error: failure.provider_error };
      if (keyRes.status === 402) return { status: "insufficient_credit", code: "insufficient_credit", message: "Key hợp lệ nhưng OpenRouter báo thiếu credit.", provider_error: failure.provider_error };
      return { status: "error", code: failure.code, message: failure.error, provider_error: failure.provider_error };
    }
    const keyInfo = keyBody.data?.data || {};
    const limitRemaining = keyInfo.limit_remaining;
    if (typeof limitRemaining === "number" && limitRemaining <= 0) {
      return { status: "insufficient_credit", code: "insufficient_credit", message: "Key hợp lệ nhưng hạn mức còn lại bằng 0. Hãy tăng hạn mức hoặc nạp credit.", provider_error: null };
    }
    if (limitRemaining === null || limitRemaining === undefined) {
      try {
        const creditsRes = await fetch(`${origin}/api/v1/credits`, {
          headers: { Authorization: authorization },
          cache: "no-store",
          signal: AbortSignal.timeout(20000),
        });
        if (creditsRes.status === 402) {
          return { status: "insufficient_credit", code: "insufficient_credit", message: "Key hợp lệ nhưng OpenRouter báo thiếu credit.", provider_error: null };
        }
        if (creditsRes.ok) {
          const creditsBody = await creditsRes.json().catch(() => ({}));
          const credits = creditsBody?.data || {};
          const remaining = Number(credits.total_credits || 0) - Number(credits.total_usage || 0);
          if (Number.isFinite(remaining) && remaining <= 0) {
            return { status: "insufficient_credit", code: "insufficient_credit", message: "Key hợp lệ nhưng tài khoản OpenRouter đã hết credit.", provider_error: null };
          }
        }
      } catch {
        // The key endpoint already confirmed the key is valid.
      }
    }
    return { status: "valid", code: "ok", message: "Key OpenRouter hợp lệ và còn credit.", provider_error: null };
  },
};

const customAdapter: ByokProviderAdapter = {
  id: "custom",
  label: "Custom (OpenAI-compatible)",
  description: "Dùng Base URL và API Key của nhà cung cấp tương thích OpenAI (endpoint /videos).",
  requiresBaseUrl: true,
  supportsVideo: true,
  normalizeBaseUrl(baseUrl) {
    const cleaned = cleanBaseUrl(baseUrl || "");
    if (!cleaned) throw new Error("Thiếu Base URL cho provider custom.");
    return assertSafeBaseUrl(cleaned);
  },
  async createVideo(input) {
    const base = this.normalizeBaseUrl(input.baseUrl);
    const payload: Record<string, unknown> = {
      model: input.appModel,
      prompt: input.prompt,
      seconds: input.seconds,
      size: input.size,
    };
    if (input.referenceImageDataUrl) payload.input_reference = input.referenceImageDataUrl;
    try {
      const response = await fetch(`${base}/videos`, {
        method: "POST",
        headers: { Authorization: `Bearer ${input.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        cache: "no-store",
        signal: AbortSignal.timeout(240000),
      });
      const { data, rawText } = await readJson(response);
      if (!response.ok) return { ok: false, failure: providerLabeledFailure("Provider custom", response.status, data, rawText) };
      const providerJobId = String(data?.id || data?.task_id || data?.data?.id || "");
      return {
        ok: true,
        providerJobId,
        status: String(data?.status || "pending"),
        pollingUrl: null,
        model: input.appModel,
      };
    } catch (error) {
      throw error;
    }
  },
  async getVideoStatus(input) {
    const base = this.normalizeBaseUrl(input.baseUrl);
    const response = await fetch(`${base}/videos/${encodeURIComponent(input.providerJobId)}`, {
      headers: { Authorization: `Bearer ${input.apiKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(50000),
    });
    const { data, rawText } = await readJson(response);
    if (!response.ok) return { ok: false, failure: providerLabeledFailure("Provider custom", response.status, data, rawText) };
    return { ok: true, data };
  },
  async testKey(input) {
    let base: string;
    try {
      base = this.normalizeBaseUrl(input.baseUrl);
    } catch (error) {
      return { status: "error", code: "invalid_base_url", message: error instanceof Error ? error.message : "Base URL không hợp lệ.", provider_error: null };
    }
    let response: Response;
    try {
      response = await fetch(`${base}/models`, {
        headers: { Authorization: `Bearer ${input.apiKey}` },
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      return { status: "error", code: "connection_failed", message: "Không kết nối được Base URL để kiểm tra key.", provider_error: null };
    }
    const { data, rawText } = await readJson(response);
    if (response.status === 401 || response.status === 403) {
      return { status: "invalid_key", code: "invalid_key", message: "Key không hợp lệ hoặc không có quyền truy cập.", provider_error: null };
    }
    if (response.status === 402) {
      return { status: "insufficient_credit", code: "insufficient_credit", message: "Key hợp lệ nhưng nhà cung cấp báo thiếu credit.", provider_error: null };
    }
    if (!response.ok) {
      const failure = providerLabeledFailure("Provider custom", response.status, data, rawText);
      return { status: "error", code: failure.code, message: failure.error, provider_error: failure.provider_error };
    }
    return { status: "valid", code: "ok", message: "Key hợp lệ và endpoint phản hồi bình thường.", provider_error: null };
  },
};

const ADAPTERS: Record<string, ByokProviderAdapter> = {
  [openRouterAdapter.id]: openRouterAdapter,
  [customAdapter.id]: customAdapter,
};

export function listByokProviders(): ByokProviderAdapter[] {
  return Object.values(ADAPTERS);
}

export function getByokAdapter(provider: string): ByokProviderAdapter | null {
  return ADAPTERS[String(provider || "").trim().toLowerCase()] || null;
}
