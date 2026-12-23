import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export async function POST(request: NextRequest) {
  const apiKey = process.env.A6API_API_KEY;
  const baseUrl = (process.env.A6API_BASE_URL || "https://api-a6api.asia/v1").replace(/\/+$/, "");
  const model = process.env.A6API_MODEL || "gpt-6.2-sol";

  if (!apiKey) {
    return NextResponse.json(
      { error: "Chưa cấu hình A6API_API_KEY trên máy chủ." },
      { status: 500 }
    );
  }

  let body: { messages?: ChatMessage[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return NextResponse.json({ error: "Chưa có nội dung hội thoại." }, { status: 400 });
  }

  const messages = body.messages
    .filter((m) =>
      m &&
      ["user", "assistant", "system"].includes(m.role) &&
      typeof m.content === "string"
    )
    .slice(-40);

  if (!messages.length) {
    return NextResponse.json({ error: "Không tìm thấy tin nhắn hợp lệ." }, { status: 400 });
  }

  try {
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.7,
      }),
      cache: "no-store",
    });

    const data = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      const message =
        data?.error?.message ||
        data?.message ||
        `A6API trả về lỗi HTTP ${upstream.status}.`;
      return NextResponse.json({ error: message }, { status: upstream.status });
    }

    const reply = data?.choices?.[0]?.message?.content;
    if (typeof reply !== "string") {
      return NextResponse.json(
        { error: "API phản hồi nhưng không tìm thấy nội dung choices[0].message.content." },
        { status: 502 }
      );
    }

    return NextResponse.json({ reply, model: data?.model || model });
  } catch {
    return NextResponse.json(
      { error: "Không kết nối được A6API. Hãy kiểm tra mạng và API address." },
      { status: 502 }
    );
  }
}
