import { waitlistIdentity } from "@/lib/waitlistIdentity";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const identity = await waitlistIdentity(request);
    const userId = identity?.userId;

    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Retrieve the authenticated waitlist user.

    const { data: user, error: userError } =
      await supabaseAdmin
        .from("waitlist_users")
        .select("id, referral_code, email_verified_at")
        .eq("clerk_user_id", userId)
        .maybeSingle();

    if (userError) {
      console.error("Waitlist user error:", userError.code);

      return NextResponse.json(
        { error: "Unable to retrieve account." },
        { status: 500 }
      );
    }

    if (!user || !user.email_verified_at) {
      return NextResponse.json(
        { error: "Waitlist registration required." },
        { status: 404 }
      );
    }

    // Count verified referrals belonging to this user.

    const { count, error: referralError } =
      await supabaseAdmin
        .from("waitlist_referrals")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("referrer_id", user.id)
        .eq("status", "verified")
        .not("verified_at", "is", null);

    if (referralError) {
      console.error(
        "Referral count error:",
        referralError.code
      );

      return NextResponse.json(
        { error: "Unable to retrieve referrals." },
        { status: 500 }
      );
    }

    const verifiedReferrals = count ?? 0;

    return NextResponse.json(
      {
        success: true,
        referralCode: user.referral_code,
        verifiedReferrals,
        rewardUnlocked: verifiedReferrals >= 5,
        remainingReferrals: Math.max(
          0,
          5 - verifiedReferrals
        ),
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    console.error("Referral API error:", error);

    return NextResponse.json(
      { error: "Unable to load referral information." },
      { status: 500 }
    );
  }
}
