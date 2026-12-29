import { waitlistIdentity } from "@/lib/waitlistIdentity";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

function respond(body: object, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function GET(request: Request) {
  return handleReward(request, false);
}

export async function POST(request: Request) {
  return handleReward(request, true);
}

async function handleReward(request: Request, download: boolean) {
  try {
    const identity = await waitlistIdentity(request);
    if (!identity?.userId) return respond({ error: "Unauthorized" }, 401);

    const { data: user, error: userError } = await supabaseAdmin
      .from("waitlist_users")
      .select("id, email_verified_at")
      .eq("clerk_user_id", identity.userId)
      .maybeSingle();

    if (userError) {
      console.error("Waitlist user error:", userError.code);
      return respond({ error: "Unable to retrieve account." }, 500);
    }
    if (!user?.email_verified_at) {
      return respond({ error: "Waitlist registration required." }, 404);
    }

    const { data: reward, error: rewardError } = await supabaseAdmin
      .from("waitlist_rewards")
      .select("id, unlocked_at")
      .eq("user_id", user.id)
      .eq("reward_type", "saints_and_icons")
      .maybeSingle();

    if (rewardError) {
      console.error("Waitlist reward error:", rewardError.code);
      return respond({ error: "Unable to retrieve ebook." }, 500);
    }

    const rewardUnlocked = Boolean(reward?.unlocked_at);
    if (!download) return respond({ success: true, rewardUnlocked });
    if (!rewardUnlocked) return respond({ error: "Ebook unavailable." }, 403);

    // Generate a fresh, short-lived download link only for this verified subscriber.
    const { data, error } = await supabaseAdmin.storage
      .from("waitlist-rewards")
      .createSignedUrl("saints-and-icons.pdf", 300, { download: "Saints-and-Icons.pdf" });

    if (error || !data?.signedUrl) {
      return respond({ error: "Download unavailable." }, 503);
    }
    return respond({ url: data.signedUrl });
  } catch {
    return respond({ error: "Unable to load your ebook." }, 500);
  }
}
