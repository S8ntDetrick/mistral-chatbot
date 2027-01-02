"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useWaitlist,waitlistFetch,signOut} from "@/lib/waitlistClient";
import {AccessWindows,tier,windows} from "../windows";

type Standing={id:string;rank:number|null;verifiedReferrals:number;referralCode:string;frozen:boolean;cutoff:string|null;opens:string|null};
const format=(n:number)=>n.toLocaleString("en-US");

export default function CoinWelcome(){
  const {isLoaded,userId}=useWaitlist();
  const [data,setData]=useState<Standing|null>(null);
  const [failed,setFailed]=useState(false);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    if(!isLoaded)return;
    if(!userId){window.location.replace("/coin?mode=signin");return;}
    const ctrl=new AbortController();
    const id=userId;
    let pending=false;
    async function refresh(){
      if(pending)return;
      pending=true;
      try{
        const res=await waitlistFetch("/api/waitlist/coin",{signal:ctrl.signal},"/coin?mode=signin");
        if(ctrl.signal.aborted)return;
        if(res.status===404){window.location.replace("/coin");return;}
        if(!res.ok)throw Error();
        const result=await res.json();
        if(!ctrl.signal.aborted){setData({...result,id});setFailed(false);}
      }catch{if(!ctrl.signal.aborted)setFailed(true);}
      finally{pending=false;}
    }
    void refresh();
    const timer=window.setInterval(()=>{if(!document.hidden)void refresh();},60000);
    window.addEventListener("focus",refresh);
    return ()=>{ctrl.abort();window.clearInterval(timer);window.removeEventListener("focus",refresh);};
  },[isLoaded,userId]);

  if(!userId||!data||data.id!==userId)return failed?
    <p role="alert">Ranking unavailable. <button onClick={()=>window.location.reload()}>Try again</button></p>:
    <p role="status">Checking your position…</p>;

  const index=tier(data.rank);
  const hours=windows[index].hours;
  const next=windows[index-1];
  const url=window.location.origin+"/coin?ref="+encodeURIComponent(data.referralCode);
  const invite="Join me on the #S8NTCOIN waitlist for priority presale access.";
  const encoded=encodeURIComponent(url);
  async function copy(){
    try{await navigator.clipboard.writeText(url);setMessage("Link copied.");}
    catch{setMessage("Select the link above and copy it manually.");}
  }
  return <section className="entry w-full min-w-0">
    <div className="eyebrow">#S8NTCOIN · {data.frozen?"Rankings closed":"You’re on the waitlist"}</div>
    <h1>{data.rank?<>Your rank <em>#{format(data.rank)}</em></>:"Standard access"}</h1>
    <dl className="my-5 grid grid-cols-2 gap-3 border-y border-white/15 py-4">
      <div><dt className="text-sm text-gray-400">Verified referrals</dt><dd className="text-xl font-semibold">{format(data.verifiedReferrals)}</dd></div>
      <div><dt className="text-sm text-gray-400">{data.frozen?"Final":"Current"} presale access</dt><dd className="text-xl font-semibold text-amber-400">{hours?hours+" hours early":"Standard"}</dd></div>
    </dl>
    {failed&&<p role="alert">Showing your last known rank. Reconnecting…</p>}
    <p className="text-gray-300">S8NT Coin is the upcoming token for the S8NT AI community. {data.opens?
      "Your access window opens "+new Date(Date.parse(data.opens)-hours*3600000).toLocaleString()+".":"We’ll email you when presale dates are announced."}</p>
    {!data.frozen&&<>
      <h2 className="mt-6" style={{fontSize:22}}>Your referral bonus</h2>
      <p className="mt-2 text-gray-300">Share your link below. Each new friend who signs up through it and verifies their email earns you one referral. The more verified referrals you have, the higher you can rank. Finish in the top 100 for presale access 48 hours early.</p>
      <p className="mt-3">{next?"Reach the top "+format(next.max)+" for access "+next.hours+" hours early.":"You’re in the earliest group. Invite friends to help keep your spot."}</p>
      <p className="mt-2 text-sm text-gray-400">Your rank can change until {data.cutoff?new Date(data.cutoff).toLocaleString():"72 hours before the standard presale"}. Updates every minute.</p>
      <label htmlFor="invite" className="mt-6 block font-semibold">Your referral link</label>
      <div className="mt-2 flex gap-2">
        <input id="invite" readOnly value={url} onFocus={e=>e.target.select()} className="min-w-0 flex-1 rounded-xl border border-white/20 bg-white/5 px-3 text-sm"/>
        <button className="gold" onClick={copy}>Copy link</button>
      </div>
      <p role="status" className="text-sm text-amber-400">{message}</p>
      <div className="mt-4 flex flex-wrap gap-5 text-sm text-gray-300">
        <a target="_blank" rel="noopener noreferrer" href={"https://twitter.com/intent/tweet?text="+encodeURIComponent(invite)+"&url="+encoded}>Share on X</a>
        <a target="_blank" rel="noopener noreferrer" href={"https://t.me/share/url?url="+encoded+"&text="+encodeURIComponent(invite)}>Telegram</a>
        <a target="_blank" rel="noopener noreferrer" href={"https://wa.me/?text="+encodeURIComponent(invite+" "+url)}>WhatsApp</a>
      </div>
    </>}
    <AccessWindows active={index}/>
    <p className="mt-6 text-sm text-gray-300"><Link className="underline underline-offset-4 hover:text-amber-400" href="/guide?from=coin">Learn about the AI Founder’s Guide</Link></p>
    <button className="mt-6 text-sm text-gray-400" onClick={()=>void signOut({redirectUrl:"/coin"})}>Sign out</button>
  </section>;
}
