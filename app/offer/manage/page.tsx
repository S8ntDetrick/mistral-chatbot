import type { Metadata } from "next";
import Link from "next/link";
import {Header,Footer} from "../../_brand/site";
import ManageAccount from "./manage-account";
import "../offer.css";

export const metadata:Metadata={title:"Manage annual subscription | S8NT AI",robots:{index:false,follow:false}};

export default function ManageSubscription() {
  return <div className="s8 annual"><Header><Link href="/offer">Annual offer</Link></Header><main className="checkoutStatus">
    <h1>Manage your subscription.</h1>
    <p className="lead">Verify the email address you used at checkout to view your prepaid Pro membership, cancel future renewals, or manage your billing after launch.</p>
    <ManageAccount/>
  </main><Footer/></div>;
}
