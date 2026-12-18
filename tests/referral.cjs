/* eslint-disable @typescript-eslint/no-require-imports */
const ts = require('typescript'), assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
let id, count, reward, verified, signed = 0, calls=[]
const db = {
  from(table){
    const filters={}
    return {select(){return this},eq(k,v){filters[k]=v;return this},
      not(){assert.deepEqual(filters,{referrer_id:'owner',status:'verified'});return {count}},
      maybeSingle(){
        if(table==='waitlist_users'){
          assert.equal(filters.clerk_user_id,'session')
          return {data:{id:'owner',email_verified_at:verified}}
        }
        assert.equal(table,'waitlist_rewards')
        assert.deepEqual(filters,{user_id:'owner',reward_type:'saints_and_icons'})
        return {data:reward}
      }}
  },
  rpc(name,args){calls.push([name,args]);return {}},
  storage:{from(bucket){assert.equal(bucket,'waitlist-rewards');return {
    createSignedUrl(path,ttl,options){
      assert.deepEqual([path,ttl,options],['saints-and-icons.pdf',120,{download:true}])
      signed++;return {data:{signedUrl:'https://example.invalid/book'}}
    }
  }}}
}
function route(name){
  const js=ts.transpileModule(readFileSync('app/api/waitlist/'+name+'/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
  const result={}
  new Function('exports','require',js)(result,key=>({
    'next/server':{NextResponse:Response},
    '@/lib/supabaseAdmin':{supabaseAdmin:db},
    '@clerk/nextjs/server':{auth:()=>({userId:id}),currentUser:()=>({primaryEmailAddressId:'p',emailAddresses:[{id:'p',emailAddress:'Owner@example.invalid',verification:{status:verified?'verified':'unverified'}}]})}
  })[key])
  return result
}
async function run(){
  const r=route('referral'),signup=route('signup')
  const req=()=>new Request('https://example.invalid',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId:'fake',email:'fake',referralCode:'A'.repeat(24)})})
  assert.equal((await r.POST(req())).status,401)
  id='session'
  assert.equal((await signup.POST(req())).status,403)
  assert.equal((await r.POST(req())).status,404)
  verified=true
  assert.equal((await signup.POST(req())).status,200)
  assert.deepEqual(calls,[['register_verified_waitlist_user',{p_email:'owner@example.invalid',p_clerk_user_id:id,p_referral_code:'a'.repeat(24)}]])
  for(const [n,row,ok] of [[0,null,false],[4,{},false],[5,null,false],[5,{},true],[6,{},true]]){
    count=n;reward=row
    assert.equal((await (await r.GET()).json()).rewardUnlocked,ok)
    const res=await r.POST(req())
    assert.equal(res.status,ok?200:403)
    if(ok)assert.equal(res.headers.get('cache-control'),'private, no-store')
  }
  assert.equal(signed,2)
  console.log('Referral route tests passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
