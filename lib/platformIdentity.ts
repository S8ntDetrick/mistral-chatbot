import { auth } from "@clerk/nextjs/server";
import { presaleEntitlement } from "./presaleAccess";
import { supabaseAdmin } from "./supabaseAdmin";
import { getUserTier } from "./getUserTier";

// Existing Clerk users retain their standard plan. Supabase users can claim the
// prepaid Pro offer by signing in with their verified checkout email.
export async function platformIdentity(request:Request){
  if(request.headers.has("authorization")){
    const result=await presaleEntitlement(request);
    if(!result)return null;
    return {userId:result.identity.userId,tier:result.active?"pro" as const:"free" as const};
  }
  const {userId}=await auth();
  if(!userId)return null;
  const {data,error}=await supabaseAdmin.from("subscriptions")
    .select("tier,status,cancel_at_period_end,current_period_end").eq("clerk_user_id",userId).maybeSingle();
  if(error)throw Error("Unable to load subscription");
  return {userId,tier:getUserTier(data)};
}
