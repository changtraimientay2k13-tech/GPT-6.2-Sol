"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "../../../lib/supabase/client";

export default function AuthCallback() {
  const [message, setMessage] = useState("Đang xác thực tài khoản…");
  useEffect(() => {
    let active = true;
    async function finish() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) { setMessage("Thiếu cấu hình Supabase. Vui lòng thử lại sau."); return; }
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const rawNext = params.get("next") || "/video-studio/";
      const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/video-studio/";
      const authError = params.get("error_description") || params.get("error");
      if (authError) { setMessage(authError.replace(/\+/g, " ")); return; }
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) { if (active) setMessage(error.message); return; }
      }
      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) { if (active) setMessage(error?.message || "Không tìm thấy phiên đăng nhập. Vui lòng đăng nhập lại."); return; }
      window.location.replace(next);
    }
    void finish();
    return () => { active = false; };
  }, []);
  return <main style={{minHeight:"100dvh",display:"grid",placeItems:"center",background:"#071510",color:"#eafff6",padding:24,fontFamily:"Arial,sans-serif"}}>
    <div style={{textAlign:"center",maxWidth:420}}>
      <div style={{width:42,height:42,border:"3px solid #1c493b",borderTopColor:"#25d6a0",borderRadius:"50%",margin:"0 auto 18px",animation:"spin 1s linear infinite"}} />
      <p>{message}</p>
      <style>{"@keyframes spin{to{transform:rotate(360deg)}}"}</style>
      <a href="/portal/" style={{color:"#5be0b4"}}>Quay lại đăng nhập</a>
    </div>
  </main>;
}
