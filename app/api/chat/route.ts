import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string | ContentPart[];
};

function isValidContent(content: unknown): content is string | ContentPart[] {
  if (typeof content === "string") return true;
  if (!Array.isArray(content)) return false;
  return content.every((part) => {
    if (!part || typeof part !== "object") return false;
    const p = part as Record<string, unknown>;
    if (p.type === "text" && typeof p.text === "string") return true;
    if (
      p.type === "image_url" &&
      p.image_url &&
      typeof (p.image_url as Record<string, unknown>).url === "string"
    ) {
      return true;
    }
    return false;
  });
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.A6API_API_KEY;
  const baseUrl = (
    process.env.A6API_BASE_URL || "https://api-a6api.asia/v1"
  ).replace(/\/+$/, "");
  const model = process.env.A6API_MODEL || "gpt-6.2-sol";

  if (!apiKey) {
    return NextResponse.json(
      { error: "Chưa cấu hình A6API_API_KEY trên máy chủ." },
      { status: 500 }
    );
  }

  let body: { messages?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu gửi lên không hợp lệ." },
      { status: 400 }
    );
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return NextResponse.json(
      { error: "Chưa có nội dung hội thoại." },
      { status: 400 }
    );
  }

  const messages: ChatMessage[] = body.messages
    .filter(
      (message): message is ChatMessage =>
        Boolean(message) &&
        typeof message === "object" &&
        ["user", "assistant", "system"].includes(
          (message as ChatMessage).role
        ) &&
        isValidContent((message as ChatMessage).content)
    )
    .slice(-10);

  if (messages.length === 0) {
    return NextResponse.json(
      { error: "Không tìm thấy tin nhắn hợp lệ." },
      { status: 400 }
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55000);

  try {
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0.7,
        max_tokens: 1500,
        stream: true,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!upstream.ok) {
      const errorData = await upstream.json().catch(() => ({}));
      return NextResponse.json(
        {
          error:
            errorData?.error?.message ||
            errorData?.message ||
            `A6API trả về lỗi HTTP ${upstream.status}.`,
        },
        { status: upstream.status }
      );
    }

    if (!upstream.body) {
      return NextResponse.json(
        { error: "API không trả về luồng dữ liệu." },
        { status: 502 }
      );
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        error: isTimeout
          ? "A6API phản hồi quá lâu (timeout)."
          : "Không kết nối được A6API. Hãy kiểm tra mạng và API address.",
      },
      { status: isTimeout ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
