import {Header,Footer} from "../_brand/site";
import Image from "next/image";
import {existsSync} from "node:fs";
import styles from "./coin.module.css";

export default function CoinLayout({children}:{children:React.ReactNode}){
  const original=existsSync(process.cwd()+"/public/S8NT COIN.jpg");
  return <div className="s8">
    <Header/>
    <main className={styles.hero}>
      {original ? <Image priority src="/S8NT%20COIN.jpg" alt="S8NT Coin" width={900} height={900} className={styles.art}/> :
        <div className={styles.medal} role="img" aria-label="S8NT Coin">
          <Image priority src="/logo.png" alt="" width={180} height={180}/>
          <span>S8NT COIN</span>
        </div>}
      {children}
    </main>
    <Footer/>
  </div>;
}
