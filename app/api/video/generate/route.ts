import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "../../../../lib/supabase/verify-user";
export const runtime="nodejs";
export const maxDuration=300;
function pricing():Record<string,number>{try{return JSON.parse(process.env.A6API_VIDEO_PRICING_JSON||"{}");}catch{return {};}}
export async function POST(req:NextRequest){
 const user = await getAuthenticatedUser(req);
 if (!user) return NextResponse.json({error:"Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại."},{status:401});
 const key=process.env.A6API_API_KEY,base=(process.env.A6API_BASE_URL||"https://api-a6api.asia/v1").replace(/\/+$/,"");
 if(!key)return NextResponse.json({error:"Máy chủ chưa cấu hình A6API_API_KEY."},{status:503});
 const f=await req.formData(),model=String(f.get("model")||""),prompt=String(f.get("prompt")||"").trim(),seconds=Number(f.get("seconds")||5),size=String(f.get("size")||"1280x720"),image=f.get("image");
 const p=pricing();
 if(!model||!prompt)return NextResponse.json({error:"Vui lòng chọn model và nhập mô tả."},{status:400});
 if(!Number.isFinite(p[model])||p[model]<=0)return NextResponse.json({error:"Model chưa có giá được xác minh trong cấu hình máy chủ. Đã chặn tạo để tránh trừ tiền ngoài dự kiến."},{status:409});
 if(!Number.isInteger(seconds)||seconds<1||seconds>60)return NextResponse.json({error:"Thời lượng không hợp lệ."},{status:400});
 const body=new FormData();body.set("model",model);body.set("prompt",prompt);body.set("seconds",String(seconds));body.set("size",size);
 if(image instanceof File)body.set("input_reference",image,image.name);
 try{
  const r=await fetch(base+"/videos",{method:"POST",headers:{Authorization:"Bearer "+key},body,cache:"no-store",signal:AbortSignal.timeout(240000)});
  const data=await r.json().catch(()=>({}));
  if(!r.ok)return NextResponse.json({error:data?.error?.message||data?.message||"A6API trả về HTTP "+r.status},{status:r.status});
  return NextResponse.json(data,{status:202});
 }catch(e){const timeout=e instanceof Error&&e.name==="TimeoutError";return NextResponse.json({error:timeout?"Quá thời gian chờ. Kiểm tra tác vụ trên A6API trước khi gửi lại để tránh tạo trùng.":"Không kết nối được A6API."},{status:timeout?504:502});}
}