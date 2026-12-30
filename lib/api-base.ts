// Base URL for API calls. Empty on the web (same origin); set to the public
// Vercel domain when the UI is bundled inside the iOS app (capacitor://localhost).
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || "").trim().replace(/\/+$/, "");

export function apiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

export const WEB_APP_ORIGIN = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "https://gpt-6-2-sol-yo3a.vercel.app").trim().replace(/\/+$/, "");
