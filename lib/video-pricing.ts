export const MIN_VIDEO_PRICE_VND=5000;

// Exact A6API model IDs, kept in the agreed customer-price order.
export const VIDEO_PRICE_VND:Record<string,number>={
  "muse-video":7000,
  "doubao-seedream-5":9000,
  "kling-2.6":7000,
  "veo-3.1-lite":8200,
  "viduq3-turbo":9800,
  "doubao-seedance-2.0-mini":12400,
  "minimax-h3":13100,
  "kling-3.0":13850,
  "veo-3.1-fast":16400,
  "kling-3.0-turbo":18350,
  "doubao-seedance-2.0-fast":19850,
  "grok-imagine-video-1.5":22900,
  "kling-4":22900,
  "doubao-seedance-2.0":24750,
  "wan3.0-video":32700,
  "doubao-seedance-2.5":37850,
  "wan3.0-video-prime":45800,
  "veo-3.1":65400
};

export const VIDEO_MODEL_IDS=Object.keys(VIDEO_PRICE_VND);
export const normalizeVideoModel=(v:string)=>v.toLowerCase().replace(/([a-z])([0-9])/g,"$1 $2").replace(/([0-9])([a-z])/g,"$1 $2").replace(/[^a-z0-9]+/g," ").trim();

const PRICE_BY_NORMALIZED_ID=new Map(
  Object.entries(VIDEO_PRICE_VND).map(([id,price])=>[normalizeVideoModel(id),price])
);

export function priceForVideoModel(id:string):number|null{
  const price=PRICE_BY_NORMALIZED_ID.get(normalizeVideoModel(id));
  return price===undefined?null:Math.max(MIN_VIDEO_PRICE_VND,price);
}

export function videoTokenCost(vnd:number):number{
  return Math.ceil(Math.max(MIN_VIDEO_PRICE_VND,vnd)/250);
}

export function retryTokenCost(n:number):number|null{
  return [0,5,7,9][n-1]??null;
}
