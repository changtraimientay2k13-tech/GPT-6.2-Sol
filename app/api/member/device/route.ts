import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
export const runtime="nodejs";
export async function POST(request:NextRequest){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL, key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, service=process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key||!service)return NextResponse.json({error:"Supabase chưa cấu hình."},{status:503});
 const token=request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
 if(!token)return NextResponse.json({error:"Chưa đăng nhập."},{status:401});
 const auth=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await auth.auth.getUser(token);
 if(error||!data.user)return NextResponse.json({error:"Phiên đăng nhập hết hạn."},{status:401});
 let body:any;try{body=await request.json()}catch{return NextResponse.json({error:"Dữ liệu không hợp lệ."},{status:400})}
 const deviceKey=String(body.deviceKey||"").slice(0,128), name=String(body.deviceName||"Thiết bị không xác định").slice(0,100);
 if(!/^[a-zA-Z0-9_-]{16,128}$/.test(deviceKey))return NextResponse.json({error:"Mã thiết bị không hợp lệ."},{status:400});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {error:saveError}=await admin.from("member_devices").upsert({user_id:data.user.id,device_key:deviceKey,device_name:name,user_agent:String(body.userAgent||"").slice(0,500),platform:String(body.platform||"").slice(0,100),last_seen_at:new Date().toISOString()},{onConflict:"user_id,device_key"});
 if(saveError)return NextResponse.json({error:"Không lưu được thiết bị."},{status:500});
 return NextResponse.json({ok:true});
}