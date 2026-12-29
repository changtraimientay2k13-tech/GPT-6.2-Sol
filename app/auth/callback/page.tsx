"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "../../../lib/supabase/client";

function getSafeNextPath(search: string): string {
  const params = new URLSearchParams(search);
  const requestedNext = params.get("next") || "/portal/";
  return requestedNext.startsWith("/") && !requestedNext.startsWith("//")
    ? requestedNext
    : "/portal/";
}

export default function AuthCallback() {
  const [message, setMessage] = useState("Đang xác thực tài khoản…");
  const [fallbackHref, setFallbackHref] = useState("/portal/");

  useEffect(() => {
    let active = true;

    async function finish() {
      const safeNext = getSafeNextPath(window.location.search);
      if (active) setFallbackHref(safeNext);

      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        if (active) setMessage("Thiếu cấu hình Supabase. Vui lòng thử lại sau.");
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

      // Support both Supabase PKCE callbacks (?code=...) and implicit callbacks.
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

      // Remove one-time OAuth material from the visible URL after processing it.
      if (window.location.search || window.location.hash) {
        window.history.replaceState({}, "", window.location.pathname);
      }

      for (let attempt = 0; attempt < 20; attempt += 1) {
        const { data, error } = await supabase.auth.getSession();
        if (error) {
          if (active) setMessage(error.message);
          return;
        }
        if (data.session) {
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
    <main className="auth-callback-shell">
      <div className="auth-callback-card">
        <div className="auth-callback-spinner" aria-hidden="true" />
        <p>{message}</p>
        <a href={fallbackHref}>Quay lại đăng nhập</a>
      </div>
    </main>
  );
}
