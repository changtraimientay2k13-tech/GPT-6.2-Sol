import {createClient} from "@supabase/supabase-js";
import {timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
export const runtime="nodejs";
async function getAdmin(req:NextRequest){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,service=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY,email=process.env.ADMIN_EMAIL?.trim().toLowerCase(),adminPassword=process.env.ADMIN_PASSWORD;
 if(!url||!key||!service||!email||!adminPassword){const missing=[!url&&"NEXT_PUBLIC_SUPABASE_URL",!key&&"NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",!service&&"SUPABASE_SECRET_KEY/SUPABASE_SERVICE_ROLE_KEY",!email&&"ADMIN_EMAIL",!adminPassword&&"ADMIN_PASSWORD"].filter(Boolean);return {error:NextResponse.json({error:"Máy chủ chưa cấu hình: "+missing.join(", ")+"."},{status:503})};}
 const supplied=req.headers.get("x-admin-password")||"";
 const expected=Buffer.from(adminPassword),actual=Buffer.from(supplied);
 if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return {error:NextResponse.json({error:"Mật khẩu quản trị không chính xác."},{status:401})};
 const token=req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];if(!token)return {error:NextResponse.json({error:"Chưa đăng nhập."},{status:401})};
 const auth=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});const {data,error}=await auth.auth.getUser(token);
 if(error||!data.user)return {error:NextResponse.json({error:"Phiên đăng nhập hết hạn."},{status:401})};
 if((data.user.email||"").toLowerCase()!==email)return {error:NextResponse.json({error:"Không có quyền quản trị."},{status:403})};
 return {admin:createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}})};
}
export async function GET(req:NextRequest){
 const a=await getAdmin(req);if("error" in a)return a.error;
 const userId=req.nextUrl.searchParams.get("userId");
 if(userId){
  const [profile,wallet,tx]=await Promise.all([
   a.admin.from("profiles").select("id,display_name,avatar_url").eq("id",userId).maybeSingle(),
   a.admin.from("wallets").select("balance_vnd,token_balance").eq("user_id",userId).maybeSingle(),
   a.admin.from("wallet_transactions").select("id,amount_vnd,transaction_type,description,created_at").eq("user_id",userId).order("created_at",{ascending:false}).limit(100)
  ]);
  if(profile.error||wallet.error||tx.error)return NextResponse.json({error:"Không tải được lịch sử tài khoản."},{status:500});
  return NextResponse.json({profile:profile.data,wallet:wallet.data,transactions:tx.data||[]});
 }
 const {data,error}=await a.admin.from("member_devices").select("id,user_id,device_name,platform,last_seen_at,first_seen_at").order("last_seen_at",{ascending:false}).limit(200);
 if(error)return NextResponse.json({error:"Không tải được danh sách thiết bị: "+error.message},{status:500});
 const ids=[...new Set((data||[]).map(row=>row.user_id))];
 const {data:profiles, error:profileError}=ids.length?await a.admin.from("profiles").select("id,display_name").in("id",ids):{data:[],error:null};
 if(profileError)return NextResponse.json({error:"Không tải được hồ sơ thiết bị."},{status:500});
 const names=new Map((profiles||[]).map(profile=>[profile.id,profile.display_name]));
 return NextResponse.json({devices:(data||[]).map(row=>({...row,display_name:names.get(row.user_id)||null}))});
}