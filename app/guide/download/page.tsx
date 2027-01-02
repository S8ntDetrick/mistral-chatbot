"use client";
import {useState} from "react";
import Link from "next/link";
import {waitlistFetch} from "@/lib/waitlistClient";

export default function DownloadGuide(){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function download(){
    setBusy(true);
    setError("");
    try {
      const response=await waitlistFetch("/api/waitlist/guide",{method:"POST"},"/guide");
      if(response.status===401 || response.status===404){
        window.location.replace("/guide");
        return;
      }
      if(!response.ok) throw new Error();
      const {url}=await response.json();
      if(!url) throw new Error();
      window.location.assign(url);
    } catch {
      setError("Couldn’t open your PDF. Try again or verify your email.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="entry">
    <h1>AI Founder’s <em>Guide</em></h1>
    <button className="gold" style={{marginTop:28}} disabled={busy} onClick={download}>
      {busy?"Preparing PDF…":"Download free PDF ↓"}
    </button>
    {error && <p role="alert">{error} <Link href="/guide">Verify email</Link></p>}
  </section>;
}
