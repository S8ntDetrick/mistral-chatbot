import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { presaleEntitlement } from "@/lib/presaleAccess";

export async function GET(request:Request) {
  if(request.headers.has("authorization")){
    try {
      const result=await presaleEntitlement(request);
      if(!result)return NextResponse.json({error:"Unauthorized"},{status:401});
      const active=result.active, prepaid=result.rows.find(row=>!row.payment_held);
      return NextResponse.json({tier:active?"pro":"free",status:active?"active":prepaid?"prepaid":"none",
        purchased_tier:prepaid?"pro":null,annual_renewal_cents:prepaid?9000:null,
        access_starts_at:prepaid?.launch_at??null,current_period_end:active?.paid_through??null,
        first_renewal_at:prepaid?.first_renewal_at??null,cancel_at_period_end:!!prepaid?.renewal_cancelled_at},
        {headers:{"Cache-Control":"private, no-store"}});
    } catch {return NextResponse.json({error:"Unable to check membership"},{status:503});}
  }

  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabaseAdmin
    .from("subscriptions")
    .select(
      "tier, status, stripe_customer_id, cancel_at_period_end, current_period_end"
    )
    .eq("clerk_user_id", userId)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Failed to load subscription" },
      { status: 500 }
    );
  }

  if (!data) {
    return NextResponse.json({
      tier: "free",
      status: "none",
      stripe_customer_id: null,
      cancel_at_period_end: false,
      current_period_end: null,
    });
  }

  return NextResponse.json({
    tier: data.tier || "free",
    status: data.status || "none",
    stripe_customer_id: data.stripe_customer_id || null,
    cancel_at_period_end: data.cancel_at_period_end || false,
    current_period_end: data.current_period_end || null,
  });
}
