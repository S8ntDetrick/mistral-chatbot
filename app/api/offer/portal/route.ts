import { NextResponse } from "next/server";
import { annualCheckoutEnabled, annualOrigin, annualStripe, stripeIsLive, annualPortalConfiguration } from "@/lib/annualBilling";
import { waitlistIdentity } from "@/lib/waitlistIdentity";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const respond=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});

export async function GET(request:Request) {
  try {
    if(!annualCheckoutEnabled()) return respond({error:"Checkout unavailable"},503);
    const identity=await waitlistIdentity(request);
    if(!identity) return respond({error:"Verify your email first."},401);
    const {data,error}=await supabaseAdmin.from("annual_offer_subscriptions")
      .select("stripe_subscription_id,status,current_period_end,cancel_at_period_end")
      .eq("email",identity.email).eq("livemode",stripeIsLive()).order("created_at",{ascending:false});
    if(error) return respond({error:"Unable to retrieve subscriptions."},503);
    return respond({subscriptions:data??[]});
  } catch { return respond({error:"Unable to retrieve subscriptions."},500); }
}

export async function POST(request:Request) {
  try {
    const origin=annualOrigin(request);
    if(!origin) return respond({error:"Invalid origin"},403);
    if(!annualCheckoutEnabled()) return respond({error:"Checkout unavailable"},503);
    const identity=await waitlistIdentity(request);
    if(!identity) return respond({error:"Verify your email first."},401);
    const body=await request.json();
    if(typeof body.subscriptionId!=="string" || !/^sub_[a-zA-Z0-9]+$/.test(body.subscriptionId)) return respond({error:"Invalid subscription."},400);
    const {data,error}=await supabaseAdmin.from("annual_offer_subscriptions")
      .select("stripe_customer_id").eq("stripe_subscription_id",body.subscriptionId)
      .eq("email",identity.email).eq("livemode",stripeIsLive()).maybeSingle();
    if(error) return respond({error:"Unable to retrieve subscription."},503);
    if(!data) return respond({error:"Subscription not found."},404);
    const stripe=annualStripe();
    const configuration=await annualPortalConfiguration(stripe);
    const session=await stripe.billingPortal.sessions.create({customer:data.stripe_customer_id,configuration,return_url:origin+"/offer/manage"});
    return respond({url:session.url});
  } catch { return respond({error:"Unable to open Stripe billing portal. Please try again."},503); }
}
