const DEFAULT_A6API_BASE_URL = "https://api-a6api.asia/v1";

export function getA6ApiKey(): string {
  return (process.env.A6API_API_KEY || "").trim();
}

export function getA6ApiBaseUrl(): string {
  const configured = (process.env.A6API_BASE_URL || DEFAULT_A6API_BASE_URL).trim();
  return configured.replace(/\/+$/, "");
}

export function getA6ApiHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    Authorization: `Bearer ${getA6ApiKey()}`,
    ...extra,
  };
}
