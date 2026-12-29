/* eslint-disable @typescript-eslint/no-require-imports */
const ts=require("typescript"), assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
function load(path,modules){
  const result=ts.transpileModule(readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},reportDiagnostics:true});
  assert.equal(result.diagnostics.some(d=>d.category===ts.DiagnosticCategory.Error),false);
  const exports={};new Function("exports","require",result.outputText)(exports,key=>{assert.ok(key in modules, "Unexpected import "+key);return modules[key]});return exports;
}
const offer=load("lib/annualOffer.ts",{}),origin="https://www.s8nt.ai";
let allowed=true,claimError=null,createParams,configuredPrice,sessionCount=0,records=[],launch=null,identity=null,rows=[],cancelParams;
const price={id:"price_test",active:true,currency:"usd",unit_amount:9000,recurring:{interval:"year",interval_count:1}};
const config={id:"bpc_test",active:true,metadata:{offer:offer.ANNUAL_OFFER.id},features:{subscription_cancel:{enabled:true},subscription_update:{enabled:false}}};
const metadata={offer:offer.ANNUAL_OFFER.id,terms_version:"annual_from_launch_v2"};
const session={id:"cs_test",mode:"payment",payment_status:"paid",amount_total:9000,currency:"usd",livemode:true,metadata,payment_intent:"pi_test",customer:"cus_test",customer_details:{email:"Buyer@Example.invalid"}};
const payment={metadata, status:"succeeded",amount_received:9000,currency:"usd",livemode:true,customer:"cus_test",payment_method:"pm_test",created:1700000000,latest_charge:{created:1700000000,amount_refunded:0,disputed:false}};
const sub={id:"sub_test",metadata:{...metadata,presale_payment:"pi_test"},items:{data:[{quantity:1,price,current_period_end:1800000000}]},customer:"cus_test",status:"active",livemode:true,cancel_at_period_end:false};
const stripe={prices:{retrieve:async()=>configuredPrice,list:async()=>({data:[price]})},billingPortal:{configurations:{list:async()=>({data:[config]})},sessions:{create:async()=>({url:"https://billing.stripe.com/p/session"})}},
 checkout:{sessions:{create:async(params,options)=>{createParams=params;assert.match(options.idempotencyKey,/^annual-presale-/);sessionCount++;return params.ui_mode==="embedded_page"?{client_secret:"cs_test_secret"}:{url:"https://checkout.stripe.com/c/pay"}}}},
 paymentIntents:{retrieve:async()=>payment},subscriptions:{retrieve:async()=>sub,update:async(id,p)=>{cancelParams=p}},
 invoicePayments:{list:async()=>({data:[{payment:{type:"payment_intent",payment_intent:"pi_renewal"}}]})}};
const db={rpc:async(name,args)=>{
 if(name==="claim_annual_checkout_attempt"){assert.match(args.p_ip_key,/^[0-9a-f]{64}$/);return {data:allowed,error:claimError}}
 assert.equal(name,"claim_annual_presales");assert.equal(args.p_email,"buyer@example.invalid");return {data:rows,error:null}},
 from(table){let record;return {select(){return this},eq(){return this},maybeSingle(){assert.equal(table,"annual_presale_launch");return {data:launch,error:null}},
 upsert(r,options){records.push({table,r,options});return {error:null}},update(r){record=r;records.push({table,r:record});return this},then(resolve){return resolve({error:null})}}}};
