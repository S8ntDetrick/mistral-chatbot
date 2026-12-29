import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const {count,error}=await supabaseAdmin.from("waitlist_users").select("id",{head:true,count:"exact"}).not("email_verified_at","is",null);
    if(error || count===null) throw Error("Count unavailable");
    return NextResponse.json({verifiedCount:count},{headers:{"Cache-Control":"public, s-maxage=30, stale-while-revalidate=30"}});
  } catch {
    return NextResponse.json({error:"Progress unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
