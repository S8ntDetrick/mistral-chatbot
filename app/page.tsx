"use client";
import Image from "next/image";
import { useState } from "react";
import {Header,Footer,JoinLink,Preview} from "./_brand/site";

const features=[
  ["AI assistant","Ask a question about a passage, compare interpretations, and explore its historical context."],
  ["Image generation","Illustrate a Bible story or create artwork for a community event."],
  ["Documents","Turn your study notes into a lesson plan with questions for your group."],
  ["Presentations","Build a slide deck from a sermon outline or a history lesson."],
  ["Bible tracker","Pick a reading plan and see where you left off each day."],
  ["Goal tracker","Set a weekly goal and track the small steps that get you there."],
  ["Research","Explore real history through primary sources. Compare accounts, trace their origins, and discover overlooked stories in Black and biblical history."]
];

const artwork = ["1.png","2.jpg","3.jpg","4.png","5.jpg","6.jpg","7.png"];

function ArtworkLoop(){
  const [paused,setPaused]=useState(false);
  return <div className="s8Gallery">
    <div className="s8Window">
      <div className="s8Reel" aria-hidden="true" style={{animationPlayState:paused?"paused":"running"}}>
        {[0,1].map(copy=><div key={copy}>
          {artwork.map(file=><Image key={file} src={"/slideshow/"+file} width={340} height={260}
            sizes="(max-width:760px) 240px, 310px" alt=""/>)}
        </div>)}
      </div>
    </div>
    <button type="button" onClick={()=>setPaused(!paused)}
      aria-label={paused?"Play slideshow":"Pause slideshow"}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d={paused?"M4 2L14 8L4 14Z":"M3 2H6V14H3ZM10 2H13V14H10Z"}/>
      </svg>
    </button>
  </div>
}

export default function Home(){
  const [active,setActive]=useState<number|null>(0);
  return <div className="s8"><Header><JoinLink login/><JoinLink/></Header>
    <main>
      <section className="pair hero">
        <div><div className="eyebrow">AI you can trust</div>
          <h1>Stop settling for <em>generic AI.</em></h1>
          <p className="lead">S8NT is a Christian AI assistant for studying Scripture, exploring history, and creating resources you can share with your community.</p>
          <div className="actions"><JoinLink/><a href="#tools">Explore the tools ↓</a></div>
        </div>
        <Image className="heroArt" priority src="/s8nt-promo-02.png" width={1254} height={1254} sizes="(max-width: 760px) 95vw, 540px" alt="A hiker overlooking mountains at sunset. Real history. Real truths. Real empowerment."/>
      </section>
      <ArtworkLoop/>
      <section className="pair ruled" id="tools">
        <Preview/>
        <div><div className="eyebrow">In development</div>
          <h2>Turn knowledge into output.</h2>
          <div className="tools">{features.map(([title,description],i)=>
            <div key={title}>
              <button type="button" aria-expanded={active===i} aria-controls={"tool-"+i} onClick={()=>setActive(active===i?null:i)}>
                <small>0{i+1}</small>{title}<span aria-hidden>{active===i?"−":"+"}</span>
              </button>
              <p id={"tool-"+i} hidden={active!==i}>{description}</p>
            </div>)}</div>
        </div>
      </section>
      <section className="mission ruled">
        <div className="eyebrow">Why S8NT</div>
        <h2>Faith belongs in the conversation.</h2>
        <p className="lead">We’re building S8NT for people who want to bring a biblical perspective to everyday questions and explore the histories and cultures behind the stories they read.</p>
        <JoinLink/>
      </section>
    </main><Footer/></div>
}
