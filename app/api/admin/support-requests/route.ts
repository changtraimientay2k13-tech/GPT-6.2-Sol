import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

async function getAdmin(request: NextRequest) {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
  const adminEmail=process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if(!url||!publishableKey||!serviceRoleKey||!adminEmail){const missing=[!url&&"NEXT_PUBLIC_SUPABASE_URL",!publishableKey&&"NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",!serviceRoleKey&&"SUPABASE_SECRET_KEY/SUPABASE_SERVICE_ROLE_KEY",!adminEmail&&"ADMIN_EMAIL"].filter(Boolean);return {error:NextResponse.json({error:"Máy chủ chưa cấu hình: "+missing.join(", ")+"."},{status:503})};}
  const token=request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if(!token)return {error:NextResponse.json({error:"Chưa đăng nhập."},{status:401})};
  const auth=createClient(url,publishableKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await auth.auth.getUser(token);
  if(error||!data.user)return {error:NextResponse.json({error:"Phiên đăng nhập hết hạn."},{status:401})};
  if((data.user.email||"").toLowerCase()!==adminEmail)return {error:NextResponse.json({error:"Không có quyền quản trị."},{status:403})};
  const admin=createClient(url,serviceRoleKey,{auth:{persistSession:false,autoRefreshToken:false}});
  return {admin};
}

export async function GET(request:NextRequest){
  const auth=await getAdmin(request);if("error" in auth)return auth.error;
  const {data,error}=await auth.admin.from("support_requests").select("id,user_id,category,subject,message,status,created_at").order("created_at",{ascending:false}).limit(100);
  if(error)return NextResponse.json({error:"Không tải được hộp thư hỗ trợ."},{status:500});
  return NextResponse.json({requests:data||[]});
}

export async function PATCH(request:NextRequest){
  const auth=await getAdmin(request);if("error" in auth)return auth.error;
  let body:{id?:unknown;status?:unknown};try{body=await request.json();}catch{return NextResponse.json({error:"Dữ liệu không hợp lệ."},{status:400});}
  if(typeof body.id!=="string"||!["open","in_progress","resolved","closed"].includes(String(body.status)))return NextResponse.json({error:"Trạng thái không hợp lệ."},{status:400});
  const {error}=await auth.admin.from("support_requests").update({status:body.status}).eq("id",body.id);
  if(error)return NextResponse.json({error:"Không cập nhật được trạng thái."},{status:500});
  return NextResponse.json({ok:true});
}
