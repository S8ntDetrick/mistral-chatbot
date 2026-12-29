"use client";
import {useEffect,useState} from "react";
import {waitlistFetch} from "@/lib/waitlistClient";

const GOAL=100000;
const MILESTONES=[100,1000,5000,10000,25000,50000,75000,100000];
const number=(n:number)=>n.toLocaleString("en-US");

export function ProgressTracker(){
  const [count,setCount]=useState<number|null>(null);
  const [error,setError]=useState(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    async function refresh(){
      try{
        const res=await fetch("/api/waitlist/progress",{signal:ctrl.signal});
        if(!res.ok)throw Error();
        const d=await res.json();
        if(!Number.isSafeInteger(d.verifiedCount)||d.verifiedCount<0)throw Error();
        if(!ctrl.signal.aborted){setCount(d.verifiedCount);setError(false);}
      }catch{
        if(!ctrl.signal.aborted)setError(true);
      }
    }
    void refresh();
    const timer=window.setInterval(refresh,60000);
    return()=>{ctrl.abort();window.clearInterval(timer);};
  },[]);
  const percent=count===null?0:Math.min(count/GOAL*100,100);
  const next=count===null?undefined:MILESTONES.find(n=>n>count);
  return <section className="s8CampaignProgress" aria-label="Community signup progress">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-sm font-semibold text-[#b9b8b6]">Our shared goal</p><p className="mt-1 text-2xl font-semibold tracking-tight">100,000 supporters</p></div>
      <div className="text-right text-sm"><strong className="text-xl text-[#54d68b]" aria-live="polite">{count===null?"—":number(count)}</strong><span className="block text-[#b9b8b6]">verified signups</span></div>
    </div>
    <div className="s8CampaignTrack" role="progressbar" aria-label="Verified signups toward 100,000" aria-valuemin={0} aria-valuemax={GOAL} aria-valuenow={count===null?undefined:Math.min(count,GOAL)}>
      <div style={{width:percent+"%"}}/>
    </div>
    <ol className="s8CampaignMilestones" aria-label="Signup milestones">
      {MILESTONES.map(n=><li key={n} data-reached={count!==null&&count>=n}><span aria-hidden>{count!==null&&count>=n?"✓":"○"}</span> {number(n)}<span className="sr-only">{count!==null&&count>=n?" reached":" not yet reached"}</span></li>)}
    </ol>
    <p className="mt-3 text-sm text-[#b9b8b6]" role="status">{error?(count===null?"Progress is temporarily unavailable.":"Showing the last available count."):(count===null?"Checking community progress…":next?number(next-count)+" more to our next milestone.":"Together, we reached our goal!")}</p>
  </section>;
}

export function SharePanel({campaign,required=false}:{campaign:"join"|"start";required?:boolean}){
  const [stats,setStats]=useState<{referralCode:string;verifiedReferrals:number}|null>(null);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [canShare,setCanShare]=useState(false);
  const [retry,setRetry]=useState(0);
  const book=campaign==="join";
  const signInPath=book?"/join?mode=signin":"/start?mode=signin";
  useEffect(()=>{
    const shareTimer=window.setTimeout(()=>setCanShare(typeof navigator.share==="function"),0);
    const ctrl=new AbortController();
    async function load(){
      try{
        const res=await waitlistFetch("/api/waitlist/share",{signal:ctrl.signal},signInPath);
        if(ctrl.signal.aborted)return;
        if(res.status===404&&required){window.location.replace("/start");return;}
        if(!res.ok)throw Error();
        const d=await res.json();
        if(typeof d.referralCode!=="string"||!/^[a-f0-9]{24}$/i.test(d.referralCode)||!Number.isSafeInteger(d.verifiedReferrals)||d.verifiedReferrals<0)throw Error();
        if(!ctrl.signal.aborted){setStats(d);setError("");}
      }catch{if(!ctrl.signal.aborted)setError("We couldn’t load your invitation. Please try again.");}
    }
    void load();
    const timer=window.setInterval(load,60000);
    return()=>{ctrl.abort();window.clearInterval(timer);window.clearTimeout(shareTimer);};
  },[retry,required,signInPath]);
  const link=stats?"https://s8nt.ai/"+campaign+"?ref="+stats.referralCode:"";
  const text=book?"Get your free Saints & Icons ebook and join the S8NT community.":"Join me in helping bring S8NT AI to life. Together, we can reach 100,000 supporters.";
  async function copy(){
    try{await navigator.clipboard.writeText(link);setNotice("Link copied.");}catch{setNotice("Select the link to copy it manually.");}
  }
  async function share(){
    try{await navigator.share({text,url:link});}catch(e){if(!(e instanceof Error&&e.name==="AbortError"))setNotice("Use Copy link to share your invitation.");}
  }
  return <section className="s8CampaignShare">
    <div className="flex flex-wrap justify-between items-start gap-3">
      <div><h2>{book?"Share the free ebook":"Bring others into the mission"}</h2><p className="mt-2 text-sm text-[#b9b8b6]">{book?"Give others the opportunity to discover Saints & Icons. Every verified signup helps bring S8NT to life.":"Invite your friends to join the waitlist. Every verified signup brings us one step closer to our shared goal."}</p></div>
      {stats&&<p className="shrink-0 text-sm text-[#b9b8b6]"><strong className="text-[#54d68b] text-lg">{number(stats.verifiedReferrals)}</strong> verified referrals</p>}
    </div>
    {!stats&&!error&&<p className="mt-4 text-sm" role="status">Loading your invitation…</p>}
    {error&&<p role="alert" className="mt-4 text-sm">{error} <button className="underline" onClick={()=>setRetry(n=>n+1)}>Try again</button></p>}
    {stats&&<>
      <div className="s8CampaignCopy"><input aria-label="Your personal invitation link" readOnly value={link} onFocus={e=>e.currentTarget.select()}/><button className="gold" onClick={()=>void copy()}>Copy link</button></div>
      <div className="s8CampaignNetworks">
        {canShare&&<button onClick={()=>void share()}>Share ↗</button>}
        <a target="_blank" rel="noopener noreferrer" href={"https://www.facebook.com/sharer/sharer.php?u="+encodeURIComponent(link)}>Facebook</a>
        <a target="_blank" rel="noopener noreferrer" href={"https://twitter.com/intent/tweet?url="+encodeURIComponent(link)+"&text="+encodeURIComponent(text)}>X</a>
        <a target="_blank" rel="noopener noreferrer" href={"https://wa.me/?text="+encodeURIComponent(text+" "+link)}>WhatsApp</a>
      </div>
      {notice&&<p className="mt-2 text-sm text-[#54d68b]" role="status">{notice}</p>}
    </>}
  </section>;
}
