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
    const { error } = await supabaseAdmin.rpc(
      "register_verified_waitlist_user",
      {
        p_email: email,
        p_clerk_user_id: userId,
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

    return NextResponse.json({
      success: true,
      redirect: "/welcome",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process registration." },
      { status: 500 }
    );
  }
}
