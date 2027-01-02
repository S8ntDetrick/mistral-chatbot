import {waitlistIdentity} from "@/lib/waitlistIdentity";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {NextResponse} from "next/server";

function respond(data:unknown,status=200){
  return NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
}
export async function GET(request:Request){
  try{
    const identity=await waitlistIdentity(request);
    if(!identity?.userId)return respond({error:"Sign in required"},401);
    const {data,error}=await supabaseAdmin.rpc("coin_waitlist_status",{p_identity:identity.userId});
    if(error)throw error;
    if(!data)return respond({error:"Coin registration required"},404);
    return respond(data);
  }catch{
    return respond({error:"Ranking unavailable"},503);
  }
}
