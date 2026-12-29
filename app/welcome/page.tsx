"use client";
import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import { useWaitlist, signOut, waitlistFetch } from "@/lib/waitlistClient";
import { SharePanel } from "../_brand/campaign";
import { Header, Footer, Preview } from "../_brand/site";

export default function Welcome() {
  const { isLoaded, userId } = useWaitlist();
  useEffect(() => {
    if (isLoaded && !userId) window.location.replace("/join?mode=signin");
  }, [isLoaded, userId]);

  return <div className="s8">
    <Header>
      {userId && <Link href="/start/welcome">Supporter progress</Link>}
      {userId && <button onClick={() => void signOut({ redirectUrl: "/join?mode=signin" })}>Sign out</button>}
    </Header>
    {userId ? <WelcomeContent key={userId}/> : <main role="status">Checking your account…</main>}
    <Footer/>
  </div>;
}

function WelcomeContent() {
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    async function load() {
      try {
        const res = await waitlistFetch("/api/waitlist/reward", { signal: ctrl.signal });
        if (ctrl.signal.aborted) return;
        if (res.status === 404) { window.location.replace("/join"); return; }
        if (!res.ok) throw Error();
        const data = await res.json();
        if (ctrl.signal.aborted) return;
        if (data.rewardUnlocked !== true) throw Error();
        setUnlocked(true);
        // Remember discovery even if the subscriber does not download the book.
        void waitlistFetch("/api/waitlist/account",{method:"POST"},"/join?mode=signin").catch(()=>{});
        setError("");
      } catch {
        if (!ctrl.signal.aborted) setError("We couldn’t load your ebook yet. Please try again.");
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => ctrl.abort();
  }, [retry]);

  async function download() {
    setBusy(true);
    setNotice("");
    try {
      const res = await waitlistFetch("/api/waitlist/reward", { method: "POST" });
      if (!res.ok) throw Error();
      const { url } = await res.json();
      if (typeof url !== "string" || new URL(url).protocol !== "https:") throw Error();
      window.location.assign(url);
    } catch {
      setNotice("Download unavailable. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="dashboard">
    <div className="eyebrow">Early access</div>
    <h1>You’re on the list.</h1>
    <p className="lead">Thank you for joining the S8NT community. Enjoy your complimentary ebook while we prepare for launch.</p>
    <section className="panel book signupReward">
      <Image src="/Saintsandiconscover.png" width={1086} height={1448} sizes="(max-width: 760px) 120px, 180px" alt="Saints and Icons book cover"/>
      <div>
        <h2>Saints &amp; Icons</h2>
        <p>Black History Across the Ages</p>
        {loading && <p role="status">Preparing your ebook…</p>}
        {error && <div role="alert"><p>{error}</p><button className="gold" onClick={() => { setError(""); setLoading(true); setRetry(n => n + 1); }}>Try again</button></div>}
        {unlocked && <button type="button" disabled={busy} className="gold" onClick={() => void download()}>{busy ? "Preparing…" : "Download free ebook ↓"}</button>}
        {notice && <p role="alert">{notice}</p>}
      </div>
    </section>
    <SharePanel campaign="join"/>
    <section className="pair ruled">
      <div><div className="eyebrow">Inside S8NT</div><h2>From Scripture to your next study session.</h2>
        <p className="lead">Preview the tools we’re building to help you explore a passage, plan a lesson, and keep up with your reading.</p></div>
      <Preview/>
    </section>
  </main>;
}
