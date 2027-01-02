import { supabaseAdmin } from "./supabaseAdmin";
import { waitlistIdentity } from "./waitlistIdentity";
import { stripeIsLive } from "./annualBilling";

export type PresaleMembership={
  presale_id:string;stripe_subscription_id:string|null;stripe_customer_id:string;
  paid_at:string;launch_at:string|null;first_renewal_at:string|null;paid_through:string|null;
  renewal_cancelled_at:string|null;renewal_status:string;payment_held:boolean;
};
export async function claimPresales(identity:{userId:string;email:string},live=stripeIsLive()){
  if(!identity.userId.startsWith("supabase:"))throw Error("Supabase identity required");
  const {data,error}=await supabaseAdmin.rpc("claim_annual_presales",{
    p_user_id:identity.userId.slice("supabase:".length),p_email:identity.email,p_livemode:live
  });
  if(error)throw Error("Unable to retrieve membership");
  return (data??[]) as PresaleMembership[];
}
export function hasProAccess(row:PresaleMembership,now=Date.now()){
  return !row.payment_held && !!row.launch_at && !!row.paid_through &&
    Date.parse(row.launch_at)<=now && now<Date.parse(row.paid_through);
}
export async function presaleEntitlement(request:Request){
  const identity=await waitlistIdentity(request);
  if(!identity)return null;
  const rows=await claimPresales(identity,true); // test-mode purchases NEVER grant live access
  const active=rows.filter(row=>hasProAccess(row)).sort((a,b)=>Date.parse(b.paid_through!)-Date.parse(a.paid_through!))[0];
  return {identity,rows,active};
}
