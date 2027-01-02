import Image from "next/image";
import {Header, Footer, Preview} from "../_brand/site";
import styles from "./guide.module.css";

export default function GuideLayout({children}:{children:React.ReactNode}){
  return <div className="s8">
    <Header/>
    <main className={styles.main}>
      <div className={styles.offer}>
        <Image priority src="/founders-guide/founders%20guide%20cover.png"
          alt="The AI Founder’s Guide ebook cover" width={900} height={1200}
          sizes="(max-width:760px) 180px, 340px" className={styles.cover}/>
        <div className={styles.copy}>{children}</div>
      </div>
      <Preview/>
    </main>
    <Footer/>
  </div>;
}
