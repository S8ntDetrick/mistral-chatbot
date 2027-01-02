"use client";
import Image from "next/image";
import { browserAuth, useWaitlist, waitlistFetch, signOut } from "@/lib/waitlistClient";
import {
  useState,
  useEffect,
  useCallback,
} from "react";



function openAccount(path:unknown){
  if(path!=="/coin/welcome" && path!=="/welcome" && path!=="/guide/download" && path!=="/start/welcome") throw new Error("Invalid destination");
  window.location.replace(path);
}

export function Signup({inline=false,campaign="join"}:{inline?:boolean;campaign?:"join"|"start"|"guide"|"coin"}){
  const coin=campaign==="coin";
  const guide=campaign==="guide";
  const start=campaign==="start";
  const welcome=guide?"/guide/download":start?"/start/welcome":"/welcome";
  const signInPath=coin?"/coin":guide?"/guide":start?"/start?mode=signin":"/join";
  const [started,setStarted]=useState(false);
  const { isLoaded, isSignedIn } = useWaitlist();
  const [login,setLogin]=useState<boolean|null>(null);
  const [needsSignup,setNeedsSignup]=useState(false);
  const toggleMode=()=>{
    if(!inline){
      const url=new URL(window.location.href);
      if(login){
        url.searchParams.delete("mode");
        url.searchParams.delete("return");
      } else url.searchParams.set("mode","signin");
      window.history.replaceState(window.history.state,"",url);
    }
    setNeedsSignup(false);
    setLogin(!login);
  };
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(()=>{
    const timer=window.setTimeout(()=>setLogin(!inline && new URLSearchParams(window.location.search).get("mode")==="signin"),0);
    return ()=>window.clearTimeout(timer);
  },[inline]);

  // Synchronize authenticated users with Supabase.

  const completeRegistration = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const coinGuide = campaign==="guide" && new URLSearchParams(window.location.search).get("from")==="coin";
      if (login || coinGuide) {
        const account = await waitlistFetch("/api/waitlist/account",{},signInPath);
        if (account.status === 404) {
          if (coinGuide) { window.location.replace("/guide"); return; }
          setNeedsSignup(true);
          setLoading(false);
          return;
        }
        if (!account.ok) throw new Error("Account unavailable");
        const profile=await account.json();
        openAccount(coinGuide && profile.signupCampaign==="coin" ? "/guide/download" : profile.redirect);
        return;
      }
      const response = await waitlistFetch("/api/waitlist/signup", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({campaign,referralCode:new URLSearchParams(window.location.search).get("ref")}),
      },signInPath);

      if (response.status === 409) {
        setError("This email belongs to an earlier account. Your waitlist spot is preserved while migration is pending.");
        setLoading(false);
        return;
      }
      if (!response.ok) {
        throw new Error("Registration failed.");
      }


      const result=await response.json();
      openAccount(result.redirect);
    } catch {
      setError(
        login ? (start||campaign==="coin"?"Unable to open your account. Please try again.":"Unable to open your ebook. Please try again.") : "Unable to complete registration. Please try again."
      );
      setLoading(false);
    }
  }, [login, start, signInPath, campaign]);

  // Automatically register authenticated visitors.

  useEffect(() => {
    if ((!inline || started) && login!==null && isLoaded && isSignedIn) {
      const timer = window.setTimeout(() => void completeRegistration(), 0);
      return () => window.clearTimeout(timer);
    }
  }, [inline, started, login, isLoaded, isSignedIn, completeRegistration]);

  if(inline && isSignedIn && !started){
    return <a className="gold" href={start?"/start?mode=signin&return=account":welcome}>{start?"Open your account ↗":"Get your free ebook ↗"}</a>;
  }
  return <div className="entry">
        {coin ? <>
          <div className="eyebrow">#S8NTCOIN</div>
          <h1>{login?"Welcome back.":<>Introducing <em>S8NT Coin</em></>}</h1>
          <p className="lead">{login?"Sign in to your S8NT waitlist account.":"Join the free S8NT Coin waitlist for launch updates by email. Invite friends to climb the rankings and qualify for presale access up to 48 hours early."}</p>
        </> : guide ? <>
          <div className="eyebrow">Free ebook</div>
          <h1>Get the <em>AI Founder’s Guide</em></h1>
          <p className="lead">Enter your email to join the S8NT waitlist. Verify your code to download the free PDF.</p>
        </> : !inline && <>
        <div className="eyebrow">{login?"Member sign in":start?"The road to 100,000":"Early access"}</div>
        <h1>{login?"Welcome back.":start?<>Together, we build <em>something greater.</em></>:<>A new era of <em>faith-based AI.</em></>}</h1>
        <p className="lead">{login?(start?"Sign in to your waitlist account.":"Sign in to access your free ebook and waitlist account."):start?"Help bring a Christian AI assistant to life. Be part of our goal of 100,000 verified supporters. Join the free waitlist and together, we can make this vision a reality.":"Study Scripture, explore history, and create images and documents with a Christian AI assistant. Join free and receive a complimentary ebook."}</p></>}
        {login===null || !isLoaded ? <p role="status">Loading…</p> : isSignedIn ?
          <div className="actions">{needsSignup ? <>
            <p role="status">Your email is verified. Join the waitlist to finish signing up.</p>
            <button className="gold" onClick={toggleMode}>Join the waitlist</button>
            <button onClick={()=>void signOut({redirectUrl:signInPath})}>Sign out</button>
          </> : error ? <>
            <p role="alert">{error}</p>
            <button onClick={completeRegistration} disabled={loading}>Try again</button>
            <button onClick={()=>void signOut({redirectUrl:signInPath})}>Sign out</button>
          </> : <p role="status">{start||coin?"Opening your account…":"Opening your ebook…"}</p>}</div>
          : <WaitlistAuth start={start} onVerified={()=>setStarted(true)} login={login} toggle={toggleMode}/>}
        {!inline && !login && start && <p className="incentive">S8NT is coming soon. Verify your email to join the waitlist and receive launch updates. No payment required.</p>}
        {!inline && !login && !guide && !coin && !start && (
          <p className="incentive" style={{display:"flex", alignItems:"center", gap:16, textAlign:"left"}}>
            <Image src="/Saintsandiconscover.png" alt="Saints & Icons book cover"
              width={1086} height={1448} sizes="84px"
              style={{width:"clamp(60px, 20vw, 84px)", height:"auto", flexShrink:0, boxShadow:"0 3px 10px #0002"}}/>
            <span>Verify your email to receive your free <i>Saints &amp; Icons</i> ebook immediately. No purchase required.</span>
          </p>
        )}
      </div>;
}
function WaitlistAuth({login,toggle,onVerified,start}:{login:boolean;toggle:()=>void;onVerified:()=>void;start:boolean}) {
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
        if(login && error && error.status!==429 && (
          error.code==="user_not_found" ||
          /^signups not allowed for otp\.?$/i.test(error.message.trim())
        )){
          setSent(false);
          setSeconds(0);
          setToken("");
          toggle();
          setMessage("We couldn’t find an account for this email. Join the waitlist to get started.");
          return;
        }
        if(error) throw error;
        setSent(true);
        setSeconds(60);
        setToken("");
        setMessage("");
      } else if(action==="verify"){
        const {error}=await auth.verifyOtp({email:email.trim(),token:token.trim(),type:"email"});
        if(error) throw error;
        onVerified();
      }
    } catch(e) {
      setMessage(e instanceof Error && "status" in e && e.status===429
        ? "Too many attempts. Please wait before trying again."
        : action==="verify" ? "Check the code or request a new one." : "We couldn’t send your code. Please try again in a few minutes.");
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
        <input className={style} id="email" type="email" autoComplete="email" placeholder="Enter your email address" required value={email} onChange={e=>{setEmail(e.target.value);setMessage("");}} />
      </>}
      <button className="w-full rounded-xl bg-[#F59E0B] py-3.5 font-semibold text-black hover:bg-amber-400 disabled:opacity-70">{busy?"Please wait…":sent?(login?"Sign in":"Verify code"):login?"Send sign-in code":start?"Start together":"Join the waitlist"}</button>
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
