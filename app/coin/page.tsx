import {Signup} from "../_brand/signup";
import {AccessWindows} from "./windows";

export const metadata = {title:"S8NT Coin | Priority presale waitlist",description:"Join #S8NTCOIN and invite friends for a chance to access the presale up to 48 hours early."};

export default function CoinPage(){
  return <div className="entry w-full">
    <Signup campaign="coin"/>
    <AccessWindows/>
  </div>;
}
