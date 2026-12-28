import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
import { priceForVideoModel, videoTokenCost, VIDEO_MODEL_IDS } from "../../../../lib/video-pricing";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ error: "Vui lòng đăng nhập để sử dụng Video AI Studio." }, { status: 401 });

  const key = process.env.A6API_API_KEY;
  const base = (process.env.A6API_BASE_URL || "https://api.a6api.co/v1").replace(/\/+$/, "").replace(/^https?:\/\/api-a6api\.asia(?=\/|$)/i, "https://api.a6api.co");
  if (!key) return NextResponse.json({ error: "Máy chủ chưa cấu hình A6API_API_KEY." }, { status: 503 });

  try {
    const response = await fetch(base + "/models", {
      headers: { Authorization: "Bearer " + key },
      cache: "no-store"
    });
    if (!response.ok) {
      return NextResponse.json({ error: "A6API không lấy được model (HTTP " + response.status + ")." }, { status: response.status });
    }

    const data = await response.json();
    const rows = Array.isArray(data.data) ? data.data : Array.isArray(data.models) ? data.models : [];
    const availableById = new Map<string, string>();

    for (const item of rows) {
      if (item && typeof item.id === "string" && priceForVideoModel(item.id) !== null) {
        availableById.set(item.id.toLowerCase(), item.id);
      }
    }

    // Preserve the exact agreed order; never invent IDs that the provider did not return.
    const models = VIDEO_MODEL_IDS.flatMap((configuredId) => {
      const providerId = availableById.get(configuredId.toLowerCase());
      if (!providerId) return [];
      const priceVnd = priceForVideoModel(providerId);
      if (priceVnd === null) return [];
      return [{ id: providerId, priceVnd, tokenCost: videoTokenCost(priceVnd) }];
    });

    const availableIds = new Set(models.map((item) => item.id.toLowerCase()));
    const missingModelIds = VIDEO_MODEL_IDS.filter((id) => !availableIds.has(id.toLowerCase()));

    return NextResponse.json({
      models,
      pricedModelCount: models.length,
      totalConfiguredPrices: VIDEO_MODEL_IDS.length,
      missingModelIds
    });
  } catch {
    return NextResponse.json({ error: "Không kết nối được A6API." }, { status: 502 });
  }
}
