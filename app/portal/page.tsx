"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Wallet, KeyRound, Coins, History, Headset, LogOut, Sparkles, ShieldCheck, Menu, X, Clapperboard, Settings, UserRound, Camera, Save, Bell, LockKeyhole, Send, TriangleAlert, Mail, Phone, MessageCircle, ChevronRight, Code2 } from "lucide-react";
import { getSupabaseBrowserClient } from "../../lib/supabase/client";
import type { Session } from "@supabase/supabase-js";
import { observeSolTranslations } from "../../lib/i18n";
import { apiUrl, WEB_APP_ORIGIN } from "../../lib/api-base";
import { isNativeApp, openExternalUrl, NATIVE_AUTH_REDIRECT } from "../../lib/native";

type WalletTransaction = { id: string; amountVnd: number; type: string; description: string | null; createdAt: string };
type DepositOrder = {orderId:string;amountVnd:number;tokenAmount:number;transferCode:string;expiresAt:string;status?:string};
type ByokProviderInfo = {provider:string;label:string;description:string;requiresBaseUrl:boolean;supportsVideo:boolean;defaultBaseUrl:string|null;configured:boolean;maskedKey:string|null;baseUrl:string|null;isActive:boolean;updatedAt:string|null};
const money = (n:number) => new Intl.NumberFormat("vi-VN",{style:"currency",currency:"VND",maximumFractionDigits:0}).format(n);

