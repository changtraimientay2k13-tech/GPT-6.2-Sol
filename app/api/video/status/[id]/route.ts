import { NextRequest, NextResponse } from "next/server";
export const runtime="nodejs";
export async function GET(_req:NextRequest,ctx:{params:Promise<{id:string}>}){
 const key=process.env.A6API_API_KEY,base=(process.env.A6API_BASE_URL||"https://api-a6api.asia/v1").replace(/\/+$/,"");
 if(!key)return NextResponse.json({error:"Máy chủ chưa cấu hình A6API_API_KEY."},{status:503});
 const {id}=await ctx.params;if(!id||id.includes("/"))return NextResponse.json({error:"Mã tác vụ không hợp lệ."},{status:400});
 try{const r=await fetch(base+"/videos/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+key},cache:"no-store",signal:AbortSignal.timeout(50000)});const data=await r.json().catch(()=>({}));return NextResponse.json(data,{status:r.status});}
 catch{return NextResponse.json({error:"Không truy vấn được trạng thái video."},{status:502});}
}