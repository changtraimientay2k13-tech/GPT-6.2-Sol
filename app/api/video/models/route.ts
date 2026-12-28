import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
import { priceForVideoModel, videoTokenCost, VIDEO_PRICE_VND } from "../../../../lib/video-pricing";
export const runtime = "nodejs";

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
        const priceVnd = priceForVideoModel(item.id);
        return priceVnd === null ? null : { id: item.id, priceVnd, tokenCost: videoTokenCost(priceVnd) };
      })
      .filter((item: any) => item !== null)
      .slice(0, Object.keys(VIDEO_PRICE_VND).length);
    return NextResponse.json({ models, pricedModelCount: models.filter((item: any) => item.priceVnd !== null).length, totalConfiguredPrices: Object.keys(VIDEO_PRICE_VND).length });
  } catch {
    return NextResponse.json({ error: "Không kết nối được A6API." }, { status: 502 });
  }
}
