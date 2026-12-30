import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ALLOWED_AMOUNTS = new Set([50000, 100000, 200000, 500000, 1000000]);

export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !publishableKey || !serviceRoleKey) {
    return NextResponse.json({ error: "Máy chủ chưa cấu hình đầy đủ Supabase." }, { status: 503 });
  }

  const authorization = request.headers.get("authorization") || "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) {
    return NextResponse.json({ error: "Phiên đăng nhập không hợp lệ." }, { status: 401 });
  }

  let body: { amountVnd?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Dữ liệu yêu cầu không hợp lệ." }, { status: 400 });
  }

  const amountVnd = Number(body.amountVnd);
  if (!Number.isSafeInteger(amountVnd) || !ALLOWED_AMOUNTS.has(amountVnd)) {
    return NextResponse.json({ error: "Mệnh giá nạp tiền không hợp lệ." }, { status: 400 });
  }

  const authClient = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await authClient.auth.getUser(token);
  if (userError || !userData.user) {
    return NextResponse.json({ error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." }, { status: 401 });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const transferCode = `SOL${randomBytes(6).toString("hex").toUpperCase()}`;
  const tokenAmount = amountVnd / 250;
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  const { data, error } = await admin
    .from("deposit_orders")
    .insert({
      user_id: userData.user.id,
      amount_vnd: amountVnd,
      token_amount: tokenAmount,
      transfer_code: transferCode,
      status: "pending",
      expires_at: expiresAt,
    })
    .select("id, amount_vnd, token_amount, transfer_code, status, expires_at")
    .single();

  if (error || !data) {
    console.error("Could not create wallet deposit order:", error?.message);
    return NextResponse.json({ error: "Chưa tạo được mã nạp tiền. Vui lòng thử lại." }, { status: 500 });
  }

  return NextResponse.json({
    orderId: data.id,
    amountVnd: data.amount_vnd,
    tokenAmount: data.token_amount,
    transferCode: data.transfer_code,
    expiresAt: data.expires_at,
  });
}
