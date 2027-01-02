import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Header, Footer } from "../_brand/site";
import { ANNUAL_FEATURES, ANNUAL_OFFER } from "@/lib/annualOffer";
import "./offer.css";

export const metadata: Metadata = {
  title: "S8NT AI | $90 Annual Early Access",
  description: "Reserve annual access to a Christian AI platform for conversation, research, documents, images and personal goals for $90 per year.",
};

export default function AnnualOfferPage() {
  return <div className="s8 annual">
    <Header><Link className="textLink" href="/offer/manage">Manage subscription</Link><Link className="gold" href="/offer/checkout">Get annual access</Link></Header>
    <main>
      <section className="annualHero">
        <div className="annualHeroCopy">
          <div className="eyebrow">Annual early-access offer</div>
          <h1>Make a year of <em>possibilities.</em></h1>
          <p className="lead">Discover an AI platform built to serve your faith, your creativity, and your everyday life. Chat, research, create, and pursue meaningful goals — all in one place.</p>
          <div className="annualPrice" aria-label="Planned standard annual price $239.99. Early-access price $90 per year.">
            <div className="comparison"><span>Planned annual price</span> <del>{ANNUAL_OFFER.standardPrice}</del></div>
            <div className="priceLine"><strong>{ANNUAL_OFFER.price}</strong><span>/ year</span></div>
            <p>Save {ANNUAL_OFFER.savings} a year compared with the planned standard price.</p>
          </div>
          <Link className="gold annualCTA" href="/offer/checkout">Reserve annual access <span aria-hidden>↗</span></Link>
          <p className="offerFinePrint">{ANNUAL_OFFER.terms} Cancel future renewals anytime.</p>
        </div>
        <div className="annualVisual">
          <Image src="/S8NT-Preview.png" width={1122} height={1402} sizes="(max-width: 760px) 85vw, 410px" alt="S8NT platform preview with AI creation tools and Bible tracker" priority/>
          <div className="productCaption">Platform preview · In development</div>
        </div>
      </section>
      <section className="annualBenefits ruled">
        <div className="eyebrow">One platform, many possibilities</div>
        <h2>Think deeper. Create more.<br/>Move with purpose.</h2>
        <p className="lead">We’re building a suite of tools that brings powerful AI and a biblical foundation together, whether you’re learning, working, or developing your next big idea.</p>
        <div className="featureGrid">
          {ANNUAL_FEATURES.map((feature,i)=><article key={feature.name} className={"featureCard"+(i===0?" featurePrimary":"")}>
            {i===0&&<Image src="/s8nt-join-phone.png" width={1122} height={1402} sizes="(max-width: 760px) 135px, 180px" alt="Example S8NT AI chat about self-control in Scripture"/>}
            <div><h3>{feature.name}</h3><p>{feature.detail}</p></div>
          </article>)}
        </div>
      </section>
      <section className="annualFaith ruled">
        <div>
          <div className="eyebrow">Artificial Intelligence. Biblical Foundation.</div>
          <h2>Technology that supports what matters to you.</h2>
          <p className="lead">From exploring a passage of Scripture to planning a personal project, S8NT is designed to help you learn, create, and grow from a Christian perspective.</p>
        </div>
        <Image src="/s8nt-promo-02.png" width={1254} height={1254} sizes="(max-width: 760px) 90vw, 400px" alt="S8NT artwork depicting a hiker overlooking mountains at sunset"/>
      </section>
      <section className="annualClosing ruled">
        <h2>Be part of what comes next.</h2>
        <p className="lead">Reserve your annual S8NT subscription at the early-access price before launch.</p>
        <div className="closingPrice"><del>{ANNUAL_OFFER.standardPrice}</del><strong>{ANNUAL_OFFER.price}</strong><span>/ year</span></div>
        <Link href="/offer/checkout" className="gold annualCTA">Get annual access <span aria-hidden>↗</span></Link>
        <p className="offerFinePrint">{ANNUAL_OFFER.terms}</p>
      </section>
      <section className="annualQuestions ruled">
        <h2>Before you subscribe</h2>
        <dl>
          <div><dt>When will I be able to use S8NT?</dt><dd>S8NT is in development. You are reserving access when the platform launches; a confirmed launch date has not been announced. The features shown are planned.</dd></div>
          <div><dt>How will I be billed?</dt><dd>$90 today covers your first year of Pro from launch. Your first $90 renewal is one year after launch, then annually until canceled.</dd></div>
          <div><dt>Can I cancel?</dt><dd>You can cancel future renewals through <Link href="/offer/manage">Manage subscription</Link>. See the <Link href="/tos">Terms of Service</Link> for payment and refund terms.</dd></div>
        </dl>
      </section>
    </main><Footer/>
  </div>;
}
