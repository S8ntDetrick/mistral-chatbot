"use client";

import Image from "next/image";
import {Header, Footer} from "../_brand/site";
import { browserAuth, useWaitlist, waitlistFetch, signOut } from "@/lib/waitlistClient";
import {
  useState,
  useEffect,
  useCallback,
} from "react";



export default function WaitlistPage() {
  const { isLoaded, isSignedIn } = useWaitlist();
  const [login,setLogin]=useState<boolean|null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(()=>{setLogin(new URLSearchParams(window.location.search).get("mode")==="signin")},[]);

  // Synchronize authenticated users with Supabase.

  const completeRegistration = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      if (login) {
        const account = await waitlistFetch("/api/waitlist/referral");
        if (account.status === 404) {
          setError("No waitlist spot was found. Sign out and choose Join the waitlist.");
          setLoading(false);
          return;
        }
        if (!account.ok) throw new Error("Account unavailable");
        window.location.replace("/referral");
        return;
      }
      const referralCode = new URLSearchParams(
        window.location.search
      ).get("ref");

      const response = await waitlistFetch("/api/waitlist/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ referralCode }),
      });

      if (response.status === 409) {
        setError("This email belongs to an earlier account. Your referrals are preserved while migration is pending.");
        setLoading(false);
        return;
      }
      if (!response.ok) {
        throw new Error("Registration failed.");
      }


      window.location.replace("/referral");
    } catch {
      setError(
        login ? "Unable to open your dashboard. Please try again." : "Unable to complete registration. Please try again."
      );
      setLoading(false);
    }
  }, [login]);

  // Automatically register authenticated visitors.

  useEffect(() => {
    if (login!==null && isLoaded && isSignedIn) {
      const timer = window.setTimeout(() => void completeRegistration(), 0);
      return () => window.clearTimeout(timer);
    }
  }, [login, isLoaded, isSignedIn, completeRegistration]);

  return <div className="s8">
    <Header/>
    <main className="pair signup">
      <Image priority className="phone" src="/s8nt-join-phone.png" alt="S8NT conversation about practicing self-control in 1 Corinthians 9:25" width={1122} height={1402} sizes="(max-width:760px) 180px, 490px"/>
      <div className="entry">
        <div className="eyebrow">{login?"Member sign in":"Early access"}</div>
        <h1>{login?"Welcome back.":<>A new era of <em>faith-based AI.</em></>}</h1>
        <p className="lead">{login?"Sign in to view your referrals and rewards.":"Be among the first to try an AI assistant grounded in biblical truth."}</p>
        {login===null || !isLoaded ? <p role="status">Loading…</p> : isSignedIn ?
          <div className="actions">{error ? <>
            <p role="alert">{error}</p>
            <button onClick={completeRegistration} disabled={loading}>Try again</button>
            <button onClick={()=>void signOut({redirectUrl:"/join"})}>Sign out</button>
          </> : <p role="status">Opening your dashboard…</p>}</div>
          : <WaitlistAuth login={login} toggle={()=>{
            const url=new URL(window.location.href);
            if(login) url.searchParams.delete("mode");
            else url.searchParams.set("mode","signin");
            window.history.replaceState(window.history.state,"",url);
            setLogin(!login);
          }}/>}
        {!login && <p className="incentive">Invite five friends who verify their email to unlock the <i>Saints &amp; Icons</i> ebook.</p>}
      </div>
    </main><Footer/></div>;
}
function WaitlistAuth({login,toggle}:{login:boolean;toggle:()=>void}) {
  const [email,setEmail]=useState("");
  const [sent,setSent]=useState(false);
  const [token,setToken]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [seconds,setSeconds]=useState(0);
  useEffect(()=>{
    if(seconds<=0) return;
    const timer=window.setTimeout(()=>setSeconds(seconds-1),1000);
    return ()=>window.clearTimeout(timer);
  },[seconds]);
  async function submit(action:"send"|"verify") {
    if(busy) return;
    setBusy(true);
    setMessage("");
    try {
      const auth=browserAuth();
      if(action==="send"){
        const {error}=await auth.signInWithOtp({email:email.trim(),options:{shouldCreateUser:!login}});
        if(error) throw error;
        setSent(true);
        setSeconds(60);
        setToken("");
        setMessage("");
      } else if(action==="verify"){
        const {error}=await auth.verifyOtp({email:email.trim(),token:token.trim(),type:"email"});
        if(error) throw error;
      }
    } catch(e) {
      setMessage(e instanceof Error && "status" in e && e.status===429
        ? "Too many attempts. Please wait before trying again."
        : action==="verify" ? "Check the code or request a new one." : login ? "Check your email address and try again, or join the waitlist." : "We couldn’t send your code. Please try again in a few minutes.");
    } finally {setBusy(false);}
  }
  const style="w-full rounded-xl border border-white/20 bg-white/5 px-4 py-3.5 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-50";
  return <form className="mt-7 w-full text-left" onSubmit={e=>{e.preventDefault();void submit(sent?"verify":"send");}}>
    <fieldset disabled={busy} className="space-y-3">
      {sent ? <>
        <p className="break-words">Enter the six-digit code sent to {email}</p>
        <input className={style} aria-label="Email code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} minLength={6} placeholder="6-digit code" required value={token} onChange={e=>setToken(e.target.value)} />
      </> : <>
        <label className="sr-only" htmlFor="email">Email address</label>
        <input className={style} id="email" type="email" autoComplete="email" placeholder="Enter your email address" required value={email} onChange={e=>setEmail(e.target.value)} />
      </>}
      <button className="w-full rounded-xl bg-[#F59E0B] py-3.5 font-semibold text-black hover:bg-amber-400 disabled:opacity-70">{busy?"Please wait…":sent?(login?"Sign in":"Verify code"):login?"Send sign-in code":"Join the waitlist"}</button>
      {sent ? <div className="flex justify-between">
        <button type="button" onClick={()=>{setSeconds(0);setSent(false);setMessage("");setToken("");}}>Change email</button>
        <button type="button" disabled={seconds>0} className="disabled:text-gray-400" onClick={()=>void submit("send")}>{seconds ? `Resend in ${seconds}s` : "Resend code"}</button>
      </div> : null}
      <p role="status" className="text-center text-sm text-gray-300">
        {message || (!sent && (login?"We’ll send a six-digit code to the email you joined with.":"We’ll email you a six-digit code to confirm your spot."))}
      </p>
      {!sent && <p className="text-center text-sm text-gray-300">
        {login ? "New to S8NT? " : "Already on the waitlist? "}
        <button type="button" className="font-semibold text-amber-400 hover:underline" onClick={()=>{setMessage("");toggle();}}>
          {login ? "Join the waitlist" : "Sign in"}
        </button>
      </p>}
    </fieldset>
  </form>;
}
