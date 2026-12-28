import { createClient } from "@supabase/supabase-js";
import { NextRequest,NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
import { retryTokenCost } from "../../../../lib/video-pricing";
export const runtime="nodejs";
export const maxDuration=300;
export async function POST(req:NextRequest){
 const user=await getAuthenticatedUser(req);if(!user)return NextResponse.json({error:"Phiên đăng nhập hết hạn."},{status:401});
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,service=process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY,key=process.env.A6API_API_KEY,base=(process.env.A6API_BASE_URL||"https://api.a6api.co/v1").replace(/\/+$/,"").replace(/^https?:\/\/api-a6api\.asia(?=\/|$)/i,"https://api.a6api.co");
 if(!url||!service)return NextResponse.json({error:"Máy chủ chưa cấu hình Supabase."},{status:503});
 if(!key)return NextResponse.json({error:"Máy chủ chưa cấu hình A6API_API_KEY."},{status:503});
 let body:{jobId?:unknown};try{body=await req.json();}catch{return NextResponse.json({error:"Dữ liệu tạo lại không hợp lệ."},{status:400});}
 const jobId=typeof body.jobId==="string"?body.jobId:"",requestKey=req.headers.get("x-request-id")||"";
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 if(!uuid.test(jobId)||!uuid.test(requestKey))return NextResponse.json({error:"Mã video hoặc mã yêu cầu không hợp lệ."},{status:400});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:r,error}=await admin.rpc("reserve_video_retry",{p_user_id:user.id,p_source_job_id:jobId,p_request_key:requestKey});
 if(error)return NextResponse.json({error:"Chưa áp dụng migration Video AI mới hoặc không thể giữ lượt tạo lại."},{status:503});
 if(r?.status==="insufficient")return NextResponse.json({error:"Không đủ Token. Cần "+r.token_cost+" Token; số dư "+r.token_balance+" Token."},{status:402});
 if(r?.status==="in_progress")return NextResponse.json({error:"Video gần nhất vẫn đang xử lý."},{status:409});
 if(r?.status==="exhausted")return NextResponse.json({error:"Video đã dùng hết 4 lượt tạo lại."},{status:409});
 if(r?.status==="no_job")return NextResponse.json({error:"Không tìm thấy video thuộc tài khoản này."},{status:404});
 if(r?.status==="no_wallet")return NextResponse.json({error:"Chưa tìm thấy ví thành viên."},{status:404});
 if(r?.status==="duplicate"&&r.provider_job_id)return NextResponse.json({id:r.provider_job_id,recordId:r.job_id,retryNumber:r.retry_number,tokenCost:r.token_cost,status:r.job_status},{status:202});
 if(r?.status!=="reserved")return NextResponse.json({error:"Không thể giữ lượt tạo lại an toàn."},{status:409});
 const recordId=String(r.job_id||""),form=new FormData();
 form.set("model",String(r.model));form.set("prompt",String(r.prompt));form.set("seconds",String(r.seconds||5));form.set("size",String(r.size||"1280x720"));
 if(r.source_image_path){
  const {data:blob,error:downloadError}=await admin.storage.from("video-reference-images").download(String(r.source_image_path));
  if(downloadError||!blob){await admin.rpc("refund_video_reservation",{p_request_key:requestKey,p_reason:"Không tải được ảnh tham chiếu khi tạo lại."});return NextResponse.json({error:"Không lấy lại được ảnh tham chiếu. Token đã được hoàn."},{status:503});}
  form.set("input_reference",new File([blob],"reference-image",{type:blob.type||"image/jpeg"}));
 }
 try{
  const response=await fetch(base+"/videos",{method:"POST",headers:{Authorization:"Bearer "+key},body:form,cache:"no-store",signal:AbortSignal.timeout(240000)}),data=await response.json().catch(()=>({}));
  if(!response.ok){await admin.rpc("refund_video_reservation",{p_request_key:requestKey,p_reason:"A6API retry HTTP "+response.status});return NextResponse.json({error:data?.error?.message||data?.message||"A6API từ chối lượt tạo lại. Token đã được hoàn."},{status:response.status>=400&&response.status<500?response.status:502});}
  const providerId=String(data.id||data.task_id||"");
  if(!providerId){await admin.from("video_jobs").update({status:"submission_unknown",error_message:"Retry response missing provider task id",updated_at:new Date().toISOString()}).eq("id",recordId).eq("user_id",user.id);return NextResponse.json({error:"A6API không trả mã tác vụ. Token đang được giữ để đối soát; không gửi lại."},{status:202});}
  const finish=await admin.rpc("finish_video_submission",{p_request_key:requestKey,p_provider_job_id:providerId,p_status:String(data.status||"queued")});
  if(finish.error)await admin.from("video_jobs").update({provider_job_id:providerId,status:String(data.status||"queued"),updated_at:new Date().toISOString()}).eq("id",recordId).eq("user_id",user.id);
  return NextResponse.json({...data,id:providerId,recordId,retryNumber:r.retry_number,tokenCost:r.token_cost,nextRetryCost:retryTokenCost(Number(r.retry_number)+1)},{status:202});
 }catch{
  await admin.from("video_jobs").update({status:"submission_unknown",error_message:"Retry request outcome unknown; provider acceptance must be reconciled",updated_at:new Date().toISOString()}).eq("id",recordId).eq("user_id",user.id);
  return NextResponse.json({error:"Chưa xác định A6API đã nhận lượt tạo lại hay chưa. Token đang được giữ để đối soát; không gửi lại."},{status:504});
 }
}
