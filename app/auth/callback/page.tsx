"use client";

export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "../../../lib/supabase/client";

export default function AuthCallback() {
  const [message, setMessage] = useState("Đang xác thực tài khoản…");

  useEffect(() => {
    let active = true;

    async function finish() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setMessage("Thiếu cấu hình Supabase. Vui lòng thử lại sau.");
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const authError =
        params.get("error_description") ||
        params.get("error") ||
        hashParams.get("error_description") ||
        hashParams.get("error");

      if (authError) {
        if (active) setMessage(authError.replace(/\+/g, " "));
        return;
      }

      // Support both Supabase PKCE callbacks (?code=...) and implicit callbacks
      // (#access_token=...&refresh_token=...). Return only to a safe same-origin path.
      const code = params.get("code");
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          if (active) setMessage(error.message);
          return;
        }
      } else {
        const access_token = hashParams.get("access_token");
        const refresh_token = hashParams.get("refresh_token");
        if (access_token && refresh_token) {
          const { error } = await supabase.auth.setSession({ access_token, refresh_token });
          if (error) {
            if (active) setMessage(error.message);
            return;
          }
        }
      }

      // Wait briefly for Supabase URL detection/session persistence on mobile browsers.
      for (let attempt = 0; attempt < 20; attempt += 1) {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
          if (active) setMessage(error.message);
          return;
        }
        if (data.session) {
          const requestedNext = params.get("next") || "/portal/";
          const safeNext = requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/portal/";
          if (active) window.location.replace(safeNext);
          return;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 250));
      }

      if (active) {
        setMessage("Chưa nhận được phiên đăng nhập. Vui lòng quay lại đăng nhập và thử lại.");
      }
    }

    void finish();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", background: "#071510", color: "#eafff6", padding: 24, fontFamily: "Arial,sans-serif" }}>
      <div style={{ textAlign: "center", maxWidth: 420 }}>
        <div style={{ width: 42, height: 42, border: "3px solid #1c493b", borderTopColor: "#25d6a0", borderRadius: "50%", margin: "0 auto 18px", animation: "spin 1s linear infinite" }} />
        <p>{message}</p>
        <style>{"@keyframes spin{to{transform:rotate(360deg)}}"}</style>
        <a href="/portal/" style={{ color: "#5be0b4" }}>Quay lại đăng nhập</a>
      </div>
    </main>
  );
}
