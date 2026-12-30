export const MIN_VIDEO_PRICE_VND = 10000;

// Provider cost, customer sale price, and gross margin are kept separately.
// The customer-facing charge always uses VIDEO_PRICE_VND only.
export const VIDEO_COST_VND: Record<string, number> = {
  "muse-video": 782,
  "doubao-seedream-5": 913,
  "kling-2.6": 1095,
  "veo-3.1-lite": 1304,
  "viduq3-turbo": 1565,
  "doubao-seedance-2.0-mini": 1972,
  "minimax-h3": 2086,
  "kling-3.0": 2191,
  "veo-3.1-fast": 2608,
  "kling-3.0-turbo": 2921,
  "doubao-seedance-2.0-fast": 3155,
  "grok-imagine-video-1.5": 3651,
  "kling-4": 3651,
  "doubao-seedance-2.0": 3943,
  "wan3.0-video": 5216,
  "doubao-seedance-2.5": 6028,
  "wan3.0-video-prime": 7302,
  "veo-3.1": 10432,
};

export const VIDEO_PRICE_VND: Record<string, number> = {
  "muse-video": 10000,
  "doubao-seedream-5": 11750,
  "kling-2.6": 14250,
  "veo-3.1-lite": 16750,
  "viduq3-turbo": 20000,
  "doubao-seedance-2.0-mini": 25250,
  "minimax-h3": 26750,
  "kling-3.0": 28250,
  "veo-3.1-fast": 33500,
  "kling-3.0-turbo": 37500,
  "doubao-seedance-2.0-fast": 40500,
  "grok-imagine-video-1.5": 46750,
  "kling-4": 46750,
  "doubao-seedance-2.0": 50500,
  "wan3.0-video": 66750,
  "doubao-seedance-2.5": 77250,
  "wan3.0-video-prime": 93500,
  "veo-3.1": 133500,
};

export const VIDEO_PROFIT_VND: Record<string, number> = Object.fromEntries(
  Object.entries(VIDEO_PRICE_VND).map(([id, salePrice]) => [
    id,
    salePrice - VIDEO_COST_VND[id],
  ]),
);

export const VIDEO_MODEL_IDS = Object.keys(VIDEO_PRICE_VND);

// Pixazo free package model. Charged at 0 Token and fixed at 5 seconds.
export const PIXAZO_VIDEO_MODEL_ID = "ltx-video-2.5-pixazo";
export const PIXAZO_VIDEO_MODEL_LABEL = "LTX Video 2.5 (Pixazo - 5s Free)";
export const PIXAZO_VIDEO_SECONDS = 5;
export const PIXAZO_PROVIDER_ID = "pixazo";

export function isPixazoVideoModel(model: string): boolean {
  return String(model || "").trim().toLowerCase() === PIXAZO_VIDEO_MODEL_ID;
}

export function isPixazoProvider(provider: string | null | undefined): boolean {
  return String(provider || "").trim().toLowerCase() === PIXAZO_PROVIDER_ID;
}

export function freePixazoVideoModel() {
  return {
    id: PIXAZO_VIDEO_MODEL_ID,
    label: PIXAZO_VIDEO_MODEL_LABEL,
    provider: PIXAZO_PROVIDER_ID,
    priceVnd: 0,
    tokenCost: 0,
    fixedSeconds: PIXAZO_VIDEO_SECONDS,
    textOnly: true,
    billing: "free",
  };
}
export const normalizeVideoModel = (v: string) =>
  v.toLowerCase()
    .replace(/([a-z])([0-9])/g, "$1 $2")
    .replace(/([0-9])([a-z])/g, "$1 $2")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const PRICE_BY_NORMALIZED_ID = new Map(
  Object.entries(VIDEO_PRICE_VND).map(([id, price]) => [
    normalizeVideoModel(id),
    price,
  ]),
);

export function priceForVideoModel(id: string): number | null {
  const price = PRICE_BY_NORMALIZED_ID.get(normalizeVideoModel(id));
  return price === undefined ? null : Math.max(MIN_VIDEO_PRICE_VND, price);
}

export function videoTokenCost(vnd: number): number {
  return Math.ceil(Math.max(MIN_VIDEO_PRICE_VND, vnd) / 250);
}

export const VIDEO_BASE_DURATION_SECONDS = 10;

export function videoDurationMultiplier(seconds: number): number {
  if (seconds <= VIDEO_BASE_DURATION_SECONDS) return 1;
  if (seconds <= 15) return 1.5;
  return 2;
}

export function videoTokenCostForDuration(basePriceVnd: number, seconds: number): number {
  return videoTokenCost(Math.round(basePriceVnd * videoDurationMultiplier(seconds)));
}

export function retryTokenCost(n: number): number | null {
  return [0, 5, 7, 9][n - 1] ?? null;
}
