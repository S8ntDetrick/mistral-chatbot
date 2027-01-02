import { waitlistIdentity } from "@/lib/waitlistIdentity";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(request: Request) {
  try {
    const identity = await waitlistIdentity(request);
    const userId = identity?.userId;

    if (!identity || !userId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const email = identity.email;
    const body = await request.json().catch(()=>null);
    const campaign=body?.campaign==="guide"?"guide":body?.campaign==="start"?"start":"join";
    const referralCode = typeof body?.referralCode === "string" && /^[a-f0-9]{24}$/i.test(body.referralCode) ? body.referralCode.toLowerCase() : null;
    const { data: userIdRegistered, error } = await supabaseAdmin.rpc(
      "register_campaign_waitlist_user",
      {
        p_email: email,
        p_clerk_user_id: userId,
        p_campaign:campaign,
        ...(referralCode ? {p_referral_code:referralCode} : {}),
      }
    );

    if (error?.message.includes("Account identity conflict")) return NextResponse.json({error:"Account migration pending"},{status:409});
    if (error) {
      console.error("Waitlist registration error:", error.code);

      return NextResponse.json(
        { error: "Unable to complete registration." },
        { status: 500 }
      );
    }

    const profile = await supabaseAdmin.from("waitlist_users")
      .select("signup_campaign").eq("id",userIdRegistered).single();
    if (profile.error || !profile.data) {
      return NextResponse.json({error:"Unable to retrieve account."},{status:500});
    }
    return NextResponse.json({
      success: true,
      redirect: profile.data.signup_campaign==="guide"?"/guide/download":campaign==="start"?"/start/welcome":"/welcome",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process registration." },
      { status: 500 }
    );
  }
}
