import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type SePayPayload = {
  id?: unknown;
  gateway?: unknown;
  accountNumber?: unknown;
  content?: unknown;
  transferType?: unknown;
  transferAmount?: unknown;
  transactionDate?: unknown;
  referenceCode?: unknown;
};

function jsonError(message: string, status: number) {
  return NextResponse.json({ success: false, message }, { status });
}

export async function POST(request: NextRequest) {
  const secret = process.env.SEPAY_WEBHOOK_SECRET;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const expectedAccount = process.env.SEPAY_BANK_ACCOUNT_NUMBER;

  if (!secret || !supabaseUrl || !serviceRoleKey || !expectedAccount) {
    return jsonError("Webhook chưa được cấu hình đầy đủ trên máy chủ.", 503);
  }

  const signature = request.headers.get("x-sepay-signature") || "";
  const timestamp = request.headers.get("x-sepay-timestamp") || "";
  if (!/^\d{10}$/.test(timestamp) || !/^sha256=[a-f0-9]{64}$/i.test(signature)) {
    return jsonError("Thiếu thông tin xác thực webhook.", 401);
  }

  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds) || Math.abs(Date.now() / 1000 - timestampSeconds) > 300) {
    return jsonError("Webhook đã quá thời hạn xác thực.", 401);
  }

  const rawBody = await request.text();
  if (rawBody.length > 65536) return jsonError("Payload quá lớn.", 413);

  const expectedSignature = `sha256=${createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex")}`;
  const received = Buffer.from(signature.toLowerCase(), "utf8");
  const expected = Buffer.from(expectedSignature, "utf8");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return jsonError("Chữ ký webhook không hợp lệ.", 401);
  }

  let payload: SePayPayload;
  try {
    payload = JSON.parse(rawBody) as SePayPayload;
  } catch {
    return jsonError("JSON webhook không hợp lệ.", 400);
  }

  const transactionId = Number(payload.id);
  const amount = Number(payload.transferAmount);
  const accountNumber = String(payload.accountNumber ?? "").trim();
  const transferType = String(payload.transferType ?? "").toLowerCase();
  const content = String(payload.content ?? "");

  if (!Number.isSafeInteger(transactionId) || transactionId <= 0 ||
      !Number.isSafeInteger(amount) || amount <= 0 ||
      !accountNumber) {
    return jsonError("Thiếu dữ liệu giao dịch bắt buộc.", 400);
  }

  if (transferType !== "in" || accountNumber !== expectedAccount.trim()) {
    return NextResponse.json({ success: true, ignored: true });
  }

  // Keep every incoming transfer for admin reconciliation. Only a single valid
  // order code can be matched automatically; missing/incorrect memos stay unmatched.
  const matches = content.toUpperCase().match(/\bSOL[A-F0-9]{12}\b/g) || [];
  const uniqueCodes = [...new Set(matches)];
  const transferCode = uniqueCodes.length === 1 ? uniqueCodes[0] : null;

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.rpc("process_sepay_deposit", {
    p_sepay_transaction_id: transactionId,
    p_transfer_code: transferCode,
    p_amount_vnd: amount,
    p_account_number: accountNumber,
    p_transfer_type: transferType,
    p_payload: payload,
  });

  if (error) {
    console.error("SePay deposit processing failed:", error.message);
    return jsonError("Chưa xử lý được giao dịch. SePay có thể gửi lại webhook.", 500);
  }

  return NextResponse.json({ success: true, result: data });
}
