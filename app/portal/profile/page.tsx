"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "../../../lib/supabase/client";
import { ArrowLeft, Camera, CheckCircle2, Loader2, LockKeyhole, Save, UserRound } from "lucide-react";

export default function MemberProfilePage() {
  const router = useRouter();
  const [setup, setSetup] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingStage, setSavingStage] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setSetup(new URLSearchParams(window.location.search).get("setup") === "1");
    let active = true;
    async function load() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setError("Chưa cấu hình Supabase. Vui lòng kiểm tra biến môi trường.");
        setLoading(false);
        return;
      }
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session) {
        window.location.replace("/portal/");
        return;
      }
      const user = sessionData.session.user;
      // Keep the authenticated identity available even if the profile query fails
      // (for example, when the avatar migration has not been applied yet).
      setUserId(user.id);
      setEmail(user.email || "");
      setDisplayName(String(user.user_metadata?.display_name || user.user_metadata?.full_name || ""));
      setAvatarUrl(String(user.user_metadata?.avatar_url || user.user_metadata?.picture || ""));
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("display_name, avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      if (!active) return;
      if (profileError) {
        setError("Không tải được hồ sơ. Có thể cơ sở dữ liệu chưa cập nhật migration hồ sơ thành viên.");
      } else {
        setDisplayName(profile?.display_name || String(user.user_metadata?.display_name || ""));
        setAvatarUrl(profile?.avatar_url || String(user.user_metadata?.avatar_url || user.user_metadata?.picture || ""));
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!avatarFile) { setAvatarPreview(""); return; }
    const url = URL.createObjectURL(avatarFile);
    setAvatarPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  async function saveProfile() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) { setError("Chưa kết nối được Supabase. Vui lòng tải lại trang."); return; }
    if (!userId) { setError("Không tìm thấy phiên đăng nhập. Vui lòng đăng nhập lại rồi thử lưu hồ sơ."); return; }
    const name = displayName.trim();
    if (!name) { setError("Vui lòng nhập tên hiển thị."); return; }
    if (setup && !avatarFile && !avatarUrl) { setError("Vui lòng chọn ảnh đại diện riêng."); return; }

    const withTimeout = async <T,>(task: PromiseLike<T>, label: string): Promise<T> => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        return await Promise.race([
          task,
          new Promise<T>((_, reject) => {
            timer = setTimeout(() => reject(new Error(label + " quá thời gian chờ. Anh kiểm tra kết nối mạng rồi thử lại.")), 20000);
          }),
        ]);
      } finally {
        if (timer) clearTimeout(timer);
      }
    };

    setSaving(true); setSavingStage(avatarFile ? "Đang tải ảnh..." : "Đang lưu thông tin..."); setError(""); setNotice("");
    try {
      let nextAvatarUrl = avatarUrl;
      if (avatarFile) {
        if (!avatarFile.type.startsWith("image/")) throw new Error("Tệp tải lên phải là hình ảnh.");
        if (avatarFile.size > 5 * 1024 * 1024) throw new Error("Ảnh đại diện không được vượt quá 5MB.");
        const ext = (avatarFile.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
        const path = userId + "/" + Date.now() + "." + ext;
        const { error: uploadError } = await withTimeout(
          supabase.storage.from("avatars").upload(path, avatarFile, { upsert: true, contentType: avatarFile.type }),
          "Tải ảnh lên Storage"
        );
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from("avatars").getPublicUrl(path);
        nextAvatarUrl = data.publicUrl;
      }

      setSavingStage("Đang lưu hồ sơ...");
      const { error: updateError } = await withTimeout(
        supabase.from("profiles").update({
          display_name: name,
          avatar_url: nextAvatarUrl,
          updated_at: new Date().toISOString(),
        }).eq("id", userId),
        "Lưu thông tin hồ sơ"
      );
      if (updateError) throw updateError;

      setSavingStage("Đang cập nhật tài khoản...");
      const { error: metadataError } = await withTimeout(
        supabase.auth.updateUser({ data: { display_name: name, avatar_url: nextAvatarUrl } }),
        "Cập nhật thông tin tài khoản"
      );
      if (metadataError) throw metadataError;

      setAvatarUrl(nextAvatarUrl);
      setAvatarFile(null);
      setNotice("Đã lưu hồ sơ thành công.");
      if (setup) window.location.replace("/video-studio/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể lưu hồ sơ. Vui lòng thử lại.");
    } finally {
      setSaving(false);
      setSavingStage("");
    }
  }

  async function changePassword() {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    if (password.length < 8) { setError("Mật khẩu mới cần có ít nhất 8 ký tự."); return; }
    if (password !== confirmPassword) { setError("Mật khẩu nhập lại không khớp."); return; }
    setPasswordBusy(true); setError(""); setNotice("");
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) setError(updateError.message);
    else { setPassword(""); setConfirmPassword(""); setNotice("Đã đổi mật khẩu thành công."); }
    setPasswordBusy(false);
  }

  if (loading) return <main style={shell}><div style={card}><Loader2 className="spin" size={24}/> Đang tải hồ sơ...</div></main>;

  return (
    <main style={shell}>
      <section style={card}>
        <button type="button" onClick={() => router.push(setup ? "/portal/" : "/video-studio/")} style={back}><ArrowLeft size={17}/> {setup ? "Quay lại" : "Trở về Video AI Studio"}</button>
        <div style={brand}><span style={mark}><UserRound size={25}/></span><div><strong>Hồ sơ thành viên</strong><small>GPT-6.2 Sol</small></div></div>
        {setup && <div style={noticeBox}><CheckCircle2 size={18}/> Hoàn tất hai bước hồ sơ riêng biệt để bắt đầu sử dụng ứng dụng.</div>}
        <label style={label}>Bước 1 · Tên hiển thị</label>
        <input style={input} value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Nhập tên hiển thị của bạn" maxLength={60}/>
        <label style={label}>Email tài khoản</label>
        <input style={{...input, opacity:.7}} value={email} readOnly/>
        <label style={label}>Bước 2 · Ảnh đại diện</label>
        <div style={avatarRow}>
          <div style={avatar}>{avatarPreview || avatarUrl ? <img src={avatarPreview || avatarUrl} alt="Ảnh đại diện" style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}}/> : <UserRound size={35}/>}</div>
          <label style={upload}><Camera size={17}/> {avatarFile ? "Đã chọn ảnh" : "Chọn ảnh đại diện"}<input type="file" accept="image/*" onChange={e => setAvatarFile(e.target.files?.[0] || null)} style={{display:"none"}}/></label>
        </div>
        <button type="button" disabled={saving} onClick={saveProfile} style={primary}>{saving ? <Loader2 className="spin" size={17}/> : <Save size={17}/>} {saving ? (savingStage || "Đang lưu...") : setup ? "Lưu hồ sơ và tiếp tục" : "Lưu thay đổi hồ sơ"}</button>
        {!setup && <div id="password" style={passwordBox}>
          <h2 style={sectionTitle}><LockKeyhole size={18}/> Đổi mật khẩu</h2>
          <label style={label}>Mật khẩu mới</label>
          <input style={input} type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Tối thiểu 8 ký tự"/>
          <label style={label}>Nhập lại mật khẩu mới</label>
          <input style={input} type="password" autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Nhập lại mật khẩu mới"/>
          <button type="button" disabled={passwordBusy} onClick={changePassword} style={secondary}>{passwordBusy ? "Đang cập nhật..." : "Cập nhật mật khẩu"}</button>
        </div>}
        {error && <p style={errorText}>{error}</p>}
        {notice && <p style={successText}>{notice}</p>}
      </section>
      <style>{".spin{animation:solspin 1s linear infinite}@keyframes solspin{to{transform:rotate(360deg)}}"}</style>
    </main>
  );
}

