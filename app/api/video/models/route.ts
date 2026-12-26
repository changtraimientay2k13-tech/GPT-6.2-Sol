import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
export const runtime = "nodejs";

const PRICE_VND: Record<string, number> = {
  "muse video": 7000,
  "doubao seedream 5": 8225,
  "kling 2.6": 9975,
  "veo 3.1 lite": 11725,
  "vidu q3 turbo": 14000,
  "seedance 2.0 mini": 17675,
  "minimax h3": 18725,
  "kling 3.0": 19775,
  "veo 3.1 fast": 23450,
  "kling 3.0 turbo": 26250,
  "seedance 2.0 fast": 28350,
  "grok imagine video 1.5": 32725,
  "kling 4": 32725,
  "seedance 2.0": 35350,
  "wan 3.0 video": 46725,
  "seedance 2.5": 54075,
  "wan 3.0 video prime": 65450,
  "veo 3.1": 93450,
};
const normalize = (value: string) => value.toLowerCase().replace(/([a-z])([0-9])/g, "$1 $2").replace(/([0-9])([a-z])/g, "$1 $2").replace(/[^a-z0-9]+/g, " ").trim();
function priceFor(id: string): number | null {
  const normalized = normalize(id);
  const match = Object.entries(PRICE_VND).sort((a, b) => b[0].length - a[0].length).find(([name]) => normalized === normalize(name) || normalized.includes(normalize(name)));
  return match?.[1] ?? null;
}
export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Vui lòng đăng nhập để sử dụng Video AI Studio." }, { status: 401 });
  const key = process.env.A6API_API_KEY;
  const base = (process.env.A6API_BASE_URL || "https://api-a6api.asia/v1").replace(/\/+$/, "");
  if (!key) return NextResponse.json({ error: "Máy chủ chưa cấu hình A6API_API_KEY." }, { status: 503 });
  try {
    const response = await fetch(base + "/models", { headers: { Authorization: "Bearer " + key }, cache: "no-store" });
    if (!response.ok) return NextResponse.json({ error: "A6API không lấy được model (HTTP " + response.status + ")." }, { status: response.status });
    const data = await response.json();
    const rows = Array.isArray(data.data) ? data.data : Array.isArray(data.models) ? data.models : [];
    const models = rows
      .filter((item: any) => typeof item.id === "string" && /(video|veo|kling|muse|vidu|sora|wan|seedance|doubao|minimax|grok)/i.test(item.id))
      .map((item: any) => {
        const priceVnd = priceFor(item.id);
        return { id: item.id, priceVnd, tokenCost: priceVnd === null ? null : Math.ceil(priceVnd / 250) };
      });
    return NextResponse.json({ models, pricedModelCount: models.filter((item: any) => item.priceVnd !== null).length, totalConfiguredPrices: Object.keys(PRICE_VND).length });
  } catch {
    return NextResponse.json({ error: "Không kết nối được A6API." }, { status: 502 });
  }
}
