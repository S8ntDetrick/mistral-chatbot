import { waitlistIdentity } from "@/lib/waitlistIdentity";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
function respond(body:object,status=200) {
  return NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
}
export async function GET(request:Request) {
  try {
    const identity=await waitlistIdentity(request);
    if(!identity?.userId) return respond({error:"Unauthorized"},401);
    const {data:user,error}=await supabaseAdmin.from("waitlist_users")
      .select("id,referral_code,email_verified_at").eq("clerk_user_id",identity.userId).maybeSingle();
    if(error) return respond({error:"Unable to retrieve account."},500);
    if(!user?.email_verified_at) return respond({error:"Waitlist registration required."},404);
    const result=await supabaseAdmin.from("waitlist_referrals").select("id",{head:true,count:"exact"})
      .eq("referrer_id",user.id).eq("status","verified").not("verified_at","is",null);
    if(result.error || result.count===null) return respond({error:"Unable to retrieve referrals."},500);
    return respond({success:true,referralCode:user.referral_code,verifiedReferrals:result.count});
  } catch {
    return respond({error:"Unable to retrieve invitation."},500);
  }
}
