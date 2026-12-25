"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Wallet, KeyRound, Coins, History, Headset, Sun, Moon, Monitor, LogOut, Sparkles, ShieldCheck, Menu, X, Clapperboard, Settings } from "lucide-react";
import { getSupabaseBrowserClient } from "../../lib/supabase/client";
import type { Session } from "@supabase/supabase-js";

type Theme = "light" | "dark" | "system";
const money = (n:number) => new Intl.NumberFormat("vi-VN",{style:"currency",currency:"VND",maximumFractionDigits:0}).format(n);

export default function MemberPortal() {
  const [theme,setTheme]=useState<Theme>("system");
  const [dark,setDark]=useState(false);
  const [tab,setTab]=useState("studio");
  const [drawerOpen,setDrawerOpen]=useState(false);
  const [auth,setAuth]=useState<"login"|"register">("login");
  const [session,setSession]=useState<Session|null>(null);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [confirmPassword,setConfirmPassword]=useState("");
  const [key,setKey]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [resetMode,setResetMode]=useState(false);
  const supabase=getSupabaseBrowserClient();
  const logged=!!session?.user;
  const nav=[["studio","Video AI Studio",Clapperboard],["overview","Tổng quan tài khoản",Sparkles],["activate","Kích hoạt key",KeyRound],["wallet","Ví & nạp tiền",Wallet],["tokens","Mua token",Coins],["history","Lịch sử",History],["support","Liên hệ hỗ trợ",Headset],["settings","Cài đặt giao diện",Settings]] as const;
  const panel:CSSProperties={background:"var(--card)",border:"1px solid var(--line)",borderRadius:18,padding:20};
  const btn:CSSProperties={background:"var(--accent)",color:"white",border:0,borderRadius:11,padding:"12px 16px",fontWeight:700};

  useEffect(()=>{
    const saved=(localStorage.getItem("sol-portal-theme") as Theme)||"system";
    setTheme(saved);
    const media=window.matchMedia("(prefers-color-scheme: dark)");
    const apply=()=>setDark(saved==="dark"||(saved==="system"&&media.matches));
    apply();
    const listener=()=>{if((localStorage.getItem("sol-portal-theme")||"system")==="system")setDark(media.matches)};
    media.addEventListener("change",listener);
    return()=>media.removeEventListener("change",listener);
  },[]);
  useEffect(()=>{
    if(!supabase){setNotice("Chưa cấu hình Supabase trên Vercel. Vui lòng thêm biến môi trường rồi redeploy.");return;}
    let alive=true;
    supabase.auth.getSession().then(({data,error})=>{if(alive){if(error)setNotice(error.message);setSession(data.session)}});
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,nextSession)=>{setSession(nextSession);});
    return()=>{alive=false;subscription.unsubscribe();};
  },[supabase]);
  const chooseTheme=(v:Theme)=>{setTheme(v);localStorage.setItem("sol-portal-theme",v);setDark(v==="dark"||(v==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches));};
  const submitAuth=async()=>{
    if(!supabase){setNotice("Chưa cấu hình Supabase. Kiểm tra biến môi trường trên Vercel.");return;}
    if(!email.trim()||!password){setNotice("Vui lòng nhập email và mật khẩu.");return;}
    if(auth==="register"&&password!==confirmPassword){setNotice("Mật khẩu nhập lại không khớp.");return;}
    if(password.length<6){setNotice("Mật khẩu cần có ít nhất 6 ký tự.");return;}
    setBusy(true);setNotice("");
    try{
      if(auth==="register"){
        const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin+"/video-studio/"}});
        if(error)throw error;
        if(data.session)setNotice("Đăng ký thành công. Tài khoản đã đăng nhập.");
        else setNotice("Đã tạo tài khoản. Anh kiểm tra email để xác nhận rồi quay lại đăng nhập nhé.");
      }else{
        const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
        if(error)throw error;
        setNotice("Đăng nhập thành công.");window.location.replace("/video-studio/");
      }
    }catch(e){setNotice(e instanceof Error?e.message:"Có lỗi xảy ra, vui lòng thử lại.");}
    finally{setBusy(false);}
  };
  const googleLogin=async()=>{
    if(!supabase){setNotice("Chưa cấu hình Supabase trên Vercel.");return;}
    setBusy(true);
    const {error}=await supabase.auth.signInWithOAuth({provider:"google",options:{redirectTo:window.location.origin+"/video-studio/"}});
    if(error){setNotice(error.message);setBusy(false);}
  };
  const resetPassword=async()=>{
    if(!supabase){setNotice("Chưa cấu hình Supabase trên Vercel.");return;}
    if(!email.trim()){setNotice("Nhập email để nhận liên kết đặt lại mật khẩu.");return;}
    setBusy(true);
    const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin+"/portal"});
    setNotice(error?error.message:"Đã gửi email đặt lại mật khẩu nếu địa chỉ tồn tại trong hệ thống.");
    setBusy(false);
  };
  const logout=async()=>{if(supabase){const {error}=await supabase.auth.signOut();if(error)setNotice(error.message);else setNotice("Đã đăng xuất.");}};

  return <main className={dark?"sol-portal dark":"sol-portal"} style={{"--accent":"#10a37f"} as CSSProperties}>
    <style>{`
      .sol-portal{--bg:#f5f7f8;--card:#fff;--text:#17212b;--muted:#718096;--line:#e5eaf0;--soft:#edf7f4;background:var(--bg);color:var(--text);min-height:100dvh;height:100dvh;overflow-y:auto;font-family:Inter,Arial,sans-serif}
      .sol-portal.dark{--bg:#101817;--card:#182321;--text:#e8f0ed;--muted:#9aaba5;--line:#2b3a36;--soft:#203a33}
      .sol-wrap{max-width:1120px;margin:auto;padding:24px 22px 60px}.sol-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:28px}
      .sol-logo{display:flex;align-items:center;gap:11px;font-weight:800;font-size:19px}.sol-mark{width:40px;height:40px;border-radius:13px;background:#10a37f;color:white;display:grid;place-items:center}
      .sol-layout{display:block;min-width:0}.sol-side{position:fixed;z-index:80;left:0;top:0;bottom:0;width:min(310px,86vw);overflow-y:auto;background:var(--card);border-right:1px solid var(--line);padding:calc(18px + env(safe-area-inset-top)) 13px calc(18px + env(safe-area-inset-bottom));transform:translateX(-105%);transition:transform .22s ease;box-shadow:12px 0 40px #0002}.sol-side.open{transform:translateX(0)}.sol-backdrop{position:fixed;inset:0;background:#0008;z-index:70;border:0}.sol-menu{width:42px;height:42px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--text);display:grid;place-items:center}.sol-nav-head{display:flex;align-items:center;justify-content:space-between;margin:0 4px 18px;font-weight:800}.sol-nav-close{border:0;background:transparent;color:var(--text);padding:8px}
      .sol-nav{width:100%;display:flex;align-items:center;gap:11px;padding:12px;border:0;border-radius:10px;background:transparent;color:var(--text);text-align:left;font-weight:600;margin:2px 0}.sol-nav.active{background:var(--soft);color:#0d9474}
      .sol-cardgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.sol-stat{padding:18px;background:var(--card);border:1px solid var(--line);border-radius:16px}.sol-stat small{color:var(--muted)}.sol-stat strong{display:block;font-size:23px;margin:9px 0 3px}
      .sol-input{width:100%;padding:13px 14px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--text);outline:none;margin:8px 0 14px}.sol-input:focus{border-color:#10a37f}
      .sol-muted{color:var(--muted)}.sol-row{display:flex;align-items:center;justify-content:space-between;gap:12px}.sol-theme{display:flex;gap:5px;padding:4px;border:1px solid var(--line);border-radius:12px}.sol-theme button{border:0;background:transparent;color:var(--muted);padding:8px;border-radius:8px}.sol-theme button.selected{background:var(--soft);color:#0d9474}
      .sol-auth{max-width:440px;margin:5vh auto;padding:28px;background:var(--card);border:1px solid var(--line);border-radius:20px}.sol-action{border:1px solid var(--line);background:var(--card);color:var(--text);padding:11px 14px;border-radius:10px;font-weight:650}
      @media(max-width:760px){.sol-wrap{padding:14px 12px calc(30px + env(safe-area-inset-bottom))}.sol-cardgrid{grid-template-columns:1fr}.sol-head{align-items:center;flex-wrap:nowrap}.sol-head-right{width:auto;justify-content:flex-end}.sol-stat strong{font-size:21px}}
    `}</style>
    <div className="sol-wrap">
      <header className="sol-head"><div className="sol-row" style={{gap:10}}><button className="sol-menu" aria-label="Mở menu" onClick={()=>setDrawerOpen(true)}><Menu size={21}/></button><div className="sol-logo"><span className="sol-mark"><Sparkles size={22}/></span><span>GPT-6.2 Sol <small className="sol-muted" style={{fontWeight:500}}>Member</small></span></div></div>
        <div className="sol-row sol-head-right"><div className="sol-theme" aria-label="Chế độ giao diện">{([[ "light",Sun,"Sáng"],["dark",Moon,"Tối"],["system",Monitor,"Tự động"]] as const).map(([v,I,label])=><button key={v} className={theme===v?"selected":""} onClick={()=>chooseTheme(v)} title={label}><I size={17}/><span style={{fontSize:11,marginLeft:4}}>{label}</span></button>)}</div>{logged&&<button className="sol-action" onClick={logout}><LogOut size={15} style={{verticalAlign:"middle",marginRight:6}}/>Đăng xuất</button>}</div>
      </header>
      {!logged?<section className="sol-auth"><div style={{textAlign:"center",marginBottom:22}}><div className="sol-mark" style={{margin:"0 auto 12px"}}><ShieldCheck/></div><h1 style={{fontSize:25,margin:"0 0 7px"}}>{resetMode?"Đặt lại mật khẩu":auth==="login"?"Chào mừng trở lại":"Tạo tài khoản Sol"}</h1><p className="sol-muted" style={{margin:0,fontSize:13}}>Đăng nhập để tiếp tục vào Video AI Studio và quản lý tài khoản của bạn</p></div>
        {!resetMode&&<div className="sol-row" style={{background:"var(--bg)",padding:4,borderRadius:11,marginBottom:18}}><button className="sol-action" style={{flex:1,background:auth==="login"?"var(--card)":"transparent"}} onClick={()=>{setAuth("login");setNotice("");}}>Đăng nhập</button><button className="sol-action" style={{flex:1,background:auth==="register"?"var(--card)":"transparent"}} onClick={()=>{setAuth("register");setNotice("");}}>Đăng ký</button></div>}
        <label>Email</label><input className="sol-input" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/>
        {!resetMode&&<><label>Mật khẩu</label><input className="sol-input" type="password" autoComplete={auth==="register"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Nhập mật khẩu"/>{auth==="register"&&<><label>Nhập lại mật khẩu</label><input className="sol-input" type="password" autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Nhập lại mật khẩu"/></>}</>}
        <button style={{...btn,width:"100%",opacity:busy?0.65:1}} disabled={busy} onClick={resetMode?resetPassword:submitAuth}>{busy?"Đang xử lý…":resetMode?"Gửi liên kết đặt lại mật khẩu":auth==="login"?"Đăng nhập":"Tạo tài khoản"}</button>
        {!resetMode&&<button className="sol-action" style={{width:"100%",marginTop:10}} disabled={busy} onClick={googleLogin}>Tiếp tục với Google</button>}
        <div className="sol-row" style={{marginTop:14}}>{resetMode?<button style={{border:0,background:"none",color:"#0d9474"}} onClick={()=>{setResetMode(false);setNotice("");}}>Quay lại đăng nhập</button>:<button style={{border:0,background:"none",color:"#0d9474"}} onClick={()=>{setResetMode(true);setNotice("");}}>Quên mật khẩu?</button>}<span className="sol-muted" style={{fontSize:11}}>Kết nối bảo mật</span></div>
        {notice&&<p className="sol-muted" style={{fontSize:12,marginBottom:0,overflowWrap:"anywhere"}}>{notice}</p>}
      </section>:
      <div className="sol-layout">{drawerOpen&&<button className="sol-backdrop" aria-label="Đóng menu" onClick={()=>setDrawerOpen(false)}/>}<aside className={"sol-side "+(drawerOpen?"open":"")}><div className="sol-nav-head"><span>GPT-6.2 Sol</span><button className="sol-nav-close" aria-label="Đóng menu" onClick={()=>setDrawerOpen(false)}><X size={19}/></button></div>{nav.map(([id,label,I])=><button key={id} className={"sol-nav "+(tab===id?"active":"")} onClick={()=>{setTab(id);setDrawerOpen(false);}}><I size={18}/>{label}</button>)}{logged&&<button className="sol-nav" onClick={logout}><LogOut size={18}/>Đăng xuất</button>}</aside>
      <section style={{minWidth:0}}><div className="sol-row" style={{marginBottom:18}}><div><h1 style={{fontSize:25,margin:"0 0 5px"}}>{nav.find(n=>n[0]===tab)?.[1]}</h1><p className="sol-muted" style={{margin:0,fontSize:13}}>{session?.user.email}</p></div></div>
      {tab==="studio"&&<section style={{...panel,minHeight:260,display:"grid",placeContent:"center",textAlign:"center",gap:12}}><div style={{display:"grid",placeItems:"center",margin:"0 auto",width:54,height:54,borderRadius:16,background:"#123d33",color:"#70d7b7"}}><Clapperboard size={27}/></div><h2 style={{margin:0}}>Video AI Studio</h2><p className="sol-muted" style={{margin:0}}>Mở không gian tạo video riêng, không nhúng vào giao diện chat GPT.</p><a href="/video-studio/" style={{...btn,textDecoration:"none",display:"inline-flex",alignItems:"center",justifyContent:"center",gap:8}}> <Clapperboard size={17}/> Mở Video AI Studio</a></section>}
      {tab==="settings"&&<div style={panel}><h3 style={{marginTop:0}}>Cài đặt giao diện</h3><p className="sol-muted">Chọn chế độ hiển thị cho ứng dụng.</p><div className="sol-theme">{([[ "light",Sun,"Sáng"],["dark",Moon,"Tối"],["system",Monitor,"Tự động"]] as const).map(([v,I,label])=><button key={v} className={theme===v?"selected":""} onClick={()=>chooseTheme(v)}><I size={17}/><span style={{fontSize:12,marginLeft:5}}>{label}</span></button>)}</div></div>}
      {tab==="overview"&&<><div className="sol-cardgrid"><div className="sol-stat"><Wallet color="#10a37f"/><small>Số dư ví</small><strong>0 ₫</strong><small>VNĐ khả dụng</small></div><div className="sol-stat"><Coins color="#d69e28"/><small>Token còn lại</small><strong>0</strong><small>Chưa có giao dịch</small></div><div className="sol-stat"><KeyRound color="#4788d8"/><small>Key kích hoạt</small><strong>0</strong><small>0 đang hoạt động</small></div></div><div style={{...panel,marginTop:16}}><h3 style={{marginTop:0}}>Bắt đầu sử dụng</h3><p className="sol-muted">Kích hoạt key hoặc nạp số dư để sử dụng các dịch vụ AI.</p><div className="sol-row" style={{justifyContent:"flex-start",flexWrap:"wrap"}}><button style={btn} onClick={()=>setTab("activate")}>Kích hoạt key</button><button className="sol-action" onClick={()=>setTab("wallet")}>Nạp tiền</button></div></div></>}
      {tab==="activate"&&<div style={panel}><h3 style={{marginTop:0}}>Kích hoạt key</h3><p className="sol-muted">Nhập key riêng được cấp sau khi mua để liên kết với tài khoản.</p><input className="sol-input" value={key} onChange={e=>setKey(e.target.value)} placeholder="SOL-XXXX-XXXX-XXXX"/><button style={btn} onClick={()=>setNotice("Phần xác thực key sẽ được nối với cơ sở dữ liệu ở bước tiếp theo.")}>Xác nhận kích hoạt</button></div>}
      {tab==="wallet"&&<div style={panel}><h3 style={{marginTop:0}}>Ví của tôi</h3><div style={{fontSize:30,fontWeight:800,margin:"10px 0"}}>{money(0)}</div><p className="sol-muted">Ví sẽ hiển thị số dư thật sau khi hoàn tất cấu hình cơ sở dữ liệu và thanh toán.</p></div>}
      {tab==="tokens"&&<div style={panel}><h3 style={{marginTop:0}}>Gói token</h3><p className="sol-muted">Giá và định mức sẽ do quản trị viên cấu hình ở bước tiếp theo.</p></div>}
      {tab==="history"&&<div style={panel}><h3 style={{marginTop:0}}>Lịch sử giao dịch</h3><p className="sol-muted">Chưa có giao dịch nào.</p></div>}
      {tab==="support"&&<div style={panel}><h3 style={{marginTop:0}}>Liên hệ hỗ trợ</h3><p className="sol-muted">Kênh hỗ trợ sẽ được cấu hình sau.</p></div>}
      {notice&&<p className="sol-muted" style={{fontSize:12,marginTop:14}}>{notice}</p>}
      <p className="sol-muted" style={{fontSize:11,marginTop:20}}>© GPT-6.2 Sol · Quản lý tài khoản và dịch vụ AI.</p>
      </section></div>}
    </div>
  </main>;
}
