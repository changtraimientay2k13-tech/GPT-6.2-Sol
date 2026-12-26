"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Wallet, KeyRound, Coins, History, Headset, Sun, Moon, Monitor, LogOut, Sparkles, ShieldCheck, Menu, X, Clapperboard, Settings, UserRound } from "lucide-react";
import { getSupabaseBrowserClient } from "../../lib/supabase/client";
import type { Session } from "@supabase/supabase-js";

type Theme = "light" | "dark" | "system";
const money = (n:number) => new Intl.NumberFormat("vi-VN",{style:"currency",currency:"VND",maximumFractionDigits:0}).format(n);

export default function MemberPortal() {
  const [theme,setTheme]=useState<Theme>("system");
  const [dark,setDark]=useState(false);
  const [tab,setTab]=useState("studio");
  const [drawerOpen,setDrawerOpen]=useState(false);
  const [showAuthForm,setShowAuthForm]=useState(true);
  const [auth,setAuth]=useState<"login"|"register">("login");
  const [session,setSession]=useState<Session|null>(null);
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [confirmPassword,setConfirmPassword]=useState("");
  const [key,setKey]=useState("");
  const [depositAmount,setDepositAmount]=useState(50000);
  const [qrAvailable,setQrAvailable]=useState(true);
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
    const requestedTab=new URLSearchParams(window.location.search).get("tab");
    if(requestedTab && ["studio","overview","activate","wallet","tokens","history","support","settings"].includes(requestedTab)) setTab(requestedTab);
  },[]);
  useEffect(()=>{
    if(!supabase){setNotice("Chưa cấu hình Supabase trên Vercel. Vui lòng thêm biến môi trường rồi redeploy.");return;}
    let alive=true;
    supabase.auth.getSession().then(({data,error})=>{if(alive){if(error)setNotice(error.message);setSession(data.session);}});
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
        const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:window.location.origin+"/auth/callback?next="+encodeURIComponent(window.location.pathname+window.location.search||"/portal/")}});
        if(error)throw error;
        if(data.session)setNotice("Đăng ký thành công. Tài khoản đã đăng nhập.");
        else setNotice("Đã tạo tài khoản. Anh kiểm tra email để xác nhận rồi quay lại đăng nhập nhé.");
      }else{
        const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
        if(error)throw error;
        setNotice("Đăng nhập thành công.");
      }
    }catch(e){setNotice(e instanceof Error?e.message:"Có lỗi xảy ra, vui lòng thử lại.");}
    finally{setBusy(false);}
  };
  const googleLogin=async()=>{
    if(!supabase){setNotice("Chưa cấu hình Supabase trên Vercel.");return;}
    setBusy(true);
    setNotice("");
    try{
      const {data,error}=await supabase.auth.signInWithOAuth({
        provider:"google",
        options:{redirectTo:window.location.origin+"/auth/callback?next="+encodeURIComponent(window.location.pathname+window.location.search||"/portal/"),queryParams:{access_type:"offline",prompt:"select_account"}}
      });
      if(error)throw error;
      if(!data.url)throw new Error("Supabase chưa trả về liên kết đăng nhập Google. Kiểm tra Google Provider trong Supabase Authentication.");
      window.location.assign(data.url);
    }catch(e){
      setNotice(e instanceof Error?e.message:"Không thể kết nối Google. Vui lòng thử lại.");
      setBusy(false);
    }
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
      .sol-login-page{min-height:100dvh;overflow:auto;background:radial-gradient(ellipse at 85% 0%,#142d74 0%,transparent 38%),linear-gradient(155deg,#06122f 0%,#080f27 55%,#090d20 100%);color:#f7f9ff;padding:calc(28px + env(safe-area-inset-top)) 22px calc(36px + env(safe-area-inset-bottom));position:relative;isolation:isolate}
      .sol-login-page:before{content:"";position:absolute;inset:auto -12% -7% -12%;height:22%;background:linear-gradient(100deg,#063eac,#08b9e8 42%,#713cff 78%,#152d89);filter:blur(34px);opacity:.38;z-index:-1}
      .sol-login-inner{width:min(100%,520px);margin:0 auto}
      .sol-login-close{width:40px;height:40px;border:0;background:transparent;color:#f5f7ff;font-size:32px;line-height:1;margin:0 0 24px -8px}
      .sol-login-brand{display:flex;align-items:center;gap:18px;margin:0 auto 16px}
      .sol-login-mark{width:86px;height:86px;flex:none;display:grid;place-items:center;border-radius:26px;background:linear-gradient(135deg,#00d5f4,#315cff 52%,#d32bfa);box-shadow:0 12px 36px #244fff55;color:white}
      .sol-login-brand h1{font-size:clamp(29px,7vw,43px);line-height:1.02;letter-spacing:-1.5px;margin:0;font-weight:850}
      .sol-login-brand h1 span{display:block;margin-top:8px;font-size:clamp(20px,5.4vw,31px);letter-spacing:-.7px;background:linear-gradient(90deg,#08d6f2,#a34bff);background-clip:text;-webkit-background-clip:text;color:transparent;white-space:nowrap}
      .sol-login-tagline{text-align:center;font-size:15px;font-weight:600;color:#e0e8ff;margin:16px 0 36px}
      .sol-login-accent{height:3px;width:55%;margin:-23px auto 35px;border-radius:50%;background:linear-gradient(90deg,transparent,#087cff,#9a38ff,transparent);transform:rotate(-5deg)}
      .sol-login-card{border:1.5px solid #248eff;border-radius:24px;padding:20px;background:linear-gradient(145deg,#101d3bdf,#0d1531f2);box-shadow:0 0 0 1px #713cff88,0 12px 34px #174dff33}
      .sol-login-card-head{display:flex;align-items:center;gap:16px;margin-bottom:18px}
      .sol-login-user{width:70px;height:70px;flex:none;border-radius:50%;display:grid;place-items:center;background:linear-gradient(145deg,#08b9f5,#155be9);color:white}
      .sol-login-card-head strong{font-size:19px;display:block;margin-bottom:7px}
      .sol-login-card-head span{font-size:14px;line-height:1.55;color:#c8d5f3}
      .sol-login-cta{width:100%;min-height:58px;border:0;border-radius:19px;background:linear-gradient(100deg,#06bce9,#2359ff 55%,#bd32f5);color:white;font-size:18px;font-weight:800;box-shadow:0 8px 24px #225bff33}
      .sol-login-fields{margin-top:22px;padding-top:20px;border-top:1px solid #34476d}
      .sol-login-fields label{display:block;color:#e8efff;font-size:13px;font-weight:650}
      .sol-login-fields .sol-input{background:#0b1530;border-color:#34476d;color:#fff}
      .sol-login-fields .sol-action{background:#111e3b;color:#eaf0ff;border-color:#34476d}
      .sol-login-fields button[style*="background: none"]{color:#65cfff!important}
      @media(max-width:480px){.sol-login-page{padding-left:20px;padding-right:20px}.sol-login-brand{gap:13px}.sol-login-mark{width:72px;height:72px;border-radius:22px}.sol-login-card{padding:17px}.sol-login-user{width:60px;height:60px}.sol-login-card-head strong{font-size:17px}.sol-login-card-head span{font-size:13px}}

      .sol-wallet-head{justify-content:flex-start;margin:0 0 8px;min-height:44px}
      .sol-wallet-head .sol-menu{background:linear-gradient(145deg,#071b13,#0b2c20);color:#eafff4;border:1px solid #10a37f;width:48px;height:48px;box-shadow:0 0 14px #10a37f33}
      .sol-wallet-page{--w-green:#10d98b;--w-lime:#c8ef18;max-width:980px;margin:0 auto;padding:0 2px 30px;color:#f4fff8}
      .sol-wallet-title{display:flex;align-items:center;justify-content:center;gap:15px;text-align:left;margin:4px 0 20px}
      .sol-wallet-title-icon{width:62px;height:62px;display:grid;place-items:center;border-radius:18px;background:linear-gradient(135deg,#087e63,#10a37f);color:#eafff4;box-shadow:0 0 18px #10a37f44}
      .sol-wallet-title h1{font-size:clamp(27px,5vw,42px);margin:0;font-weight:850;letter-spacing:-1px;background:linear-gradient(90deg,#fff,#55e7ad);background-clip:text;-webkit-background-clip:text;color:transparent}
      .sol-wallet-title p{margin:6px 0 0;color:#c9e8d8;font-size:14px}
      .sol-wallet-balance{display:flex;align-items:center;justify-content:center;gap:20px;border:2px solid var(--w-green);border-radius:22px;padding:18px;background:linear-gradient(120deg,#062b1b,#071b12);box-shadow:0 0 22px #10d98b44;margin-bottom:24px;text-align:center}
      .sol-wallet-balance-part{display:flex;align-items:center;justify-content:center;gap:16px;min-width:0;color:var(--w-lime)}
      .sol-wallet-balance-part div{display:grid;gap:3px}.sol-wallet-balance-part small{font-size:15px;color:#e4f6ea}.sol-wallet-balance-part strong{font-size:clamp(30px,5vw,46px);line-height:1.1;overflow-wrap:anywhere;color:#fff}
      .sol-wallet-denoms{margin:0 0 24px}.sol-wallet-denoms h2{font-size:21px;margin:0 0 12px;color:#f3fff8}.sol-wallet-denom-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
      .sol-wallet-denom-grid button{position:relative;min-width:0;min-height:86px;border:2px solid #087d57;border-radius:17px;background:linear-gradient(145deg,#08271b,#06170f);color:#f7fff9;padding:12px 7px;display:grid;place-content:center;gap:5px}
      .sol-wallet-denom-grid button strong{font-size:clamp(13px,1.8vw,20px)}.sol-wallet-denom-grid button span{font-size:clamp(11px,1.4vw,14px);color:#d5f1df}
      .sol-wallet-denom-grid button.chosen{border-color:#24efa0;box-shadow:0 0 16px #10d98b88;background:linear-gradient(145deg,#0b4930,#092719)}
      .sol-wallet-denom-grid button i{position:absolute;right:-7px;top:-9px;width:27px;height:27px;border-radius:50%;background:#24efa0;color:#032519;font-style:normal;font-weight:900;display:grid;place-items:center}
      .sol-wallet-qr-panel{max-width:740px;margin:0 auto 18px;padding:20px;border:3px solid var(--w-green);border-radius:26px;background:radial-gradient(ellipse at 50% 55%,#0a3825,#061b12 68%,#04100b);box-shadow:0 0 28px #10d98b66;text-align:center}
      .sol-wallet-qr-panel h2{font-size:clamp(19px,3vw,26px);margin:0 0 18px;color:#f4fff8}
      .sol-wallet-qr-center{width:min(100%,440px);min-height:280px;margin:0 auto 18px;display:grid;place-items:center}
      .sol-wallet-qr-center img{display:block;width:min(100%,440px);height:auto;aspect-ratio:1;object-fit:contain;background:#fff;border-radius:20px;padding:10px;box-shadow:0 0 24px #10d98b99}
      .sol-wallet-qr-missing{width:min(100%,440px);min-height:280px;aspect-ratio:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:22px;border:2px dashed #e2b84e;border-radius:18px;background:#fff;color:#142536}
      .sol-wallet-qr-symbol{font-size:54px;line-height:1;color:#087e63}.sol-wallet-qr-missing span{font-size:13px;line-height:1.5}
      .sol-wallet-bankline{display:flex;align-items:center;justify-content:center;gap:16px;flex-wrap:wrap;margin:10px auto 14px;padding:12px 16px;background:#f2fff8;color:#075c43;border-radius:13px;width:fit-content;max-width:100%}
      .sol-wallet-bankline strong{font-size:20px}.sol-wallet-bankline span{border-left:1px solid #9bb9a7;padding-left:14px;color:#18322d;font-size:13px}
      .sol-wallet-transfer{max-width:560px;margin:0 auto;padding:12px;border:1px solid #10b978;border-radius:15px;background:#061b12;display:grid;gap:5px}
      .sol-wallet-transfer span{font-size:14px;color:#d6f3e2}.sol-wallet-transfer strong{color:#d7ef23;font-size:clamp(15px,2.5vw,21px);overflow-wrap:anywhere}.sol-wallet-transfer button{justify-self:center;margin-top:5px;border:1px solid #10d98b;border-radius:9px;background:#0b3925;color:#eafff4;padding:8px 14px}
      .sol-wallet-amountline{display:grid;grid-template-columns:1fr auto;gap:7px 12px;max-width:560px;margin:14px auto 0;text-align:left;color:#d8f3e2;font-size:14px}.sol-wallet-amountline strong{color:#55e7ad;text-align:right}
      .sol-wallet-notice{border:2px solid #d9bb16;border-radius:18px;padding:15px 18px;background:linear-gradient(120deg,#27230a,#171a0b);color:#fff9d8;font-size:14px;line-height:1.6}.sol-wallet-notice>strong{color:#ffdf28}.sol-wallet-notice ul{margin:7px 0 0;padding-left:22px}.sol-wallet-notice li{margin:4px 0}
      .sol-wallet-thanks{margin:18px 0 0;padding:14px;border:2px solid #10d98b;border-radius:16px;background:linear-gradient(90deg,#06472e,#087e54);box-shadow:0 0 18px #10d98b44;text-align:center;font-weight:800;color:#f1fff7}
      @media(max-width:760px){.sol-wallet-denom-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sol-wallet-denom-grid button:last-child{grid-column:1/-1}}
      @media(max-width:560px){.sol-wallet-page{padding-left:0;padding-right:0}.sol-wallet-title{justify-content:center;margin:6px 4px 16px;gap:11px}.sol-wallet-title-icon{width:50px;height:50px}.sol-wallet-title p{font-size:12px}.sol-wallet-balance{padding:15px 8px;gap:5px;border-radius:17px}.sol-wallet-balance-part{gap:10px}.sol-wallet-balance-part svg{width:34px;height:34px;flex:none}.sol-wallet-balance-part small{font-size:12px}.sol-wallet-balance-part strong{font-size:32px}.sol-wallet-denoms h2{font-size:18px}.sol-wallet-denom-grid{gap:9px}.sol-wallet-denom-grid button{min-height:76px;padding:9px 4px;border-radius:13px}.sol-wallet-denom-grid button strong{font-size:15px}.sol-wallet-denom-grid button span{font-size:12px}.sol-wallet-qr-panel{padding:14px 10px;border-radius:20px}.sol-wallet-qr-center{width:100%;min-height:240px}.sol-wallet-qr-center img,.sol-wallet-qr-missing{width:min(100%,340px)}.sol-wallet-bankline{gap:8px}.sol-wallet-bankline strong{font-size:17px}.sol-wallet-bankline span{padding-left:8px;font-size:11px}.sol-wallet-notice{padding:13px;font-size:12px}}
      .sol-wallet-head~.sol-layout>section>.sol-row:first-child{display:none!important}

\n      .sol-portal{--bg:#f5f7f8;--card:#fff;--text:#17212b;--muted:#718096;--line:#e5eaf0;--soft:#edf7f4;background:var(--bg);color:var(--text);min-height:100dvh;height:100dvh;overflow-y:auto;font-family:Inter,Arial,sans-serif}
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
      /* Approved Giao diện 1 palette: emerald, not blue/purple. */
      .sol-login-page{background:radial-gradient(ellipse at 85% 0%,rgba(16,163,127,.22),transparent 40%),linear-gradient(155deg,#071b15 0%,#08120f 58%,#050b09 100%)!important;color:#effff8}
      .sol-login-page:before{background:linear-gradient(100deg,#075b45,#10a37f 48%,#1ac79a)!important;opacity:.24!important}
      .sol-login-mark{background:linear-gradient(135deg,#087e63,#10a37f 58%,#35d6a7)!important;box-shadow:0 12px 36px #087e6344!important}
      .sol-login-brand h1 span{background:linear-gradient(90deg,#5be0b4,#a4f4d5)!important;background-clip:text!important;-webkit-background-clip:text!important;color:transparent!important}
      .sol-login-accent{background:linear-gradient(90deg,transparent,#087e63,#36d6a8,transparent)!important}
      .sol-login-card{border:1px solid #286451!important;background:linear-gradient(145deg,#10251edb,#0a1712f5)!important;box-shadow:0 0 0 1px #0e493777,0 12px 34px #001b1233!important}
      .sol-login-user{background:linear-gradient(145deg,#0a9c78,#08765b)!important}
      .sol-login-cta{background:linear-gradient(100deg,#087e63,#0da77d 58%,#20c391)!important;box-shadow:0 8px 24px #087e6333!important}
      .sol-login-fields{border-top-color:#285044!important}
      .sol-login-fields label{color:#d9f8eb!important}
      .sol-login-fields .sol-input{background:#091711!important;border-color:#315447!important;color:#f2fff9!important}
      .sol-login-fields .sol-action{background:#13271f!important;border-color:#315447!important;color:#e8fff5!important}
      .sol-login-fields .sol-row:first-child{background:#0b1b14!important}
      .sol-login-fields .sol-row:first-child button[style*="background"]{background:#174333!important;color:#dffff1!important}
      .sol-login-fields button[style*="background: none"]{color:#72e4bb!important}
      .sol-login-card-head span{color:#c1dfd2!important}
      .sol-login-tagline{color:#d7f5e8!important}
      .sol-login-close{color:#eafff4!important}
      .sol-login-fields p{color:#d5f5e6!important}

      /* GIAO DIỆN 1 — login page palette, color-only correction. */
      .sol-login-page{
        background:
          radial-gradient(ellipse at 85% 0%,rgba(20,241,229,.10),transparent 38%),
          linear-gradient(155deg,#091318 0%,#091318 58%,#07121b 100%)!important;
        color:#f2fbff!important;
      }
      .sol-login-page:before{
        background:linear-gradient(100deg,#0066E6,#0D74F5 55%,#14F1E5)!important;
        opacity:.22!important;
      }
      .sol-login-mark{
        background:linear-gradient(135deg,#1BF2F2 0%,#22C3D6 100%)!important;
        box-shadow:0 12px 36px rgba(20,241,229,.22)!important;
        color:#041820!important;
      }
      .sol-login-brand h1 span{
        background:linear-gradient(90deg,#14F1E5,#22C3D6)!important;
        background-clip:text!important;-webkit-background-clip:text!important;color:transparent!important;
      }
      .sol-login-tagline{color:#e3fbff!important}
      .sol-login-accent{
        background:linear-gradient(90deg,transparent,#0066E6,#0D74F5,transparent)!important;
      }
      .sol-login-card{
        border:1.5px solid rgba(20,241,229,.55)!important;
        background:linear-gradient(145deg,#0D1F33 0%,#091827 100%)!important;
        box-shadow:0 0 0 1px rgba(20,241,229,.12),0 12px 34px rgba(0,0,0,.28)!important;
      }
      .sol-login-user{
        background:linear-gradient(145deg,#1BF2F2,#22C3D6)!important;
        color:#041820!important;
      }
      .sol-login-card-head span{color:#c9e8ef!important}
      .sol-login-cta{
        background:linear-gradient(100deg,#1BF2F2 0%,#22C3D6 100%)!important;
        color:#041820!important;
        box-shadow:0 8px 24px rgba(20,241,229,.20)!important;
      }
      .sol-login-fields{border-top-color:rgba(20,241,229,.28)!important}
      .sol-login-fields label{color:#e4faff!important}
      .sol-login-fields .sol-input{
        background:#091318!important;border-color:rgba(20,241,229,.38)!important;color:#f2fbff!important;
      }
      .sol-login-fields .sol-input::placeholder{color:#9eb5bf!important}
      .sol-login-fields .sol-action{
        background:#0D1F33!important;border-color:rgba(20,241,229,.28)!important;color:#eafaff!important;
      }
      .sol-login-fields .sol-row:first-child button[style*="background"]{
        background:#123452!important;color:#eafaff!important;
      }
      .sol-login-fields .sol-row:first-child button[style*="background: transparent"]{
        background:#0D1F33!important;
      }
      .sol-login-fields button[style*="background: none"]{color:#14F1E5!important}
      .sol-login-fields p{color:#d9f6fb!important}
      .sol-login-close{color:#eafaff!important}
    `}</style>
    <div className="sol-wrap">
      {logged&&<>
      <header className={"sol-head "+(tab==="wallet"?"sol-wallet-head":"")}>
        {tab==="wallet"?<button className="sol-menu" aria-label="Mở menu" onClick={()=>setDrawerOpen(true)}><Menu size={22}/></button>:<><div className="sol-row" style={{gap:10}}><button className="sol-menu" aria-label="Mở menu" onClick={()=>setDrawerOpen(true)}><Menu size={21}/></button><div className="sol-logo"><span className="sol-mark"><Sparkles size={22}/></span><span>GPT-6.2 Sol <small className="sol-muted" style={{fontWeight:500}}>Member</small></span></div></div><div className="sol-row sol-head-right"><div className="sol-theme" aria-label="Chế độ giao diện">{([[ "light",Sun,"Sáng"],["dark",Moon,"Tối"],["system",Monitor,"Tự động"]] as const).map(([v,I,label])=><button key={v} className={theme===v?"selected":""} onClick={()=>chooseTheme(v)} title={label}><I size={17}/><span style={{fontSize:11,marginLeft:4}}>{label}</span></button>)}</div>{logged&&<button className="sol-action" onClick={logout}><LogOut size={15} style={{verticalAlign:"middle",marginRight:6}}/>Đăng xuất</button>}</div></>}
      </header>
      </>}
      {!logged?<section className="sol-login-page"><div className="sol-login-inner">
        <button type="button" className="sol-login-close" aria-label="Quay lại" onClick={()=>window.location.assign("/")}>×</button>
        <div className="sol-login-brand"><div className="sol-login-mark"><Clapperboard size={48}/></div><h1>GPT-6.2<span>VIDEO AI STUDIO</span></h1></div>
        <p className="sol-login-tagline">Tạo video đỉnh cao - Không giới hạn sáng tạo!</p><div className="sol-login-accent"/>
        <section className="sol-login-card">
          <div className="sol-login-card-head"><div className="sol-login-user"><UserRound size={38}/></div><div><strong>Đăng nhập để sử dụng</strong><span>Trải nghiệm đầy đủ tính năng<br/>Video AI Studio</span></div></div>
          {!showAuthForm?<button type="button" className="sol-login-cta" onClick={()=>setShowAuthForm(true)}>↪　Đăng nhập</button>:<div className="sol-login-fields">
            {!resetMode&&<div className="sol-row" style={{background:"#0a1530",padding:4,borderRadius:11,marginBottom:18}}><button className="sol-action" style={{flex:1,background:auth==="login"?"#1b2a4b":"transparent"}} onClick={()=>{setAuth("login");setNotice("");}}>Đăng nhập</button><button className="sol-action" style={{flex:1,background:auth==="register"?"#1b2a4b":"transparent"}} onClick={()=>{setAuth("register");setNotice("");}}>Đăng ký</button></div>}
            <label>Email</label><input className="sol-input" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/>
            {!resetMode&&<><label>Mật khẩu</label><input className="sol-input" type="password" autoComplete={auth==="register"?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Nhập mật khẩu"/>{auth==="register"&&<><label>Nhập lại mật khẩu</label><input className="sol-input" type="password" autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} placeholder="Nhập lại mật khẩu"/></>}</>}
            <button className="sol-login-cta" disabled={busy} onClick={resetMode?resetPassword:submitAuth}>{busy?"Đang xử lý…":resetMode?"Gửi liên kết đặt lại mật khẩu":auth==="login"?"Đăng nhập":"Tạo tài khoản"}</button>
            {!resetMode&&<button className="sol-action" style={{width:"100%",marginTop:10}} disabled={busy} onClick={googleLogin}>Tiếp tục với Google</button>}
            <div className="sol-row" style={{marginTop:14}}>{resetMode?<button style={{border:0,background:"none",color:"#65cfff"}} onClick={()=>{setResetMode(false);setNotice("");}}>Quay lại đăng nhập</button>:<button style={{border:0,background:"none",color:"#65cfff"}} onClick={()=>{setResetMode(true);setNotice("");}}>Quên mật khẩu?</button>}<span style={{fontSize:11,color:"#9fb1d5"}}>Kết nối bảo mật</span></div>
            {notice&&<p style={{fontSize:12,marginBottom:0,overflowWrap:"anywhere",color:"#d8e7ff"}}>{notice}</p>}
          </div>}
        </section>
      </div></section>:      <div className="sol-layout">{drawerOpen&&<button className="sol-backdrop" aria-label="Đóng menu" onClick={()=>setDrawerOpen(false)}/>}<aside className={"sol-side "+(drawerOpen?"open":"")}><div className="sol-nav-head"><span>GPT-6.2 Sol</span><button className="sol-nav-close" aria-label="Đóng menu" onClick={()=>setDrawerOpen(false)}><X size={19}/></button></div>{nav.map(([id,label,I])=><button key={id} className={"sol-nav "+(tab===id?"active":"")} onClick={()=>{setTab(id);setDrawerOpen(false);}}><I size={18}/>{label}</button>)}{logged&&<button className="sol-nav" onClick={logout}><LogOut size={18}/>Đăng xuất</button>}</aside>
      <section style={{minWidth:0}}>{tab!=="wallet"&&<div className="sol-row" style={{marginBottom:18}}><div><h1 style={{fontSize:25,margin:"0 0 5px"}}>{nav.find(n=>n[0]===tab)?.[1]}</h1><p className="sol-muted" style={{margin:0,fontSize:13}}>{session?.user.email}</p></div></div>}
      {tab==="studio"&&<section style={{...panel,minHeight:260,display:"grid",placeContent:"center",textAlign:"center",gap:12}}><div style={{display:"grid",placeItems:"center",margin:"0 auto",width:54,height:54,borderRadius:16,background:"#123d33",color:"#70d7b7"}}><Clapperboard size={27}/></div><h2 style={{margin:0}}>Video AI Studio</h2><p className="sol-muted" style={{margin:0}}>Mở không gian tạo video riêng, không nhúng vào giao diện chat GPT.</p><a href="/video-studio/" style={{...btn,textDecoration:"none",display:"inline-flex",alignItems:"center",justifyContent:"center",gap:8}}> <Clapperboard size={17}/> Mở Video AI Studio</a></section>}
      {tab==="settings"&&<div style={panel}><h3 style={{marginTop:0}}>Cài đặt giao diện</h3><p className="sol-muted">Chọn chế độ hiển thị cho ứng dụng.</p><div className="sol-theme">{([[ "light",Sun,"Sáng"],["dark",Moon,"Tối"],["system",Monitor,"Tự động"]] as const).map(([v,I,label])=><button key={v} className={theme===v?"selected":""} onClick={()=>chooseTheme(v)}><I size={17}/><span style={{fontSize:12,marginLeft:5}}>{label}</span></button>)}</div></div>}
      {tab==="overview"&&<><div className="sol-cardgrid"><div className="sol-stat"><Wallet color="#10a37f"/><small>Số dư ví</small><strong>0 ₫</strong><small>VNĐ khả dụng</small></div><div className="sol-stat"><Coins color="#d69e28"/><small>Token còn lại</small><strong>0</strong><small>Chưa có giao dịch</small></div><div className="sol-stat"><KeyRound color="#4788d8"/><small>Key kích hoạt</small><strong>0</strong><small>0 đang hoạt động</small></div></div><div style={{...panel,marginTop:16}}><h3 style={{marginTop:0}}>Bắt đầu sử dụng</h3><p className="sol-muted">Kích hoạt key hoặc nạp số dư để sử dụng các dịch vụ AI.</p><div className="sol-row" style={{justifyContent:"flex-start",flexWrap:"wrap"}}><button style={btn} onClick={()=>setTab("activate")}>Kích hoạt key</button><button className="sol-action" onClick={()=>setTab("wallet")}>Nạp tiền</button></div></div></>}
      {tab==="activate"&&<div style={panel}><h3 style={{marginTop:0}}>Kích hoạt key</h3><p className="sol-muted">Nhập key riêng được cấp sau khi mua để liên kết với tài khoản.</p><input className="sol-input" value={key} onChange={e=>setKey(e.target.value)} placeholder="SOL-XXXX-XXXX-XXXX"/><button style={btn} onClick={()=>setNotice("Phần xác thực key sẽ được nối với cơ sở dữ liệu ở bước tiếp theo.")}>Xác nhận kích hoạt</button></div>}
      {tab==="wallet"&&<section className="sol-wallet-page">
        <div className="sol-wallet-title"><div className="sol-wallet-title-icon"><Wallet size={30}/></div><div><h1>Ví &amp; Nạp tiền</h1><p>Nạp tiền để nhận Token và sử dụng các tính năng cao cấp</p></div></div>
        <div className="sol-wallet-balance"><div className="sol-wallet-balance-part"><Coins size={54}/><div><strong>0 ₫</strong><small>Số dư hiện tại trong ví của bạn</small></div></div></div>
        <section className="sol-wallet-denoms"><h2>▣　Chọn mệnh giá nạp tiền</h2><div className="sol-wallet-denom-grid">{[50000,100000,200000,500000,1000000].map(amount=><button key={amount} type="button" className={depositAmount===amount?"chosen":""} onClick={()=>setDepositAmount(amount)}><strong>{money(amount)}</strong><span>≈ {(amount/250).toLocaleString("vi-VN")} Token</span>{depositAmount===amount&&<i>✓</i>}</button>)}</div></section>
        <section className="sol-wallet-qr-panel"><h2>▣　Quét mã QR để chuyển khoản</h2><div className="sol-wallet-qr-center">{qrAvailable?<img src="/vietcombank-qr.svg" alt="Mã QR chuyển khoản Vietcombank" onError={()=>setQrAvailable(false)}/>:<div className="sol-wallet-qr-missing"><span className="sol-wallet-qr-symbol">▦</span><strong>Chưa có ảnh QR thanh toán thật</strong><span>Vui lòng tải lên mã QR Vietcombank của anh để em gắn vào đây. Em không dùng QR minh họa để tránh chuyển nhầm tiền.</span></div>}</div><div className="sol-wallet-bankline"><strong>Vietcombank</strong><span>Chủ tài khoản: <b>BUI VAN PHUC</b></span></div><div className="sol-wallet-transfer"><span>Nội dung chuyển khoản:</span><strong>NAP SOL482915 VIDEO AI STUDIO</strong><button type="button" onClick={()=>{navigator.clipboard?.writeText("NAP SOL482915 VIDEO AI STUDIO");setNotice("Đã sao chép nội dung chuyển khoản.");}}>Sao chép</button></div><div className="sol-wallet-amountline"><span>Số tiền cần chuyển</span><strong>{money(depositAmount)}</strong><span>Token dự kiến</span><strong>{(depositAmount/250).toLocaleString("vi-VN")} Token</strong></div></section>
        <div className="sol-wallet-notice"><strong>ⓘ　Lưu ý quan trọng:</strong><ul><li>Chuyển đúng số tiền và chính xác nội dung chuyển khoản được cung cấp.</li><li>Chuyển sai hoặc thiếu nội dung có thể không đối soát được; theo chính sách, giao dịch chuyển sai nội dung không được hoàn tiền.</li><li>Đây là hướng dẫn chuyển khoản tĩnh. Hệ thống chưa kết nối xác minh ngân hàng tự động; Token chỉ được ghi nhận sau khi quản trị viên xác minh giao dịch.</li></ul></div><div className="sol-wallet-thanks">✓　Cảm ơn bạn đã ủng hộ GPT-6.2 Sol!　♥</div>
      </section>}
      {tab==="tokens"&&<div style={panel}><h3 style={{marginTop:0}}>Gói token</h3><p className="sol-muted">Giá và định mức sẽ do quản trị viên cấu hình ở bước tiếp theo.</p></div>}
      {tab==="history"&&<div style={panel}><h3 style={{marginTop:0}}>Lịch sử giao dịch</h3><p className="sol-muted">Chưa có giao dịch nào.</p></div>}
      {tab==="support"&&<div style={panel}><h3 style={{marginTop:0}}>Liên hệ hỗ trợ</h3><p className="sol-muted">Kênh hỗ trợ sẽ được cấu hình sau.</p></div>}
      {notice&&<p className="sol-muted" style={{fontSize:12,marginTop:14}}>{notice}</p>}
      <p className="sol-muted" style={{fontSize:11,marginTop:20}}>© GPT-6.2 Sol · Quản lý tài khoản và dịch vụ AI.</p>
      </section></div>}
    </div>
  </main>;
}
