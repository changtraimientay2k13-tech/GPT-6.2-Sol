import { NextResponse, type NextRequest } from "next/server";

// The iOS app bundle runs on capacitor://localhost and calls the API on Vercel.
// Allow only these app origins (plus optional CORS_ALLOWED_ORIGINS list).
const DEFAULT_ALLOWED_ORIGINS = [
  "capacitor://localhost",
  "ionic://localhost",
  "http://localhost",
  "https://localhost",
];

function getAllowedOrigins(): Set<string> {
  const extra = (process.env.CORS_ALLOWED_ORIGINS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
}

export function middleware(req: NextRequest) {
  if (!req.nextUrl.pathname.startsWith("/api/")) return NextResponse.next();

  const origin = req.headers.get("origin") || "";
  const allowedOrigin = origin && getAllowedOrigins().has(origin) ? origin : null;
  const corsHeaders: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Authorization,Content-Type,X-Request-Id",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (allowedOrigin) corsHeaders["Access-Control-Allow-Origin"] = allowedOrigin;

  if (req.method === "OPTIONS") {
    return new NextResponse(null, { status: 204, headers: corsHeaders });
  }

  const response = NextResponse.next();
  for (const [key, value] of Object.entries(corsHeaders)) response.headers.set(key, value);
  return response;
}

export const config = {
  matcher: "/api/:path*",
};
