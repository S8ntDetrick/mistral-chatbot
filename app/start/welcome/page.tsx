"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {useWaitlist,signOut,waitlistFetch} from "@/lib/waitlistClient";
import {Header,Footer,Preview} from "../../_brand/site";
import {ProgressTracker,SharePanel} from "../../_brand/campaign";

export default function StartWelcome(){
  const {isLoaded,userId}=useWaitlist();
  useEffect(()=>{
    if(isLoaded&&!userId)window.location.replace("/start?mode=signin");
  },[isLoaded,userId]);
  return <div className="s8"><Header>
    {userId&&<EbookNavigation key={userId}/>}
    {userId&&<button onClick={()=>void signOut({redirectUrl:"/start?mode=signin"})}>Sign out</button>}
  </Header>
  {userId?<main key={userId} className="dashboard s8StartDashboard">
    <div className="eyebrow">Our shared mission</div>
    <h1>We’re building <em>this together.</em></h1>
    <p className="lead">Thank you for joining the S8NT waitlist. You’re part of a community helping bring biblically grounded AI to life. Every supporter makes a difference.</p>
    <ProgressTracker/>
    <SharePanel campaign="start" required/>
    <section className="pair ruled">
      <div><div className="eyebrow">Inside S8NT</div><h2>Explore what’s to come.</h2><p className="lead">We're building tools for Scripture study, research, and creation. We’ll keep you updated as we prepare for launch.</p></div>
      <Preview/>
    </section>
  </main>:<main role="status">Checking your account…</main>}
  <Footer/></div>;
}

function EbookNavigation(){
 const [ebook,setEbook]=useState<string|null>(null);
 useEffect(()=>{
  const ctrl=new AbortController();
  async function load(){
   try{
    const res=await waitlistFetch("/api/waitlist/account",{signal:ctrl.signal},"/start?mode=signin");
    if(res.ok){const data=await res.json();if(!ctrl.signal.aborted)setEbook(data.signupCampaign==="guide"?"/guide/download":data.signupCampaign==="join"?"/welcome":null);}
   }catch{}
  }
  void load();
  return()=>ctrl.abort();
 },[]);
 return ebook?<Link href={ebook}>My Ebook</Link>:null;
}