const shell: CSSProperties = { minHeight:"100dvh", background:"#091318", color:"#f2fbff", display:"grid", placeItems:"center", padding:"24px 16px", fontFamily:"Arial,sans-serif" };
const card: CSSProperties = { width:"min(100%,520px)", background:"linear-gradient(145deg,#0D1F33,#091827)", border:"1px solid rgba(20,241,229,.45)", borderRadius:22, padding:24, boxShadow:"0 12px 40px #0005" };
const back: CSSProperties = { display:"inline-flex",alignItems:"center",gap:8,background:"transparent",border:0,color:"#b8dbe5",padding:"4px 0 18px",cursor:"pointer" };
const brand: CSSProperties = { display:"flex",alignItems:"center",gap:13,marginBottom:22 };
const mark: CSSProperties = { width:48,height:48,borderRadius:15,display:"grid",placeItems:"center",background:"linear-gradient(135deg,#1BF2F2,#22C3D6)",color:"#041820" };
const label: CSSProperties = { display:"block",fontSize:13,fontWeight:700,margin:"17px 0 7px",color:"#dffaff" };
const input: CSSProperties = { width:"100%",padding:"13px 14px",borderRadius:11,border:"1px solid rgba(20,241,229,.32)",background:"#091318",color:"#f2fbff",outline:"none",boxSizing:"border-box" };
const avatarRow: CSSProperties = { display:"flex",alignItems:"center",gap:15,margin:"10px 0 20px" };
const avatar: CSSProperties = { width:76,height:76,borderRadius:"50%",overflow:"hidden",display:"grid",placeItems:"center",background:"#123452",color:"#14F1E5",border:"1px solid rgba(20,241,229,.4)" };
const upload: CSSProperties = { display:"inline-flex",alignItems:"center",gap:8,padding:"11px 14px",borderRadius:10,border:"1px solid rgba(20,241,229,.35)",color:"#dffaff",cursor:"pointer" };
const primary: CSSProperties = { width:"100%",display:"flex",justifyContent:"center",alignItems:"center",gap:9,padding:14,border:0,borderRadius:12,background:"linear-gradient(100deg,#1BF2F2,#22C3D6)",color:"#041820",fontWeight:800,cursor:"pointer" };
const secondary: CSSProperties = { padding:"12px 15px",border:0,borderRadius:10,background:"#123452",color:"#eafaff",fontWeight:700 };
const noticeBox: CSSProperties = { display:"flex",gap:9,alignItems:"center",padding:12,borderRadius:11,background:"#103b42",color:"#bdfaff",fontSize:13,marginBottom:12 };
const passwordBox: CSSProperties = { borderTop:"1px solid rgba(20,241,229,.2)",marginTop:24,paddingTop:18 };
const sectionTitle: CSSProperties = { display:"flex",alignItems:"center",gap:8,fontSize:17,margin:"0 0 8px" };
const errorText: CSSProperties = { color:"#ff9a9a",fontSize:13,overflowWrap:"anywhere" };
const successText: CSSProperties = { color:"#78e9bf",fontSize:13 };
