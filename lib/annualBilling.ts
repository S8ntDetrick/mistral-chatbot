import Stripe from "stripe";
import { ANNUAL_OFFER } from "./annualOffer";

const PRICE_LOOKUP_KEY = "s8nt_annual_90_usd_yearly";

export function annualStripe() {
  const key=process.env.STRIPE_SECRET_KEY;
  if(!key) throw Error("Stripe unavailable");
  return new Stripe(key);
}

export function stripeIsLive() {
  const key=process.env.STRIPE_SECRET_KEY || "";
  return /^(sk|rk)_live_/.test(key);
}

export function annualCheckoutEnabled() {
  // A production checkout must never silently accept test payments, and preview
  // deployments must not collect real payments if a live key was inherited.
  return process.env.VERCEL_ENV==="production" ? stripeIsLive() : !stripeIsLive();
}

export function validAnnualPrice(price: Pick<Stripe.Price,"unit_amount"|"currency"|"recurring">) {
  return price.unit_amount===ANNUAL_OFFER.cents && price.currency===ANNUAL_OFFER.currency &&
    price.recurring?.interval==="year" && price.recurring.interval_count===1;
}

export async function annualPrice(stripe: Stripe) {
  const configured=process.env.STRIPE_ANNUAL_OFFER_PRICE_ID;
  if(configured) {
    const price=await stripe.prices.retrieve(configured);
    if(!price.active||!validAnnualPrice(price)) throw Error("Annual price configuration invalid");
    return price.id;
  }
  const {data}=await stripe.prices.list({lookup_keys:[PRICE_LOOKUP_KEY],limit:1,active:true});
  if(data.length) {
    if(!validAnnualPrice(data[0])) throw Error("Annual price configuration invalid");
    return data[0].id;
  }
  // The stable lookup key lets all future checkout sessions reuse one price.
  const price=await stripe.prices.create({
    lookup_key:PRICE_LOOKUP_KEY,
    currency:ANNUAL_OFFER.currency,
    unit_amount:ANNUAL_OFFER.cents,
    recurring:{interval:"year"},
    product_data:{name:ANNUAL_OFFER.title,metadata:{offer:ANNUAL_OFFER.id}},
    metadata:{offer:ANNUAL_OFFER.id},
  },{idempotencyKey:"create-"+PRICE_LOOKUP_KEY});
  if(!validAnnualPrice(price)) throw Error("Annual price creation failed");
  return price.id;
}

export function publishableKey() {
  const key=process.env.STRIPE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if(!key || !key.startsWith(stripeIsLive() ? "pk_live_" : "pk_test_")) return null;
  return key;
}

export function annualOrigin(request: Request) {
  const origin=new URL(request.url).origin;
  if(request.headers.get("origin")!==origin) return null;
  if(process.env.VERCEL_ENV==="production" && origin!=="https://www.s8nt.ai" && origin!=="https://s8nt.ai") return null;
  return origin;
}

export async function annualPortalConfiguration(stripe:Stripe) {
  const configured=process.env.STRIPE_ANNUAL_PORTAL_CONFIGURATION_ID;
  if(configured) {
    const config=await stripe.billingPortal.configurations.retrieve(configured);
    if(!config.active || (!config.features.subscription_cancel.enabled || config.features.subscription_update.enabled)) throw Error("Annual cancellation portal unavailable");
    return config.id;
  }
  const {data}=await stripe.billingPortal.configurations.list({active:true,limit:100});
  const existing=data.find(config=>config.metadata?.offer===ANNUAL_OFFER.id);
  if(existing) {
    if((!existing.features.subscription_cancel.enabled || existing.features.subscription_update.enabled)) throw Error("Annual cancellation portal unavailable");
    return existing.id;
  }
  const config=await stripe.billingPortal.configurations.create({
    business_profile:{headline:"Manage your S8NT AI annual subscription",privacy_policy_url:"https://www.s8nt.ai/privacy",terms_of_service_url:"https://www.s8nt.ai/tos"},
    features:{
      customer_update:{enabled:false},
      invoice_history:{enabled:true},
      payment_method_update:{enabled:true},
      subscription_cancel:{enabled:true,mode:"at_period_end"},
      subscription_update:{enabled:false},
    },
    metadata:{offer:ANNUAL_OFFER.id},
  },{idempotencyKey:"s8nt-annual-portal-config-v1"});
  return config.id;
}
