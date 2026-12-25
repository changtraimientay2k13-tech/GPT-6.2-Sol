import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../../lib/supabase/verify-user";
export const runtime="nodejs";
export async function GET(req:NextRequest,ctx:{params:Promise<{id:string}>}){
 const user = await getAuthenticatedUser(req);
 if (!user) return NextResponse.json({error:"Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại."},{status:401});
 const key=process.env.A6API_API_KEY,base=(process.env.A6API_BASE_URL||"https://api-a6api.asia/v1").replace(/\/+$/,"");
 if(!key)return NextResponse.json({error:"Máy chủ chưa cấu hình A6API_API_KEY."},{status:503});
 const {id}=await ctx.params;if(!id||id.includes("/"))return NextResponse.json({error:"Mã tác vụ không hợp lệ."},{status:400});
 try{const r=await fetch(base+"/videos/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+key},cache:"no-store",signal:AbortSignal.timeout(50000)});const data=await r.json().catch(()=>({}));return NextResponse.json(data,{status:r.status});}
 catch{return NextResponse.json({error:"Không truy vấn được trạng thái video."},{status:502});}
}