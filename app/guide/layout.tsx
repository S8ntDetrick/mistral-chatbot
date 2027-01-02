import {Header,Footer,Preview} from "../_brand/site";

export default function GuideLayout({children}:{children:React.ReactNode}){
  return <div className="s8">
    <Header/>
    <main style={{display:"grid",justifyItems:"center",gap:48,textAlign:"center",width:"min(90%,480px)",margin:"48px auto 80px"}}>
      {children}
      <Preview/>
    </main>
    <Footer/>
  </div>;
}
