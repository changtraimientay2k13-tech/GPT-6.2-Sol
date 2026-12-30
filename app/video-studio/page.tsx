"use client";
import {useEffect,useState} from "react";
import {createPortal} from "react-dom";
import {getSupabaseBrowserClient} from "../../lib/supabase/client";
import {observeSolTranslations} from "../../lib/i18n";
import {freePixazoVideoModel,isPixazoVideoModel,PIXAZO_VIDEO_SECONDS,retryTokenCost,VIDEO_PRICE_VND,videoTokenCost,videoTokenCostForDuration} from "../../lib/video-pricing";
import {apiUrl} from "../../lib/api-base";
import {isNativeApp,openExternalUrl,saveVideoFile} from "../../lib/native";
import {ArrowLeft,Menu,Clapperboard,ImagePlus,Loader2,Download,Sparkles,Video,X,UserRound,LockKeyhole,Coins,History,Code2,Settings,Headset,TriangleAlert,ChevronRight} from "lucide-react";
type Model={id:string;label?:string;priceVnd:number|null;tokenCost:number|null;fixedSeconds?:number;textOnly?:boolean;billing?:string};
const CARTOON_STYLE_IMAGE = "/cartoon-style.svg";

type Job={id:string;recordId?:string;rootId?:string;providerJobId?:string;model:string;prompt:string;status:string;videoUrl?:string;size?:string|null;createdAt:number;tokenCost?:number;retryNumber?:number;retryAvailable?:boolean;retryCost?:number|null;billing?:string;error?:string|null;errorCode?:string|null};
function aspectRatioForSize(size?:string|null){if(size==="720x1280")return "9:16";if(size==="1024x1024")return "1:1";return "16:9";}
function VideoCardPlayer({url,aspectRatio="16:9",onRetry}:{url?:string;aspectRatio?:string;onRetry?:()=>void}){
 const [failed,setFailed]=useState(false),[reloadKey,setReloadKey]=useState(0);
 const ratio=aspectRatio.replace(":"," / ");
 if(!url||failed)return <div className="studio-video-fallback" role="status"><p>Không phát trực tiếp được trên WebView (CORS hoặc link hết hạn).</p><div className="studio-video-fallback-actions">{url&&<button type="button" className="studio-save" onClick={()=>openExternalUrl(url)}>Mở video</button>}<button type="button" className="studio-retry" onClick={()=>{setFailed(false);setReloadKey(k=>k+1);onRetry?.();}}>Tải lại</button></div></div>;
 return <div className="studio-video-frame" style={{aspectRatio:ratio}}><video key={`${url}-${reloadKey}`} className="studio-video" src={url} playsInline controls preload="metadata" onError={()=>setFailed(true)}/></div>;
}
export default function VideoStudio(){
 const [models,setModels]=useState<Model[]>([]),[model,setModel]=useState(""),[prompt,setPrompt]=useState(""),[seconds,setSeconds]=useState("5"),[ratio,setRatio]=useState("16:9"),[image,setImage]=useState<File|null>(null),[jobs,setJobs]=useState<Job[]>([]),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[accessToken,setAccessToken]=useState(""),[embedded,setEmbedded]=useState(false);
 const [selectedStyle,setSelectedStyle]=useState("Tự nhiên"),[mode,setMode]=useState<"text"|"image">("text");
 const [accountOpen,setAccountOpen]=useState(false),[accountName,setAccountName]=useState(""),[accountEmail,setAccountEmail]=useState(""),[accountAvatar,setAccountAvatar]=useState(""),[tokenBalance,setTokenBalance]=useState<number|null>(null);
 const [savingId,setSavingId]=useState(""),[savedId,setSavedId]=useState(""),[notice,setNotice]=useState("");
 const selected=models.find(x=>x.id===model),isPixazo=isPixazoVideoModel(model),price=selected?.priceVnd??null,tokenCost=isPixazo?0:price===null?(selected?.tokenCost??null):videoTokenCostForDuration(price,Number(seconds)),effectiveSeconds=isPixazo?String(PIXAZO_VIDEO_SECONDS):seconds,size=ratio==="9:16"?"720x1280":ratio==="1:1"?"1024x1024":"1280x720";
 useEffect(()=>{setEmbedded(new URLSearchParams(window.location.search).get("embed")==="1");},[]);
 useEffect(()=>observeSolTranslations(),[]);
 useEffect(()=>{
  let alive=true;
  let activeUserId:string|null=null;
  let authSubscription:{unsubscribe:()=>void}|null=null;
  async function init(){
   const supabase=getSupabaseBrowserClient();
   if(!supabase){window.location.replace("/portal/?next=%2Fvideo-studio%2F");return;}
   const clearAccountState=()=>{
    setAccountOpen(false);setBusy(false);setAccessToken("");setJobs([]);setModels([]);setModel("");setTokenBalance(null);
    setAccountName("");setAccountEmail("");setAccountAvatar("");setError("");
   };
   const {data:{subscription}}=supabase.auth.onAuthStateChange((event,nextSession)=>{
    // Only a real sign-out ends this page. Other auth events with a null session
    // must not leave the UI in a half-cleared state.
    if(event==="SIGNED_OUT"){
     sessionStorage.removeItem("sol-last-auth-user-id");
     activeUserId=null;clearAccountState();setLoading(true);
     window.location.replace("/portal/?next=%2Fvideo-studio%2F");return;
    }
    if(!nextSession)return;
    const nextUserId=nextSession.user.id;
    const previousUserId=sessionStorage.getItem("sol-last-auth-user-id");
    if(previousUserId&&previousUserId!==nextUserId){
     // A -> sign-out -> B can cross the portal route, so compare the tab-scoped
     // identity marker as well as this component's in-memory user id.
     sessionStorage.setItem("sol-last-auth-user-id",nextUserId);
     activeUserId=nextUserId;clearAccountState();setLoading(true);
     window.location.replace(window.location.href);
     return;
    }
    sessionStorage.setItem("sol-last-auth-user-id",nextUserId);
    if(activeUserId&&nextUserId!==activeUserId){
     clearAccountState();setLoading(true);
     activeUserId=nextUserId;
     window.location.replace(window.location.href);
     return;
    }
    activeUserId=nextUserId;
    setAccessToken(nextSession.access_token);
   });
   authSubscription=subscription;
   try{
    const {data,error:sessionError}=await supabase.auth.getSession();
    if(!alive)return;
    if(sessionError||!data.session){
     clearAccountState();
     window.location.replace("/portal/?next=%2Fvideo-studio%2F");return;
    }
    const token=data.session.access_token;
    const user=data.session.user;
    if(activeUserId&&activeUserId!==user.id){
     clearAccountState();
     window.location.replace("/video-studio/");return;
    }
    activeUserId=user.id;
    sessionStorage.setItem("sol-last-auth-user-id",user.id);
    setAccessToken(token);
    setAccountEmail(user.email||"");
    setAccountName(String(user.user_metadata?.display_name||user.user_metadata?.full_name||user.user_metadata?.name||user.email?.split("@")[0]||"Thành viên"));
    setAccountAvatar(String(user.user_metadata?.avatar_url||user.user_metadata?.picture||""));
    // Authentication is complete. Never block the whole Studio UI on profile,
    // wallet, history, or provider API requests; those services may be slow.
    setLoading(false);
    void (async()=>{
     const [{data:profile},{data:wallet}]=await Promise.all([
      supabase.from("profiles").select("display_name,avatar_url").eq("id",user.id).maybeSingle(),
      supabase.from("wallets").select("token_balance").eq("user_id",user.id).maybeSingle()
     ]);
     if(!alive||activeUserId!==user.id)return;
     if(profile?.display_name)setAccountName(profile.display_name);
     if(profile?.avatar_url)setAccountAvatar(profile.avatar_url);
     if(wallet&&typeof wallet.token_balance==="number")setTokenBalance(wallet.token_balance);
    })().catch(()=>{});
    void (async()=>{
     try{
      const hr=await fetch(apiUrl("/api/video/history"),{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});
      const hd=await hr.json();
      if(hr.ok&&alive&&activeUserId===user.id){
       const restored:Job[]=(hd.jobs||[]).map((j:any)=>({id:j.id,recordId:j.recordId,rootId:j.rootId,providerJobId:j.providerJobId,model:j.model,prompt:j.prompt,status:j.status,videoUrl:j.videoUrl,size:j.size??null,createdAt:j.createdAt,tokenCost:j.tokenCost,retryNumber:j.retryNumber,retryAvailable:j.retryAvailable,retryCost:j.retryCost,billing:j.billing,error:j.error??null,errorCode:j.errorCode??null}));
       setJobs(restored);
       restored.filter(j=>j.providerJobId&&!j.videoUrl&&!["completed","succeeded","success","failed","error","cancelled","provider_error"].includes(j.status.toLowerCase())).forEach(j=>void poll(j,token));
      }
     }catch{}
    })();
    void (async()=>{
     try{
      const r=await fetch(apiUrl("/api/video/models"),{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});
      const d=await r.json();
      if(!r.ok)throw Error(d.error||"Không tải được model");
      if(alive&&activeUserId===user.id){
       const available=d.models?.length?d.models:[freePixazoVideoModel(),...Object.entries(VIDEO_PRICE_VND).map(([id,priceVnd])=>({id,priceVnd,tokenCost:videoTokenCost(priceVnd)}))];
       setModels(available);if(available.length)setModel(current=>current||available[0].id);
       if(!d.models?.length)setError(d.error||"OpenRouter chưa trả danh sách model; đang hiển thị model Pixazo miễn phí và 18 model/giá đã cấu hình để anh chọn.");
      }
     }catch(e){
      if(alive&&activeUserId===user.id){
       const configured=[freePixazoVideoModel(),...Object.entries(VIDEO_PRICE_VND).map(([id,priceVnd])=>({id,priceVnd,tokenCost:videoTokenCost(priceVnd)}))];
       setModels(configured);if(configured.length)setModel(current=>current||configured[0].id);
       setError((e instanceof Error?e.message:"Không tải được model")+" · Đang hiển thị model Pixazo miễn phí và bảng 18 model/giá đã cấu hình.");
      }
     }
    })();
   }catch(e){
    if(alive){setError(e instanceof Error?e.message:"Không kiểm tra được phiên đăng nhập.");setLoading(false);}
   }finally{if(alive)setLoading(false);}
  }
  void init();
  return()=>{alive=false;authSubscription?.unsubscribe();};
 },[]);
 
 async function poll(job:Job,token:string){
  const terminalStatuses=["completed","succeeded","success","failed","error","cancelled"];
  for(let i=0;i<90;i++){
   await new Promise(r=>setTimeout(r,8000));
   try{
    const r=await fetch(apiUrl(`/api/video/status/${encodeURIComponent(job.providerJobId||job.id)}`),{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){
     if(r.status>=400&&r.status<500){
      const message=String(d.error||d.message||"Không kiểm tra được trạng thái video.");
      setError(message);
      setJobs(old=>old.map(x=>x.id===job.id?{...x,status:"failed",retryAvailable:false,error:message,errorCode:d.code?String(d.code):x.errorCode}:x));
      return;
     }
     continue;
    }
    const status=String(d.status||d.state||"in_progress"),url=d.video_url||d.metadata?.video_url||d.data?.[0]?.video_url||d.output?.url;
    const failureMessage=d.error?String(d.error):null,failureCode=d.error_code||d.provider_error?.code||null;
    setJobs(old=>old.map(x=>x.id===job.id?{...x,status,videoUrl:url||x.videoUrl,retryAvailable:(x.retryNumber??0)<4&&x.billing!=="free"&&terminalStatuses.includes(status.toLowerCase()),retryCost:x.billing==="byok"?0:retryTokenCost((x.retryNumber??0)+1),error:failureMessage??x.error,errorCode:failureCode?String(failureCode):x.errorCode}:x));
    if(terminalStatuses.includes(status.toLowerCase())){
     const wr=await fetch(apiUrl("/api/wallet/summary"),{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});
     if(wr.ok){const wd=await wr.json();setTokenBalance(wd.tokenBalance??null);}
     return;
    }
   }catch{}
  }
 }
 async function create(){if(!model||!prompt.trim()||(!isPixazo&&price===null)||tokenCost===null||busy)return;if(isPixazo&&mode!=="text"){setError("LTX Video 2.5 (Pixazo - 5s Free) chỉ hỗ trợ Text-to-Video.");return;}if(mode==="image"&&!image){setError("Vui lòng chọn ảnh tham chiếu để sử dụng Image-to-Video.");return;}if(!accessToken){setError("Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.");return;}const okConfirm=isPixazo?confirm("Tạo video miễn phí 5 giây bằng LTX Video 2.5 (Pixazo - 5s Free)?"):confirm("Chi phí: "+tokenCost.toLocaleString("vi-VN")+" Token ("+(tokenCost*250).toLocaleString("vi-VN")+"đ). Xác nhận tạo video?");if(!okConfirm)return;setBusy(true);setError("");const f=new FormData();f.set("model",model);f.set("prompt",`${prompt.trim()}${selectedStyle?`, phong cách ${selectedStyle.toLowerCase()}`:""}`);f.set("seconds",effectiveSeconds);f.set("size",size);f.set("mode",isPixazo?"text":mode);if(image)f.set("image",image);const requestKey=crypto.randomUUID();try{const r=await fetch(apiUrl("/api/video/generate"),{method:"POST",headers:{Authorization:`Bearer ${accessToken}`,"X-Request-Id":requestKey},body:f}),d=await r.json();if(!r.ok)throw Error(d.error||"Không tạo được video");const id=String(d.id||d.task_id||"");if(!id)throw Error("OpenRouter không trả mã tác vụ. Kiểm tra dashboard trước khi thử lại.");const job:Job={id,recordId:d.recordId,providerJobId:id,model,prompt:prompt.trim(),status:d.status||"queued",size,createdAt:Date.now(),tokenCost:d.tokenCost??tokenCost,retryNumber:0,retryAvailable:false,retryCost:null,billing:d.billing};setJobs(old=>[job,...old]);setPrompt("");const wr=await fetch(apiUrl("/api/wallet/summary"),{headers:{Authorization:`Bearer ${accessToken}`},cache:"no-store"});if(wr.ok){const wd=await wr.json();setTokenBalance(wd.tokenBalance??null);}void poll(job,accessToken);}catch(e){setError(e instanceof Error?e.message:"Đã xảy ra lỗi");}finally{setBusy(false);}}
 async function retry(job:Job){
  if(busy||!accessToken||!job.recordId)return;
  const nextNumber=(job.retryNumber??0)+1,cost=job.billing==="byok"?0:retryTokenCost(nextNumber);if(cost===null)return;
  if(!confirm("Tạo lại video lần "+nextNumber+"? Chi phí: "+(cost===0?"MIỄN PHÍ":cost+" Token")+"."))return;
  setBusy(true);setError("");
  try{
   const r=await fetch(apiUrl("/api/video/retry"),{method:"POST",headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json","X-Request-Id":crypto.randomUUID()},body:JSON.stringify({jobId:job.recordId})});
   const d=await r.json();if(!r.ok)throw Error(d.error||"Không tạo lại được video");
   const id=String(d.id||d.task_id||"");if(!id)throw Error("OpenRouter chưa trả mã tác vụ.");
   const rootId=job.rootId||job.recordId;
   const next:Job={id,recordId:d.recordId,rootId,providerJobId:id,model:job.model,prompt:job.prompt,status:d.status||"queued",size:job.size,createdAt:Date.now(),tokenCost:d.tokenCost??cost,retryNumber:d.retryNumber??nextNumber,retryAvailable:false,retryCost:null,billing:d.billing};
   setJobs(old=>[next,...old.map(x=>(x.rootId||x.recordId)===rootId?{...x,retryAvailable:false}:x)]);
   const wr=await fetch(apiUrl("/api/wallet/summary"),{headers:{Authorization:"Bearer "+accessToken},cache:"no-store"});if(wr.ok){const wd=await wr.json();setTokenBalance(wd.tokenBalance??null);}
   void poll(next,accessToken);
  }catch(e){setError(e instanceof Error?e.message:"Không tạo lại được video");}finally{setBusy(false);}
 }
 async function saveVideo(job:Job){
  if(!job.videoUrl||savingId)return;
  setSavingId(job.id);setNotice("");setError("");
  try{
   const result=await saveVideoFile(job.videoUrl);
   if(result==="saved"){setSavedId(job.id);setNotice(isNativeApp()?"Đã lưu video vào Ảnh.":"Đã tải video về máy.");}
   else if(result==="downloaded"){setSavedId(job.id);setNotice("Đã tải video về máy.");}
   else setNotice("Đã mở video. Bấm giữ để lưu hoặc chia sẻ video.");
  }catch{
   setError("Không lưu được video vào Ảnh. Vui lòng cho phép ứng dụng truy cập Ảnh trong Cài đặt rồi thử lại.");
  }finally{setSavingId("");}
 }
 if(loading)return <main className={"account-check-screen"+(embedded?" embedded":"")} role="status" aria-live="polite"><p>Đang kiểm tra tài khoản...</p></main>;
 return <main className={"studio-page"+(embedded?" embedded":"")}><header className="studio-header"><div className="studio-header-left"><button type="button" className="studio-menu-button" aria-label="Mở menu tài khoản" aria-expanded={accountOpen} onClick={()=>setAccountOpen(true)}><Menu size={23}/></button><div className="studio-page-title">Video AI Studio</div></div><button type="button" className="studio-back-button" onClick={()=>window.location.assign("/")} aria-label="Quay lại GPT Chat" title="Quay lại GPT Chat"><ArrowLeft size={20}/></button></header><div className="studio-content"><section className="studio-intro"><div className="studio-hero-art"><div className="studio-film-ribbon">✦ &nbsp; VIDEO AI &nbsp; ✦</div><div className="studio-play-orb"><Video size={34}/></div></div><h1>Video AI <span>Studio</span></h1><p>Tạo video AI chuyên nghiệp<br/> nhanh chóng và dễ dàng</p></section><section className="studio-card"><div className="studio-tabs"><button type="button" className={mode==="text"?"active":""} aria-pressed={mode==="text"} onClick={()=>setMode("text")}><Video size={16}/> Text-to-Video</button><button type="button" className={mode==="image"?"active":""} aria-pressed={mode==="image"} disabled={isPixazo} onClick={()=>{if(!isPixazo)setMode("image");}}><ImagePlus size={16}/> Image-to-Video</button></div><label className="studio-label">✦ &nbsp; Nhập mô tả video của bạn</label><textarea className="studio-prompt" rows={4} value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Ví dụ: Một cô gái xinh đẹp đang nhảy múa trên bãi biển..."/><div className="studio-style-heading"><Settings size={17}/> Chọn phong cách</div><div className="studio-style-grid">{[{name:"Tự nhiên",image:"https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=360&auto=format&fit=crop"},{name:"Hoạt hình",image:CARTOON_STYLE_IMAGE},{name:"Điện ảnh",image:"https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=360&auto=format&fit=crop"},{name:"3D",image:"https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=360&auto=format&fit=crop"}].map(style=><button type="button" key={style.name} className={"studio-style-card"+(selectedStyle===style.name?" selected":"")} onClick={()=>setSelectedStyle(style.name)}><img src={style.image} alt={style.name}/><span>{style.name}</span></button>)}</div>{!isPixazo&&<><label className="studio-label">{mode==="image"?"Ảnh tham chiếu (bắt buộc)":"Ảnh tham chiếu (không bắt buộc)"}</label><label className="studio-upload"><ImagePlus size={19}/><span>{image?image.name:(mode==="image"?"Chọn ảnh để tạo Image-to-Video":"Có thể thêm ảnh tham chiếu")}</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={e=>{const file=e.target.files?.[0]||null;if(file&&(!["image/jpeg","image/png","image/webp","image/gif"].includes(file.type)||file.size>4*1024*1024)){setError("Ảnh phải là JPG, PNG, WEBP hoặc GIF và tối đa 4 MB.");e.target.value="";return;}setError("");setImage(file);}}/></label></>}<div className="studio-options"><div><label className="studio-label">Model video</label><select value={model} onChange={e=>{const next=e.target.value;setModel(next);if(isPixazoVideoModel(next))setMode("text");}} disabled={loading}>{models.map(x=><option key={x.id} value={x.id}>{x.label||x.id}</option>)}</select></div><div><label className="studio-label">Thời lượng</label><select value={effectiveSeconds} onChange={e=>setSeconds(e.target.value)} disabled={isPixazo}><option value="5">5 giây</option><option value="10">10 giây</option><option value="15">15 giây</option><option value="20">20 giây</option></select></div><div><label className="studio-label">Tỷ lệ</label><select value={ratio} onChange={e=>setRatio(e.target.value)}><option value="16:9">Ngang 16:9</option><option value="9:16">Dọc 9:16</option><option value="1:1">Vuông 1:1</option></select></div></div><div className="studio-price"><div><small>Chi phí dự kiến / lượt</small><strong>{tokenCost===null?"Chưa có giá xác minh":tokenCost.toLocaleString("vi-VN")+" Token"}</strong></div><small>{isPixazo?"Miễn phí bằng gói Pixazo · cố định 5 giây, Text-to-Video.":tokenCost===null?"Tạm khóa tạo video để tránh trừ tiền không rõ giá.":"Tương đương "+(tokenCost*250).toLocaleString("vi-VN")+"đ · giá theo bảng giá Video AI."}</small></div>{error&&<div className="studio-error">{error}</div>}<button className="studio-create" disabled={!model||!prompt.trim()||(!isPixazo&&price===null)||tokenCost===null||busy||(mode==="image"&&!image)||(isPixazo&&mode!=="text")} onClick={create}>{busy?<><Loader2 className="spin" size={18}/> Đang gửi...</>:<><Sparkles size={18}/> Xác nhận & tạo video</>}</button>{loading&&<p className="studio-hint">Đang tải danh sách model video...</p>}{!loading&&!models.length&&<p className="studio-hint">Chưa nhận được model video. Cần xác minh danh mục model/endpoint của OpenRouter.</p>}</section><section className="studio-history"><h2>Video của anh</h2>{notice&&<p className="studio-notice">{notice}</p>}{!jobs.length?<div className="studio-empty"><Clapperboard size={26}/><p>Video đã tạo sẽ xuất hiện ở đây.</p></div>:jobs.map(j=><article className="studio-job" key={j.id}><div>{!!j.videoUrl&&["completed","succeeded","success"].includes(j.status.toLowerCase())&&<VideoCardPlayer url={j.videoUrl} aspectRatio={aspectRatioForSize(j.size)}/>}<strong>{j.prompt}</strong><small>{j.model} · {new Date(j.createdAt).toLocaleString("vi-VN")}</small><span className="studio-status">{j.status}</span>{j.retryAvailable&&<button type="button" className="studio-retry" disabled={busy} onClick={()=>void retry(j)}>Tạo lại · {j.retryCost===0?"Miễn phí":(j.retryCost??0)+" Token"}</button>}</div>{j.videoUrl?<button type="button" className="studio-save" disabled={savingId===j.id} onClick={()=>void saveVideo(j)}><Download size={16}/> {savingId===j.id?"Đang lưu...":savedId===j.id?"Đã lưu":"Lưu video"}</button>:<span className="studio-wait">{j.status==="submission_unknown"?"Cần admin đối soát":j.status==="failed"||j.status==="error"||j.status==="cancelled"?"Đã thất bại":"Đang xử lý"}</span>}{j.error&&<p className="studio-job-error">{j.errorCode?`[${j.errorCode}] `:""}{j.error}</p>}</article>)}</section><p className="studio-footnote">Giá lấy từ bảng giá Video AI đã cấu hình. Không gửi lại tác vụ nếu lần trước chưa rõ trạng thái để tránh phát sinh phí trùng.</p></div>{accountOpen&&typeof document!=="undefined"&&createPortal(<><button type="button" className="studio-drawer-backdrop" aria-label="Đóng menu" onClick={()=>setAccountOpen(false)}/><aside className="studio-account-drawer" aria-label="Menu tài khoản"><div className="studio-drawer-top"><strong>Tài khoản</strong><button type="button" aria-label="Đóng menu" onClick={()=>setAccountOpen(false)}><X size={20}/></button></div><div className="studio-profile studio-profile-centered"><div className="studio-profile-avatar">{accountAvatar?<img src={accountAvatar} alt="Ảnh đại diện"/>:<UserRound size={34}/>}</div><div className="studio-profile-info"><strong>{accountName||"Thành viên"}</strong><span>{accountEmail}</span><div className="studio-token-balance"><Coins size={16}/> Số dư: {tokenBalance===null?"—":tokenBalance.toLocaleString("vi-VN")} Token</div></div></div><nav className="studio-account-nav">{[[UserRound,"Chỉnh sửa thông tin","/portal/?tab=profile"],[LockKeyhole,"Đổi mật khẩu","/portal/?tab=password"],[Coins,"Nạp tiền","/portal/?tab=wallet"],[History,"Lịch sử giao dịch","/portal/?tab=transactions"],[Code2,"Tích hợp API","/portal/?tab=api"],[Settings,"Cài đặt","/portal/?tab=settings"],[Headset,"Liên hệ admin","/portal/?tab=support"],[TriangleAlert,"Báo lỗi","/portal/?tab=report"]].map(([Icon,label,href]:any)=><a href={href} key={label} onClick={()=>setAccountOpen(false)}><Icon size={19}/><span>{label}</span><ChevronRight size={19}/></a>)}</nav></aside></>,document.body)}</main>;
}