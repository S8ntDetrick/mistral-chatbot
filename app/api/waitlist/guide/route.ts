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

export async function POST(request: Request) {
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

    // Generate a fresh, short-lived download link only for this verified subscriber.
    const { data, error } = await supabaseAdmin.storage
      .from("founders-guide")
      .createSignedUrl("AI Founder's Guide.pdf", 300, { download: "AI-Founders-Guide.pdf" });

    if (error || !data?.signedUrl) {
      return respond({ error: "Download unavailable." }, 503);
    }
    return respond({ url: data.signedUrl });
  } catch {
    return respond({ error: "Unable to load your ebook." }, 500);
  }
}
