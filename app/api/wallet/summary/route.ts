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

  const authClient = createClient(supabaseUrl, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: userError } = await authClient.auth.getUser(token);
  if (userError || !userData.user) return NextResponse.json({ error: "Phiên đăng nhập đã hết hạn." }, { status: 401 });

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const [walletResult, transactionsResult] = await Promise.all([
    admin.from("wallets").select("balance_vnd, token_balance").eq("user_id", userData.user.id).maybeSingle(),
    admin.from("wallet_transactions").select("id, amount_vnd, transaction_type, description, created_at").eq("user_id", userData.user.id).order("created_at", { ascending: false }).limit(30),
  ]);

  if (walletResult.error || transactionsResult.error) {
    console.error("Could not load wallet summary:", walletResult.error?.message, transactionsResult.error?.message);
    return NextResponse.json({ error: "Chưa tải được dữ liệu ví. Vui lòng thử lại." }, { status: 500 });
  }

  return NextResponse.json({
    balanceVnd: Number(walletResult.data?.balance_vnd ?? 0),
    tokenBalance: Number(walletResult.data?.token_balance ?? 0),
    transactions: (transactionsResult.data ?? []).map((row) => ({
      id: row.id,
      amountVnd: Number(row.amount_vnd),
      type: row.transaction_type,
      description: row.description,
      createdAt: row.created_at,
    })),
  });
}
