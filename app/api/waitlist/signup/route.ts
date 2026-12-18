
import { auth, currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function POST(request: Request) {
  try {
    const { userId } = await auth();

    if (!userId) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const user = await currentUser();

    const primaryEmail = user?.emailAddresses.find(
      (address) =>
        address.id === user.primaryEmailAddressId
    );

    if (
      !primaryEmail ||
      primaryEmail.verification?.status !== "verified"
    ) {
      return NextResponse.json(
        { error: "Email verification required." },
        { status: 403 }
      );
    }

    const email = primaryEmail.emailAddress
      .trim()
      .toLowerCase();

    const body = await request.json();

    const referralCode =
      typeof body.referralCode === "string"
        ? body.referralCode.trim().toLowerCase()
        : null;

    const validReferralCode =
      referralCode && /^[a-f0-9]{24}$/.test(referralCode)
        ? referralCode
        : null;

    const { error } = await supabaseAdmin.rpc(
      "register_verified_waitlist_user",
      {
        p_email: email,
        p_clerk_user_id: userId,
        p_referral_code: validReferralCode,
      }
    );

    if (error) {
      console.error("Waitlist registration error:", error.code);

      return NextResponse.json(
        { error: "Unable to complete registration." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      redirect: "/referral",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process registration." },
      { status: 500 }
    );
  }
}
