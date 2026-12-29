/* eslint-disable @typescript-eslint/no-require-imports */
const ts=require("typescript"), assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
function load(path,modules){
  const result=ts.transpileModule(readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},reportDiagnostics:true});
  assert.equal(result.diagnostics.some(d=>d.category===ts.DiagnosticCategory.Error),false);
  const exports={};
  new Function("exports","require",result.outputText)(exports,key=>{assert.ok(key in modules,"Unexpected import "+key);return modules[key]});
  return exports;
}
const offer=load("lib/annualOffer.ts",{}), origin="https://www.s8nt.ai";
let allowed=true, claimError=null, createParams, configuredPrice, upserted, listRows=[], currentEmail, subscriptionRecord, sessionCount=0, customerPortalParams;
const annualPrice={id:"price_test",active:true,currency:"usd",unit_amount:9000,recurring:{interval:"year",interval_count:1}};
const config={id:"bpc_test",active:true,metadata:{offer:offer.ANNUAL_OFFER.id},features:{subscription_cancel:{enabled:true}}};
const sub={id:"sub_test",metadata:{offer:offer.ANNUAL_OFFER.id},items:{data:[{quantity:1,price:annualPrice,current_period_end:1800000000}]},
  customer:{id:"cus_test",email:"Buyer@Example.invalid"},status:"active",livemode:true,cancel_at_period_end:false,created:1700000000};
