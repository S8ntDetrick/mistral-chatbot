"use client";
import { useState, useEffect } from "react";
import { browserAuth, useWaitlist, signOut } from "@/lib/waitlistClient";

type Subscription={presale_id:string;stripe_subscription_id:string|null;paid_at:string;launch_at:string|null;first_renewal_at:string|null;paid_through:string|null;renewal_cancelled_at:string|null;renewal_status:string;payment_held:boolean};
async function portalFetch(options:RequestInit={}) {
  const {data:{session}}=await browserAuth().getSession();
  if(!session) throw Error();
  const headers=new Headers(options.headers);
  headers.set("Authorization","Bearer "+session.access_token);
  return fetch("/api/offer/portal",{...options,headers,cache:"no-store"});
}
export default function ManageAccount() {
  const {userId,isLoaded}=useWaitlist();
  const [email,setEmail]=useState("");
  const [code,setCode]=useState("");
  const [sent,setSent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [subscriptions,setSubscriptions]=useState<Subscription[]|null>(null);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    if(!userId) return;
    const ctrl=new AbortController();
    async function load() {
      try{
        const res=await portalFetch({signal:ctrl.signal});
        if(!res.ok) throw Error();
        const data=await res.json();
        if(!ctrl.signal.aborted) {setSubscriptions(data.subscriptions);setError("");}
      }catch{if(!ctrl.signal.aborted)setError("Unable to load your subscriptions. Please try again.");}
    }
    void load();
    return ()=>ctrl.abort();
  },[userId,retry]);

  async function verify(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(busy)return;
    setBusy(true);setError("");
    try {
      const auth=browserAuth();
      const result=sent ? await auth.verifyOtp({email:email.trim(),token:code,type:"email"}) :
        await auth.signInWithOtp({email:email.trim(),options:{shouldCreateUser:true}});
      if(result.error)throw result.error;
      if(!sent)setSent(true);
    }catch{setError(sent?"Enter the correct six-digit code or request another.":"Unable to send a code. Please try again.");}
    finally{setBusy(false);}
  }
  async function manage(presaleId:string,action:"manage"|"cancel"="manage"){
    setBusy(true);setError("");
    try {
      const res=await portalFetch({method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({presaleId,action})});
      const data=await res.json();
      if(res.ok&&data.canceled){setRetry(n=>n+1);return;}
      if(!res.ok||typeof data.url!=="string"||new URL(data.url).hostname!=="billing.stripe.com")throw Error();
      window.location.assign(data.url);
    }catch{setError("Unable to open the billing portal. Please try again.");}
    finally{setBusy(false);}
  }
  if(!isLoaded)return <p role="status">Loading…</p>;
  if(userId)return <div key={userId}>
    {error&&<p role="alert">{error} <button className="inlineLink" onClick={()=>setRetry(n=>n+1)}>Try again</button></p>}
    {subscriptions===null&&!error&&<p role="status">Finding your subscriptions…</p>}
    {subscriptions?.length===0&&<p className="lead">No annual subscription was found for this email. If you recently paid, check again in a moment or use the email from your Stripe receipt.</p>}
    {subscriptions?.map(sub=><div className="subscriptionRow" key={sub.presale_id}>
      <div><strong>S8NT Pro · $90/year</strong>
        <p>{sub.payment_held?"Payment under review":sub.launch_at?"Paid Pro membership":"Paid — awaiting launch"}</p>
        <p>{sub.renewal_cancelled_at?"Renewal canceled; prepaid access retained":sub.first_renewal_at?"First renewal: "+new Date(sub.first_renewal_at).toLocaleDateString("en-US",{dateStyle:"medium"}):"First renewal one year after launch"}</p>
      </div>
      <div>{sub.stripe_subscription_id&&<button className="gold" disabled={busy} onClick={()=>void manage(sub.presale_id)}>Manage in Stripe</button>}
        {!sub.renewal_cancelled_at&&<button className="inlineLink" disabled={busy} onClick={()=>void manage(sub.presale_id,"cancel")}>Cancel future renewals</button>}</div>
    </div>)}
    <button className="inlineLink" onClick={()=>void signOut({redirectUrl:"/offer/manage"})}>Sign out or use another email</button>
  </div>;
  return <form className="manageForm" onSubmit={verify}>
    {sent?<><label htmlFor="manage-code">Six-digit code sent to {email}</label><input id="manage-code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event=>setCode(event.target.value)} required/></>:
      <><label htmlFor="manage-email">Email address used at checkout</label><input id="manage-email" type="email" autoComplete="email" value={email} onChange={event=>setEmail(event.target.value)} required/></>}
    <button type="submit" className="gold" disabled={busy}>{busy?"Please wait…":sent?"Verify email":"Send verification code"}</button>
    {sent&&<button type="button" className="inlineLink" onClick={()=>{setSent(false);setCode("");setError("");}}>Change email or request a new code</button>}
    {error&&<p role="alert">{error}</p>}
  </form>;
}
