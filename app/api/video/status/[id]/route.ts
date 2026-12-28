import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../../lib/supabase/verify-user";
export const runtime="nodejs";
export async function GET(req:NextRequest,ctx:{params:Promise<{id:string}>}){
 const user=await getAuthenticatedUser(req);
 if(!user)return NextResponse.json({error:"Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại."},{status:401});
 const key=process.env.A6API_API_KEY,base=(process.env.A6API_BASE_URL||"https://api.a6api.co/v1").replace(/\/+$/,"").replace(/^https?:\/\/api-a6api\.asia(?=\/|$)/i,"https://api.a6api.co");
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,service=process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!key)return NextResponse.json({error:"Máy chủ chưa cấu hình A6API_API_KEY."},{status:503});
 if(!url||!service)return NextResponse.json({error:"Máy chủ chưa cấu hình Supabase."},{status:503});
 const {id}=await ctx.params;if(!id||id.includes("/"))return NextResponse.json({error:"Mã tác vụ không hợp lệ."},{status:400});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:job}=await admin.from("video_jobs").select("id").eq("provider_job_id",id).eq("user_id",user.id).maybeSingle();
 if(!job)return NextResponse.json({error:"Không tìm thấy tác vụ video của tài khoản này."},{status:404});
 try{
  const r=await fetch(base+"/videos/"+encodeURIComponent(id),{headers:{Authorization:"Bearer "+key},cache:"no-store",signal:AbortSignal.timeout(50000)});
  const data=await r.json().catch(()=>({}));
  if(r.ok){
   const status=String(data.status||data.state||"in_progress"),videoUrl=data.video_url||data.metadata?.video_url||data.data?.[0]?.video_url||data.output?.url||null;
   await admin.from("video_jobs").update({status,video_url:videoUrl,updated_at:new Date().toISOString()}).eq("id",job.id).eq("user_id",user.id);
   if(["failed","error","cancelled"].includes(status.toLowerCase()))await admin.rpc("refund_failed_video_job",{p_provider_job_id:id,p_reason:"A6API xác nhận tác vụ thất bại."});
  }
  return NextResponse.json(data,{status:r.status});
 }catch{return NextResponse.json({error:"Không truy vấn được trạng thái video."},{status:502});}
}
