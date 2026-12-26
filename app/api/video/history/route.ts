import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
export const runtime="nodejs";
export async function GET(req:NextRequest){
 const user=await getAuthenticatedUser(req);
 if(!user)return NextResponse.json({error:"Phiên đăng nhập hết hạn."},{status:401});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,service=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!service)return NextResponse.json({error:"Máy chủ chưa cấu hình Supabase."},{status:503});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await admin.from("video_jobs").select("id,provider_job_id,model,prompt,status,video_url,cost_vnd,token_cost,created_at,error_message").eq("user_id",user.id).order("created_at",{ascending:false}).limit(50);
 if(error){console.error("Video history load failed:",error.message);return NextResponse.json({error:"Không tải được lịch sử video."},{status:500});}
 return NextResponse.json({jobs:(data||[]).map(x=>({id:x.provider_job_id||x.id,providerJobId:x.provider_job_id||undefined,recordId:x.id,model:x.model,prompt:x.prompt,status:x.status,videoUrl:x.video_url,tokenCost:Number(x.token_cost),costVnd:Number(x.cost_vnd),createdAt:new Date(x.created_at).getTime(),error:x.error_message}))});
}
