import type Stripe from "stripe";
import { supabaseAdmin } from "./supabaseAdmin";
import { ANNUAL_OFFER } from "./annualOffer";
import { validAnnualPrice } from "./annualBilling";
export const PRESALE_TERMS="annual_from_launch_v2";
export function isPresale(metadata: Stripe.Metadata|null|undefined) {
  return metadata?.offer===ANNUAL_OFFER.id && metadata.terms_version===PRESALE_TERMS;
}
const id=(object:string|{id:string}|null|undefined)=>typeof object==="string"?object:object?.id;
const iso=(n:number)=>new Date(n*1000).toISOString();
async function saveHold(paymentIntent:string,reason:string) {
  const {error}=await supabaseAdmin.from("annual_presale_payment_holds").upsert({
    stripe_payment_intent_id:paymentIntent,reason
  },{onConflict:"stripe_payment_intent_id",ignoreDuplicates:true});
  if(error)throw Error("Unable to record payment hold");
}
export async function syncPresaleCheckout(stripe:Stripe,session:Stripe.Checkout.Session) {
  if(!isPresale(session.metadata)||session.mode!=="payment"||session.payment_status!=="paid")return false;
  const piId=id(session.payment_intent),customerId=id(session.customer);
  if(!piId||!customerId||session.amount_total!==9000||session.currency!=="usd")throw Error("Invalid presale payment");
  const payment=await stripe.paymentIntents.retrieve(piId,{expand:["latest_charge"]});
  if(!isPresale(payment.metadata)||payment.status!=="succeeded"||payment.amount_received!==9000||
      payment.currency!=="usd"||id(payment.customer)!==customerId||payment.livemode!==session.livemode)
    throw Error("Unverified presale payment");
  const email=session.customer_details?.email?.trim().toLowerCase();
  if(!email)throw Error("Missing purchaser email");
  const charge=payment.latest_charge;
  if(charge&&typeof charge!=="string"){
    if(charge.disputed)await saveHold(piId,"dispute");
    else if(charge.amount_refunded>0)await saveHold(piId,"refund");
  }
  // Immutable purchaser email and consent; webhook retries never reset cancellation or ownership.
  const {error}=await supabaseAdmin.from("annual_presales").upsert({
    stripe_payment_intent_id:piId,stripe_checkout_session_id:session.id,
    stripe_customer_id:customerId,stripe_payment_method_id:id(payment.payment_method)??null,
    email,livemode:session.livemode,amount_cents:9000,currency:"usd",
    paid_at:iso(typeof charge==="object"&&charge?charge.created:payment.created),terms_version:PRESALE_TERMS,
  },{onConflict:"stripe_payment_intent_id",ignoreDuplicates:true});
  if(error)throw Error("Unable to record presale");
  return true;
}
export async function syncPresaleSubscription(stripe:Stripe,subscriptionId:string) {
  const sub=await stripe.subscriptions.retrieve(subscriptionId);
  const presaleId=sub.metadata.presale_payment;
  if(!isPresale(sub.metadata)||!presaleId)return false;
  const item=sub.items.data[0];
  if(sub.items.data.length!==1||item?.quantity!==1||!validAnnualPrice(item.price))throw Error("Invalid renewal price");
  const {error}=await supabaseAdmin.from("annual_presales").update({
    stripe_subscription_id:sub.id,stripe_price_id:item.price.id,renewal_status:sub.status,
    ...(sub.cancel_at_period_end||sub.status==="canceled"?{renewal_cancelled_at:sub.canceled_at?iso(sub.canceled_at):new Date().toISOString()}:{}),
  }).eq("stripe_payment_intent_id",presaleId).eq("stripe_customer_id",id(sub.customer)).eq("livemode",sub.livemode);
  if(error)throw Error("Unable to record renewal subscription");
  return true;
}
export async function syncPresaleInvoice(stripe:Stripe,invoice:Stripe.Invoice) {
  const subscriptionId=id(invoice.parent?.subscription_details?.subscription ?? (invoice as Stripe.Invoice & {subscription?:string}).subscription);
  if(!subscriptionId)return false;
  const sub=await stripe.subscriptions.retrieve(subscriptionId);
  if(!isPresale(sub.metadata)||!sub.metadata.presale_payment)return false;
  await syncPresaleSubscription(stripe,sub.id);
  if(invoice.status!=="paid"||invoice.amount_paid===0)return true; // zero-dollar initial trial invoice
  if(invoice.amount_paid!==9000||invoice.currency!=="usd")throw Error("Invalid annual renewal amount");
  const item=sub.items.data[0];
  if(!item||!validAnnualPrice(item.price))throw Error("Invalid renewal price");
  const line=invoice.lines.data.find(line=>id(line.subscription)===sub.id||line.parent?.subscription_item_details?.subscription===sub.id);
  if(!line||line.amount!==9000)throw Error("Missing annual invoice period");
  const payments=await stripe.invoicePayments.list({invoice:invoice.id,status:"paid",limit:10});
  const pi=id(payments.data.find(p=>p.payment.type==="payment_intent")?.payment.payment_intent);
  if(!pi)throw Error("Missing paid renewal payment");
  const {error}=await supabaseAdmin.from("annual_presale_renewals").upsert({
    stripe_invoice_id:invoice.id,presale_id:sub.metadata.presale_payment,stripe_payment_intent_id:pi,
    amount_cents:9000,currency:"usd",period_start:iso(line.period.start),period_end:iso(line.period.end),
    paid_at:iso(invoice.status_transitions.paid_at??invoice.created)
  },{onConflict:"stripe_invoice_id",ignoreDuplicates:true});
  if(error)throw Error("Unable to record paid renewal");
  return true;
}
export async function holdPresalePayment(stripe:Stripe,chargeId:string,reason:string){
  const charge=await stripe.charges.retrieve(chargeId);
  const pi=id(charge.payment_intent);
  if(!pi)return false;
  const payment=await stripe.paymentIntents.retrieve(pi);
  if(isPresale(payment.metadata)){await saveHold(pi,reason);return true}
  const invoicePayments=await stripe.invoicePayments.list({payment:{type:"payment_intent",payment_intent:pi},limit:10});
  for(const p of invoicePayments.data){
    const invoice=await stripe.invoices.retrieve(id(p.invoice)!);
    const subId=id(invoice.parent?.subscription_details?.subscription ?? (invoice as Stripe.Invoice & {subscription?:string}).subscription);
    if(!subId)continue;
    const sub=await stripe.subscriptions.retrieve(subId);
    if(isPresale(sub.metadata)){await saveHold(pi,reason);return true}
  }
  return false;
}
