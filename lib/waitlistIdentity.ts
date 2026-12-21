import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function waitlistIdentity(request:Request) {
  const token=request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if(!token) return null;
  const {data:{user},error}=await supabaseAdmin.auth.getUser(token);
  if(error || !user?.email_confirmed_at || !user.email || user.is_anonymous) return null;
  return {userId:"supabase:"+user.id,email:user.email.trim().toLowerCase()};
}
