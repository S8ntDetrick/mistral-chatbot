import type { Metadata } from "next";
import Link from "next/link";
import { Header, Footer } from "../../_brand/site";
import { annualStripe, stripeIsLive } from "@/lib/annualBilling";
import { isAnnualOffer, syncAnnualSubscription } from "@/lib/annualSubscription";
import "../offer.css";

export const dynamic="force-dynamic";
export const metadata: Metadata={title:"Subscription confirmation | S8NT AI",robots:{index:false,follow:false}};

export default async function Confirmation({searchParams}:{searchParams:Promise<{session_id?:string}>}) {
  const {session_id}=await searchParams;
  let state:"confirmed"|"pending"|"unavailable"="unavailable";
  if(typeof session_id==="string" && /^cs_(test|live)_[a-zA-Z0-9]+$/.test(session_id)) {
    try {
      const stripe=annualStripe();
      const session=await stripe.checkout.sessions.retrieve(session_id);
      if(isAnnualOffer(session.metadata) && session.mode==="subscription" && session.livemode===stripeIsLive()){
        if(session.status==="complete"&&session.payment_status==="paid"&&typeof session.subscription==="string"){
          // The signed webhook is the primary fulfillment path. This idempotent
          // sync also helps if the visitor returns before the webhook finishes.
          await syncAnnualSubscription(stripe,session.subscription);
          state="confirmed";
        } else if(session.status==="complete") state="pending";
      }
    } catch { state="pending"; }
  }
  return <div className="s8 annual"><Header/><main className="checkoutStatus">
    {state==="confirmed"?<>
      <div className="eyebrow">Subscription confirmed</div>
      <h1>Welcome to S8NT.</h1>
      <p className="lead">Your annual subscription is confirmed. Access begins when S8NT launches. Keep the email address you used at checkout to manage your subscription and access the platform.</p>
      <p className="offerFinePrint">$90 per year, automatically renewed from purchase unless canceled.</p>
      <Link className="gold" href="/offer/manage">Manage subscription</Link>
    </>:state==="pending"?<>
      <h1>We’re confirming your payment.</h1>
      <p className="lead">Please refresh in a moment to check your subscription. Do not submit a second payment.</p>
      <Link className="gold" href={"/offer/confirmation?session_id="+encodeURIComponent(session_id||"")}>Check again</Link>
      <p><Link className="inlineLink" href="/offer/manage">Manage subscription</Link></p>
    </>:<>
      <h1>Checkout not completed.</h1>
      <p className="lead">We could not confirm a completed annual subscription from this link. If you already paid, check your subscription before retrying.</p>
      <Link className="gold" href="/offer/manage">Check subscription</Link><p><Link className="inlineLink" href="/offer">Return to offer</Link></p>
    </>}
  </main><Footer/></div>;
}
