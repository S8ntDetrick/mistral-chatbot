import { NextResponse } from "next/server";
import { annualCheckoutEnabled, annualOrigin, annualStripe, stripeIsLive, annualPortalConfiguration } from "@/lib/annualBilling";
import { waitlistIdentity } from "@/lib/waitlistIdentity";
import { claimPresales } from "@/lib/presaleAccess";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const respond=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});

export async function GET(request:Request) {
  try {
    if(!annualCheckoutEnabled()) return respond({error:"Checkout unavailable"},503);
    const identity=await waitlistIdentity(request);
    if(!identity) return respond({error:"Verify your email first."},401);
    const rows=await claimPresales(identity);
    return respond({subscriptions:rows.map(({presale_id,stripe_subscription_id,paid_at,launch_at,first_renewal_at,paid_through,renewal_cancelled_at,renewal_status,payment_held})=>({
      presale_id,stripe_subscription_id,paid_at,launch_at,first_renewal_at,paid_through,renewal_cancelled_at,renewal_status,payment_held
    }))});
  } catch { return respond({error:"Unable to retrieve subscriptions."},503); }
}

export async function POST(request:Request) {
  try {
    const origin=annualOrigin(request);
    if(!origin) return respond({error:"Invalid origin"},403);
    if(!annualCheckoutEnabled()) return respond({error:"Checkout unavailable"},503);
    const identity=await waitlistIdentity(request);
    if(!identity) return respond({error:"Verify your email first."},401);
    const body=await request.json();
    if(typeof body.presaleId!=="string"||!/^pi_[a-zA-Z0-9]+$/.test(body.presaleId))return respond({error:"Invalid membership."},400);
    const row=(await claimPresales(identity)).find(row=>row.presale_id===body.presaleId);
    if(!row)return respond({error:"Membership not found."},404);
    if(body.action==="cancel"){
      // Record opt-out first, so the launch activation script will skip it.
      const {error}=await supabaseAdmin.from("annual_presales").update({renewal_cancelled_at:new Date().toISOString()})
        .eq("stripe_payment_intent_id",row.presale_id).eq("livemode",stripeIsLive()).eq("owner_user_id",identity.userId.slice(9));
      if(error)throw Error("Unable to cancel renewal");
      // Re-read in case launch activation linked the Stripe subscription concurrently.
      const fresh=(await claimPresales(identity)).find(r=>r.presale_id===row.presale_id);
      if(fresh?.stripe_subscription_id)await annualStripe().subscriptions.update(fresh.stripe_subscription_id,{cancel_at_period_end:true});
      return respond({canceled:true});
    }
    if(!row.stripe_subscription_id)return respond({error:"Renewals will be scheduled at launch."},409);
    const stripe=annualStripe();
    const configuration=await annualPortalConfiguration(stripe);
    const session=await stripe.billingPortal.sessions.create({customer:row.stripe_customer_id,configuration,return_url:origin+"/offer/manage"});
    return respond({url:session.url});
  } catch { return respond({error:"Unable to manage membership. Please try again."},503); }
}
