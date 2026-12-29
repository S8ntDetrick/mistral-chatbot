"use client";
import { useState, useRef, useMemo } from "react";
import Link from "next/link";
import { loadStripe } from "@stripe/stripe-js";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";

type Checkout = { clientSecret: string; publishableKey: string };

export default function PaymentForm() {
  const [accepted,setAccepted]=useState(false);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState("");
  const [checkout,setCheckout]=useState<Checkout|null>(null);
  const attempt=useRef("");
  const stripePromise=useMemo(()=>checkout ? loadStripe(checkout.publishableKey) : null,[checkout]);
  async function begin() {
    if (!accepted || pending) return;
    setPending(true);
    setError("");
    try {
      attempt.current ||= crypto.randomUUID();
      const response=await fetch("/api/offer/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({accepted:true,attemptId:attempt.current})});
      const data=await response.json();
      if(!response.ok) { setError(typeof data.error==="string" ? data.error : "Unable to open checkout."); return; }
      if(typeof data.url==="string" && new URL(data.url).hostname==="checkout.stripe.com"){
        window.location.assign(data.url);
        return;
      }
      if(typeof data.clientSecret!=="string" || typeof data.publishableKey!=="string") throw Error();
      setCheckout({clientSecret:data.clientSecret,publishableKey:data.publishableKey});
    } catch { setError("We couldn't start checkout. Please try again."); }
    finally { setPending(false); }
  }
  return <section className="payCard" aria-label="Buy now">
    {checkout && stripePromise ? <EmbeddedCheckoutProvider stripe={stripePromise} options={{clientSecret:checkout.clientSecret}}>
      <EmbeddedCheckout/>
    </EmbeddedCheckoutProvider> : <>
      <label><input type="checkbox" checked={accepted} onChange={event=>setAccepted(event.target.checked)}/>
        <span>$90 today. One year of Pro from launch, then $90 automatically billed annually. Cancel at any time. Check this box to accept the billing terms, <Link href="/tos" target="_blank">Terms &amp; Conditions</Link>, and <Link href="/privacy" target="_blank">Privacy Policy</Link>.</span>
      </label>
      <button className="gold" type="button" disabled={!accepted||pending} onClick={()=>void begin()}>{pending?"Opening checkout…":"Buy now"}</button>
      {error&&<p role="alert" className="payError">{error}</p>}
      <p className="paymentNote">Secure checkout powered by Stripe.</p>
    </>}
  </section>;
}
