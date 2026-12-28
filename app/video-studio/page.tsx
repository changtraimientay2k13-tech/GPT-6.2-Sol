"use client";
import {useEffect,useState} from "react";
import {createPortal} from "react-dom";
import {getSupabaseBrowserClient} from "../../lib/supabase/client";
import {observeSolTranslations} from "../../lib/i18n";
import {retryTokenCost,VIDEO_PRICE_VND,videoTokenCost} from "../../lib/video-pricing";
import {ArrowLeft,Menu,Clapperboard,ImagePlus,Loader2,Download,Sparkles,Video,X,UserRound,LockKeyhole,Coins,History,Code2,Settings,Headset,TriangleAlert,ChevronRight} from "lucide-react";
type Model={id:string;priceVnd:number|null;tokenCost:number|null};
const CARTOON_STYLE_IMAGE = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 720 360\"><defs><linearGradient id=\"bg\" x2=\"1\" y2=\"1\"><stop stop-color=\"#172b63\"/><stop offset=\"1\" stop-color=\"#8b3fd1\"/></linearGradient><linearGradient id=\"hair\" x2=\"1\" y2=\"1\"><stop stop-color=\"#ffcf68\"/><stop offset=\"1\" stop-color=\"#ff7b58\"/></linearGradient></defs><rect width=\"720\" height=\"360\" rx=\"28\" fill=\"url(#bg)\"/><circle cx=\"590\" cy=\"70\" r=\"46\" fill=\"#ffe58a\" opacity=\".9\"/><path d=\"M0 285 Q150 210 300 290 T720 265 V360 H0Z\" fill=\"#392d83\" opacity=\".75\"/><path d=\"M90 95l18 34 38 5-28 25 7 38-35-18-34 18 7-38-28-25 38-5zM620 190l12 22 25 4-18 17 4 25-23-12-22 12 4-25-18-17 25-4z\" fill=\"#ffe58a\"/><ellipse cx=\"355\" cy=\"310\" rx=\"135\" ry=\"26\" fill=\"#171b4a\" opacity=\".45\"/><path d=\"M245 325q10-105 110-105t110 105\" fill=\"#27c7c1\"/><path d=\"M260 150q-5-95 96-103 104 7 111 104l-18 63H270z\" fill=\"url(#hair)\"/><ellipse cx=\"355\" cy=\"166\" rx=\"82\" ry=\"93\" fill=\"#ffd6b0\"/><path d=\"M274 150q-4-90 82-104 85 8 105 92-38-25-67-61-39 48-120 73z\" fill=\"#30265f\"/><path d=\"M290 164q22-20 42 0M379 164q22-20 42 0\" fill=\"none\" stroke=\"#30265f\" stroke-width=\"9\" stroke-linecap=\"round\"/><circle cx=\"312\" cy=\"179\" r=\"7\" fill=\"#30265f\"/><circle cx=\"401\" cy=\"179\" r=\"7\" fill=\"#30265f\"/><path d=\"M337 212q20 19 41 0\" fill=\"none\" stroke=\"#d85d72\" stroke-width=\"7\" stroke-linecap=\"round\"/><circle cx=\"285\" cy=\"200\" r=\"13\" fill=\"#ff9e9e\" opacity=\".65\"/><circle cx=\"425\" cy=\"200\" r=\"13\" fill=\"#ff9e9e\" opacity=\".65\"/><path d=\"M255 300q-62-26-76-84 53 8 91 49M454 268q48-49 98-37-13 56-75 82\" fill=\"#24b7ad\"/><path d=\"M320 245l35 38 35-38\" fill=\"#fff\" opacity=\".9\"/></svg>");

