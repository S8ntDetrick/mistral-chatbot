import {destination} from "../destination";
import {waitlistIdentity} from "@/lib/waitlistIdentity";
import {supabaseAdmin} from "@/lib/supabaseAdmin";
import {NextResponse} from "next/server";
export const dynamic="force-dynamic";
function respond(body:object,status=200){
 return NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
}
export async function GET(request:Request){
 return account(request,false);
}
export async function POST(request:Request){
 return account(request,true);
}
async function account(request:Request,markSeen:boolean){
 try{
  const identity=await waitlistIdentity(request);
  if(!identity?.userId)return respond({error:"Unauthorized"},401);
  const {data:user,error}=await supabaseAdmin.from("waitlist_users").select("id,email_verified_at,signup_campaign,ebook_page_seen_at").eq("clerk_user_id",identity.userId).maybeSingle();
  if(error)return respond({error:"Unable to retrieve account."},500);
  if(!user?.email_verified_at)return respond({error:"Waitlist registration required."},404);
  if(markSeen&&!user.ebook_page_seen_at){
   const result=await supabaseAdmin.from("waitlist_users").update({ebook_page_seen_at:new Date().toISOString()}).eq("id",user.id).eq("clerk_user_id",identity.userId).is("ebook_page_seen_at",null);
   if(result.error)return respond({error:"Unable to save ebook access."},500);
  }
  return respond({redirect:destination(user),signupCampaign:user.signup_campaign==="coin"?"coin":user.signup_campaign==="guide"?"guide":user.signup_campaign==="join"?"join":"start",ebookSeen:markSeen||Boolean(user.ebook_page_seen_at)});
 }catch{return respond({error:"Unable to retrieve account."},500);}
}
