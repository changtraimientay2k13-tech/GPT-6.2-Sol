import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
import { freePixazoVideoModel, priceForVideoModel, videoTokenCost, VIDEO_MODEL_IDS } from "../../../../lib/video-pricing";
import {
  getOpenRouterApiKey,
  getOpenRouterHeaders,
  getOpenRouterOrigin,
  OPENROUTER_VIDEO_MODEL_MAP,
  parseOpenRouterFailure,
  readOpenRouterResponse,
} from "../../../../lib/openrouter-video";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return NextResponse.json({ status: "unauthorized", code: "unauthorized", provider_error: null, error: "Vui lòng đăng nhập để sử dụng Video AI Studio." }, { status: 401 });

  const key = getOpenRouterApiKey();
  if (!key) return NextResponse.json({ status: "error", code: "missing_openrouter_api_key", provider_error: null, error: "Máy chủ chưa cấu hình OPENROUTER_API_KEY." }, { status: 503 });

  try {
    const response = await fetch(`${getOpenRouterOrigin()}/api/v1/videos/models`, {
      headers: getOpenRouterHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });
    const { data, rawText } = await readOpenRouterResponse(response);
    if (!response.ok) {
      const failure = parseOpenRouterFailure(response.status, data, rawText);
      return NextResponse.json(
        { status: "provider_error", code: failure.code, provider_error: failure.provider_error, error: failure.error },
        { status: failure.httpStatus },
      );
    }

    const rows: Array<{ id?: string }> = Array.isArray(data?.data) ? data.data : [];
    const providerIds = new Set(rows.map((item) => String(item?.id || "").toLowerCase()).filter(Boolean));

    // Keep the agreed price-table order, but put the light test model first.
    const orderedConfiguredIds = ["veo-3.1-lite", ...VIDEO_MODEL_IDS.filter((id) => id !== "veo-3.1-lite")];
    const openRouterModels = orderedConfiguredIds.flatMap((configuredId) => {
      const providerId = OPENROUTER_VIDEO_MODEL_MAP[configuredId.toLowerCase()];
      if (!providerId || !providerIds.has(providerId.toLowerCase())) return [];
      const priceVnd = priceForVideoModel(configuredId);
      if (priceVnd === null) return [];
      return [{ id: configuredId, providerModel: providerId, priceVnd, tokenCost: videoTokenCost(priceVnd) }];
    });
    // Pixazo free model is always shown first. It uses the server PIXAZO_API_KEY.
    const models = [freePixazoVideoModel(), ...openRouterModels];

    const availableIds = new Set(openRouterModels.map((item) => item.id.toLowerCase()));
    const missingModelIds = VIDEO_MODEL_IDS.filter((id) => !availableIds.has(id.toLowerCase()));

    return NextResponse.json({
      status: "ok",
      code: "ok",
      provider_error: null,
      provider: "openrouter",
      models,
      pricedModelCount: models.length,
      totalConfiguredPrices: VIDEO_MODEL_IDS.length,
      missingModelIds,
    });
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return NextResponse.json(
      {
        status: "provider_error",
        code: timeout ? "provider_timeout" : "provider_connection_failed",
        provider_error: null,
        error: timeout ? "Hết thời gian chờ khi lấy danh sách model OpenRouter." : "Không kết nối được OpenRouter.",
      },
      { status: 502 },
    );
  }
}