type Job={id:string;recordId?:string;rootId?:string;providerJobId?:string;model:string;prompt:string;status:string;videoUrl?:string;createdAt:number;tokenCost?:number;retryNumber?:number;retryAvailable?:boolean;retryCost?:number|null};
const API_BASE_URL=process.env.NEXT_PUBLIC_API_BASE_URL||"";
export default function VideoStudio(){
 const [models,setModels]=useState<Model[]>([]),[model,setModel]=useState(""),[prompt,setPrompt]=useState(""),[seconds,setSeconds]=useState("5"),[ratio,setRatio]=useState("16:9"),[image,setImage]=useState<File|null>(null),[jobs,setJobs]=useState<Job[]>([]),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[accessToken,setAccessToken]=useState(""),[embedded,setEmbedded]=useState(false);
 const [selectedStyle,setSelectedStyle]=useState("Tự nhiên"),[mode,setMode]=useState<"text"|"image">("text");
 const [accountOpen,setAccountOpen]=useState(false),[accountName,setAccountName]=useState(""),[accountEmail,setAccountEmail]=useState(""),[accountAvatar,setAccountAvatar]=useState(""),[tokenBalance,setTokenBalance]=useState<number|null>(null);
 const selected=models.find(x=>x.id===model),price=selected?.priceVnd??null,tokenCost=selected?.tokenCost??null,size=ratio==="9:16"?"720x1280":ratio==="1:1"?"1024x1024":"1280x720";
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
      const hr=await fetch("/api/video/history",{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});
      const hd=await hr.json();
      if(hr.ok&&alive&&activeUserId===user.id){
       const restored:Job[]=(hd.jobs||[]).map((j:any)=>({id:j.id,recordId:j.recordId,rootId:j.rootId,providerJobId:j.providerJobId,model:j.model,prompt:j.prompt,status:j.status,videoUrl:j.videoUrl,createdAt:j.createdAt,tokenCost:j.tokenCost,retryNumber:j.retryNumber,retryAvailable:j.retryAvailable,retryCost:j.retryCost}));
       setJobs(restored);
       restored.filter(j=>j.providerJobId&&!j.videoUrl&&!["completed","succeeded","success","failed","error","cancelled"].includes(j.status.toLowerCase())).forEach(j=>void poll(j,token));
      }
     }catch{}
    })();
    void (async()=>{
     try{
      const r=await fetch(`${API_BASE_URL}/api/video/models`,{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});
      const d=await r.json();
      if(!r.ok)throw Error(d.error||"Không tải được model");
      if(alive&&activeUserId===user.id){
       const available=d.models?.length?d.models:Object.entries(VIDEO_PRICE_VND).map(([id,priceVnd])=>({id,priceVnd,tokenCost:videoTokenCost(priceVnd)}));
       setModels(available);if(available.length)setModel(current=>current||available[0].id);
       if(!d.models?.length)setError(d.error||"A6API chưa trả danh sách model; đang hiển thị 18 model/giá đã cấu hình để anh chọn.");
      }
     }catch(e){
      if(alive&&activeUserId===user.id){
       const configured=Object.entries(VIDEO_PRICE_VND).map(([id,priceVnd])=>({id,priceVnd,tokenCost:videoTokenCost(priceVnd)}));
       setModels(configured);if(configured.length)setModel(current=>current||configured[0].id);
       setError((e instanceof Error?e.message:"Không tải được model")+" · Đang hiển thị bảng 18 model/giá đã cấu hình.");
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
 
 async function poll(job:Job,token:string){for(let i=0;i<90;i++){await new Promise(r=>setTimeout(r,8000));try{const r=await fetch(`${API_BASE_URL}/api/video/status/${encodeURIComponent(job.providerJobId||job.id)}`,{headers:{Authorization:`Bearer ${token}`}}),d=await r.json();if(!r.ok)continue;const status=String(d.status||d.state||"in_progress"),url=d.video_url||d.metadata?.video_url||d.data?.[0]?.video_url||d.output?.url;setJobs(old=>old.map(x=>x.id===job.id?{...x,status,videoUrl:url||x.videoUrl,retryAvailable:(x.retryNumber??0)<4&&["completed","succeeded","success","failed","error","cancelled"].includes(status.toLowerCase()),retryCost:retryTokenCost((x.retryNumber??0)+1)}:x));if(["completed","succeeded","success","failed","error","cancelled"].includes(status.toLowerCase())){const wr=await fetch("/api/wallet/summary",{headers:{Authorization:`Bearer ${token}`},cache:"no-store"});if(wr.ok){const wd=await wr.json();setTokenBalance(wd.tokenBalance??null);}return;}}catch{}}}
 async function create(){if(!model||!prompt.trim()||price===null||tokenCost===null||busy)return;if(mode==="image"&&!image){setError("Vui lòng chọn ảnh tham chiếu để sử dụng Image-to-Video.");return;}if(!accessToken){setError("Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.");return;}if(!confirm("Chi phí: "+tokenCost.toLocaleString("vi-VN")+" Token ("+(tokenCost*250).toLocaleString("vi-VN")+"đ). Xác nhận tạo video?"))return;setBusy(true);setError("");const f=new FormData();f.set("model",model);f.set("prompt",`${prompt.trim()}${selectedStyle?`, phong cách ${selectedStyle.toLowerCase()}`:""}`);f.set("seconds",seconds);f.set("size",size);f.set("mode",mode);if(image)f.set("image",image);const requestKey=crypto.randomUUID();try{const r=await fetch(`${API_BASE_URL}/api/video/generate`,{method:"POST",headers:{Authorization:`Bearer ${accessToken}`,"X-Request-Id":requestKey},body:f}),d=await r.json();if(!r.ok)throw Error(d.error||"Không tạo được video");const id=String(d.id||d.task_id||"");if(!id)throw Error("A6API không trả mã tác vụ. Kiểm tra dashboard trước khi thử lại.");const job:Job={id,recordId:d.recordId,providerJobId:id,model,prompt:prompt.trim(),status:d.status||"queued",createdAt:Date.now(),tokenCost:d.tokenCost??tokenCost,retryNumber:0,retryAvailable:false,retryCost:null};setJobs(old=>[job,...old]);setPrompt("");const wr=await fetch("/api/wallet/summary",{headers:{Authorization:`Bearer ${accessToken}`},cache:"no-store"});if(wr.ok){const wd=await wr.json();setTokenBalance(wd.tokenBalance??null);}void poll(job,accessToken);}catch(e){setError(e instanceof Error?e.message:"Đã xảy ra lỗi");}finally{setBusy(false);}}
 async function retry(job:Job){
  if(busy||!accessToken||!job.recordId)return;
  const nextNumber=(job.retryNumber??0)+1,cost=retryTokenCost(nextNumber);if(cost===null)return;
  if(!confirm("Tạo lại video lần "+nextNumber+"? Chi phí: "+(cost===0?"MIỄN PHÍ":cost+" Token")+"."))return;
  setBusy(true);setError("");
  try{
   const r=await fetch(API_BASE_URL+"/api/video/retry",{method:"POST",headers:{Authorization:"Bearer "+accessToken,"Content-Type":"application/json","X-Request-Id":crypto.randomUUID()},body:JSON.stringify({jobId:job.recordId})});
   const d=await r.json();if(!r.ok)throw Error(d.error||"Không tạo lại được video");
   const id=String(d.id||d.task_id||"");if(!id)throw Error("A6API chưa trả mã tác vụ.");
   const rootId=job.rootId||job.recordId;
   const next:Job={id,recordId:d.recordId,rootId,providerJobId:id,model:job.model,prompt:job.prompt,status:d.status||"queued",createdAt:Date.now(),tokenCost:d.tokenCost??cost,retryNumber:d.retryNumber??nextNumber,retryAvailable:false,retryCost:null};
   setJobs(old=>[next,...old.map(x=>(x.rootId||x.recordId)===rootId?{...x,retryAvailable:false}:x)]);
   const wr=await fetch("/api/wallet/summary",{headers:{Authorization:"Bearer "+accessToken},cache:"no-store"});if(wr.ok){const wd=await wr.json();setTokenBalance(wd.tokenBalance??null);}
   void poll(next,accessToken);
  }catch(e){setError(e instanceof Error?e.message:"Không tạo lại được video");}finally{setBusy(false);}
 }
 if(loading)return <main className="studio-page" style={{display:"grid",placeItems:"center"}}><p>Đang kiểm tra tài khoản...</p></main>;
 return <main className={"studio-page"+(embedded?" embedded":"")}><header className="studio-header"><div className="studio-header-left"><button type="button" className="studio-menu-button" aria-label="Mở menu tài khoản" aria-expanded={accountOpen} onClick={()=>setAccountOpen(true)}><Menu size={23}/></button><div className="studio-page-title">Video AI Studio</div></div><button type="button" className="studio-back-button" onClick={()=>window.location.assign("/")} aria-label="Quay lại GPT Chat" title="Quay lại GPT Chat"><ArrowLeft size={20}/></button></header><div className="studio-content"><section className="studio-intro"><div className="studio-hero-art"><div className="studio-film-ribbon">✦ &nbsp; VIDEO AI &nbsp; ✦</div><div className="studio-play-orb"><Video size={34}/></div></div><h1>Video AI <span>Studio</span></h1><p>Tạo video AI chuyên nghiệp<br/> nhanh chóng và dễ dàng</p></section><section className="studio-card"><div className="studio-tabs"><button type="button" className={mode==="text"?"active":""} aria-pressed={mode==="text"} onClick={()=>setMode("text")}><Video size={16}/> Text-to-Video</button><button type="button" className={mode==="image"?"active":""} aria-pressed={mode==="image"} onClick={()=>setMode("image")}><ImagePlus size={16}/> Image-to-Video</button></div><label className="studio-label">✦ &nbsp; Nhập mô tả video của bạn</label><textarea className="studio-prompt" rows={4} value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Ví dụ: Một cô gái xinh đẹp đang nhảy múa trên bãi biển..."/><div className="studio-style-heading"><Settings size={17}/> Chọn phong cách</div><div className="studio-style-grid">{[{name:"Tự nhiên",image:"https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=360&auto=format&fit=crop"},{name:"Hoạt hình",image:CARTOON_STYLE_IMAGE},{name:"Điện ảnh",image:"https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=360&auto=format&fit=crop"},{name:"3D",image:"https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=360&auto=format&fit=crop"}].map(style=><button type="button" key={style.name} className={"studio-style-card"+(selectedStyle===style.name?" selected":"")} onClick={()=>setSelectedStyle(style.name)}><img src={style.image} alt={style.name}/><span>{style.name}</span></button>)}</div><label className="studio-label">{mode==="image"?"Ảnh tham chiếu (bắt buộc)":"Ảnh tham chiếu (không bắt buộc)"}</label><label className="studio-upload"><ImagePlus size={19}/><span>{image?image.name:(mode==="image"?"Chọn ảnh để tạo Image-to-Video":"Có thể thêm ảnh tham chiếu")}</span><input type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0]||null;if(file&&file.size>10*1024*1024){setError("Ảnh tham chiếu tối đa 10 MB.");e.target.value="";return;}setError("");setImage(file);}}/></label><div className="studio-options"><div><label className="studio-label">Model video</label><select value={model} onChange={e=>setModel(e.target.value)} disabled={loading}>{models.map(x=><option key={x.id}>{x.id}</option>)}</select></div><div><label className="studio-label">Thời lượng</label><select value={seconds} onChange={e=>setSeconds(e.target.value)}><option value="5">5 giây</option><option value="10">10 giây</option><option value="15">15 giây</option><option value="20">20 giây</option></select></div><div><label className="studio-label">Tỷ lệ</label><select value={ratio} onChange={e=>setRatio(e.target.value)}><option value="16:9">Ngang 16:9</option><option value="9:16">Dọc 9:16</option><option value="1:1">Vuông 1:1</option></select></div></div><div className="studio-price"><div><small>Chi phí dự kiến / lượt</small><strong>{tokenCost===null?"Chưa có giá xác minh":tokenCost.toLocaleString("vi-VN")+" Token"}</strong></div><small>{tokenCost===null?"Tạm khóa tạo video để tránh trừ tiền không rõ giá.":"Tương đương "+(tokenCost*250).toLocaleString("vi-VN")+"đ · giá theo bảng giá Video AI."}</small></div>{error&&<div className="studio-error">{error}</div>}<button className="studio-create" disabled={!model||!prompt.trim()||price===null||tokenCost===null||busy||(mode==="image"&&!image)} onClick={create}>{busy?<><Loader2 className="spin" size={18}/> Đang gửi...</>:<><Sparkles size={18}/> Xác nhận & tạo video</>}</button>{loading&&<p className="studio-hint">Đang tải danh sách model từ A6API...</p>}{!loading&&!models.length&&<p className="studio-hint">Chưa nhận được model video. Cần xác minh danh mục model/endpoint của A6API.</p>}</section><section className="studio-history"><h2>Video của anh</h2>{!jobs.length?<div className="studio-empty"><Clapperboard size={26}/><p>Video đã tạo sẽ xuất hiện ở đây.</p></div>:jobs.map(j=><article className="studio-job" key={j.id}><div><strong>{j.prompt}</strong><small>{j.model} · {new Date(j.createdAt).toLocaleString("vi-VN")}</small><span className="studio-status">{j.status}</span>{j.retryAvailable&&<button type="button" className="studio-retry" disabled={busy} onClick={()=>void retry(j)}>Tạo lại · {j.retryCost===0?"Miễn phí":(j.retryCost??0)+" Token"}</button>}</div>{j.videoUrl?<a href={j.videoUrl} target="_blank" rel="noreferrer"><Download size={16}/> Mở / tải MP4</a>:<span className="studio-wait">{j.status==="submission_unknown"?"Cần admin đối soát":j.status==="failed"||j.status==="error"||j.status==="cancelled"?"Đã thất bại":"Đang xử lý"}</span>}</article>)}</section><p className="studio-footnote">Giá phải được cấu hình từ bảng giá đã xác minh của A6API. Không gửi lại tác vụ nếu lần trước chưa rõ trạng thái để tránh phát sinh phí trùng.</p></div>{accountOpen&&typeof document!=="undefined"&&createPortal(<><button type="button" className="studio-drawer-backdrop" aria-label="Đóng menu" onClick={()=>setAccountOpen(false)}/><aside className="studio-account-drawer" aria-label="Menu tài khoản"><div className="studio-drawer-top"><strong>Tài khoản</strong><button type="button" aria-label="Đóng menu" onClick={()=>setAccountOpen(false)}><X size={20}/></button></div><div className="studio-profile studio-profile-centered"><div className="studio-profile-avatar">{accountAvatar?<img src={accountAvatar} alt="Ảnh đại diện"/>:<UserRound size={34}/>}</div><div className="studio-profile-info"><strong>{accountName||"Thành viên"}</strong><span>{accountEmail}</span><div className="studio-token-balance"><Coins size={16}/> Số dư: {tokenBalance===null?"—":tokenBalance.toLocaleString("vi-VN")} Token</div></div></div><nav className="studio-account-nav">{[[UserRound,"Chỉnh sửa thông tin","/portal/?tab=profile"],[LockKeyhole,"Đổi mật khẩu","/portal/?tab=password"],[Coins,"Nạp tiền","/portal/?tab=wallet"],[History,"Lịch sử giao dịch","/portal/?tab=transactions"],[Code2,"Tích hợp API","/portal/?tab=api"],[Settings,"Cài đặt","/portal/?tab=settings"],[Headset,"Liên hệ admin","/portal/?tab=support"],[TriangleAlert,"Báo lỗi","/portal/?tab=report"]].map(([Icon,label,href]:any)=><a href={href} key={label} onClick={()=>setAccountOpen(false)}><Icon size={19}/><span>{label}</span><ChevronRight size={19}/></a>)}</nav></aside></>,document.body)}</main>;
}