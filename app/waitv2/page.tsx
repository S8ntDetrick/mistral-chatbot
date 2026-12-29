import { redirect } from "next/navigation";

export default async function PreviousJoin({searchParams}:{
  searchParams: Promise<Record<string,string|string[]|undefined>>
}){
  const query=new URLSearchParams();
  for(const [key,value] of Object.entries(await searchParams)){
    if(key==="ref") continue;
    if(typeof value==="string") query.append(key,value);
    else value?.forEach(v=>query.append(key,v));
  }
  redirect("/join"+(query.size?"?"+query:""));
}
