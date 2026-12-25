"use client";

import { useState } from "react";
import { Menu, X, Clapperboard, Sparkles, ArrowRight, ShieldCheck } from "lucide-react";

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <main style={{minHeight:"100dvh",background:"radial-gradient(ellipse at 50% -15%,#174238 0,transparent 48%),#101114",color:"#f4f5f7",fontFamily:"Inter,Arial,sans-serif",padding:"calc(16px + env(safe-area-inset-top)) 18px calc(24px + env(safe-area-inset-bottom))"}}>
      <header style={{maxWidth:980,margin:"0 auto",display:"flex",alignItems:"center",gap:14}}>
        <button onClick={()=>setMenuOpen(true)} aria-label="Mở menu" style={{width:44,height:44,borderRadius:12,border:"1px solid #343840",background:"#191b20",color:"white",display:"grid",placeItems:"center"}}><Menu size={22}/></button>
        <div style={{display:"flex",alignItems:"center",gap:10}}><span style={{width:38,height:38,borderRadius:12,background:"#0d9878",display:"grid",placeItems:"center"}}><Sparkles size={20}/></span><strong>GPT-6.2 Sol</strong></div>
      </header>
      {menuOpen&&<><button aria-label="Đóng menu" onClick={()=>setMenuOpen(false)} style={{position:"fixed",inset:0,zIndex:10,background:"#0009",border:0}}/><aside style={{position:"fixed",zIndex:11,top:0,bottom:0,left:0,width:"min(310px,86vw)",background:"#191b20",borderRight:"1px solid #343840",padding:"calc(20px + env(safe-area-inset-top)) 16px",boxShadow:"12px 0 40px #0008"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24}}><strong>GPT-6.2 Sol</strong><button onClick={()=>setMenuOpen(false)} aria-label="Đóng" style={{background:"transparent",border:0,color:"white",padding:8}}><X size={20}/></button></div>
        <a href="/portal" style={{display:"flex",alignItems:"center",gap:10,padding:14,borderRadius:12,background:"#12382f",color:"#8be4c7",textDecoration:"none",fontWeight:700}}><Clapperboard size={19}/>Video AI Studio</a>
      </aside></>}
      <section style={{maxWidth:760,margin:"clamp(70px,16vh,150px) auto 0",textAlign:"center"}}>
        <div style={{width:66,height:66,borderRadius:20,margin:"0 auto 22px",background:"#0d9878",display:"grid",placeItems:"center",boxShadow:"0 12px 40px #0d987855"}}><Clapperboard size={30}/></div>
        <div style={{fontSize:11,fontWeight:800,letterSpacing:2,color:"#70d7b7"}}>AI VIDEO CREATOR</div>
        <h1 style={{fontSize:"clamp(32px,7vw,48px)",letterSpacing:-1.5,lineHeight:1.12,margin:"14px 0"}}>Video AI Studio</h1>
        <p style={{color:"#a1a6b2",fontSize:15,lineHeight:1.7,maxWidth:520,margin:"0 auto 28px"}}>Biến ý tưởng thành video bằng AI. Đăng nhập tài khoản GPT-6.2 Sol để bắt đầu sáng tạo.</p>
        <a href="/portal" style={{display:"inline-flex",alignItems:"center",justifyContent:"center",gap:10,minHeight:50,padding:"0 22px",borderRadius:12,background:"linear-gradient(100deg,#0b9c79,#16b78c)",color:"white",textDecoration:"none",fontWeight:750,fontSize:14}}><Clapperboard size={18}/>Mở Video AI Studio<ArrowRight size={17}/></a>
        <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:7,color:"#858b97",fontSize:11,marginTop:22}}><ShieldCheck size={14}/>Đăng nhập bảo mật · Lưu phiên tài khoản</div>
      </section>
    </main>
  );
}
