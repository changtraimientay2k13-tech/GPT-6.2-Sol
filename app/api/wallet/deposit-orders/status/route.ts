import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !publishableKey || !serviceRoleKey) {
    return NextResponse.json({ error: "Máy chủ chưa cấu hình đầy đủ Supabase." }, { status: 503 });
  }

  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return NextResponse.json({ error: "Phiên đăng nhập không hợp lệ." }, { status: 401 });
  const orderId = request.nextUrl.searchParams.get("orderId");
  if (!orderId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
    return NextResponse.json({ error: "Mã đơn nạp không hợp lệ." }, { status: 400 });
  }

  const authClient = createClient(supabaseUrl, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: userError } = await authClient.auth.getUser(token);
  if (userError || !userData.user) return NextResponse.json({ error: "Phiên đăng nhập đã hết hạn." }, { status: 401 });

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.from("deposit_orders")
    .select("id, amount_vnd, token_amount, transfer_code, status, expires_at, paid_at")
    .eq("id", orderId).eq("user_id", userData.user.id).maybeSingle();

  if (error) {
    console.error("Could not check deposit order:", error.message);
    return NextResponse.json({ error: "Chưa kiểm tra được đơn nạp. Vui lòng thử lại." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: "Không tìm thấy đơn nạp này." }, { status: 404 });

  return NextResponse.json({
    orderId: data.id,
    amountVnd: Number(data.amount_vnd),
    tokenAmount: Number(data.token_amount),
    transferCode: data.transfer_code,
    status: data.status === "pending" && new Date(data.expires_at).getTime() <= Date.now() ? "expired" : data.status,
    expiresAt: data.expires_at,
    paidAt: data.paid_at,
  });
}
