import type { Metadata } from "next";
import Link from "next/link";
import { Header, Footer } from "../../_brand/site";
import { ANNUAL_FEATURES, ANNUAL_OFFER } from "@/lib/annualOffer";
import PaymentForm from "./payment-form";
import "../offer.css";

export const metadata: Metadata = {
  title: "Checkout | S8NT AI Annual Access",
  robots: { index: false, follow: false },
};

export default function AnnualCheckout() {
  return <div className="s8 annual">
    <Header/>
    <main className="checkoutMain">
      <Link href="/offer" className="checkoutBack">← Back to offer</Link>
      <div className="checkoutGrid">
        <section className="orderSummary">
          <div className="eyebrow">Your annual subscription</div>
          <h1>S8NT AI Annual Access</h1>
          <p className="lead">One subscription for the tools we’re building to help you learn, create, and grow.</p>
          <ul>{ANNUAL_FEATURES.map(feature=><li key={feature.name}>{feature.name}</li>)}</ul>
          <div className="comparison"><span>Planned annual price</span><del>{ANNUAL_OFFER.standardPrice}</del></div>
          <div className="priceLine"><strong>{ANNUAL_OFFER.price}</strong><span>/ year</span></div>
          <div className="total"><span>Due today</span><strong>$90.00</strong></div>
          <p className="offerFinePrint">{ANNUAL_OFFER.terms} Cancel future renewals anytime.</p>
        </section>
        <PaymentForm/>
      </div>
    </main><Footer/>
  </div>;
}
