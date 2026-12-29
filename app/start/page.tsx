import Image from "next/image";
import type {Metadata} from "next";
import {Header,Footer} from "../_brand/site";
import {Signup} from "../_brand/signup";
import {ProgressTracker} from "../_brand/campaign";

export const metadata:Metadata={title:"Start Together | S8NT AI",description:"Join the S8NT AI waitlist. Together, our goal is 100,000 verified supporters."};
export default function StartPage(){
  return <div className="s8">
    <Header/>
    <main className="s8Start">
      <section className="pair signup">
        <Image priority className="phone" src="/s8nt-join-phone.png" alt="Preview of the S8NT AI assistant discussing Scripture" width={1122} height={1402} sizes="(max-width:760px) 155px, 490px"/>
        <Signup campaign="start"/>
      </section>
      <ProgressTracker/>
    </main>
    <Footer/>
  </div>;
}
