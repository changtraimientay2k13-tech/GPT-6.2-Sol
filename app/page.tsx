"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "../lib/supabase/client";

export default function Home() {
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    let active = true;
    const go = async () => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        window.location.replace("/portal/");
        return;
      }
      const { data } = await supabase.auth.getSession();
      if (!active) return;
      window.location.replace(data.session ? "/video-studio/" : "/portal/");
    };
    void go();
    return () => { active = false; };
  }, []);
  return <main style={{minHeight:"100dvh",display:"grid",placeItems:"center",background:"#071510",color:"#d9fff1",fontFamily:"Arial,sans-serif"}}><p>{checking ? "Đang mở Video AI Studio…" : "Đang chuyển trang…"}</p></main>;
}
