import { waitlistIdentity } from "@/lib/waitlistIdentity";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleReferral(request, false);
}

export async function POST(request: Request) {
  return handleReferral(request, true);
}

async function handleReferral(request: Request, download: boolean) {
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
    let rewardUnlocked = false;
    if (verifiedReferrals >= 5) {
      const { data: reward, error } = await supabaseAdmin
        .from("waitlist_rewards")
        .select("id, unlocked_at")
        .eq("user_id", user.id)
        .eq("reward_type", "saints_and_icons")
        .maybeSingle();
      if (error) throw new Error("Reward lookup failed");
      rewardUnlocked = Boolean(reward?.unlocked_at);
    }

    if (download) {
      if (!rewardUnlocked) {
        return NextResponse.json({ error: "Reward locked." }, { status: 403 });
      }
      const { data, error } = await supabaseAdmin.storage
        .from("waitlist-rewards")
        .createSignedUrl("saints-and-icons.pdf", 300, { download: "Saints-and-Icons.pdf" });
      if (error || !data?.signedUrl) {
        return NextResponse.json({ error: "Download unavailable." }, { status: 503 });
      }
      return NextResponse.json({ url: data.signedUrl }, {
        headers: { "Cache-Control": "private, no-store" }
      });
    }

    return NextResponse.json(
      {
        success: true,
        referralCode: user.referral_code,
        verifiedReferrals,
        rewardUnlocked,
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
