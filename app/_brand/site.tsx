"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import "./site.css";

export function Header({children}:{children?:React.ReactNode}) {
  return <header><Link className="brand" href="/" aria-label="S8NT AI home">
    <Image src="/logo.png" alt="" width={34} height={34} /> S8NT AI
  </Link><nav>{children}</nav></header>
}

export function Footer() {
  return <footer><span>© S8NT AI</span><Link href="/privacy">Privacy</Link><Link href="/tos">Terms</Link></footer>
}

export function JoinLink({login=false,campaign="join"}:{login?:boolean;campaign?:"join"|"start"}) {
  return <Link className={login?"textLink":"gold"} href={`/${campaign}${login?(campaign==="start"?"?mode=signin&return=account":"?mode=signin"):""}`}>
    {login?"Sign in":<>Join the waitlist <span aria-hidden>↗</span></>}
  </Link>
}

export function Preview(){
  const [shown,setShown]=useState(false);
  return <button className="peek" type="button" aria-label="Reveal dashboard preview" aria-pressed={shown}
    onClick={()=>setShown(!shown)}>
    <Image src="/S8NT-Preview.png" width={1122} height={1402} sizes="(max-width: 760px) 85vw, 440px" alt="S8NT app dashboard with creation tools and Bible tracker"/>
    <span>Coming Soon</span>
  </button>
}