const stripe={
  prices:{retrieve:async()=>configuredPrice, list:async()=>({data:[annualPrice]}),create:async()=>{throw Error("should reuse price")}},
  billingPortal:{configurations:{list:async()=>({data:[config]})},sessions:{create:async params=>{customerPortalParams=params;return {url:"https://billing.stripe.com/p/session"}}}},
  checkout:{sessions:{create:async(params,options)=>{
    createParams=params; assert.match(options.idempotencyKey,/^annual-checkout-/); sessionCount++;
    return params.ui_mode==="embedded_page"?{client_secret:"cs_test_secret"}:{url:"https://checkout.stripe.com/c/pay"};
  }}},
  subscriptions:{retrieve:async id=>{assert.equal(id,sub.id);return sub}},
};
const db={
  rpc:async(name,args)=>{assert.equal(name,"claim_annual_checkout_attempt");assert.match(args.p_ip_key,/^[0-9a-f]{64}$/);return {data:allowed,error:claimError}},
  from(table){
    assert.equal(table,"annual_offer_subscriptions");
    const filters={};
    return {
      select(){return this},
      eq(key,value){filters[key]=value;return this},
      order(){assert.deepEqual(filters,{email:"buyer@example.invalid",livemode:true});return {data:listRows,error:null}},
      maybeSingle(){assert.deepEqual(filters,{stripe_subscription_id:"sub_test",email:"buyer@example.invalid",livemode:true});return {data:subscriptionRecord,error:null}},
      upsert(record,options){upserted=record;assert.equal(options.onConflict,"stripe_subscription_id");return {error:null}}
    };
  }
};
process.env.STRIPE_SECRET_KEY="sk_live_unit_test";
process.env.VERCEL_ENV="production";
delete process.env.STRIPE_PUBLISHABLE_KEY;
delete process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
delete process.env.STRIPE_ANNUAL_OFFER_PRICE_ID;
const billing=load("lib/annualBilling.ts",{"stripe":class Stripe{constructor(){return stripe}},"./annualOffer":offer});
const modules={"next/server":{NextResponse:Response},"node:crypto":require("node:crypto"),"@/lib/annualBilling":billing,"@/lib/annualOffer":offer,"@/lib/supabaseAdmin":{supabaseAdmin:db},"@/lib/waitlistIdentity":{waitlistIdentity:async()=>currentEmail?{email:currentEmail,userId:"supabase:test"}:null}};
const checkout=load("app/api/offer/checkout/route.ts",modules);
const portal=load("app/api/offer/portal/route.ts",modules);
const annualSubscription=load("lib/annualSubscription.ts",{"./annualOffer":offer,"./annualBilling":billing,"./supabaseAdmin":{supabaseAdmin:db}});
const attemptId="abababab-abab-4bab-8bab-abababababab";
function request(body,settings={}){
  return new Request(origin+"/api/offer/checkout",{method:"POST",headers:{"Content-Type":"application/json",Origin:settings.origin??origin,"x-vercel-forwarded-for":"198.51.100.42"},body:JSON.stringify(body)});
}
async function run(){
  const valid={accepted:true,attemptId,amount:1,priceId:"fake",mode:"payment"};
  assert.equal((await checkout.POST(request(valid,{origin:"https://not-s8nt.invalid"}))).status,403);
  assert.equal((await checkout.POST(request({accepted:false,attemptId}))).status,400);
  assert.equal(sessionCount,0);
  allowed=false;
  assert.equal((await checkout.POST(request(valid))).status,429);
  allowed=true;
  claimError={message:"DB unavailable"};
  assert.equal((await checkout.POST(request(valid))).status,503);
  claimError=null;
  const hosted=await checkout.POST(request(valid));
  assert.equal(hosted.status,200);
  assert.equal((await hosted.json()).url,"https://checkout.stripe.com/c/pay");
  assert.deepEqual(createParams.line_items,[{price:"price_test",quantity:1}]);
  assert.equal(createParams.mode,"subscription");
  assert.equal(createParams.subscription_data.metadata.offer,offer.ANNUAL_OFFER.id);
  assert.match(createParams.custom_text.submit.message,/automatically every year/);
  assert.equal(createParams.adaptive_pricing.enabled,false);
  process.env.STRIPE_PUBLISHABLE_KEY="pk_live_unit_test";
  const embedded=await checkout.POST(request(valid));
  assert.equal((await embedded.json()).clientSecret,"cs_test_secret");
  assert.equal(createParams.ui_mode,"embedded_page");
  assert.match(createParams.return_url,/\/offer\/confirmation\?session_id=/);
  process.env.VERCEL_ENV="preview";
  assert.equal((await checkout.POST(request(valid))).status,503);
  process.env.VERCEL_ENV="production";
  assert.equal(billing.validAnnualPrice({...annualPrice,unit_amount:1}),false);
  process.env.STRIPE_ANNUAL_OFFER_PRICE_ID="price_wrong";
  configuredPrice={...annualPrice,unit_amount:23999};
  await assert.rejects(()=>billing.annualPrice(stripe),/invalid/);
  delete process.env.STRIPE_ANNUAL_OFFER_PRICE_ID;
  await annualSubscription.syncAnnualSubscription(stripe,"sub_test");
  assert.equal(upserted.email,"buyer@example.invalid");
  assert.equal(upserted.amount_cents,9000);
  assert.equal(upserted.status,"active");
  assert.equal(upserted.livemode,true);
  sub.items.data[0].price={...annualPrice,unit_amount:10};
  await assert.rejects(()=>annualSubscription.syncAnnualSubscription(stripe,"sub_test"),/Unexpected annual price/);
  sub.items.data[0].price=annualPrice;
  assert.equal((await portal.GET(new Request(origin))).status,401);
  currentEmail="buyer@example.invalid";
  listRows=[{stripe_subscription_id:"sub_test",status:"active"}];
  assert.deepEqual((await (await portal.GET(new Request(origin))).json()).subscriptions,listRows);
  subscriptionRecord=null;
  assert.equal((await portal.POST(request({subscriptionId:"sub_test"}))).status,404);
  subscriptionRecord={stripe_customer_id:"cus_test"};
  assert.equal((await portal.POST(request({subscriptionId:"sub_test"}))).status,200);
  assert.equal(customerPortalParams.customer,"cus_test");
  assert.equal(customerPortalParams.configuration,"bpc_test");
  console.log("Annual subscription checkout, price, ledger and portal tests passed.");
}
run().catch(error=>{console.error(error);process.exitCode=1});