export default function MemberPortal() {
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
  const [depositOrder,setDepositOrder]=useState<DepositOrder|null>(null);
  const [walletBalanceVnd,setWalletBalanceVnd]=useState(0);
  const [walletTokenBalance,setWalletTokenBalance]=useState(0);
  const [walletTransactions,setWalletTransactions]=useState<WalletTransaction[]>([]);
  const [walletLoading,setWalletLoading]=useState(false);
  const [checkingDeposit,setCheckingDeposit]=useState(false);
  const [creatingOrder,setCreatingOrder]=useState(false);
  const [qrAvailable,setQrAvailable]=useState(true);
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const [resetMode,setResetMode]=useState(false);
  const [profileName,setProfileName]=useState("");
  const [profileAvatar,setProfileAvatar]=useState("");
  const [avatarFile,setAvatarFile]=useState<File|null>(null);
  const [profileBusy,setProfileBusy]=useState(false);
  const [currentPassword,setCurrentPassword]=useState("");
  const [newPassword,setNewPassword]=useState("");
  const [confirmNewPassword,setConfirmNewPassword]=useState("");
  const [passwordBusy,setPasswordBusy]=useState(false);
  const [emailNotifications,setEmailNotifications]=useState(true);
  const [language,setLanguage]=useState<"vi"|"en">("vi");
  const [settingsFeedback,setSettingsFeedback]=useState<{kind:"success"|"error";text:string}|null>(null);
  const [developerMode,setDeveloperMode]=useState(false);
  const [developerDevices,setDeveloperDevices]=useState<any[]>([]);
  const [developerSelected,setDeveloperSelected]=useState<any|null>(null);
  const [developerHistory,setDeveloperHistory]=useState<any|null>(null);
  const [developerLoading,setDeveloperLoading]=useState(false);
  const [developerPassword,setDeveloperPassword]=useState("");
  const [developerUnlocked,setDeveloperUnlocked]=useState(false);
  const [policyOpen,setPolicyOpen]=useState<"terms"|"privacy"|"refund"|null>(null);
  const [settingsBusy,setSettingsBusy]=useState(false);
  const [requestSubject,setRequestSubject]=useState("");
  const [requestMessage,setRequestMessage]=useState("");
  const [requestBusy,setRequestBusy]=useState(false);
  const [byokProviders,setByokProviders]=useState<ByokProviderInfo[]>([]);
  const [byokDrafts,setByokDrafts]=useState<Record<string,{apiKey:string;baseUrl:string}>>({});
  const [byokBusy,setByokBusy]=useState("");
  const [byokFeedback,setByokFeedback]=useState<{kind:"success"|"error"|"info";text:string}|null>(null);
  const [byokLoaded,setByokLoaded]=useState(false);
  const [authReady,setAuthReady]=useState(false);
  const supabase=getSupabaseBrowserClient();
  const activeUserIdRef=useRef<string|null>(null);
  const authReadyRef=useRef(false);
  const freshLoginRef=useRef(false);
  const logged=!!session?.user;
  const TAB_IDS=["overview","activate","wallet","tokens","history","support","settings","profile","password","api","report","developer"];
  const TAB_ALIASES:Record<string,string>={transactions:"history"};
  const selectTab=(id:string)=>{
    const next=TAB_ALIASES[id]||id;
    if(next==="studio"){window.location.assign("/video-studio/");return;}
    if(!TAB_IDS.includes(next))return;
    setTab(next);
    // Keep the current portal section in the URL so reloads and account
    // switches stay on the same route instead of falling back to Studio.
    try{
      const url=new URL(window.location.href);
      url.searchParams.set("tab",next);
      url.searchParams.delete("next");
      window.history.replaceState(null,"",url.pathname+url.search+url.hash);
    }catch{}
  };
  const nav=[["studio","Video AI Studio",Clapperboard],["overview","Tổng quan tài khoản",Sparkles],["activate","Kích hoạt key",KeyRound],["wallet","Ví & nạp tiền",Wallet],["tokens","Mua token",Coins],["history","Lịch sử",History],["support","Liên hệ hỗ trợ",Headset],["settings","Cài đặt",Settings],["developer","Chế độ nhà phát triển",Code2]] as const;
  const panel:CSSProperties={background:"var(--card)",border:"1px solid var(--line)",borderRadius:18,padding:20};
  const btn:CSSProperties={background:"var(--accent)",color:"white",border:0,borderRadius:11,padding:"12px 16px",fontWeight:700};

  useEffect(()=>{
    const savedLanguage=localStorage.getItem("sol-language");
    if(savedLanguage==="vi"||savedLanguage==="en"){setLanguage(savedLanguage);document.documentElement.lang=savedLanguage;}
    // Theme is a device/app preference, never reset it during account login.
  },[]);
  useEffect(()=>observeSolTranslations(),[]);
  useEffect(()=>{
    const requestedTab=new URLSearchParams(window.location.search).get("tab");
    const aliases:Record<string,string>={transactions:"history"};
    const resolvedTab=requestedTab?(aliases[requestedTab]||requestedTab):null;
    if(resolvedTab && ["studio","overview","activate","wallet","tokens","history","support","settings","profile","password","api","report","developer"].includes(resolvedTab)) setTab(resolvedTab);
  },[]);
  useEffect(()=>{
    const markAuthReady=()=>{authReadyRef.current=true;setAuthReady(true);};
    if(!supabase){setNotice("Chưa cấu hình Supabase trên Vercel. Vui lòng thêm biến môi trường rồi redeploy.");markAuthReady();return;}
    let alive=true;
    let authEventSeen=false;
    const resetAccountScopedState=()=>{
      setDrawerOpen(false);setNotice("");setProfileName("");setProfileAvatar("");setAvatarFile(null);
      setWalletBalanceVnd(0);setWalletTokenBalance(0);setWalletTransactions([]);setDepositOrder(null);
      setDeveloperDevices([]);setDeveloperSelected(null);setDeveloperHistory(null);
      setDeveloperPassword("");setDeveloperUnlocked(false);setDeveloperLoading(false);
      setDeveloperMode(false);setEmailNotifications(true);setSettingsFeedback(null);
      setCurrentPassword("");setNewPassword("");setConfirmNewPassword("");
      setRequestSubject("");setRequestMessage("");setPolicyOpen(null);
      setByokProviders([]);setByokDrafts({});setByokBusy("");setByokFeedback(null);setByokLoaded(false);
      setBusy(false);setResetMode(false);
      setSettingsBusy(false);setProfileBusy(false);setPasswordBusy(false);
      setWalletLoading(false);setCheckingDeposit(false);setCreatingOrder(false);setRequestBusy(false);
      localStorage.removeItem("sol-developer-mode");
    };
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,nextSession)=>{
      authEventSeen=true;
      const nextUserId=nextSession?.user?.id??null;
      if(event==="SIGNED_OUT"){
        sessionStorage.removeItem("sol-last-auth-user-id");
        activeUserIdRef.current=null;
        setSession(null);
        resetAccountScopedState();
        markAuthReady();
        return;
      }
      // Keep only the previous identity marker for this browser tab. It lets
      // the portal detect A -> sign-out -> B, not just A -> B in one event.
      const previousUserId=sessionStorage.getItem("sol-last-auth-user-id");
      if(event==="INITIAL_SESSION"){
        if(nextUserId && previousUserId && previousUserId!==nextUserId){
          sessionStorage.setItem("sol-last-auth-user-id",nextUserId);
          window.location.replace(window.location.href);
          return;
        }
        if(nextUserId)sessionStorage.setItem("sol-last-auth-user-id",nextUserId);
        activeUserIdRef.current=nextUserId;
        setSession(nextSession);
        markAuthReady();
        return;
      }
      // A real interactive sign-in (not a page load or account-switch reload)
      // is the only case allowed to leave the portal for the Studio.
      if(event==="SIGNED_IN" && authReadyRef.current) freshLoginRef.current=true;
      if(!nextSession)return;
      setSession(nextSession);
      if(nextUserId && previousUserId && previousUserId!==nextUserId){
        sessionStorage.setItem("sol-last-auth-user-id",nextUserId);
        activeUserIdRef.current=nextUserId;
        resetAccountScopedState();
        markAuthReady();
        // Recreate the page from the new Supabase session so no React state,
        // pending overlay, disabled control, or old account data can leak over.
        window.location.replace(window.location.href);
        return;
      }
      if(nextUserId)sessionStorage.setItem("sol-last-auth-user-id",nextUserId);
      if(activeUserIdRef.current!==nextUserId){
        activeUserIdRef.current=nextUserId;
        resetAccountScopedState();
      }
      markAuthReady();
    });
    supabase.auth.getSession().then(({data,error})=>{
      if(alive&&!authEventSeen){
        if(error)setNotice(error.message);
        setSession(data.session);
        activeUserIdRef.current=data.session?.user?.id??null;
        markAuthReady();
      }
    }).catch(error=>{if(alive){setNotice(error instanceof Error?error.message:"Không kiểm tra được phiên đăng nhập.");markAuthReady();}});
    return()=>{alive=false;subscription.unsubscribe();};
  },[supabase]);
  useEffect(()=>{
    // In the iOS app, Google OAuth runs in the system browser and returns to
    // the app through the gpt62sol:// URL scheme. Exchange the code here.
    if(!supabase || !isNativeApp())return;
    let alive=true;
    let urlSub:{remove:()=>Promise<void>}|null=null;
    let browserSub:{remove:()=>Promise<void>}|null=null;
    const handleCallback=async(rawUrl:string)=>{
      if(!rawUrl.startsWith(NATIVE_AUTH_REDIRECT))return;
      let parsed:URL;
      try{parsed=new URL(rawUrl);}catch{return;}
      const errorText=parsed.searchParams.get("error_description")||parsed.searchParams.get("error");
      const code=parsed.searchParams.get("code");
      try{const {Browser}=await import("@capacitor/browser");await Browser.close();}catch{}
      if(!alive)return;
      if(errorText){setNotice(errorText.replace(/\+/g," "));setBusy(false);return;}
      if(!code){setNotice("Không nhận được mã đăng nhập Google. Vui lòng thử lại.");setBusy(false);return;}
      const {error}=await supabase.auth.exchangeCodeForSession(code);
      if(!alive)return;
      if(error){setNotice(error.message);}
      setBusy(false);
    };
    (async()=>{
      try{
        const {App}=await import("@capacitor/app");
        const {Browser}=await import("@capacitor/browser");
        if(!alive)return;
        urlSub=await App.addListener("appUrlOpen",({url}:{url:string})=>{void handleCallback(url);});
        browserSub=await Browser.addListener("browserFinished",()=>{setBusy(false);});
        const launch=await App.getLaunchUrl().catch(()=>null);
        if(launch?.url)void handleCallback(launch.url);
      }catch{}
    })();
    return()=>{alive=false;void urlSub?.remove();void browserSub?.remove();};
  },[supabase]);
  useEffect(()=>{
    if(!authReady || !session?.user)return;
    const params=new URLSearchParams(window.location.search);
    const requestedNext=params.get("next");
    const requestedTab=params.get("tab");
    if(requestedNext && requestedNext.startsWith("/") && !requestedNext.startsWith("//")){
      window.location.replace(requestedNext);
      return;
    }
    const resolvedTab=requestedTab?(TAB_ALIASES[requestedTab]||requestedTab):null;
    if(resolvedTab==="studio"){
      window.location.replace("/video-studio/");
      return;
    }
    if(resolvedTab && TAB_IDS.includes(resolvedTab)) return;
    // Only an explicit fresh sign-in without a target tab goes to the Studio.
    // Reloads, child routes and account switches must stay in the portal.
    if(freshLoginRef.current){
      freshLoginRef.current=false;
      window.location.replace("/video-studio/");
      return;
    }
    // Do not let unknown account-menu links fall back to the old studio interstitial.
    selectTab("overview");
  },[authReady,session?.user?.id]);
  useEffect(()=>{
    if(!session?.user || !supabase)return;
    let alive=true;
    (async()=>{
      const {data}=await supabase.from("profiles").select("display_name,avatar_url,preferences").eq("id",session.user.id).maybeSingle();
      if(!alive)return;
      setProfileName(String(data?.display_name||session.user.user_metadata?.display_name||session.user.user_metadata?.full_name||session.user.email?.split("@")[0]||""));
      setProfileAvatar(String(data?.avatar_url||session.user.user_metadata?.avatar_url||""));
      const prefs=data?.preferences as {email_notifications?:boolean;language?:"vi"|"en";developer_mode?:boolean}|null;
      if(typeof prefs?.email_notifications==="boolean")setEmailNotifications(prefs.email_notifications);
      if(prefs?.language==="vi"||prefs?.language==="en"){
        setLanguage(prefs.language);localStorage.setItem("sol-language",prefs.language);document.documentElement.lang=prefs.language;
        window.dispatchEvent(new CustomEvent("sol-language-change",{detail:prefs.language}));
      }
      if(typeof prefs?.developer_mode==="boolean")setDeveloperMode(prefs.developer_mode);
      else setDeveloperMode(localStorage.getItem("sol-developer-mode")==="true");
    })();
    return()=>{alive=false;};
  },[session?.user?.id,supabase]);
  useEffect(()=>{
    if(!session?.access_token || !["wallet","history","overview"].includes(tab))return;
    void loadWalletSummary();
  },[session?.access_token,tab]);
  useEffect(()=>{
    if(!session?.access_token || tab!=="api")return;
    void loadByokProviders();
  },[session?.access_token,tab]);
  useEffect(()=>{
    if(drawerOpen && logged && tab!=="wallet") void loadWalletSummary();
  },[drawerOpen,logged,tab,session?.access_token]);
  useEffect(()=>{
    if(!session?.access_token)return;
    let deviceKey=localStorage.getItem("sol-device-key");
    if(!deviceKey){deviceKey=crypto.randomUUID().replace(/-/g,"");localStorage.setItem("sol-device-key",deviceKey);}
    const ua=navigator.userAgent;
    const deviceName=/iPhone/.test(ua)?"iPhone":/iPad/.test(ua)?"iPad":/Android/.test(ua)?"Thiết bị Android":/Macintosh/.test(ua)?"Mac":/Windows/.test(ua)?"Windows PC":"Thiết bị web";
    void fetch(apiUrl("/api/member/device"),{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({deviceKey,deviceName,userAgent:ua,platform:navigator.platform})});
  },[session?.access_token]);
  const loadDeveloperDevices=async()=>{
    if(!session?.access_token)return;setDeveloperLoading(true);setNotice("");
    try{const response=await fetch(apiUrl("/api/admin/devices"),{headers:{Authorization:`Bearer ${session.access_token}`,"x-admin-password":developerPassword}});const data=await response.json();if(!response.ok)throw new Error(data.error||"Không tải được thiết bị.");setDeveloperUnlocked(true);setDeveloperDevices(data.devices||[]);setDeveloperSelected(null);setDeveloperHistory(null);}
    catch(e){setNotice(e instanceof Error?e.message:"Không tải được thiết bị.");}finally{setDeveloperLoading(false);}
  };
  const openDeveloperDevice=async(device:any)=>{
    if(!session?.access_token)return;setDeveloperSelected(device);setDeveloperHistory(null);setDeveloperLoading(true);setNotice("");
    try{const response=await fetch(apiUrl("/api/admin/devices?userId="+encodeURIComponent(device.user_id)),{headers:{Authorization:`Bearer ${session.access_token}`,"x-admin-password":developerPassword}});const data=await response.json();if(!response.ok)throw new Error(data.error||"Không tải được lịch sử.");setDeveloperHistory(data);}
    catch(e){setNotice(e instanceof Error?e.message:"Không tải được lịch sử.");}finally{setDeveloperLoading(false);}
  };
  const persistPreference=async(keyName:string,value:unknown)=>{
    if(!supabase||!session?.user)return;
    try{
      const {data,error:readError}=await supabase.from("profiles").select("preferences").eq("id",session.user.id).maybeSingle();
      if(readError)throw readError;
      const old=(data?.preferences&&typeof data.preferences==="object"?data.preferences:{}) as Record<string,unknown>;
      const {data:updated,error}=await supabase.from("profiles").update({preferences:{...old,[keyName]:value},updated_at:new Date().toISOString()}).eq("id",session.user.id).select("id").maybeSingle();
      if(error)throw error;
      if(!updated)throw new Error("Không tìm thấy hồ sơ để đồng bộ cài đặt. Vui lòng đăng nhập lại.");
    }catch(error){
      const detail=error&&typeof error==="object"&&"message" in error?String((error as {message?:unknown}).message||""):"";
      setSettingsFeedback({kind:"error",text:detail||"Không đồng bộ được cài đặt lên tài khoản. Lựa chọn vẫn được giữ trên thiết bị này."});
    }
  };
  const saveProfile=async()=>{
    if(!supabase||!session?.user){setNotice("Phiên đăng nhập không hợp lệ.");return;}
    const name=profileName.trim();
    if(name.length<2||name.length>40){setNotice("Tên hiển thị cần từ 2 đến 40 ký tự.");return;}
    setProfileBusy(true);setNotice("");
    try{
      let avatarUrl=profileAvatar;
      if(avatarFile){
        if(!["image/jpeg","image/png","image/webp"].includes(avatarFile.type)||avatarFile.size>2*1024*1024)throw new Error("Ảnh đại diện phải là JPG, PNG hoặc WebP và tối đa 2 MB.");
        const ext=avatarFile.type==="image/png"?"png":avatarFile.type==="image/webp"?"webp":"jpg";
        const path=session.user.id+"/"+Date.now()+"."+ext;
        const {error:uploadError}=await supabase.storage.from("avatars").upload(path,avatarFile,{upsert:true,contentType:avatarFile.type});
        if(uploadError)throw new Error("Không tải được ảnh. Kiểm tra cấu hình kho ảnh avatars: "+uploadError.message);
        const {data}=supabase.storage.from("avatars").getPublicUrl(path);
        avatarUrl=data.publicUrl;
      }
      const {error:profileError}=await supabase.from("profiles").update({display_name:name,avatar_url:avatarUrl,updated_at:new Date().toISOString()}).eq("id",session.user.id);
      if(profileError)throw profileError;
      const {error:metaError}=await supabase.auth.updateUser({data:{display_name:name,avatar_url:avatarUrl}});
      if(metaError)throw metaError;
      setProfileAvatar(avatarUrl);setAvatarFile(null);setNotice("Đã cập nhật hồ sơ thành công.");
    }catch(e){setNotice(e instanceof Error?e.message:"Không thể cập nhật hồ sơ.");}
    finally{setProfileBusy(false);}
  };
  const changePassword=async()=>{
    if(!supabase||!session?.user?.email){setNotice("Không xác định được tài khoản.");return;}
    if(newPassword.length<8){setNotice("Mật khẩu mới cần ít nhất 8 ký tự.");return;}
    if(newPassword!==confirmNewPassword){setNotice("Mật khẩu xác nhận không khớp.");return;}
    if(!currentPassword){setNotice("Vui lòng nhập mật khẩu hiện tại.");return;}
    setPasswordBusy(true);setNotice("");
    try{
      const {error:verifyError}=await supabase.auth.signInWithPassword({email:session.user.email,password:currentPassword});
      if(verifyError)throw new Error("Mật khẩu hiện tại không chính xác.");
      const {error}=await supabase.auth.updateUser({password:newPassword});
      if(error)throw error;
      setCurrentPassword("");setNewPassword("");setConfirmNewPassword("");setNotice("Đã đổi mật khẩu thành công.");
    }catch(e){setNotice(e instanceof Error?e.message:"Không thể đổi mật khẩu.");}
    finally{setPasswordBusy(false);}
  };
  const changeLanguage=(value:"vi"|"en")=>{
    setLanguage(value);localStorage.setItem("sol-language",value);document.documentElement.lang=value;
    window.dispatchEvent(new CustomEvent("sol-language-change",{detail:value}));
    void persistPreference("language",value);
  };
  const saveSettings=async()=>{
    if(!supabase||!session?.user){setSettingsFeedback({kind:"error",text:"Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại."});return;}
    setSettingsBusy(true);setSettingsFeedback(null);
    try{
      const {data:existing,error:readError}=await supabase.from("profiles").select("preferences").eq("id",session.user.id).maybeSingle();
      if(readError)throw readError;
      const oldPrefs=(existing?.preferences&&typeof existing.preferences==="object"?existing.preferences:{}) as Record<string,unknown>;
      const preferences={...oldPrefs,email_notifications:emailNotifications,language,developer_mode:developerMode};
      const {data:updated,error}=await supabase.from("profiles").update({preferences,updated_at:new Date().toISOString()}).eq("id",session.user.id).select("id").maybeSingle();
      if(error)throw error;
      if(!updated)throw new Error("Không tìm thấy hồ sơ để lưu. Vui lòng đăng xuất rồi đăng nhập lại.");
      localStorage.setItem("sol-language",language);
      localStorage.setItem("sol-developer-mode",String(developerMode));
      window.dispatchEvent(new CustomEvent("sol-language-change",{detail:language}));
      setSettingsFeedback({kind:"success",text:"Đã lưu cài đặt thành công."});
    }catch(e){
      setSettingsFeedback({kind:"error",text:e instanceof Error?e.message:"Không lưu được cài đặt. Vui lòng thử lại."});
    }finally{setSettingsBusy(false);}
  };
  const submitMemberRequest=async(category:"support"|"bug_report")=>{
    if(!session?.access_token){setNotice("Phiên đăng nhập đã hết hạn.");return;}
    if(requestSubject.trim().length<3||requestMessage.trim().length<10){setNotice("Vui lòng nhập tiêu đề và mô tả ít nhất 10 ký tự.");return;}
    setRequestBusy(true);setNotice("");
    try{
      const response=await fetch(apiUrl("/api/member/requests"),{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({category,subject:requestSubject,message:requestMessage})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Không gửi được yêu cầu.");
      setRequestSubject("");setRequestMessage("");
      setNotice("Đã tiếp nhận yêu cầu #"+String(result.request?.id||"").slice(0,8)+". Bộ phận quản trị có thể tra cứu trong hộp thư yêu cầu.");
    }catch(e){setNotice(e instanceof Error?e.message:"Không gửi được yêu cầu.");}
    finally{setRequestBusy(false);}
  };
  const submitAuth=async()=>{
    if(!supabase){setNotice("Chưa cấu hình Supabase. Kiểm tra biến môi trường trên Vercel.");return;}
    if(!email.trim()||!password){setNotice("Vui lòng nhập email và mật khẩu.");return;}
    if(auth==="register"&&password!==confirmPassword){setNotice("Mật khẩu nhập lại không khớp.");return;}
    if(password.length<6){setNotice("Mật khẩu cần có ít nhất 6 ký tự.");return;}
    setBusy(true);setNotice("");
    try{
      if(auth==="register"){
        const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:(isNativeApp()?WEB_APP_ORIGIN:window.location.origin)+"/auth/callback?next="+encodeURIComponent(window.location.pathname+window.location.search||"/portal/")}});
        if(error)throw error;
        if(data.session)setNotice("Đăng ký thành công. Tài khoản đã đăng nhập.");
        else setNotice("Đã tạo tài khoản. Anh kiểm tra email để xác nhận rồi quay lại đăng nhập nhé.");
      }else{
        const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
        if(error)throw error;
        setNotice("");
      }
    }catch(e){setNotice(e instanceof Error?e.message:"Có lỗi xảy ra, vui lòng thử lại.");}
    finally{setBusy(false);}
  };
  const googleLogin=async()=>{
    if(!supabase){setNotice("Chưa cấu hình Supabase trên Vercel.");return;}
    setBusy(true);
    setNotice("");
    try{
      if(isNativeApp()){
        const {Browser}=await import("@capacitor/browser");
        const {data,error}=await supabase.auth.signInWithOAuth({
          provider:"google",
          options:{skipBrowserRedirect:true,redirectTo:NATIVE_AUTH_REDIRECT,queryParams:{access_type:"offline",prompt:"select_account"}}
        });
        if(error)throw error;
        if(!data.url)throw new Error("Supabase chưa trả về liên kết đăng nhập Google. Kiểm tra Google Provider trong Supabase Authentication.");
        await Browser.open({url:data.url});
        return;
      }
      const {data,error}=await supabase.auth.signInWithOAuth({
        provider:"google",
        options:{redirectTo:(isNativeApp()?WEB_APP_ORIGIN:window.location.origin)+"/auth/callback?next="+encodeURIComponent(window.location.pathname+window.location.search||"/portal/"),queryParams:{access_type:"offline",prompt:"select_account"}}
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
    const resetEmail=(session?.user.email||email).trim();
    if(!resetEmail){setNotice("Không xác định được email nhận liên kết đặt lại mật khẩu.");return;}
    setBusy(true);
    const {error}=await supabase.auth.resetPasswordForEmail(resetEmail,{redirectTo:(isNativeApp()?WEB_APP_ORIGIN:window.location.origin)+"/portal/?tab=password"});
    setNotice(error?error.message:"Đã gửi email đặt lại mật khẩu nếu địa chỉ tồn tại trong hệ thống.");
    setBusy(false);
  };
  const loadWalletSummary=async()=>{
    if(!session?.access_token)return;
    const requestedUserId=session.user.id;
    const requestedToken=session.access_token;
    setWalletLoading(true);
    try{
      const response=await fetch(apiUrl("/api/wallet/summary"),{headers:{Authorization:"Bearer "+requestedToken},cache:"no-store"});
      const result=await response.json();
      if(activeUserIdRef.current!==requestedUserId)return;
      if(!response.ok)throw new Error(result.error||"Không tải được số dư ví.");
      setWalletBalanceVnd(result.balanceVnd??0);
      setWalletTokenBalance(result.tokenBalance??0);
      setWalletTransactions(result.transactions??[]);
    }catch(e){if(activeUserIdRef.current===requestedUserId)setNotice(e instanceof Error?e.message:"Không tải được dữ liệu ví.");}
    finally{if(activeUserIdRef.current===requestedUserId)setWalletLoading(false);}
  };
  const checkDeposit=async()=>{
    if(!session?.access_token||!depositOrder?.orderId)return;
    setCheckingDeposit(true);
    try{
      const response=await fetch(apiUrl(`/api/wallet/deposit-orders/status?orderId=${encodeURIComponent(depositOrder.orderId)}`),{headers:{Authorization:`Bearer ${session.access_token}`},cache:"no-store"});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Không kiểm tra được đơn nạp.");
      setDepositOrder({...depositOrder,status:result.status});
      if(result.status==="paid"){
        await loadWalletSummary();
        setNotice(`Đã xác nhận nạp thành công ${money(result.amountVnd)} và cộng ${Number(result.tokenAmount).toLocaleString("vi-VN")} Token.`);
      }else if(result.status==="pending"){
        setNotice("Ngân hàng/SePay chưa xác nhận giao dịch cho đơn này. Anh vui lòng đợi rồi kiểm tra lại.");
      }else if(result.status==="expired"){
        setNotice("Mã nạp đã hết hạn. Vui lòng tạo mã nạp mới trước khi chuyển khoản.");
      }else{
        setNotice("Đơn nạp đang cần quản trị viên đối soát. Token chưa được cộng tự động.");
      }
    }catch(e){setNotice(e instanceof Error?e.message:"Không kiểm tra được đơn nạp.");}
    finally{setCheckingDeposit(false);}
  };
  const createDepositOrder=async()=>{
    if(!session?.access_token){setNotice("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");return;}
    setCreatingOrder(true);setNotice("");
    try{
      const response=await fetch(apiUrl("/api/wallet/deposit-orders"),{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${session.access_token}`},body:JSON.stringify({amountVnd:depositAmount})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||"Không tạo được mã nạp tiền.");
      setDepositOrder({...result,status:"pending"});
      setNotice("Đã tạo mã nạp tiền riêng cho đơn này. Chỉ chuyển khoản sau khi kiểm tra đúng số tiền và nội dung.");
    }catch(e){setNotice(e instanceof Error?e.message:"Không tạo được mã nạp tiền. Vui lòng thử lại.");}
    finally{setCreatingOrder(false);}
  };
  const loadByokProviders=async()=>{
    if(!session?.access_token)return;
    setByokFeedback(null);
    try{
      const response=await fetch(apiUrl("/api/member/api-keys"),{headers:{Authorization:"Bearer "+session.access_token},cache:"no-store"});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||result.message||"Không tải được danh sách key riêng.");
      setByokProviders(Array.isArray(result.providers)?result.providers:[]);
      setByokLoaded(true);
    }catch(e){setByokLoaded(true);setByokFeedback({kind:"error",text:e instanceof Error?e.message:"Không tải được danh sách key riêng."});}
  };
  const byokRequest=async(provider:string,action:"save"|"test"|"delete")=>{
    if(!session?.access_token)return;
    const draft=byokDrafts[provider]||{apiKey:"",baseUrl:""};
    const providerInfo=byokProviders.find(item=>item.provider===provider);
    if(action==="save" && !draft.apiKey.trim() && !providerInfo?.configured){setByokFeedback({kind:"error",text:"Vui lòng nhập API Key trước khi lưu."});return;}
    if(action==="test" && !draft.apiKey.trim() && !providerInfo?.configured){setByokFeedback({kind:"error",text:"Vui lòng nhập API Key hoặc lưu key trước khi kiểm tra."});return;}
    setByokBusy(provider+":"+action);setByokFeedback(null);
    try{
      let response:Response;
      if(action==="save"){
        response=await fetch(apiUrl("/api/member/api-keys"),{method:"PUT",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({provider,apiKey:draft.apiKey.trim(),baseUrl:draft.baseUrl.trim()||null,isActive:true})});
      }else if(action==="delete"){
        response=await fetch(apiUrl("/api/member/api-keys?provider="+encodeURIComponent(provider)),{method:"DELETE",headers:{Authorization:"Bearer "+session.access_token}});
      }else{
        response=await fetch(apiUrl("/api/member/api-keys/test"),{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},body:JSON.stringify({provider,apiKey:draft.apiKey.trim()||undefined,baseUrl:draft.baseUrl.trim()||undefined})});
      }
      const result=await response.json();
      if(action==="test"){
        if(!response.ok)throw new Error(result.message||result.error||"Không kiểm tra được key.");
        const label=result.status==="valid"?"Hợp lệ":result.status==="insufficient_credit"?"Thiếu credit":result.status==="invalid_key"?"Sai key":"Lỗi";
        setByokFeedback({kind:result.status==="valid"?"success":result.status==="error"?"error":"info",text:`Kiểm tra key ${providerInfo?.label||provider}: ${label} — ${result.message||""}`});
      }else{
        if(!response.ok)throw new Error(result.message||result.error||"Không thực hiện được thao tác.");
        if(action==="delete"){
          setByokDrafts(prev=>({...prev,[provider]:{apiKey:"",baseUrl:""}}));
          setByokFeedback({kind:"success",text:"Đã xóa key của "+(providerInfo?.label||provider)+"."});
        }else{
          setByokDrafts(prev=>({...prev,[provider]:{apiKey:"",baseUrl:draft.baseUrl.trim()}}));
          setByokFeedback({kind:"success",text:"Đã lưu key cho "+(providerInfo?.label||provider)+". Key này sẽ được ưu tiên khi tạo video."});
        }
        await loadByokProviders();
      }
    }catch(e){setByokFeedback({kind:"error",text:e instanceof Error?e.message:"Không thực hiện được thao tác."});}
    finally{setByokBusy("");}
  };
  const logout=async()=>{if(supabase){const {error}=await supabase.auth.signOut();if(error)setNotice(error.message);else setNotice("Đã đăng xuất.");}};

  return <main className="sol-portal dark" style={{"--accent":"#14F1E5"} as CSSProperties}>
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

      .sol-wallet-head{justify-content:flex-start;margin:0 0 10px;min-height:46px}
      .sol-wallet-head .sol-menu{width:46px;height:46px;border:1px solid #14F1E5;background:linear-gradient(145deg,#0d263b,#091827);color:#14F1E5;border-radius:14px;box-shadow:0 0 16px #14F1E544}
      .sol-wallet-page{--w-cyan:#14F1E5;--w-gold:#F6D34A;max-width:980px;min-height:calc(100dvh - 105px);margin:0 auto;padding:8px 2px 34px;color:#F2FBFF;background:radial-gradient(ellipse at 50% 0%,rgba(20,241,229,.12),transparent 42%),linear-gradient(155deg,#091318 0%,#0D1F33 54%,#07121b 100%);border-radius:26px}
      .sol-wallet-title{display:flex;align-items:center;justify-content:center;gap:15px;text-align:left;margin:4px 0 22px}
      .sol-wallet-title-icon{width:64px;height:64px;display:grid;place-items:center;border-radius:19px;background:linear-gradient(145deg,#1BF2F2,#22C3D6);color:#041820;box-shadow:0 0 24px #14F1E566,0 8px 24px #0066e633}
      .sol-wallet-title h1{font-size:clamp(27px,5vw,40px);margin:0;font-weight:850;letter-spacing:-1px;background:linear-gradient(90deg,#fff,#14F1E5);background-clip:text;-webkit-background-clip:text;color:transparent}
      .sol-wallet-title p{margin:6px 0 0;color:#C9E8EF;font-size:14px;line-height:1.5}
      .sol-wallet-balance{display:grid;grid-template-columns:1fr 1fr;gap:0;border:1.5px solid #14F1E5;border-radius:22px;padding:19px 12px;background:linear-gradient(120deg,#0D1F33,#091827);box-shadow:0 0 0 1px #14F1E522,0 0 24px #14F1E533;margin-bottom:24px}
      .sol-wallet-balance-part{display:flex;align-items:center;justify-content:center;gap:13px;min-width:0;color:#F6D34A;padding:4px 8px}
      .sol-wallet-balance-part+.sol-wallet-balance-part{border-left:1px solid #14F1E577;color:#14F1E5}
      .sol-wallet-balance-part div{display:grid;gap:5px;min-width:0}.sol-wallet-balance-part small{font-size:13px;color:#D8EDF2}.sol-wallet-balance-part strong{font-size:clamp(23px,4vw,36px);line-height:1.1;overflow-wrap:anywhere;color:#F6D34A}.sol-wallet-balance-part+.sol-wallet-balance-part strong{color:#14F1E5}
      .sol-wallet-denoms{margin:0 0 24px}.sol-wallet-denoms h2{font-size:20px;margin:0 0 13px;color:#F2FBFF}.sol-wallet-denom-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
      .sol-wallet-denom-grid button{position:relative;min-width:0;min-height:82px;border:1.5px solid #1B8290;border-radius:16px;background:linear-gradient(145deg,#0D1F33,#091827);color:#F2FBFF;padding:10px 6px;display:grid;place-content:center;gap:6px;box-shadow:inset 0 0 12px #14F1E50b}
      .sol-wallet-denom-grid button strong{font-size:clamp(13px,1.8vw,19px);white-space:nowrap}.sol-wallet-denom-grid button span{font-size:clamp(11px,1.4vw,13px);color:#14F1E5}
      .sol-wallet-denom-grid button.chosen{border-color:#14F1E5;box-shadow:0 0 0 1px #14F1E555,0 0 18px #14F1E566;background:linear-gradient(145deg,#123b4b,#0D1F33)}
      .sol-wallet-denom-grid button i{position:absolute;right:-6px;top:-8px;width:24px;height:24px;border-radius:50%;background:#14F1E5;color:#041820;font-style:normal;font-weight:900;display:grid;place-items:center;box-shadow:0 0 12px #14F1E5aa}
      .sol-wallet-qr-panel{max-width:740px;margin:0 auto 18px;padding:20px 16px;border:1.5px solid #14F1E5;border-radius:25px;background:radial-gradient(ellipse at 50% 42%,#123b50 0%,#0D1F33 50%,#091827 100%);box-shadow:0 0 0 1px #14F1E522,0 0 26px #14F1E544;text-align:center}
      .sol-wallet-qr-panel h2{font-size:clamp(19px,3vw,25px);margin:0 0 17px;color:#F2FBFF}
      .sol-wallet-qr-center{width:min(100%,360px);min-height:280px;margin:0 auto 16px;display:grid;place-items:center;position:relative}
      .sol-wallet-qr-center img{display:block;width:min(100%,340px);height:auto;aspect-ratio:1;object-fit:contain;background:#fff;border-radius:18px;padding:9px;box-shadow:0 0 24px #14F1E588}
      .sol-wallet-qr-missing{width:min(100%,340px);min-height:280px;aspect-ratio:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:22px;border:1.5px dashed #14F1E5;border-radius:18px;background:linear-gradient(145deg,#0D1F33,#091827);color:#DFFBFF}
      .sol-wallet-qr-symbol{font-size:58px;line-height:1;color:#14F1E5;text-shadow:0 0 18px #14F1E5}.sol-wallet-qr-missing strong{color:#F2FBFF}.sol-wallet-qr-missing span{font-size:13px;line-height:1.55;color:#B9D6DF}
      .sol-wallet-bankline{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;margin:10px auto 14px;padding:12px 15px;background:linear-gradient(100deg,#0c493f,#0d2c3a);border:1px solid #14F1E5;border-radius:13px;color:#E9FFFF;width:fit-content;max-width:100%;box-shadow:0 0 14px #14F1E522}
      .sol-wallet-bankline strong{font-size:18px;color:#14F1E5}.sol-wallet-bankline span{border-left:1px solid #14F1E577;padding-left:12px;color:#E9F8FC;font-size:13px}
      .sol-wallet-transfer{max-width:560px;margin:0 auto;padding:13px;border:1px solid #14F1E577;border-radius:15px;background:#091827;display:grid;gap:7px}
      .sol-wallet-transfer span{font-size:13px;color:#C9E8EF}.sol-wallet-transfer strong{color:#F6D34A;font-size:clamp(15px,2.5vw,20px);overflow-wrap:anywhere}
      .sol-wallet-transfer button{justify-self:center;margin-top:4px;border:1px solid #14F1E5;border-radius:9px;background:#123b4b;color:#E9FFFF;padding:8px 14px}
      .sol-wallet-amountline{display:grid;grid-template-columns:1fr auto;gap:7px 12px;max-width:560px;margin:14px auto 0;text-align:left;color:#C9E8EF;font-size:14px}.sol-wallet-amountline strong{color:#14F1E5;text-align:right}
      .sol-wallet-notice{border:1px solid #14F1E577;border-radius:18px;padding:15px 18px;background:linear-gradient(145deg,#0D1F33,#091827);color:#DDF5FA;font-size:14px;line-height:1.6;box-shadow:0 0 18px #14F1E51a}.sol-wallet-notice>strong{color:#14F1E5}.sol-wallet-notice ul{margin:7px 0 0;padding-left:22px}.sol-wallet-notice li{margin:5px 0}
      .sol-wallet-cta{width:100%;min-height:54px;margin-top:16px;border:1px solid #6ffff4;border-radius:15px;background:linear-gradient(100deg,#1BF2F2,#22C3D6);color:#041820;font-size:17px;font-weight:850;box-shadow:0 0 22px #14F1E577,0 8px 24px #0066e633}
      @media(max-width:760px){.sol-wallet-page{border-radius:20px}.sol-wallet-denom-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sol-wallet-denom-grid button:last-child{grid-column:1/-1}}
      @media(max-width:560px){.sol-wallet-page{padding:5px 0 calc(22px + env(safe-area-inset-bottom));border-radius:18px}.sol-wallet-title{justify-content:flex-start;margin:6px 10px 17px;gap:11px}.sol-wallet-title-icon{width:50px;height:50px;border-radius:15px;flex:none}.sol-wallet-title h1{font-size:25px}.sol-wallet-title p{font-size:11px;max-width:290px}.sol-wallet-balance{padding:14px 5px;gap:0;border-radius:17px;margin:0 2px 20px}.sol-wallet-balance-part{gap:7px;padding:4px 5px}.sol-wallet-balance-part svg{width:27px;height:27px;flex:none}.sol-wallet-balance-part small{font-size:10px;line-height:1.35}.sol-wallet-balance-part strong{font-size:23px}.sol-wallet-denoms{margin:0 8px 20px}.sol-wallet-denoms h2{font-size:17px}.sol-wallet-denom-grid{gap:9px}.sol-wallet-denom-grid button{min-height:74px;padding:8px 4px;border-radius:13px}.sol-wallet-denom-grid button strong{font-size:15px}.sol-wallet-denom-grid button span{font-size:12px}.sol-wallet-qr-panel{padding:15px 9px;border-radius:19px;margin:0 2px 15px}.sol-wallet-qr-center{width:100%;min-height:230px}.sol-wallet-qr-center img,.sol-wallet-qr-missing{width:min(100%,320px)}.sol-wallet-bankline{gap:7px;padding:10px 9px}.sol-wallet-bankline strong{font-size:16px}.sol-wallet-bankline span{border:0;padding:0;font-size:11px}.sol-wallet-notice{margin:0 2px;padding:13px;font-size:12px}.sol-wallet-cta{margin:14px 2px 0;width:calc(100% - 4px);min-height:52px;font-size:16px}}
      .sol-wallet-head~.sol-layout>section>.sol-row:first-child{display:none!important}
      .sol-portal{--bg:#06151d;--card:linear-gradient(145deg,rgba(10,39,51,.96),rgba(5,24,34,.98));--text:#e8fbff;--muted:#80b8c1;--line:rgba(31,211,224,.32);--soft:rgba(20,218,226,.14);background:radial-gradient(ellipse at 50% -8%,rgba(13,111,129,.24),transparent 48%),linear-gradient(155deg,#06151d 0%,#08212b 54%,#04131c 100%);color:var(--text);min-height:100dvh;height:100dvh;overflow-y:auto;font-family:Inter,Arial,sans-serif}
      .sol-wrap{max-width:1120px;margin:auto;padding:24px 22px 60px}.sol-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:28px}
      .sol-logo{display:flex;align-items:center;gap:11px;font-weight:800;font-size:19px}.sol-mark{width:40px;height:40px;border-radius:13px;background:#10a37f;color:white;display:grid;place-items:center}
      .sol-layout{display:block;min-width:0}.sol-side{position:fixed;z-index:80;left:0;top:0;bottom:0;width:min(310px,86vw);overflow-y:auto;background:var(--card);border-right:1px solid var(--line);padding:calc(18px + env(safe-area-inset-top)) 13px calc(18px + env(safe-area-inset-bottom));transform:translateX(-105%);transition:transform .22s ease;box-shadow:12px 0 40px #0002}.sol-side.open{transform:translateX(0)}.sol-backdrop{position:fixed;inset:0;background:#0008;z-index:70;border:0}.sol-menu{width:42px;height:42px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--text);display:grid;place-items:center}.sol-nav-head{display:flex;align-items:center;justify-content:space-between;margin:0 4px 18px;font-weight:800}.sol-nav-close{border:0;background:transparent;color:var(--text);padding:8px}
      .sol-account-profile{display:flex;flex-direction:column;align-items:center;gap:8px;padding:18px 8px 24px;margin:0 4px 14px;border-bottom:1px solid rgba(20,241,229,.2);text-align:center}
      .sol-account-avatar{width:104px;height:104px;border-radius:50%;overflow:hidden;display:grid;place-items:center;border:2px solid #20dce8;background:rgba(20,218,226,.12);color:#55e8ed}
      .sol-account-avatar img{width:100%;height:100%;object-fit:cover}
      .sol-account-profile strong{font-size:21px;color:#e8fbff}
      .sol-account-profile>span{font-size:14px;color:#b6d5dc;overflow-wrap:anywhere}
      .sol-account-balance{display:flex;align-items:center;gap:9px;margin-top:8px;padding:12px 18px;border:1px solid rgba(31,211,224,.6);border-radius:28px;color:#55e8ed;font-weight:800}
      .sol-account-nav{display:grid;gap:0}
      .sol-account-link{display:flex;align-items:center;gap:16px;width:100%;min-height:64px;padding:12px 15px;border:0;border-bottom:1px solid rgba(20,241,229,.15);background:transparent;color:#d7f4f7;text-align:left;font-size:16px}
      .sol-account-link svg:first-child{color:#39dce4;flex:none}
      .sol-account-link svg:last-child{margin-left:auto;color:#8bd5dc;flex:none}
      .sol-account-link.active{color:#55f2f2;background:linear-gradient(100deg,rgba(16,194,204,.2),rgba(15,86,108,.22))}
      .sol-account-link span{flex:1}
      @media(max-width:760px){.sol-account-profile{padding-top:16px}.sol-account-avatar{width:96px;height:96px}.sol-account-link{min-height:62px}}
      .sol-nav{width:100%;display:flex;align-items:center;gap:11px;padding:12px;border:0;border-radius:10px;background:transparent;color:var(--text);text-align:left;font-weight:600;margin:2px 0}.sol-nav.active{background:var(--soft);color:#0d9474}
      .sol-cardgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.sol-stat{padding:18px;background:var(--card);border:1px solid var(--line);border-radius:16px}.sol-stat small{color:var(--muted)}.sol-stat strong{display:block;font-size:23px;margin:9px 0 3px}
      .sol-input{width:100%;padding:13px 14px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--text);outline:none;margin:8px 0 14px}.sol-input:focus{border-color:#10a37f}
      .sol-muted{color:var(--muted)}.sol-row{display:flex;align-items:center;justify-content:space-between;gap:12px}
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

      /* Approved cyan/navy account interface: consistent across every member section. */
      .sol-portal,.sol-portal.dark{--bg:#06151d;--card:linear-gradient(145deg,rgba(10,39,51,.96),rgba(5,24,34,.98));--text:#e8fbff;--muted:#80b8c1;--line:rgba(31,211,224,.32);--soft:rgba(20,218,226,.14);background:radial-gradient(ellipse at 50% -8%,rgba(13,111,129,.24),transparent 48%),linear-gradient(155deg,#06151d 0%,#08212b 54%,#04131c 100%)!important;color:var(--text)!important}
      .sol-wrap{max-width:980px;padding:calc(18px + env(safe-area-inset-top)) 20px calc(34px + env(safe-area-inset-bottom))}
      .sol-head{justify-content:flex-start;min-height:64px;margin:0 0 24px;padding:0 0 16px;border-bottom:1px solid rgba(20,241,229,.18)}
      .sol-header-title{color:#65e8ed;font-size:clamp(20px,4vw,30px);font-weight:750;letter-spacing:-.5px}
      .sol-wallet-head .sol-menu{width:60px;height:60px}
      .sol-menu{width:60px;height:60px;border:1.5px solid #19e8e8;border-radius:19px;background:linear-gradient(145deg,#0b2b3a,#071b27);color:#26edf0;box-shadow:0 0 18px rgba(20,241,229,.28);flex:none}
      .sol-side{background:linear-gradient(165deg,#0b2b3a 0%,#071b27 58%,#04131d 100%);border-right:1px solid #168c9a;box-shadow:12px 0 44px #0009;color:#e8fbff}
      .sol-nav-head{color:#52e8ed;border-bottom:1px solid rgba(20,241,229,.2);padding:8px 4px 16px}
      .sol-nav{min-height:52px;border:1px solid transparent;border-bottom-color:rgba(20,241,229,.12);border-radius:12px;color:#d7f4f7}
      .sol-nav svg{color:#39dce4}.sol-nav.active{background:linear-gradient(100deg,rgba(16,194,204,.24),rgba(15,86,108,.3));border-color:rgba(20,241,229,.42);color:#55f2f2;box-shadow:0 0 16px rgba(20,241,229,.12)}
      .sol-cardgrid{gap:14px}.sol-stat,.sol-auth{background:linear-gradient(145deg,rgba(10,39,51,.96),rgba(5,24,34,.98));border:1px solid rgba(20,218,226,.38);border-radius:19px;box-shadow:0 0 22px rgba(20,218,226,.08);color:#e8fbff}
      .sol-input{background:#061a25;border-color:#167d8b;color:#e8fbff}.sol-input:focus{border-color:#22e8e8;box-shadow:0 0 0 3px rgba(34,232,232,.12)}
      .sol-action{background:linear-gradient(145deg,#0b3341,#092432);border-color:#168c9a;color:#dffcff}
      .sol-portal h1,.sol-portal h2,.sol-portal h3{color:#3ce6ed}
      .sol-portal table th,.sol-portal table td{border-color:rgba(20,218,226,.2)!important;color:#dff8fb}
      @media(max-width:760px){.sol-wrap{padding:calc(14px + env(safe-area-inset-top)) 20px calc(26px + env(safe-area-inset-bottom))}.sol-head{min-height:64px;margin-bottom:22px}.sol-menu{width:60px;height:60px}}
      .sol-checking{min-height:100dvh;display:grid;place-items:center;padding:calc(24px + env(safe-area-inset-top)) 20px calc(24px + env(safe-area-inset-bottom));text-align:center;color:#f2fbff;background:radial-gradient(ellipse at 50% 0%,rgba(20,241,229,.12),transparent 42%),linear-gradient(155deg,#091318 0%,#0D1F33 54%,#07121b 100%)}
      .sol-checking p{margin:0;font-size:15px}

      /* iOS account menu: keep the drawer above its backdrop and make every row tappable. */
      .sol-backdrop{z-index:2147483000!important;pointer-events:auto!important;touch-action:manipulation!important}
      .sol-side{z-index:2147483001!important;pointer-events:auto!important;isolation:isolate;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
      .sol-side button,.sol-side a,.sol-account-nav,.sol-account-link,.sol-nav{position:relative;z-index:1;pointer-events:auto!important;touch-action:manipulation!important;-webkit-tap-highlight-color:transparent}
\n    `}</style>
    <div className="sol-wrap">
      {logged&&<>
      <header className={"sol-head "+(tab==="wallet"?"sol-wallet-head":"")}>
        <><button className="sol-menu" aria-label="Mở menu" onClick={()=>setDrawerOpen(true)}><Menu size={22}/></button><span className="sol-header-title">{nav.find(n=>n[0]===tab)?.[1]}</span><button type="button" className="sol-portal-back" onClick={()=>window.location.assign("/video-studio/")} aria-label="Quay lại Video AI Studio">← Video AI</button></>
      </header>
      </>}
      {!authReady?<section className="sol-checking" role="status" aria-live="polite"><p>Đang kiểm tra tài khoản...</p></section>:!logged?<section className="sol-login-page"><div className="sol-login-inner">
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
      </div></section>:      <div className="sol-layout">{drawerOpen&&<button className="sol-backdrop" aria-label="Đóng menu" onClick={()=>setDrawerOpen(false)}/>}<aside className={"sol-side "+(drawerOpen?"open":"")}>
        {tab==="wallet"?<>
          <div className="sol-nav-head"><span>Danh mục</span><button className="sol-nav-close" aria-label="Đóng menu" onClick={()=>setDrawerOpen(false)}><X size={19}/></button></div>
          {nav.map(([id,label,I])=><button key={id} className={"sol-nav "+(tab===id?"active":"")} onClick={()=>{setDrawerOpen(false);selectTab(id);}}><I size={18}/>{label}</button>)}
        </>:<>
          <div className="sol-nav-head"><span>Tài khoản</span><button className="sol-nav-close" aria-label="Đóng menu" onClick={()=>setDrawerOpen(false)}><X size={19}/></button></div>
          <div className="sol-account-profile">
            <div className="sol-account-avatar">{profileAvatar?<img src={profileAvatar} alt="Ảnh đại diện"/>:<UserRound size={34}/>}</div>
            <strong>{profileName||session?.user.user_metadata?.display_name||session?.user.email?.split("@")[0]||"Thành viên"}</strong>
            <span>{session?.user.email}</span>
            <div className="sol-account-balance"><Coins size={17}/> Số dư: {walletTokenBalance.toLocaleString("vi-VN")} Token</div>
          </div>
          <nav className="sol-account-nav">
            {[[UserRound,"Chỉnh sửa thông tin","profile"],[LockKeyhole,"Đổi mật khẩu","password"],[Coins,"Nạp tiền","wallet"],[History,"Lịch sử giao dịch","history"],[Code2,"Tích hợp API","api"],[Settings,"Cài đặt","settings"],[Headset,"Liên hệ admin","support"],[TriangleAlert,"Báo lỗi","report"]].map(([I,label,id]:any)=><button type="button" key={id} className={"sol-account-link "+(tab===id?"active":"")} onClick={()=>{setDrawerOpen(false);selectTab(id);}}><I size={19}/><span>{label}</span><ChevronRight size={19}/></button>)}
          </nav>
        </>}
      </aside>
      <section style={{minWidth:0}}>{tab!=="wallet"&&<div className="sol-row" style={{marginBottom:18}}><div><h1 style={{fontSize:25,margin:"0 0 5px"}}>{nav.find(n=>n[0]===tab)?.[1]}</h1><p className="sol-muted" style={{margin:0,fontSize:13}}>{session?.user.email}</p></div></div>}
      {tab==="developer"&&<div style={{...panel,background:"#0D1F33",color:"#e8f6f7",border:"1px solid #164257"}}>
        <div><h3 style={{margin:"0 0 5px",color:"#14F1E5"}}><Code2 size={20} style={{verticalAlign:"middle",marginRight:8}}/>Chế độ nhà phát triển</h3><p style={{margin:0,color:"#a8c2ca",fontSize:13}}>Khu vực quản trị được bảo vệ bằng mật khẩu riêng.</p></div>
        {!developerUnlocked?<div style={{maxWidth:440,marginTop:20,display:"grid",gap:10}}><label htmlFor="sol-admin-password">Mật khẩu quản trị</label><input id="sol-admin-password" className="sol-input" type="password" autoComplete="current-password" value={developerPassword} onChange={e=>setDeveloperPassword(e.target.value)} placeholder="Nhập mật khẩu admin" style={{background:"#091827",color:"#e8f6f7",borderColor:"#205064"}}/><button type="button" disabled={developerLoading||!developerPassword} onClick={loadDeveloperDevices} style={{...btn,background:"linear-gradient(90deg,#1BF2F2,#22C3D6)",color:"#06252c"}}>{developerLoading?"Đang xác thực…":"Xác thực quản trị"}</button></div>:
        <><div className="sol-row" style={{gap:12,flexWrap:"wrap",marginTop:18}}><span style={{color:"#a8c2ca",fontSize:13}}>Đã xác thực quản trị</span><div style={{display:"flex",gap:8}}><button type="button" onClick={loadDeveloperDevices} disabled={developerLoading} style={{...btn,background:"linear-gradient(90deg,#1BF2F2,#22C3D6)",color:"#06252c"}}>{developerLoading?"Đang tải…":"Làm mới"}</button><button type="button" className="sol-action" onClick={()=>{setDeveloperUnlocked(false);setDeveloperPassword("");setDeveloperSelected(null);setDeveloperHistory(null);setDeveloperDevices([]);}} style={{color:"#14F1E5"}}>Khóa quản trị</button></div></div>
        {!developerSelected?<div style={{display:"grid",gap:10,marginTop:18}}>{developerDevices.length===0?<p style={{color:"#a8c2ca"}}>Chưa có thiết bị được ghi nhận. Thiết bị sẽ xuất hiện sau khi người dùng đăng nhập và mở ứng dụng.</p>:developerDevices.map((device:any)=><button key={device.id} type="button" onClick={()=>openDeveloperDevice(device)} style={{display:"flex",alignItems:"center",gap:13,textAlign:"left",padding:15,borderRadius:15,border:"1px solid #205064",background:"#102b40",color:"#e8f6f7"}}><span style={{width:42,height:42,borderRadius:12,display:"grid",placeItems:"center",background:"#123e50",color:"#14F1E5"}}><Phone size={22}/></span><span style={{flex:1,minWidth:0}}><b>{device.device_name}</b><small style={{display:"block",color:"#a8c2ca"}}>{device.display_name||"Tài khoản"} · {new Date(device.last_seen_at).toLocaleString("vi-VN")}</small></span><ChevronRight color="#14F1E5"/></button>)}</div>:
        <div style={{marginTop:18}}><button className="sol-action" type="button" onClick={()=>{setDeveloperSelected(null);setDeveloperHistory(null);}} style={{marginBottom:15,color:"#14F1E5"}}>← Quay lại danh sách thiết bị</button><h3>{developerSelected.device_name}</h3><p style={{color:"#a8c2ca",fontSize:13}}>Tài khoản: {developerHistory?.profile?.display_name||developerSelected.user_id}</p>{developerLoading?<p>Đang tải lịch sử…</p>:developerHistory&&<><div style={{display:"flex",gap:12,flexWrap:"wrap",margin:"14px 0"}}><div style={{background:"#102b40",padding:14,borderRadius:12}}>Số dư ví<br/><b>{money(Number(developerHistory.wallet?.balance_vnd||0))}</b></div><div style={{background:"#102b40",padding:14,borderRadius:12}}>Token<br/><b>{Number(developerHistory.wallet?.token_balance||0).toLocaleString("vi-VN")}</b></div></div>{!developerHistory.transactions?.length?<p style={{color:"#a8c2ca"}}>Tài khoản này chưa có giao dịch.</p>:<div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}><thead><tr style={{textAlign:"left",borderBottom:"1px solid #205064"}}><th style={{padding:10}}>Thời gian</th><th style={{padding:10}}>Nội dung</th><th style={{padding:10,textAlign:"right"}}>Số tiền</th></tr></thead><tbody>{developerHistory.transactions.map((tx:any)=><tr key={tx.id} style={{borderBottom:"1px solid #205064"}}><td style={{padding:10,whiteSpace:"nowrap"}}>{new Date(tx.created_at).toLocaleString("vi-VN")}</td><td style={{padding:10}}>{tx.description||tx.transaction_type}</td><td style={{padding:10,textAlign:"right",whiteSpace:"nowrap"}}>{money(Number(tx.amount_vnd||0))}</td></tr>)}</tbody></table></div>}</>}</div>}</>}
      </div>}
      {tab==="profile"&&<div style={panel}><h3 style={{marginTop:0}}>Chỉnh sửa thông tin</h3><div style={{display:"grid",gap:14,maxWidth:560}}><div style={{display:"flex",alignItems:"center",gap:16,flexWrap:"wrap"}}><div style={{width:88,height:88,borderRadius:"50%",overflow:"hidden",border:"2px solid var(--line)",background:"var(--soft)",display:"grid",placeItems:"center"}}>{avatarFile?<img src={URL.createObjectURL(avatarFile)} alt="Ảnh đại diện mới" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:profileAvatar?<img src={profileAvatar} alt="Ảnh đại diện" style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<UserRound size={38}/>}</div><label className="sol-action" style={{display:"inline-flex",alignItems:"center",gap:8,cursor:"pointer"}}><Camera size={17}/> Chọn ảnh đại diện<input type="file" accept="image/jpeg,image/png,image/webp" style={{display:"none"}} onChange={e=>setAvatarFile(e.target.files?.[0]||null)}/></label></div><label>Tên hiển thị</label><input className="sol-input" maxLength={40} value={profileName} onChange={e=>setProfileName(e.target.value)} placeholder="Nhập tên hiển thị"/><label>Email tài khoản</label><input className="sol-input" value={session?.user.email||""} disabled/><button style={btn} disabled={profileBusy} onClick={saveProfile}><Save size={16} style={{verticalAlign:"middle",marginRight:7}}/>{profileBusy?"Đang lưu…":"Lưu thông tin"}</button><small className="sol-muted">Ảnh JPG, PNG hoặc WebP, tối đa 2 MB.</small></div></div>}
      {tab==="password"&&<div style={panel}><h3 style={{marginTop:0}}>Đổi mật khẩu</h3><div style={{display:"grid",gap:12,maxWidth:480}}><label>Mật khẩu hiện tại</label><input className="sol-input" type="password" autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} placeholder="Nhập mật khẩu hiện tại"/><label>Mật khẩu mới</label><input className="sol-input" type="password" autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="Ít nhất 8 ký tự"/><label>Nhập lại mật khẩu mới</label><input className="sol-input" type="password" autoComplete="new-password" value={confirmNewPassword} onChange={e=>setConfirmNewPassword(e.target.value)} placeholder="Xác nhận mật khẩu mới"/><button style={btn} disabled={passwordBusy} onClick={changePassword}>{passwordBusy?"Đang cập nhật…":"Cập nhật mật khẩu"}</button><button className="sol-action" onClick={resetPassword} disabled={busy}>Gửi liên kết đặt lại qua email</button></div></div>}
      {tab==="api"&&<div style={panel}><h3 style={{marginTop:0}}>Tích hợp API (BYOK)</h3><p className="sol-muted">Lưu API Key riêng của anh để tạo video bằng credit của anh. Khi có key đang kích hoạt, tạo video sẽ dùng key đó và không trừ Token nội bộ. Khóa được mã hóa ở server và chỉ hiển thị dạng mask.</p>{byokFeedback&&<p role="status" aria-live="polite" style={{padding:12,borderRadius:10,background:byokFeedback.kind==="success"?"#123b2c":byokFeedback.kind==="error"?"#451f27":"#123452",color:byokFeedback.kind==="success"?"#8ce5b4":byokFeedback.kind==="error"?"#ffb4bd":"#9fe8ff",overflowWrap:"anywhere",fontSize:13}}>{byokFeedback.text}</p>}{!byokLoaded&&<p className="sol-muted">Đang tải danh sách provider…</p>}{byokProviders.map(info=>{const draft=byokDrafts[info.provider]||{apiKey:"",baseUrl:""};const busyPrefix=byokBusy.split(":")[0]===info.provider?byokBusy:"";return <section key={info.provider} style={{border:"1px solid var(--line)",borderRadius:14,padding:16,marginTop:14,background:"var(--soft)"}}><div className="sol-row" style={{alignItems:"flex-start",flexWrap:"wrap",gap:8}}><div><strong>{info.label}</strong>{info.isActive&&<span style={{marginLeft:8,fontSize:11,padding:"2px 8px",borderRadius:20,background:"#103f33",color:"#7ef0c4"}}>Đang kích hoạt</span>}<p className="sol-muted" style={{margin:"4px 0 0",fontSize:13}}>{info.description}</p></div>{info.configured&&<button type="button" className="sol-action" disabled={Boolean(busyPrefix)} onClick={()=>void byokRequest(info.provider,"delete")} style={{color:"#ff9aa5",borderColor:"#7a3a42"}}>{busyPrefix===info.provider+":delete"?"Đang xóa…":"Xóa"}</button>}</div><div style={{marginTop:10}}><label htmlFor={"byok-key-"+info.provider}>API Key {info.configured?"(để trống để giữ key đã lưu)":""}</label><input id={"byok-key-"+info.provider} className="sol-input" type="password" autoComplete="off" value={draft.apiKey} onChange={e=>setByokDrafts(prev=>({...prev,[info.provider]:{apiKey:e.target.value,baseUrl:draft.baseUrl}}))} placeholder={info.configured?"Đã lưu: "+(info.maskedKey||"••••••••"):"Nhập API Key"}/>{info.configured&&<p className="sol-muted" style={{margin:"-8px 0 12px",fontSize:12}}>Key đã lưu: <b>{info.maskedKey||"••••••••"}</b>{info.updatedAt?" · cập nhật "+new Date(info.updatedAt).toLocaleString("vi-VN"):""}</p>}{(!info.configured||info.requiresBaseUrl)&&<><label htmlFor={"byok-url-"+info.provider}>Base URL {info.requiresBaseUrl?"(bắt buộc)":"(tùy chọn)"}</label><input id={"byok-url-"+info.provider} className="sol-input" type="url" value={draft.baseUrl} onChange={e=>setByokDrafts(prev=>({...prev,[info.provider]:{apiKey:draft.apiKey,baseUrl:e.target.value}}))} placeholder={info.baseUrl||info.defaultBaseUrl||"https://..."}/></>}</div><div style={{display:"flex",gap:10,flexWrap:"wrap"}}><button type="button" style={{...btn,opacity:busyPrefix?0.7:1}} disabled={Boolean(busyPrefix)} onClick={()=>void byokRequest(info.provider,"save")}>{busyPrefix===info.provider+":save"?"Đang lưu…":"Lưu"}</button><button type="button" className="sol-action" disabled={Boolean(busyPrefix)} onClick={()=>void byokRequest(info.provider,"test")}>{busyPrefix===info.provider+":test"?"Đang kiểm tra…":"Kiểm tra key"}</button></div></section>;})}</div>}
      {tab==="report"&&<div style={panel}><h3 style={{marginTop:0}}>Báo lỗi</h3><p className="sol-muted">Mô tả lỗi gặp phải, thao tác dẫn đến lỗi và kết quả mong muốn. Yêu cầu sẽ được lưu vào hộp thư quản trị.</p><div style={{display:"grid",gap:12,maxWidth:620}}><label>Tiêu đề lỗi</label><input className="sol-input" maxLength={160} value={requestSubject} onChange={e=>setRequestSubject(e.target.value)} placeholder="Ví dụ: Không mở được mục nạp tiền"/><label>Mô tả chi tiết</label><textarea className="sol-input" rows={5} maxLength={5000} value={requestMessage} onChange={e=>setRequestMessage(e.target.value)} placeholder="Các bước tái hiện lỗi, thiết bị/trình duyệt và thông báo lỗi…"/><button style={btn} disabled={requestBusy} onClick={()=>submitMemberRequest("bug_report")}>{requestBusy?"Đang gửi…":"Gửi báo lỗi"}</button></div></div>}
      {tab==="settings"&&<div style={{...panel,maxWidth:760}}><h3 style={{marginTop:0}}>Cài đặt</h3><p className="sol-muted" style={{fontSize:13,marginTop:-8}}>Chế độ tối và ngôn ngữ được áp dụng ngay, tự lưu trên thiết bị và đồng bộ với tài khoản. Các tùy chọn khác được lưu bằng nút bên dưới.</p><div style={{display:"grid",gap:22}}>
<section><div className="sol-muted" style={{fontSize:12,fontWeight:700,marginBottom:10}}>DEV</div><label style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,padding:14,borderRadius:14,background:"var(--soft)"}}><span style={{display:"flex",alignItems:"center",gap:12}}><Code2 size={21}/> Chế độ nhà phát triển</span><input type="checkbox" checked={developerMode} onChange={e=>{const enabled=e.target.checked;setDeveloperMode(enabled);if(enabled){selectTab("developer");}}}/></label></section>
<section><div className="sol-muted" style={{fontSize:12,fontWeight:700,marginBottom:10}}>NGÔN NGỮ</div><div style={{...panel,padding:0,overflow:"hidden"}}>{[["vi","Tiếng Việt"],["en","English"]].map(([value,label])=><button key={value} type="button" onClick={()=>changeLanguage(value as "vi"|"en")} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",padding:16,border:0,borderBottom:value==="vi"?"1px solid var(--line)":0,background:"transparent",color:"var(--text)",textAlign:"left"}}>{label}<span style={{color:language===value?"#1684ef":"var(--muted)"}}>{language===value?"●":"○"}</span></button>)}</div></section>
<section><div className="sol-muted" style={{fontSize:12,fontWeight:700,marginBottom:10}}>PHÁP LÝ & CHÍNH SÁCH</div><div style={{...panel,padding:0,overflow:"hidden"}}>{[["terms","Điều khoản & Điều kiện"],["privacy","Chính sách Bảo mật"],["refund","Chính sách Hoàn tiền"]].map(([id,label])=><button key={id} type="button" onClick={()=>setPolicyOpen(id as "terms"|"privacy"|"refund")} style={{width:"100%",padding:16,display:"flex",justifyContent:"space-between",border:0,borderBottom:"1px solid var(--line)",background:"transparent",color:"var(--text)",textAlign:"left"}}>{label}<ChevronRight size={18}/></button>)}</div></section>
<section><div className="sol-muted" style={{fontSize:12,fontWeight:700,marginBottom:10}}>THÔNG TIN</div><div style={panel}>Phiên bản<br/><small className="sol-muted">GPT-6.2 Sol · 2026.12</small></div></section>
<label style={{display:"flex",alignItems:"center",gap:10}}><input type="checkbox" checked={emailNotifications} onChange={e=>setEmailNotifications(e.target.checked)}/> Nhận thông báo tài khoản qua email</label>
<button style={btn} disabled={settingsBusy} onClick={saveSettings}>{settingsBusy?"Đang lưu…":"Lưu cài đặt"}</button>{settingsFeedback&&<p role="status" aria-live="polite" style={{margin:"-10px 0 0",padding:12,borderRadius:10,background:settingsFeedback.kind==="success"?"#123b2c":"#451f27",color:settingsFeedback.kind==="success"?"#8ce5b4":"#ffb4bd",overflowWrap:"anywhere"}}>{settingsFeedback.text}</p>}
<button type="button" onClick={logout} style={{width:"100%",padding:14,borderRadius:12,border:"1px solid #b94b55",background:"transparent",color:"#e36b75",fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:9}}><LogOut size={18}/> Đăng xuất</button>
</div>{policyOpen&&<div role="dialog" aria-modal="true" style={{position:"fixed",inset:0,zIndex:1000,background:"#0009",display:"grid",placeItems:"center",padding:18}}><div style={{...panel,width:"min(560px,100%)",maxHeight:"80dvh",overflow:"auto"}}><div className="sol-row"><h3>{policyOpen==="terms"?"Điều khoản & Điều kiện":policyOpen==="privacy"?"Chính sách Bảo mật":"Chính sách Hoàn tiền"}</h3><button className="sol-action" onClick={()=>setPolicyOpen(null)}><X size={18}/></button></div><div style={{fontSize:14,lineHeight:1.75}}>
{policyOpen==="terms"?<>
<p><b>Ngày cập nhật: 28/12/2026</b></p>
<p>Chào mừng anh/chị đến với GPT-6.2 Sol. Khi tạo tài khoản hoặc sử dụng GPT-6.2 Sol và Video AI Studio, anh/chị xác nhận đã đọc và đồng ý với các điều khoản dưới đây.</p>
<h4>1. Phạm vi dịch vụ</h4><p>GPT-6.2 Sol cung cấp trò chuyện AI, tạo video từ văn bản hoặc hình ảnh và tiện ích liên quan. Một số tính năng sử dụng mô hình hoặc hạ tầng của nhà cung cấp bên thứ ba.</p>
<h4>2. Tài khoản và bảo mật</h4><ul><li>Cung cấp thông tin đăng ký chính xác, bảo mật mật khẩu và chịu trách nhiệm với hoạt động phát sinh từ tài khoản.</li><li>Không chia sẻ, mua bán, cho thuê tài khoản hoặc dùng tài khoản để né giới hạn, gây ảnh hưởng đến người khác.</li><li>Thông báo cho quản trị viên khi nghi ngờ tài khoản bị truy cập trái phép.</li></ul>
<h4>3. Token và giá dịch vụ</h4><ul><li>Token là đơn vị sử dụng tính năng, không phải tiền gửi hoặc tiền pháp định và không mặc nhiên quy đổi thành tiền mặt.</li><li>Tỷ lệ nạp hiện tại: 1 Token tương ứng 250 VNĐ.</li><li>Giá tạo video phụ thuộc mô hình và tùy chọn; cần kiểm tra giá trước khi xác nhận.</li><li>Quy tắc Tạo lại: lần đầu tính giá mô hình; lần thứ hai miễn phí; lần thứ ba 5 Token; lần thứ tư 7 Token; lần thứ năm 9 Token.</li></ul>
<h4>4. Nạp tiền và xác minh giao dịch</h4><ul><li>Chuyển đúng số tiền và nội dung chuyển khoản riêng được tạo cho đơn nạp.</li><li>Token chỉ được cộng sau khi ngân hàng/SePay xác nhận giao dịch hợp lệ và khớp thông tin đơn.</li><li>Ảnh chụp biên lai không thay thế xác nhận giao dịch từ hệ thống.</li><li>Chuyển sai số tiền hoặc nội dung cần liên hệ quản trị viên để đối soát.</li></ul>
<h4>5. Nội dung và kết quả AI</h4><ul><li>Anh/chị phải có quyền hợp pháp đối với văn bản, hình ảnh, âm thanh hoặc dữ liệu tải lên.</li><li>Không tải lên nội dung xâm phạm quyền riêng tư, bản quyền hoặc quyền hợp pháp của người khác.</li><li>Kết quả AI có thể sai hoặc không phù hợp; hãy kiểm tra trước khi công bố hoặc sử dụng cho mục đích quan trọng.</li></ul>
<h4>6. Hành vi bị nghiêm cấm</h4><ul><li>Lừa đảo, đe dọa, quấy rối, xâm hại người khác hoặc thực hiện hành vi trái pháp luật.</li><li>Tạo/phát tán nội dung xâm hại trẻ em hoặc tình dục không có sự đồng thuận.</li><li>Phát tán mã độc, tấn công hệ thống, can thiệp thanh toán, khai thác lỗi hoặc làm gián đoạn dịch vụ.</li></ul>
<h4>7. Gián đoạn và tạm ngừng</h4><p>Dịch vụ có thể gián đoạn để bảo trì hoặc do sự cố nhà cung cấp. Tài khoản có thể bị giới hạn khi có dấu hiệu gian lận, vi phạm điều khoản, rủi ro an toàn hoặc yêu cầu hợp pháp.</p>
<h4>8. Bên thứ ba và cập nhật</h4><p>Mô hình AI, xác thực, lưu trữ hoặc thanh toán có thể do bên thứ ba cung cấp và chịu điều khoản riêng. Điều khoản có thể được cập nhật khi dịch vụ hoặc pháp luật thay đổi.</p>
<h4>9. Liên hệ</h4><p>Email <a href="mailto:Phucdevios@gmail.com" style={{color:"#14b8a6"}}>Phucdevios@gmail.com</a>; Zalo <a href="https://zalo.me/84368296478" target="_blank" rel="noopener noreferrer" onClick={e=>{if(isNativeApp()){e.preventDefault();openExternalUrl("https://zalo.me/84368296478");}}} style={{color:"#14b8a6"}}>84368296478</a>; điện thoại 0368 296 478.</p>
</>:policyOpen==="privacy"?<>
<p><b>Ngày cập nhật: 28/12/2026</b></p>
<p>Chính sách này giải thích cách GPT-6.2 Sol thu thập, sử dụng, lưu trữ, bảo vệ và chia sẻ dữ liệu cá nhân khi anh/chị sử dụng website, GPT Chat và Video AI Studio.</p>
<h4>1. Dữ liệu có thể được thu thập</h4><ul><li><b>Tài khoản:</b> email đăng nhập, mã định danh, tên hiển thị, ảnh đại diện và thông tin hồ sơ.</li><li><b>Sử dụng dịch vụ:</b> lựa chọn cài đặt, lịch sử giao dịch, số dư Token, mã đơn nạp, yêu cầu hỗ trợ và thông tin kỹ thuật cần thiết.</li><li><b>Nội dung gửi lên:</b> câu lệnh, văn bản, hình ảnh hoặc tệp dùng để trò chuyện và tạo video.</li><li><b>Thanh toán:</b> số tiền, nội dung chuyển khoản, mã giao dịch và trạng thái đối soát từ ngân hàng/SePay. Ứng dụng không yêu cầu mật khẩu ngân hàng hoặc OTP.</li></ul>
<h4>2. Mục đích sử dụng</h4><ul><li>Tạo, xác thực tài khoản, hiển thị hồ sơ và đồng bộ cài đặt.</li><li>Cung cấp GPT Chat, Video AI Studio và xử lý yêu cầu tạo nội dung.</li><li>Ghi nhận nạp tiền, cộng/trừ Token, đối soát và ngăn chặn gian lận.</li><li>Phản hồi hỗ trợ, xử lý lỗi, bảo vệ hệ thống và thực hiện nghĩa vụ pháp lý.</li></ul>
<h4>3. Nhà cung cấp có thể xử lý dữ liệu</h4><p>Dữ liệu cần thiết có thể được xử lý bởi Supabase (xác thực, cơ sở dữ liệu, lưu trữ), nhà cung cấp mô hình AI/A6API để xử lý câu lệnh và tạo kết quả, cùng ngân hàng/SePay để xác minh giao dịch. Các bên này xử lý dữ liệu theo vai trò, điều kiện dịch vụ và quy định áp dụng; một số dữ liệu có thể được xử lý ngoài Việt Nam.</p>
<h4>4. Nội dung trò chuyện và tệp tải lên</h4><p>Nội dung nhập vào có thể được chuyển đến nhà cung cấp mô hình AI tương ứng để tạo câu trả lời hoặc video. Anh/chị nên tránh gửi mật khẩu, dữ liệu cá nhân nhạy cảm, bí mật kinh doanh hoặc thông tin của người khác khi chưa có căn cứ phù hợp. Việc lưu giữ nội dung phụ thuộc tính năng và cấu hình hệ thống.</p>
<h4>5. Lưu trữ và bảo vệ</h4><p>Chúng tôi áp dụng các biện pháp phù hợp như kiểm soát truy cập và xác thực tài khoản. Dữ liệu được giữ trong thời gian cần thiết để cung cấp dịch vụ, duy trì hồ sơ giao dịch, xử lý hỗ trợ, bảo vệ hệ thống hoặc đáp ứng nghĩa vụ pháp luật. Không có phương thức lưu trữ nào bảo đảm an toàn tuyệt đối.</p>
<h4>6. Quyền của người dùng</h4><ul><li>Yêu cầu xem, cập nhật hoặc sửa thông tin hồ sơ.</li><li>Gửi yêu cầu liên quan đến truy cập, hạn chế hoặc xóa dữ liệu cá nhân theo quy định pháp luật.</li><li>Một số hồ sơ giao dịch có thể cần được giữ lại để giải quyết tranh chấp hoặc tuân thủ pháp luật.</li><li>Có thể ngừng sử dụng dịch vụ; việc đóng tài khoản không tự động xóa dữ liệu bắt buộc lưu giữ.</li></ul>
<h4>7. Cookie và bộ nhớ thiết bị</h4><p>Ứng dụng có thể dùng bộ nhớ trình duyệt để duy trì phiên đăng nhập, ghi nhớ ngôn ngữ, giao diện và cài đặt. Xóa dữ liệu trình duyệt có thể khiến anh/chị phải đăng nhập hoặc thiết lập lại lựa chọn.</p>
<h4>8. Cập nhật và liên hệ</h4><p>Chính sách có thể được cập nhật và phiên bản mới sẽ được đăng tại mục này. Yêu cầu về dữ liệu cá nhân: Email <a href="mailto:Phucdevios@gmail.com" style={{color:"#14b8a6"}}>Phucdevios@gmail.com</a>; Zalo <a href="https://zalo.me/84368296478" target="_blank" rel="noopener noreferrer" onClick={e=>{if(isNativeApp()){e.preventDefault();openExternalUrl("https://zalo.me/84368296478");}}} style={{color:"#14b8a6"}}>84368296478</a>; điện thoại 0368 296 478.</p>
<p className="sol-muted" style={{fontSize:12}}>Bản dự thảo cần được rà soát để khớp chính xác cấu hình lưu trữ, thời hạn lưu dữ liệu và nhà cung cấp thực tế trước khi công bố.</p>
</>:<>
<p><b>Ngày cập nhật: 28/12/2026</b></p>
<p>Chính sách này quy định cách GPT-6.2 Sol tiếp nhận và xử lý yêu cầu hoàn tiền liên quan đến nạp tiền, Token và dịch vụ AI. Chính sách được áp dụng cùng Điều khoản & Điều kiện và không làm mất quyền bắt buộc của người tiêu dùng theo pháp luật.</p>
<h4>1. Nguyên tắc xử lý</h4><ul><li>Mỗi yêu cầu được kiểm tra theo mã đơn, giao dịch ngân hàng, trạng thái cộng Token, lịch sử sử dụng và tình trạng cung cấp dịch vụ.</li><li>Không tự động hoàn tiền chỉ dựa trên ảnh chụp biên lai; giao dịch cần được xác minh.</li><li>Quyền khiếu nại và quyền hoàn trả bắt buộc theo pháp luật vẫn được bảo lưu.</li></ul>
<h4>2. Trường hợp được tiếp nhận xem xét</h4><ul><li>Ngân hàng đã trừ tiền nhưng đơn nạp không được ghi nhận sau khi xác minh.</li><li>Giao dịch bị trừ tiền hai lần hoặc thu cao hơn số tiền của đơn.</li><li>Lỗi kỹ thuật khiến dịch vụ đã thanh toán không được cung cấp và không thể khắc phục hợp lý.</li><li>Token bị trừ sai do lỗi hệ thống hoặc kết quả giao dịch khác với thông tin xác nhận.</li><li>Các trường hợp khác mà pháp luật hoặc thỏa thuận yêu cầu hoàn trả.</li></ul>
<h4>3. Giao dịch cần đối soát</h4><p>Nếu chuyển sai số tiền, sai/thiếu nội dung chuyển khoản hoặc đơn đã hết hạn, hệ thống không tự động cộng Token. Anh/chị gửi mã đơn và chứng từ để quản trị viên kiểm tra với ngân hàng/SePay. Kết quả phụ thuộc khả năng xác minh, tình trạng tiền đã nhận và quy định pháp luật.</p>
<h4>4. Trường hợp thường không đủ điều kiện</h4><ul><li>Token đã được cộng đúng và đã sử dụng dịch vụ theo yêu cầu, trừ trường hợp lỗi hoặc pháp luật quy định khác.</li><li>Đổi ý sau khi dịch vụ số đã được cung cấp đúng mô tả, không có lỗi thuộc trách nhiệm nhà cung cấp, trong phạm vi pháp luật cho phép.</li><li>Không cung cấp thông tin cần thiết để xác minh sau khi được yêu cầu hợp lý.</li><li>Tài khoản bị hạn chế do gian lận không tự động tạo quyền hoàn tiền; yêu cầu vẫn được đánh giá theo giao dịch thực tế và pháp luật.</li></ul>
<h4>5. Cách gửi yêu cầu</h4><p>Liên hệ Email <a href="mailto:Phucdevios@gmail.com" style={{color:"#14b8a6"}}>Phucdevios@gmail.com</a>, Zalo <a href="https://zalo.me/84368296478" target="_blank" rel="noopener noreferrer" onClick={e=>{if(isNativeApp()){e.preventDefault();openExternalUrl("https://zalo.me/84368296478");}}} style={{color:"#14b8a6"}}>84368296478</a> hoặc điện thoại 0368 296 478. Cung cấp:</p><ul><li>Email hoặc mã tài khoản (không gửi mật khẩu/OTP).</li><li>Mã đơn, số tiền, thời điểm và nội dung chuyển khoản.</li><li>Mã tham chiếu ngân hàng hoặc chứng từ đã che thông tin nhạy cảm không cần thiết.</li><li>Mô tả lỗi, số Token bị ảnh hưởng và yêu cầu mong muốn.</li></ul>
<h4>6. Tiếp nhận và kết quả</h4><p>Quản trị viên kiểm tra dữ liệu đơn hàng, nhật ký hệ thống và thông tin đối soát; có thể yêu cầu bổ sung tài liệu. Khi chấp thuận, phương thức và thời gian hoàn/điều chỉnh sẽ được thông báo theo khả năng của ngân hàng, đơn vị thanh toán và quy định áp dụng. Nếu không chấp thuận, anh/chị có thể yêu cầu giải thích và bổ sung chứng cứ.</p>
<h4>7. Hoàn tiền và Token</h4><p>Token là đơn vị sử dụng dịch vụ, không phải tiền gửi ngân hàng. Hoàn tiền nạp, khôi phục Token và điều chỉnh số dư là các cách xử lý khác nhau; phương án áp dụng phụ thuộc tình trạng giao dịch, mức độ sử dụng và quy định pháp luật.</p>
<h4>8. Cập nhật</h4><p>Chính sách có thể được cập nhật khi quy trình thanh toán hoặc pháp luật thay đổi. Mọi quyền bắt buộc của người tiêu dùng theo pháp luật vẫn được bảo lưu.</p>
<p className="sol-muted" style={{fontSize:12}}>Bản dự thảo cần được quản trị viên rà soát theo quy trình thanh toán thực tế và nghĩa vụ pháp lý trước khi công bố chính thức.</p>
</>}
</div></div></div>}</div>}

      {tab==="overview"&&<><div className="sol-cardgrid"><div className="sol-stat"><Wallet color="#10a37f"/><small>Số dư ví</small><strong>{walletLoading?"…":money(walletBalanceVnd)}</strong><small>VNĐ khả dụng</small></div><div className="sol-stat"><Coins color="#d69e28"/><small>Token còn lại</small><strong>{walletLoading?"…":walletTokenBalance.toLocaleString("vi-VN")}</strong><small>Token khả dụng</small></div><div className="sol-stat"><KeyRound color="#4788d8"/><small>Key kích hoạt</small><strong>0</strong><small>0 đang hoạt động</small></div></div><div style={{...panel,marginTop:16}}><h3 style={{marginTop:0}}>Bắt đầu sử dụng</h3><p className="sol-muted">Kích hoạt key hoặc nạp số dư để sử dụng các dịch vụ AI.</p><div className="sol-row" style={{justifyContent:"flex-start",flexWrap:"wrap"}}><button style={btn} onClick={()=>selectTab("activate")}>Kích hoạt key</button><button className="sol-action" onClick={()=>selectTab("wallet")}>Nạp tiền</button></div></div></>}
      {tab==="activate"&&<div style={panel}><h3 style={{marginTop:0}}>Kích hoạt key</h3><p className="sol-muted">Nhập key riêng được cấp sau khi mua để liên kết với tài khoản.</p><input className="sol-input" value={key} onChange={e=>setKey(e.target.value)} placeholder="SOL-XXXX-XXXX-XXXX"/><button style={btn} onClick={()=>setNotice("Phần xác thực key sẽ được nối với cơ sở dữ liệu ở bước tiếp theo.")}>Xác nhận kích hoạt</button></div>}
      {tab==="wallet"&&<section className="sol-wallet-page">
        <div className="sol-wallet-title"><div className="sol-wallet-title-icon"><Wallet size={30}/></div><div><h1>Ví &amp; Nạp tiền</h1><p>Nạp tiền để nhận Token và sử dụng các tính năng cao cấp</p></div></div>
        <div className="sol-wallet-balance"><div className="sol-wallet-balance-part"><Coins size={38}/><div><small>Số dư hiện tại</small><strong>{walletLoading?"…":money(walletBalanceVnd)}</strong></div></div><div className="sol-wallet-balance-part"><Sparkles size={38}/><div><small>Token tương đương</small><strong>{walletLoading?"…":walletTokenBalance.toLocaleString("vi-VN")+" Token"}</strong></div></div></div>
        <section className="sol-wallet-denoms"><h2>▣　Chọn mệnh giá nạp tiền</h2><div className="sol-wallet-denom-grid">{[50000,100000,200000,500000,1000000].map(amount=><button key={amount} type="button" className={depositAmount===amount?"chosen":""} onClick={()=>{setDepositAmount(amount);setDepositOrder(null);}}><strong>{money(amount)}</strong><span>≈ {(amount/250).toLocaleString("vi-VN")} Token</span>{depositAmount===amount&&<i>✓</i>}</button>)}</div></section>
        <section className="sol-wallet-qr-panel"><h2>▣　Quét mã QR để chuyển khoản</h2><div className="sol-wallet-qr-center">{qrAvailable?<img src="/IMG_5362.jpeg" alt="Mã QR chuyển khoản MB Bank" onError={()=>setQrAvailable(false)}/>:<div className="sol-wallet-qr-missing"><span className="sol-wallet-qr-symbol">▦</span><strong>Chưa có ảnh QR thanh toán thật</strong><span>Ảnh QR MB Bank chưa tải được. Vui lòng kiểm tra lại tệp IMG_5362.jpeg trong thư mục public.</span></div>}</div><div className="sol-wallet-bankline"><strong>MB Bank</strong><span>Chủ tài khoản ngân hàng: <b>BUI VAN PHUC</b> · GPT-6.2 Sol</span></div><div className="sol-wallet-transfer"><span>Nội dung chuyển khoản:</span><strong>{depositOrder?.transferCode||"Chưa tạo mã nạp tiền"}</strong><button type="button" onClick={createDepositOrder} disabled={creatingOrder}>{creatingOrder?"Đang tạo…":"Tạo mã nạp tiền"}</button><button type="button" disabled={!depositOrder} onClick={()=>{if(depositOrder){navigator.clipboard?.writeText(depositOrder.transferCode);setNotice("Đã sao chép mã chuyển khoản.");}}}>Sao chép</button>{depositOrder&&<small style={{flexBasis:"100%"}}>Mã hết hạn: {new Date(depositOrder.expiresAt).toLocaleString("vi-VN")}</small>}{depositOrder?.status&&<small style={{flexBasis:"100%"}}>Trạng thái: {depositOrder.status==="paid"?"Đã thanh toán":depositOrder.status==="pending"?"Đang chờ thanh toán":depositOrder.status==="expired"?"Đã hết hạn":"Cần đối soát"}</small>}</div><div className="sol-wallet-amountline"><span>Số tiền cần chuyển</span><strong>{money(depositAmount)}</strong><span>Token dự kiến</span><strong>{(depositAmount/250).toLocaleString("vi-VN")} Token</strong></div></section>
        <div className="sol-wallet-notice"><strong>ⓘ　Lưu ý quan trọng</strong><ul><li>Chuyển đúng số tiền và chính xác nội dung chuyển khoản hiển thị ở trên.</li><li>Chuyển sai hoặc thiếu nội dung sẽ không được tự động cộng Token; cần liên hệ quản trị viên để đối soát.</li><li>Vui lòng chờ 1–3 phút để giao dịch được ghi nhận sau khi ngân hàng xác nhận. Token chỉ được cộng sau khi giao dịch được xác minh.</li><li>Mỗi lần nạp hãy tạo mã riêng và nhập đúng mã đó khi chuyển khoản. Quét QR NAPAS tĩnh có thể không phát sinh webhook từ SePay; để tự động đối soát, cần kiểm tra loại giao dịch QR với ngân hàng/SePay trước.</li></ul></div><button type="button" className="sol-wallet-cta" onClick={checkDeposit} disabled={!depositOrder||checkingDeposit}>{checkingDeposit?"Đang kiểm tra…":"✓　Kiểm tra giao dịch"}</button>
      </section>}
      {tab==="tokens"&&<section style={panel}><h3 style={{marginTop:0}}>Mua Token</h3><p className="sol-muted">Chọn gói nạp. 1 Token = 250đ; thanh toán và đối soát được thực hiện trong Ví & Nạp tiền.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(135px,1fr))",gap:12,marginTop:18}}>{[50000,100000,200000,500000,1000000].map(amount=><button key={amount} type="button" className="sol-action" style={{display:"grid",gap:7,padding:16,textAlign:"left",border:"1px solid #176b68",background:"#0D1F33",color:"#e8f6f7"}} onClick={()=>{setDepositAmount(amount);setDepositOrder(null);selectTab("wallet");}}><strong style={{fontSize:17,color:"#14F1E5"}}>{money(amount)}</strong><span>{(amount/250).toLocaleString("vi-VN")} Token</span><small>Chọn gói này →</small></button>)}</div><button type="button" className="sol-wallet-cta" style={{marginTop:18}} onClick={()=>selectTab("wallet")}>Tiếp tục đến Ví & Nạp tiền</button></section>}
      {tab==="history"&&<div style={panel}><div className="sol-row"><h3 style={{marginTop:0}}>Lịch sử giao dịch</h3><button className="sol-action" onClick={loadWalletSummary} disabled={walletLoading}>{walletLoading?"Đang tải…":"Làm mới"}</button></div>{walletTransactions.length===0?<p className="sol-muted">Chưa có giao dịch nào.</p>:<div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}><thead><tr style={{textAlign:"left",borderBottom:"1px solid var(--line)"}}><th style={{padding:"10px 6px"}}>Thời gian</th><th style={{padding:"10px 6px"}}>Nội dung</th><th style={{padding:"10px 6px",textAlign:"right"}}>Số tiền</th></tr></thead><tbody>{walletTransactions.map(tx=><tr key={tx.id} style={{borderBottom:"1px solid var(--line)"}}><td style={{padding:"11px 6px",whiteSpace:"nowrap"}}>{new Date(tx.createdAt).toLocaleString("vi-VN")}</td><td style={{padding:"11px 6px"}}>{tx.description|| (tx.type==="deposit"?"Nạp tiền":"Giao dịch")}</td><td style={{padding:"11px 6px",textAlign:"right",whiteSpace:"nowrap",fontWeight:700,color:tx.type==="deposit"?"#10a37f":"var(--text)"}}>{tx.type==="deposit"?"+":"−"}{money(Math.abs(tx.amountVnd))}</td></tr>)}</tbody></table></div>}</div>}
      {tab==="support"&&<div style={panel}><h3 style={{marginTop:0}}>Liên hệ admin</h3><p className="sol-muted">Anh có thể liên hệ quản trị viên qua một trong ba kênh dưới đây.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:12,margin:"18px 0 24px"}}><a href="mailto:Phucdevios@gmail.com" className="sol-action" style={{display:"flex",alignItems:"center",gap:12,padding:16,border:"1px solid var(--line)",borderRadius:14,textDecoration:"none",color:"inherit"}}><Mail size={23}/><span><b style={{display:"block"}}>Gmail</b><small className="sol-muted">Phucdevios@gmail.com</small></span></a><a href="https://zalo.me/84368296478" target="_blank" rel="noopener noreferrer" onClick={e=>{if(isNativeApp()){e.preventDefault();openExternalUrl("https://zalo.me/84368296478");}}} className="sol-action" style={{display:"flex",alignItems:"center",gap:12,padding:16,border:"1px solid var(--line)",borderRadius:14,textDecoration:"none",color:"inherit"}}><MessageCircle size={23}/><span><b style={{display:"block"}}>Zalo</b><small className="sol-muted">zalo.me/84368296478</small></span></a><a href="tel:+84368296478" className="sol-action" style={{display:"flex",alignItems:"center",gap:12,padding:16,border:"1px solid var(--line)",borderRadius:14,textDecoration:"none",color:"inherit"}}><Phone size={23}/><span><b style={{display:"block"}}>Điện thoại</b><small className="sol-muted">0368 296 478</small></span></a></div><div style={{borderTop:"1px solid var(--line)",paddingTop:18}}><h4 style={{margin:"0 0 8px"}}>Hoặc gửi yêu cầu hỗ trợ</h4><p className="sol-muted">Nội dung sẽ được lưu trong hệ thống để quản trị viên tiếp nhận.</p><div style={{display:"grid",gap:12,maxWidth:620}}><label>Tiêu đề</label><input className="sol-input" maxLength={160} value={requestSubject} onChange={e=>setRequestSubject(e.target.value)} placeholder="Anh cần hỗ trợ về…"/><label>Nội dung</label><textarea className="sol-input" rows={5} maxLength={5000} value={requestMessage} onChange={e=>setRequestMessage(e.target.value)} placeholder="Mô tả yêu cầu cần admin hỗ trợ…"/><button style={btn} disabled={requestBusy} onClick={()=>submitMemberRequest("support")}>{requestBusy?"Đang gửi…":"Gửi yêu cầu hỗ trợ"}</button></div></div></div>}
      {notice&&<p className="sol-muted" style={{fontSize:12,marginTop:14}}>{notice}</p>}
      <p className="sol-muted" style={{fontSize:11,marginTop:20}}>© GPT-6.2 Sol · Quản lý tài khoản và dịch vụ AI.</p>
      </section></div>}
    </div>
  </main>;
}
