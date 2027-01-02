"use client";
import {useState} from "react";
import Link from "next/link";
import {waitlistFetch} from "@/lib/waitlistClient";

export default function DownloadGuide(){
  const [downloaded,setDownloaded]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function download(){
    setDownloaded(false);
    setBusy(true);
    setError("");
    try {
      const response=await waitlistFetch("/api/waitlist/guide",{method:"POST",headers:{Accept:"application/pdf"}},"/guide");
      if(response.status===401 || response.status===404){
        window.location.replace("/guide");
        return;
      }
      if(!response.ok) throw new Error();
      const pdf=await response.blob();
      if(await pdf.slice(0,5).text()!=="%PDF-") throw new Error();
      const link=document.createElement("a");
      link.href=URL.createObjectURL(pdf);
      link.download="AI-Founders-Guide.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      setDownloaded(true);
    } catch {
      setError("Couldn’t open your PDF. Try again or verify your email.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="entry">
    <h1>AI Founder’s <em>Guide</em></h1>
    <p className="lead">Explore how to turn an AI idea into a product with this free guide for founders.</p>
    <button className="gold" style={{marginTop:28}} disabled={busy} onClick={download}>
      {busy?"Preparing PDF…":"Download free PDF ↓"}
    </button>
    {downloaded && <p role="status">Your download started. You can download the guide again anytime.</p>}
    {error && <p role="alert">{error} <Link href="/guide">Verify email</Link></p>}
  </section>;
}
