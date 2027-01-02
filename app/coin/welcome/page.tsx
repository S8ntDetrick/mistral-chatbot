"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useWaitlist,waitlistFetch,signOut} from "@/lib/waitlistClient";

export default function CoinWelcome(){
  const {isLoaded,userId}=useWaitlist();
  const [verified,setVerified]=useState("");
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    if(!isLoaded)return;
    if(!userId){window.location.replace("/coin?mode=signin");return;}
    const ctrl=new AbortController();
    async function check(id:string){
      const res=await waitlistFetch("/api/waitlist/account",{signal:ctrl.signal},"/coin?mode=signin");
      if(ctrl.signal.aborted)return;
      if(res.status===404){window.location.replace("/coin");return;}
      if(!res.ok)throw Error();
      const account=await res.json();
      if(ctrl.signal.aborted)return;
      if(account.signupCampaign!=="coin"){window.location.replace("/start?mode=signin");return;}
      setVerified(id);
    }
    void check(userId).catch(()=>{if(!ctrl.signal.aborted)setFailed(true);});
    return ()=>ctrl.abort();
  },[isLoaded,userId]);
  if(failed)return <p role="alert">Couldn’t confirm your spot. <button onClick={()=>window.location.reload()}>Try again</button></p>;
  if(!userId||verified!==userId)return <p role="status">Checking your waitlist spot…</p>;
  return <section className="entry">
    <div className="eyebrow">#S8NTCOIN</div>
    <h1>You’re on the <em>waitlist.</em></h1>
    <p className="lead">S8NT Coin is the upcoming token for the community behind S8NT AI, our Christian AI assistant. We’ll email you as we share how the token will work and when it will launch.</p>
    <p className="mt-6 text-sm text-gray-300"><Link className="underline underline-offset-4 hover:text-amber-400" href="/guide?from=coin">Learn about the AI Founder’s Guide</Link></p>
    <button className="mt-10 text-sm text-gray-400" onClick={()=>void signOut({redirectUrl:"/coin"})}>Sign out</button>
  </section>;
}
