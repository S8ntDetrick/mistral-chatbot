"use client";

import Image from "next/image";
import {Header, Footer} from "../_brand/site";
import {Signup} from "../_brand/signup";

export default function WaitlistPage(){
  return <div className="s8">
    <Header/>
    <main className="pair signup">
      <Image priority className="phone" src="/s8nt-join-phone.png" alt="S8NT conversation about practicing self-control in 1 Corinthians 9:25" width={1122} height={1402} sizes="(max-width:760px) 180px, 490px"/>
      <Signup/>
    </main><Footer/></div>;
}
