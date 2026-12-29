// Explicit launch-only administrative command. Dry-run is the default.
// Run in an authorized environment with Stripe and Supabase server credentials.
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
const arg=process.argv.find(arg=>arg.startsWith("--launch-at="))?.slice(12);
if(!arg||!/^\d{4}-\d{2}-\d{2}$/.test(arg))throw Error("Use --launch-at=YYYY-MM-DD (UTC launch day).");
const launch=new Date(arg+"T00:00:00Z");
if(Number.isNaN(+launch)||launch.toISOString().slice(0,10)!==arg)throw Error("Invalid launch date");
const renewal=new Date(launch);renewal.setUTCFullYear(renewal.getUTCFullYear()+1);
if(launch.getUTCMonth()===1&&launch.getUTCDate()===29)renewal.setUTCDate(0);
if(+renewal<=Date.now()||+renewal>Date.now()+729*86400000)throw Error("Renewal date outside Stripe's supported trial window");
const apply=process.argv.includes("--apply");
const key=process.env.STRIPE_SECRET_KEY;
if(!key||!process.env.NEXT_PUBLIC_SUPABASE_URL||!process.env.SUPABASE_SERVICE_ROLE_KEY)throw Error("Server credentials missing");
const live=/^(sk|rk)_live_/.test(key);
if(apply&&live&&!process.argv.includes("--confirm-live"))throw Error("Live scheduling requires --confirm-live");
const stripe=new Stripe(key);
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY);
const {data:existing,error:configError}=await db.from("annual_presale_launch").select("*").eq("livemode",live).maybeSingle();
if(configError)throw configError;
if(existing&&Date.parse(existing.launch_at)!==+launch)throw Error("Launch date already configured; refusing to move it");
const rows=[];
for(let page=0;;page++){
  const {data,error}=await db.from("annual_presales").select("*").eq("livemode",live).order("stripe_payment_intent_id").range(page*500,page*500+499);
  if(error)throw error;rows.push(...data);if(data.length<500)break;
}
console.log(JSON.stringify({mode:live?"live":"test",launch:launch.toISOString(),firstRenewal:renewal.toISOString(),prepaid:rows.length,renewalsToSchedule:rows.filter(r=>!r.renewal_cancelled_at&&!r.stripe_subscription_id).length,apply}));
if(!apply)process.exit(0);
const {data:prices}=await stripe.prices.list({lookup_keys:["s8nt_annual_90_usd_yearly"],active:true,limit:1});
const configured=process.env.STRIPE_ANNUAL_OFFER_PRICE_ID;
const price=configured?await stripe.prices.retrieve(configured):prices[0];
if(!price?.active||price.unit_amount!==9000||price.currency!=="usd"||price.recurring?.interval!=="year"||price.recurring.interval_count!==1)throw Error("Locked $90 annual Stripe Price unavailable");
const {error:launchError}=await db.from("annual_presale_launch").upsert({livemode:live,launch_at:launch.toISOString(),first_renewal_at:renewal.toISOString()},{onConflict:"livemode",ignoreDuplicates:true});
if(launchError)throw launchError;
let scheduled=0,review=0;
for(const row of rows){
  if(row.renewal_cancelled_at||row.stripe_subscription_id)continue;
  try{
    const {data:hold,error:holdError}=await db.from("annual_presale_payment_holds").select("reason").eq("stripe_payment_intent_id",row.stripe_payment_intent_id).maybeSingle();
    if(holdError)throw holdError;
    if(hold||!row.stripe_payment_method_id){review++;continue}
    const pm=await stripe.paymentMethods.retrieve(row.stripe_payment_method_id);
    if(pm.customer!==row.stripe_customer_id){review++;continue}
    // Each checkout creates a dedicated Customer. Search before creation to survive
    // retries even after Stripe's idempotency-key retention window.
    const existingSubscriptions=await stripe.subscriptions.list({customer:row.stripe_customer_id,status:"all",limit:100});
    const sub=existingSubscriptions.data.find(s=>s.metadata.presale_payment===row.stripe_payment_intent_id)??await stripe.subscriptions.create({
      customer:row.stripe_customer_id,items:[{price:price.id}],default_payment_method:pm.id,
      collection_method:"charge_automatically",trial_end:Math.floor(+renewal/1000),
      trial_settings:{end_behavior:{missing_payment_method:"cancel"}},
      metadata:{offer:"s8nt_annual_90",terms_version:"annual_from_launch_v2",presale_payment:row.stripe_payment_intent_id}
    },{idempotencyKey:"s8nt-launch-"+row.stripe_payment_intent_id});
    if(sub.items.data.length!==1||sub.items.data[0].price.id!==price.id)throw Error("Existing subscription price mismatch");
    const {error}=await db.from("annual_presales").update({stripe_subscription_id:sub.id,stripe_price_id:price.id,renewal_status:sub.status})
      .eq("stripe_payment_intent_id",row.stripe_payment_intent_id);
    if(error)throw error;
    const {data:fresh,error:freshError}=await db.from("annual_presales").select("renewal_cancelled_at").eq("stripe_payment_intent_id",row.stripe_payment_intent_id).single();
    if(freshError)throw freshError;
    if(fresh.renewal_cancelled_at)await stripe.subscriptions.update(sub.id,{cancel_at_period_end:true});
    scheduled++;
  }catch{review++}
}
console.log(JSON.stringify({scheduled,requiresReview:review}));if(review)process.exitCode=1;
