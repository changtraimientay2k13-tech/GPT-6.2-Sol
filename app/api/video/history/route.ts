import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
import { isPixazoProvider, retryTokenCost } from "../../../../lib/video-pricing";
import { PIXAZO_PROVIDER_ID } from "../../../../lib/pixazo-video";
export const runtime="nodejs";
const terminal=new Set(["completed","succeeded","success","failed","error","cancelled"]);
export async function GET(req:NextRequest){
 const user=await getAuthenticatedUser(req);if(!user)return NextResponse.json({error:"Phiên đăng nhập hết hạn."},{status:401});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,service=process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!service)return NextResponse.json({error:"Máy chủ chưa cấu hình Supabase."},{status:503});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const selectWithByok="id,provider_job_id,retry_parent_id,retry_number,model,prompt,status,video_url,cost_vnd,token_cost,seconds,size,byok_provider,created_at,error_message,error_code";
 let data:any=null,error:any=null;
 const primary=await admin.from("video_jobs").select(selectWithByok).eq("user_id",user.id).order("created_at",{ascending:false}).limit(50);
 data=primary.data;error=primary.error;
 if(error){const legacy=await admin.from("video_jobs").select("id,provider_job_id,retry_parent_id,retry_number,model,prompt,status,video_url,cost_vnd,token_cost,created_at,error_message").eq("user_id",user.id).order("created_at",{ascending:false}).limit(50);data=legacy.data;error=legacy.error;}
 if(error)return NextResponse.json({error:"Không tải được lịch sử video."},{status:500});
 const rows=(data||[]) as any[],latest=new Map<string,string>();
 for(const row of rows){const root=row.retry_parent_id||row.id;if(!latest.has(root))latest.set(root,row.id);}
 return NextResponse.json({jobs:rows.map(row=>{
  const root=row.retry_parent_id||row.id,n=Number(row.retry_number||0),isPixazo=isPixazoProvider(row.byok_provider),isByok=Boolean(row.byok_provider)&&!isPixazo,available=latest.get(root)===row.id&&n<4&&!isPixazo&&terminal.has(String(row.status).toLowerCase());
  return {id:row.provider_job_id||row.id,providerJobId:row.provider_job_id||undefined,recordId:row.id,rootId:root,retryNumber:n,retryAvailable:available,retryCost:available?(isByok?0:retryTokenCost(n+1)):null,model:row.model,prompt:row.prompt,status:row.status,videoUrl:row.video_url,tokenCost:Number(row.token_cost),costVnd:Number(row.cost_vnd),seconds:Number(row.seconds||5),size:row.size||null,billing:isPixazo?"free":isByok?"byok":"tokens",provider:isPixazo?PIXAZO_PROVIDER_ID:isByok?String(row.byok_provider):"system",createdAt:new Date(row.created_at).getTime(),error:row.error_message,errorCode:row.error_code||null};
 })});
}
