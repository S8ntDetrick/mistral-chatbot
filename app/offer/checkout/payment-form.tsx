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
  return <section className="payCard">
    {checkout && stripePromise ? <EmbeddedCheckoutProvider stripe={stripePromise} options={{clientSecret:checkout.clientSecret}}>
      <EmbeddedCheckout/>
    </EmbeddedCheckoutProvider> : <>
      <h2>Secure payment</h2>
      <p>Complete your purchase securely with Stripe. Use the email address you want to associate with your S8NT subscription.</p>
      <label><input type="checkbox" checked={accepted} onChange={event=>setAccepted(event.target.checked)}/>
        <span>I understand that $90 is charged today and automatically renewed every year, that platform access begins at launch, and agree to the <Link href="/tos" target="_blank">Terms of Service</Link> and <Link href="/privacy" target="_blank">Privacy Policy</Link>.</span>
      </label>
      <button className="gold" type="button" disabled={!accepted||pending} onClick={()=>void begin()}>{pending?"Opening secure checkout…":"Continue to secure payment"}</button>
      {error&&<p role="alert" className="payError">{error}</p>}
      <p>Payments are processed by Stripe. S8NT does not collect your full card number.</p>
    </>}
  </section>;
}
