"use client";
import { createClient } from "@supabase/supabase-js";
import { useState, useEffect } from "react";

function makeClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)!,
    {auth:{flowType:"pkce",storageKey:"s8nt-waitlist",detectSessionInUrl:false}});
}
let client: ReturnType<typeof makeClient> | undefined;
export function browserAuth() {
  return (client ??= makeClient()).auth;
}
export function useWaitlist() {
  const [userId,setId] = useState<string|null>();
  useEffect(()=>{
    const {data} = browserAuth().onAuthStateChange((_,session)=>setId(session?.user.id ?? null));
    return ()=>data.subscription.unsubscribe();
  },[]);
  return {userId,isLoaded:userId!==undefined,isSignedIn:!!userId};
}
export async function waitlistFetch(path:string, options:RequestInit={},redirectUrl?:string) {
  if (!["/api/waitlist/coin","/api/waitlist/signup","/api/waitlist/reward","/api/waitlist/guide","/api/waitlist/share","/api/waitlist/account"].includes(path)) throw Error("Invalid path");
  const {data:{session}}=await browserAuth().getSession();
  if(!session) throw Error("Sign in again");
  const headers=new Headers(options.headers);
  headers.set("Authorization","Bearer "+session.access_token);
  const res=await fetch(path,{...options,headers,redirect:"error",cache:"no-store"});
  if(res.status===401) await signOut(redirectUrl?{redirectUrl}:undefined);
  return res;
}
export async function signOut({redirectUrl="/waitv2"}={}) {
  const {error}=await browserAuth().signOut({scope:"local"});
  if(error) { window.alert("Sign out failed. Please retry."); return; }
  window.location.replace(redirectUrl);
}
