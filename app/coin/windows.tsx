export const windows=[
  {max:100,label:"1–100",hours:48},
  {max:500,label:"101–500",hours:24},
  {max:1000,label:"501–1,000",hours:12},
  {max:5000,label:"1,001–5,000",hours:6},
  {max:Infinity,label:"5,001+",hours:0}
];

export function tier(rank:number|null){
  return windows.findIndex(w=>(rank??Infinity)<=w.max);
}

export function AccessWindows({active}:{active?:number}){
  return <details className="mt-6 border-y border-white/15 py-4 text-sm" open={active===undefined}>
    <summary className="cursor-pointer font-semibold">Priority presale access by rank</summary>
    <dl className="my-3">
      {windows.map((w,i)=><div key={w.label} className={"flex justify-between py-1.5 "+(active===i?"text-amber-400 font-semibold":"text-gray-300")}>
        <dt>{w.label}{active===i?" · You":""}</dt>
        <dd>{w.hours?w.hours+" hours early":"Standard access"}</dd>
      </div>)}
    </dl>
    <p className="text-gray-400">Each new member who verifies their email through your coin link counts once. More verified referrals rank higher. Earlier email verification breaks ties.</p>
    <p className="mt-2 text-gray-400">Rankings close 72 hours before the standard presale. Later signups get standard access. Participation is subject to eligibility and availability. A place on the list doesn’t reserve tokens.</p>
  </details>;
}
