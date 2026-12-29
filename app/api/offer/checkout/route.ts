import { NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import { annualStripe, annualPrice, stripeIsLive, annualCheckoutEnabled, publishableKey, annualOrigin, annualPortalConfiguration } from "@/lib/annualBilling";
import { ANNUAL_OFFER } from "@/lib/annualOffer";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import type Stripe from "stripe";

export const runtime="nodejs";

export async function POST(request: Request) {
  const respond=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
  try {
    const origin=annualOrigin(request);
    if(!origin) return respond({error:"Invalid checkout origin"},403);
    if(!annualCheckoutEnabled()) return respond({error:"Checkout is not available in this environment."},503);
    const data:unknown=await request.json();
    if(!data || typeof data!=="object" || !("accepted" in data) || data.accepted!==true || !("attemptId" in data) ||
      typeof data.attemptId!=="string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.attemptId)) {
      return respond({error:"Please accept the subscription terms."},400);
    }
    const stripe=annualStripe();
    const ip=request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const ipKey=createHmac("sha256",process.env.STRIPE_SECRET_KEY!).update(ip).digest("hex");
    const {data:permitted,error}=await supabaseAdmin.rpc("claim_annual_checkout_attempt",{p_attempt_id:data.attemptId,p_ip_key:ipKey});
    if(error) return respond({error:"Checkout unavailable."},503);
    if(!permitted) return respond({error:"Too many attempts. Please wait and try again."},429);
    const {data:launch,error:launchError}=await supabaseAdmin.from("annual_presale_launch")
      .select("launch_at").eq("livemode",stripeIsLive()).maybeSingle();
    if(launchError)return respond({error:"Checkout unavailable."},503);
    if(launch&&Date.parse(launch.launch_at)<=Date.now())return respond({error:"The presale has ended."},410);
    // Ensure buyers can cancel renewals before offering a payment session.
    await annualPortalConfiguration(stripe);
    await annualPrice(stripe); // validate/create the locked future recurring price
    const key=publishableKey();
    const confirmation=origin+"/offer/confirmation?session_id={CHECKOUT_SESSION_ID}";
    const metadata={offer:ANNUAL_OFFER.id,terms_version:"annual_from_launch_v2"};
    const params:Stripe.Checkout.SessionCreateParams={
      mode:"payment",
      integration_identifier:"s8nt_presale_qjvzblpa",
      customer_creation:"always",
      line_items:[{price_data:{currency:"usd",unit_amount:9000,product_data:{name:"S8NT AI Pro — prepaid first year"}},quantity:1}],
      metadata,
      payment_intent_data:{metadata,setup_future_usage:"off_session"},
      adaptive_pricing:{enabled:false},
      custom_text:{submit:{message:ANNUAL_OFFER.terms}},
      ...(key ? {ui_mode:"embedded_page",return_url:confirmation} : {success_url:confirmation,cancel_url:origin+"/offer/checkout"}),
    };
    const session=await stripe.checkout.sessions.create(params,{idempotencyKey:"annual-presale-"+data.attemptId});
    if(key&&session.client_secret) return respond({clientSecret:session.client_secret,publishableKey:key});
    if(!key&&session.url) return respond({url:session.url});
    return respond({error:"Unable to open secure checkout."},503);
  } catch(error) {
    console.error("Annual checkout creation failed",error instanceof Error ? error.name : "Unknown");
    return respond({error:"Unable to create checkout session."},500);
  }
}