process.env.STRIPE_SECRET_KEY="sk_live_unit_test";process.env.VERCEL_ENV="production";
delete process.env.STRIPE_PUBLISHABLE_KEY;delete process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;delete process.env.STRIPE_ANNUAL_OFFER_PRICE_ID;
const billing=load("lib/annualBilling.ts",{"stripe":class Stripe{constructor(){return stripe}},"./annualOffer":offer});
const identityModule={waitlistIdentity:async()=>identity};
const access=load("lib/presaleAccess.ts",{"./supabaseAdmin":{supabaseAdmin:db},"./waitlistIdentity":identityModule,"./annualBilling":billing});
const modules={"next/server":{NextResponse:Response},"node:crypto":require("node:crypto"),"@/lib/annualBilling":billing,"@/lib/annualOffer":offer,"@/lib/supabaseAdmin":{supabaseAdmin:db},"@/lib/waitlistIdentity":identityModule,"@/lib/presaleAccess":access};
const checkout=load("app/api/offer/checkout/route.ts",modules);
const portal=load("app/api/offer/portal/route.ts",modules);
const presale=load("lib/annualPresales.ts",{"./annualOffer":offer,"./annualBilling":billing,"./supabaseAdmin":{supabaseAdmin:db}});
const attemptId="abababab-abab-4bab-8bab-abababababab";
function request(body,originHeader=origin){return new Request(origin+"/api/offer/checkout",{method:"POST",headers:{"Content-Type":"application/json",Origin:originHeader,"x-vercel-forwarded-for":"198.51.100.42"},body:JSON.stringify(body)})}
async function run(){
 const valid={accepted:true,attemptId,amount:1,priceId:"fake",mode:"subscription"};
 assert.equal((await checkout.POST(request(valid,"https://no.invalid"))).status,403);
 assert.equal((await checkout.POST(request({accepted:false,attemptId}))).status,400);
 allowed=false;assert.equal((await checkout.POST(request(valid))).status,429);allowed=true;
 claimError={message:"DB unavailable"};assert.equal((await checkout.POST(request(valid))).status,503);claimError=null;
 const hosted=await checkout.POST(request(valid));assert.equal(hosted.status,200);assert.equal((await hosted.json()).url,"https://checkout.stripe.com/c/pay");
 assert.equal(createParams.mode,"payment");assert.equal(createParams.line_items[0].price_data.unit_amount,9000);
 assert.equal(createParams.customer_creation,"always");assert.equal(createParams.payment_intent_data.setup_future_usage,"off_session");
 assert.equal(createParams.payment_intent_data.metadata.terms_version,"annual_from_launch_v2");
 assert.equal(createParams.subscription_data,undefined);assert.equal(createParams.payment_method_types,undefined);
 process.env.STRIPE_PUBLISHABLE_KEY="pk_live_unit_test";assert.equal((await (await checkout.POST(request(valid))).json()).clientSecret,"cs_test_secret");
 launch={launch_at:"2020-01-01T00:00:00Z"};assert.equal((await checkout.POST(request(valid))).status,410);launch=null;
 process.env.VERCEL_ENV="preview";assert.equal((await checkout.POST(request(valid))).status,503);process.env.VERCEL_ENV="production";
 process.env.STRIPE_ANNUAL_OFFER_PRICE_ID="price_wrong";configuredPrice={...price,unit_amount:23999};await assert.rejects(()=>billing.annualPrice(stripe),/invalid/);delete process.env.STRIPE_ANNUAL_OFFER_PRICE_ID;
 assert.equal(await presale.syncPresaleCheckout(stripe,{...session,payment_status:"unpaid"}),false);
 assert.equal(records.length,0);
 assert.equal(await presale.syncPresaleCheckout(stripe,session),true);
 assert.equal(records[0].table,"annual_presales");assert.equal(records[0].r.email,"buyer@example.invalid");assert.equal(records[0].r.amount_cents,9000);assert.equal(records[0].options.ignoreDuplicates,true);
 payment.amount_received=1;await assert.rejects(()=>presale.syncPresaleCheckout(stripe,session),/Unverified/);payment.amount_received=9000;
 payment.latest_charge.amount_refunded=9000;await presale.syncPresaleCheckout(stripe,session);assert.ok(records.some(r=>r.table==="annual_presale_payment_holds"));payment.latest_charge.amount_refunded=0;
 const start=Date.parse("2027-06-01T00:00:00Z"),end=Date.parse("2028-06-01T00:00:00Z");
 const row={presale_id:"pi_test",stripe_subscription_id:null,stripe_customer_id:"cus_test",payment_held:false,launch_at:new Date(start).toISOString(),paid_through:new Date(end).toISOString()};
 assert.equal(access.hasProAccess(row,start-1),false);assert.equal(access.hasProAccess(row,start),true);assert.equal(access.hasProAccess(row,end),false);
 assert.equal(access.hasProAccess({...row,payment_held:true},start),false);assert.equal(access.hasProAccess({...row,launch_at:null},start),false);
 assert.equal((await portal.GET(new Request(origin))).status,401);
 identity={userId:"supabase:00000000-0000-4000-8000-000000000000",email:"buyer@example.invalid"};rows=[row];
 assert.equal((await (await portal.GET(new Request(origin))).json()).subscriptions[0].presale_id,"pi_test");
 assert.equal((await portal.POST(request({presaleId:"pi_other",action:"cancel"}))).status,404);
 assert.equal((await (await portal.POST(request({presaleId:"pi_test",action:"cancel"}))).json()).canceled,true);
 assert.equal(cancelParams,undefined);rows=[{...row,stripe_subscription_id:"sub_test"}];
 assert.equal((await (await portal.POST(request({presaleId:"pi_test",action:"cancel"}))).json()).canceled,true);assert.equal(cancelParams.cancel_at_period_end,true);
 const invoice={id:"in_renewal",parent:{subscription_details:{subscription:"sub_test"}},status:"paid",amount_paid:9000,currency:"usd",lines:{data:[{subscription:"sub_test",amount:9000,period:{start:1800000000,end:1831536000}}]},status_transitions:{paid_at:1800000000}};
 assert.equal(await presale.syncPresaleInvoice(stripe,{...invoice,amount_paid:0}),true);
 assert.equal(await presale.syncPresaleInvoice(stripe,invoice),true);assert.ok(records.some(r=>r.table==="annual_presale_renewals"));
 assert.equal(sessionCount,2);
 console.log("Presale payment, locked renewal price, verified membership, launch access dates, cancellation and paid renewal tests passed.");
}
run().catch(error=>{console.error(error);process.exitCode=1});
