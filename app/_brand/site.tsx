"use client";
import Image from "next/image";
import { useState, useEffect } from "react";
import "./site.css";

export function Header({children}:{children?:React.ReactNode}) {
  return <header><a className="brand" href="/" aria-label="S8NT AI home">
    <Image src="/logo.png" alt="" width={34} height={34} /> S8NT AI
  </a><nav>{children}</nav></header>
}

export function Footer() {
  return <footer><span>© S8NT AI</span><a href="/privacy">Privacy</a><a href="/tos">Terms</a></footer>
}

export function JoinLink({login=false}:{login?:boolean}) {
  const [ref,setRef]=useState("");
  useEffect(()=>{
    const code=new URLSearchParams(window.location.search).get("ref");
    if(code && /^[a-f0-9]{24}$/i.test(code)) setRef(code);
  },[]);
  const query=new URLSearchParams();
  if(ref) query.set("ref",ref);
  if(login) query.set("mode","signin");
  return <a className={login?"textLink":"gold"} href={"/join"+(query.size?"?"+query:"")}>
    {login?"Sign in":<>Join the waitlist <span aria-hidden>↗</span></>}
  </a>
}

export function Preview(){
  const [shown,setShown]=useState(false);
  return <button className="peek" type="button" aria-label="Reveal dashboard preview" aria-pressed={shown}
    onClick={()=>setShown(!shown)}>
    <Image src="/S8NT-Preview.png" width={1122} height={1402} sizes="(max-width: 760px) 85vw, 440px" alt="S8NT app dashboard with creation tools and Bible tracker"/>
    <span>Coming Soon</span>
  </button>
}
