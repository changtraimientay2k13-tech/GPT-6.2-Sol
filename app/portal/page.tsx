"use client";

import { useEffect, useState } from "react";
import { Wallet, KeyRound, Coins, History, Headset, Sun, Moon, Monitor, LogOut, Sparkles, ShieldCheck, Menu, X } from "lucide-react";

type Theme = "light" | "dark" | "system";
const money = (n:number) => new Intl.NumberFormat("vi-VN",{style:"currency",currency:"VND",maximumFractionDigits:0}).format(n);

export default function MemberPortal() {
  const [theme,setTheme]=useState<Theme>("system");
  const [dark,setDark]=useState(false);
  const [tab,setTab]=useState("overview");
  const [auth,setAuth]=useState<"login"|"register">("login");
  const [logged,setLogged]=useState(false);
  const [key,setKey]=useState("");
  const [notice,setNotice]=useState("");
  const [menu,setMenu]=useState(false);
  useEffect(()=>{const saved=(localStorage.getItem("sol-portal-theme") as Theme)||"system";setTheme(saved);const media=window.matchMedia("(prefers-color-scheme: dark)");const apply=()=>setDark(saved==="dark"||(saved==="system"&&media.matches));apply();const listener=()=>{if((localStorage.getItem("sol-portal-theme")||"system")==="system")setDark(media.matches)};media.addEventListener("change",listener);return()=>media.removeEventListener("change",listener)},[]);
  const chooseTheme=(v:Theme)=>{setTheme(v);localStorage.setItem("sol-portal-theme",v);setDark(v==="dark"||(v==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches))};
  const nav=[["overview","Tổng quan",Sparkles],["activate","Kích hoạt key",KeyRound],["wallet","Ví & nạp tiền",Wallet],["tokens","Mua token",Coins],["history","Lịch sử",History],["support","Liên hệ hỗ trợ",Headset]] as const;
  const panel:React.CSSProperties={background:"var(--card)",border:"1px solid var(--line)",borderRadius:18,padding:20};
  const btn:React.CSSProperties={background:"var(--accent)",color:"white",border:0,borderRadius:11,padding:"12px 16px",fontWeight:700};
  return <main className={dark?"sol-portal dark":"sol-portal"} style={{"--accent":"#10a37f"} as React.CSSProperties}>
    <style>{`
      .sol-portal{--bg:#f5f7f8;--card:#fff;--text:#17212b;--muted:#718096;--line:#e5eaf0;--soft:#edf7f4;background:var(--bg);color:var(--text);min-height:100dvh;height:100dvh;overflow-y:auto;font-family:Inter,Arial,sans-serif}
      .sol-portal.dark{--bg:#101817;--card:#182321;--text:#e8f0ed;--muted:#9aaba5;--line:#2b3a36;--soft:#203a33}
      .sol-wrap{max-width:1120px;margin:auto;padding:24px 22px 60px}.sol-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:28px}
      .sol-logo{display:flex;align-items:center;gap:11px;font-weight:800;font-size:19px}.sol-mark{width:40px;height:40px;border-radius:13px;background:#10a37f;color:white;display:grid;place-items:center}
      .sol-layout{display:grid;grid-template-columns:235px minmax(0,1fr);gap:22px}.sol-side{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:12px;height:max-content;position:sticky;top:14px}
      .sol-nav{width:100%;display:flex;align-items:center;gap:11px;padding:12px;border:0;border-radius:10px;background:transparent;color:var(--text);text-align:left;font-weight:600;margin:2px 0}.sol-nav.active{background:var(--soft);color:#0d9474}
      .sol-cardgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.sol-stat{padding:18px;background:var(--card);border:1px solid var(--line);border-radius:16px}.sol-stat small{color:var(--muted)}.sol-stat strong{display:block;font-size:23px;margin:9px 0 3px}
      .sol-input{width:100%;padding:13px 14px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--text);outline:none;margin:8px 0 14px}.sol-input:focus{border-color:#10a37f}
      .sol-muted{color:var(--muted)}.sol-row{display:flex;align-items:center;justify-content:space-between;gap:12px}.sol-theme{display:flex;gap:5px;padding:4px;border:1px solid var(--line);border-radius:12px}.sol-theme button{border:0;background:transparent;color:var(--muted);padding:8px;border-radius:8px}.sol-theme button.selected{background:var(--soft);color:#0d9474}
      .sol-auth{max-width:440px;margin:5vh auto;padding:28px;background:var(--card);border:1px solid var(--line);border-radius:20px}.sol-tag{font-size:11px;padding:5px 9px;border-radius:30px;background:#fff4dc;color:#946200;font-weight:800}.sol-action{border:1px solid var(--line);background:var(--card);color:var(--text);padding:11px 14px;border-radius:10px;font-weight:650}
      @media(max-width:760px){.sol-wrap{padding:16px 14px 40px}.sol-layout{grid-template-columns:1fr}.sol-side{position:static;display:flex;overflow-x:auto;gap:4px;padding:7px}.sol-nav{white-space:nowrap;width:auto;font-size:12px;padding:10px}.sol-cardgrid{grid-template-columns:1fr}.sol-head{align-items:flex-start;flex-wrap:wrap}.sol-head-right{width:100%;justify-content:space-between}.sol-stat strong{font-size:21px}}
    `}</style>
    <div className="sol-wrap">
      <header className="sol-head"><div className="sol-logo"><span className="sol-mark"><Sparkles size={22}/></span><span>GPT-6.2 Sol <small className="sol-muted" style={{fontWeight:500}}>Member</small></span></div>
        <div className="sol-row sol-head-right"><div className="sol-theme" aria-label="Chế độ giao diện">{([["light",Sun,"Sáng"],["dark",Moon,"Tối"],["system",Monitor,"Tự động"]] as const).map(([v,I,label])=><button key={v} className={theme===v?"selected":""} onClick={()=>chooseTheme(v)} title={label}><I size={17}/><span style={{fontSize:11,marginLeft:4}}>{label}</span></button>)}</div>{logged&&<button className="sol-action" onClick={()=>setLogged(false)}><LogOut size={15} style={{verticalAlign:"middle",marginRight:6}}/>Đăng xuất</button>}</div>
      </header>
      {!logged ? <section className="sol-auth"><div style={{textAlign:"center",marginBottom:22}}><div className="sol-mark" style={{margin:"0 auto 12px"}}><ShieldCheck/></div><h1 style={{fontSize:25,margin:"0 0 7px"}}>{auth==="login"?"Chào mừng trở lại":"Tạo tài khoản Sol"}</h1><p className="sol-muted" style={{margin:0,fontSize:13}}>Đăng nhập để quản lý key và số dư của bạn</p></div>
        <div className="sol-row" style={{background:"var(--bg)",padding:4,borderRadius:11,marginBottom:18}}><button className="sol-action" style={{flex:1,background:auth==="login"?"var(--card)":"transparent"}} onClick={()=>setAuth("login")}>Đăng nhập</button><button className="sol-action" style={{flex:1,background:auth==="register"?"var(--card)":"transparent"}} onClick={()=>setAuth("register")}>Đăng ký</button></div>
        <label>Email</label><input className="sol-input" type="email" placeholder="you@example.com"/><label>Mật khẩu</label><input className="sol-input" type="password" placeholder="Nhập mật khẩu"/>
        {auth==="register"&&<><label>Nhập lại mật khẩu</label><input className="sol-input" type="password" placeholder="Nhập lại mật khẩu"/></>}
        <button style={{...btn,width:"100%"}} onClick={()=>{setNotice("Đây là bản giao diện thử nghiệm. Đăng nhập sẽ hoạt động sau khi kết nối Supabase.");}}> {auth==="login"?"Đăng nhập":"Tạo tài khoản"}</button>
        <button className="sol-action" style={{width:"100%",marginTop:10}} onClick={()=>setNotice("Đăng nhập Google sẽ được tích hợp cùng Supabase Auth.")}>Tiếp tục với Google</button>
        <div className="sol-row" style={{marginTop:14}}><button style={{border:0,background:"none",color:"#0d9474"}} onClick={()=>setNotice("Chức năng đặt lại mật khẩu sẽ hoạt động sau khi tích hợp Supabase.")}>Quên mật khẩu?</button><span className="sol-muted" style={{fontSize:11}}>Kết nối bảo mật</span></div>
        {notice&&<p className="sol-muted" style={{fontSize:12,marginBottom:0}}>{notice}</p>}
      </section>:
      <div className="sol-layout"><aside className="sol-side">{nav.map(([id,label,I])=><button key={id} className={"sol-nav "+(tab===id?"active":"")} onClick={()=>setTab(id)}><I size={18}/>{label}</button>)}</aside>
      <section style={{minWidth:0}}><div className="sol-row" style={{marginBottom:18}}><div><h1 style={{fontSize:25,margin:"0 0 5px"}}>{nav.find(n=>n[0]===tab)?.[1]}</h1><p className="sol-muted" style={{margin:0,fontSize:13}}>Quản lý tài khoản GPT-6.2 Sol</p></div><span className="sol-tag">BẢN THỬ NGHIỆM</span></div>
      {tab==="overview"&&<><div className="sol-cardgrid"><div className="sol-stat"><Wallet color="#10a37f"/><small>Số dư ví</small><strong>0 ₫</strong><small>VNĐ khả dụng</small></div><div className="sol-stat"><Coins color="#d69e28"/><small>Token còn lại</small><strong>0</strong><small>Chưa có giao dịch</small></div><div className="sol-stat"><KeyRound color="#4788d8"/><small>Key kích hoạt</small><strong>0</strong><small>0 đang hoạt động</small></div></div><div style={{...panel,marginTop:16}}><h3 style={{marginTop:0}}>Bắt đầu sử dụng</h3><p className="sol-muted">Kích hoạt key hoặc nạp số dư để sử dụng các dịch vụ AI.</p><div className="sol-row" style={{justifyContent:"flex-start",flexWrap:"wrap"}}><button style={btn} onClick={()=>setTab("activate")}>Kích hoạt key</button><button className="sol-action" onClick={()=>setTab("wallet")}>Nạp tiền</button></div></div></>}
      {tab==="activate"&&<div style={panel}><h3 style={{marginTop:0}}>Kích hoạt key</h3><p className="sol-muted">Nhập key riêng được cấp sau khi mua để liên kết với tài khoản.</p><input className="sol-input" value={key} onChange={e=>setKey(e.target.value)} placeholder="SOL-XXXX-XXXX-XXXX"/><button style={btn} onClick={()=>setNotice("Xác thực key sẽ được bật khi kết nối cơ sở dữ liệu.")}>Xác nhận kích hoạt</button></div>}
      {tab==="wallet"&&<div style={panel}><h3 style={{marginTop:0}}>Ví của tôi</h3><div style={{fontSize:30,fontWeight:800,margin:"10px 0"}}>0 ₫</div><p className="sol-muted">Chọn số tiền muốn nạp. Thanh toán tự động sẽ được tích hợp ở giai đoạn tiếp theo.</p><div className="sol-cardgrid">{[50000,100000,200000].map(n=><button key={n} className="sol-action" onClick={()=>setNotice("Cổng thanh toán chưa được kết nối.")}>{money(n)}</button>)}</div><label style={{display:"block",marginTop:20}}>Mã giao dịch / ghi chú</label><input className="sol-input" placeholder="Thông tin chuyển khoản (nếu có)"/><button style={btn} onClick={()=>setNotice("Chức năng xác nhận nạp tiền sẽ được kết nối sau.")}>Tạo yêu cầu nạp</button></div>}
      {tab==="tokens"&&<div style={panel}><h3 style={{marginTop:0}}>Gói token</h3><p className="sol-muted">Chọn gói phù hợp với nhu cầu. Giá và định mức sẽ do quản trị viên cấu hình.</p><div className="sol-cardgrid">{["Cơ bản","Tiêu chuẩn","Nâng cao"].map((n,i)=><div key={n} style={{border:"1px solid var(--line)",borderRadius:14,padding:15}}><b>{n}</b><h2>{["50K","100K","500K"][i]}</h2><p className="sol-muted" style={{fontSize:12}}>VNĐ / gói</p><button className="sol-action" onClick={()=>setNotice("Thanh toán gói sẽ được tích hợp sau.")}>Chọn gói</button></div>)}</div></div>}
      {tab==="history"&&<div style={panel}><h3 style={{marginTop:0}}>Lịch sử giao dịch</h3><p className="sol-muted">Chưa có giao dịch nào.</p></div>}
      {tab==="support"&&<div style={panel}><h3 style={{marginTop:0}}>Liên hệ hỗ trợ</h3><p className="sol-muted">Gửi yêu cầu hỗ trợ cho quản trị viên.</p><input className="sol-input" placeholder="Tiêu đề"/><textarea className="sol-input" rows={4} placeholder="Nội dung cần hỗ trợ"/><button style={btn} onClick={()=>setNotice("Biểu mẫu hỗ trợ sẽ gửi dữ liệu sau khi tích hợp máy chủ.")}>Gửi yêu cầu</button></div>}
      {notice&&<p className="sol-muted" style={{fontSize:12,marginTop:14}}>{notice}</p>}
      <p className="sol-muted" style={{fontSize:11,marginTop:20}}>© GPT-6.2 Sol · Ví và số dư hiển thị sẽ lấy dữ liệu thật sau khi tích hợp.</p>
      </section></div>}
    </div>
  </main>;
}
