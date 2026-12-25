import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
export const runtime = "nodejs";
type Pricing = Record<string, number>;
function pricing(): Pricing { try { return JSON.parse(process.env.A6API_VIDEO_PRICING_JSON || "{}"); } catch { return {}; } }
export async function GET(request: Request) {
 const user = await getAuthenticatedUser(request);
 if (!user) return NextResponse.json({error:"Vui lòng đăng nhập để sử dụng Video AI Studio."},{status:401});
 const key=process.env.A6API_API_KEY, base=(process.env.A6API_BASE_URL || "https://api-a6api.asia/v1").replace(/\/+$/,"");
 if(!key) return NextResponse.json({error:"Máy chủ chưa cấu hình A6API_API_KEY."},{status:503});
 try {
  const r=await fetch(base+"/models",{headers:{Authorization:"Bearer "+key},cache:"no-store"});
  if(!r.ok) return NextResponse.json({error:"A6API không lấy được model (HTTP "+r.status+")."},{status:r.status});
  const data=await r.json(), rows=Array.isArray(data.data)?data.data:Array.isArray(data.models)?data.models:[];
  const prices=pricing(), models=rows.filter((x:any)=>typeof x.id==="string" && /(video|veo|kling|muse|vidu|sora|wan)/i.test(x.id)).map((x:any)=>({id:x.id,priceUsd:Number.isFinite(prices[x.id])?prices[x.id]:null}));
  return NextResponse.json({models,pricingConfigured:models.some((m:any)=>m.priceUsd!==null)});
 } catch { return NextResponse.json({error:"Không kết nối được A6API."},{status:502}); }
}