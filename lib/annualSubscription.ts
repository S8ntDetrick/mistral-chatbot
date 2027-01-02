import type Stripe from "stripe";
import { ANNUAL_OFFER } from "./annualOffer";
import { validAnnualPrice } from "./annualBilling";
import { supabaseAdmin } from "./supabaseAdmin";

export function isAnnualOffer(metadata: Stripe.Metadata|null|undefined) {
  return metadata?.offer===ANNUAL_OFFER.id;
}

export async function syncAnnualSubscription(stripe:Stripe, subscriptionId:string) {
  // Re-read the Stripe object for every event so late webhook deliveries cannot
  // overwrite the database with an older subscription status.
  const subscription=await stripe.subscriptions.retrieve(subscriptionId,{expand:["customer"]});
  if(!isAnnualOffer(subscription.metadata)) throw Error("Unexpected offer subscription");
  const item=subscription.items.data[0];
  if(subscription.items.data.length!==1 || !item || item.quantity!==1 || !validAnnualPrice(item.price)) throw Error("Unexpected annual price");
  const customer=typeof subscription.customer==="string"
    ? await stripe.customers.retrieve(subscription.customer) : subscription.customer;
  if(customer.deleted || !customer.email) throw Error("Missing purchaser email");
  const {error}=await supabaseAdmin.from("annual_offer_subscriptions").upsert({
    stripe_subscription_id:subscription.id,
    stripe_customer_id:customer.id,
    stripe_price_id:item.price.id,
    email:customer.email.trim().toLowerCase(),
    status:subscription.status,
    livemode:subscription.livemode,
    amount_cents:ANNUAL_OFFER.cents,
    currency:ANNUAL_OFFER.currency,
    current_period_end:item.current_period_end ? new Date(item.current_period_end*1000).toISOString() : null,
    cancel_at_period_end:subscription.cancel_at_period_end,
    created_at:new Date(subscription.created*1000).toISOString(),
    updated_at:new Date().toISOString(),
  },{onConflict:"stripe_subscription_id"});
  if(error) throw Error("Unable to sync annual subscription");
  return subscription;
}
