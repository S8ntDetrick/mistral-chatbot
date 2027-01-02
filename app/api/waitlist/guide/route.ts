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

    if(request.headers.get("accept")==="application/pdf"){
      const {data:file,error}=await supabaseAdmin.storage.from("founders-guide")
        .download("AI Founder's Guide.pdf");
      if(error || !file?.size) return respond({error:"Download unavailable."},503);
      return new Response(file,{headers:{
        "Content-Type":"application/pdf",
        "Content-Disposition":'attachment; filename="AI-Founders-Guide.pdf"',
        "Cache-Control":"private, no-store"
      }});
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

export async function PATCH(request:Request){
  const identity=await waitlistIdentity(request);
  if(!identity?.userId) return respond({error:"Unauthorized"},401);
  const {error}=await supabaseAdmin.from("waitlist_users")
    .update({guide_downloaded_at:new Date().toISOString()})
    .eq("clerk_user_id",identity.userId).eq("signup_campaign","guide")
    .not("email_verified_at","is",null).is("guide_downloaded_at",null);
  return error ? respond({error:"Unable to record download."},500) : respond({ok:true});
}
