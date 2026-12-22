"use client";
import Image from "next/image";
import {useState,useEffect} from "react";
import {useWaitlist, signOut, waitlistFetch} from "@/lib/waitlistClient";
import {Header,Footer,Preview} from "../_brand/site";

type Stats={referralCode:string; verifiedReferrals:number; rewardUnlocked:boolean};

export default function Referral(){
  const {isLoaded,userId}=useWaitlist();
  useEffect(()=>{
    if(isLoaded && !userId) window.location.replace("/join?mode=signin");
  },[isLoaded,userId]);
  return <div className="s8"><Header>
    {userId && <button onClick={()=>void signOut({redirectUrl:"/join?mode=signin"})}>Sign out</button>}
  </Header>
  {userId?<Dashboard key={userId}/>:<main role="status">Checking your account…</main>}
  <Footer/></div>
}

function Dashboard(){
  const [data,setData]=useState<Stats|null>(null);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [retry,setRetry]=useState(0);
  const [busy,setBusy]=useState(false);
  const [canShare,setCanShare]=useState(false);
  const [copied,setCopied]=useState(false);
  useEffect(()=>{
    setCanShare(typeof navigator.share==="function");
    const ctrl=new AbortController();
    let timer:number;
    async function load(){
      try{
        const r=await waitlistFetch("/api/waitlist/referral",{signal:ctrl.signal});
        if(ctrl.signal.aborted)return;
        if(r.status===404){window.location.replace("/join");return;}
        if(!r.ok)throw Error();
        const d=await r.json();
        if(typeof d.referralCode!=="string" || !/^[a-f0-9]{24}$/i.test(d.referralCode) ||
          !Number.isInteger(d.verifiedReferrals)||d.verifiedReferrals<0)throw Error();
        if(!ctrl.signal.aborted){setData(d);setError("");}
      }catch{
        if(!ctrl.signal.aborted)setError("We couldn’t refresh your referrals.");
      }finally{
        if(!ctrl.signal.aborted)timer=window.setTimeout(load,30000);
      }
    }
    void load();
    return ()=>{ctrl.abort();window.clearTimeout(timer)};
  },[retry]);
  useEffect(()=>{
    if(copied){const timer=setTimeout(()=>setCopied(false),2200);return ()=>clearTimeout(timer)}
  },[copied]);
  const count=data?.verifiedReferrals??0;
  const unlocked=data?.rewardUnlocked===true && count>=5;
  const link=data?"https://s8nt.ai/join?ref="+data.referralCode:"";
  const url=encodeURIComponent(link);
  const invite="Join me on the S8NT AI waitlist";
  async function copy(){
    try{await navigator.clipboard.writeText(link);setNotice("");setCopied(true)}
    catch{setNotice("Select the link above to copy it manually.")}
  }
  async function share(){
    try{await navigator.share({text:invite,url:link})}
    catch(e){if(!(e instanceof Error && e.name==="AbortError"))setNotice("Use Copy link to share your invitation.")}
  }
  async function download(){
    setBusy(true);setNotice("");
    try{
      const r=await waitlistFetch("/api/waitlist/referral",{method:"POST"});
      if(!r.ok)throw Error();
      const {url}=await r.json();
      if(new URL(url).protocol!=="https:")throw Error();
      window.location.assign(url);
    }catch{setNotice("Download unavailable. Refresh the page and try again.")}
    finally{setBusy(false)}
  }
  return <main className="dashboard">
    <div className="eyebrow">Early access</div>
    <h1>You’re on the list.</h1>
    <p className="lead">Welcome to the S8NT community. Each friend who joins through your link and verifies their email counts once.</p>
    {error && <p role="alert">{error} <button onClick={()=>setRetry(retry+1)}>Try again</button></p>}
    {!data && !error && <p role="status">Loading your invitation…</p>}
    {data && <div className="panels">
      <section className="panel">
        <h2>Invite friends</h2>
        <div className="copyRow">
          <input aria-label="Your personal invitation link" readOnly value={link} onFocus={e=>e.currentTarget.select()}/>
          <button className="gold" onClick={copy}>{copied?"✓ Copied":"Copy link"}</button>
        </div>
        <div className="networks">
          {canShare && <button onClick={share}>Share ↗</button>}
          <a target="_blank" rel="noopener noreferrer" href={"https://wa.me/?text="+encodeURIComponent(invite+" "+link)}>WhatsApp</a>
          <a target="_blank" rel="noopener noreferrer" href={"https://www.facebook.com/sharer/sharer.php?u="+url}>Facebook</a>
          <a target="_blank" rel="noopener noreferrer" href={"https://twitter.com/intent/tweet?url="+url+"&text="+encodeURIComponent(invite)}>X</a>
        </div>
        <div className="score">Verified referrals <strong>{count}</strong></div>
        <ol className="s8Slots" aria-label="Verified referrals toward the ebook">
          {[1,2,3,4,5].map(n=>(
            <li key={n} data-filled={count>=n}>
              <span>{n}</span>
              <span className="sr-only">{count>=n?" verified":" remaining"}</span>
            </li>
          ))}
        </ol>
        <div className="track" role="progressbar" aria-label="Ebook progress" aria-valuenow={Math.min(5,count)} aria-valuemax={5}><div style={{width:Math.min(count*20,100)+"%"}}/></div>
        <p>{count<5?(5-count)+" more to unlock your ebook.":unlocked?"You’ve unlocked your ebook.":"Checking reward eligibility…"}</p>
      </section>
      <section className="panel book">
        <Image src="/Saintsandiconscover.png" width={1086} height={1448} sizes="150px" alt="Saints and Icons book cover"/>
        <div><div className="eyebrow">{unlocked?"Unlocked":"5 referrals"}</div>
          <h2>Saints &amp; Icons</h2><p>Black History Across the Ages</p>
          {unlocked?<button disabled={busy} className="gold" onClick={download}>{busy?"Preparing…":"Download ebook ↓"}</button>:<span className="locked">Ebook locked</span>}
        </div>
      </section>
    </div>}
    <p role="status">{notice}</p>
    <section className="pair ruled">
      <div><div className="eyebrow">Inside S8NT</div><h2>From Scripture to your next study session.</h2>
      <p className="lead">Preview the tools we’re building to help you explore a passage, plan a lesson, and keep up with your reading.</p></div>
      <Preview/>
    </section>
  </main>
}
