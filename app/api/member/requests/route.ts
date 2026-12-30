import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !publishableKey || !serviceRoleKey) {
    return NextResponse.json({ error: "Máy chủ chưa cấu hình đầy đủ Supabase." }, { status: 503 });
  }
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return NextResponse.json({ error: "Phiên đăng nhập không hợp lệ." }, { status: 401 });

  let body: { category?: unknown; subject?: unknown; message?: unknown };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 }); }

  const category = body.category;
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (category !== "support" && category !== "bug_report") {
    return NextResponse.json({ error: "Loại yêu cầu không hợp lệ." }, { status: 400 });
  }
  if (subject.length < 3 || subject.length > 160 || message.length < 10 || message.length > 5000) {
    return NextResponse.json({ error: "Tiêu đề cần 3–160 ký tự và nội dung cần 10–5.000 ký tự." }, { status: 400 });
  }

  const auth = createClient(url, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return NextResponse.json({ error: "Phiên đăng nhập đã hết hạn." }, { status: 401 });

  const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: row, error: insertError } = await admin.from("support_requests").insert({
    user_id: data.user.id, category, subject, message,
  }).select("id, category, subject, status, created_at").single();
  if (insertError || !row) {
    console.error("Could not save member support request:", insertError?.message);
    return NextResponse.json({ error: "Chưa lưu được yêu cầu. Vui lòng thử lại sau." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, request: row });
}
