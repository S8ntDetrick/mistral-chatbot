/* eslint-disable @typescript-eslint/no-require-imports */
const ts = require("typescript");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");

const identity = { id: "account", email: "Owner@example.invalid", email_confirmed_at: "2026-12-28" };
let authUser, user, reward, registerError, storageError, countError, signed = 0, calls = [];
const db = {
  auth: { getUser(token) {
    assert.equal(token, "session");
    return { data: { user: authUser }, error: null };
  }},
  from(table) {
    const filters = {};
    let updateValues;
    return {
      select() { return this; },
      update(values) { updateValues=values;return this; },
      is(k,v) {
        assert.equal(table,"waitlist_users");
        assert.deepEqual(filters,{id:"owner",clerk_user_id:"supabase:account"});
        assert.deepEqual([k,v],["ebook_page_seen_at",null]);
        assert.ok(updateValues.ebook_page_seen_at);
        if(!user.ebook_page_seen_at)user.ebook_page_seen_at=updateValues.ebook_page_seen_at;
        return {error:null};
      },
      eq(k, v) { filters[k] = v; return this; },
      not(k, op, value) {
        assert.equal(op,"is");
        assert.equal(value,null);
        if (table === "waitlist_users") { assert.equal(k,"email_verified_at"); return {count:countError?null:4,error:countError}; }
        assert.equal(table,"waitlist_referrals");
        assert.equal(k,"verified_at");
        assert.deepEqual(filters,{referrer_id:"owner",status:"verified"});
        return {count:2,error:null};
      },
      maybeSingle() {
        if (table === "waitlist_users") {
          assert.deepEqual(filters, { clerk_user_id: "supabase:account" });
          return { data: user };
        }
        // The test fails if the reward route tries to access a referral table.
        assert.equal(table, "waitlist_rewards");
        assert.deepEqual(filters, { user_id: "owner", reward_type: "saints_and_icons" });
        return { data: reward };
      }
    };
  },
  rpc(name, args) {
    calls.push([name, args]);
    return { error: registerError };
  },
  storage: { from(bucket) {
    assert.equal(bucket, "waitlist-rewards");
    return { createSignedUrl(path, ttl, options) {
      assert.deepEqual([path, ttl, options], ["saints-and-icons.pdf", 300, { download: "Saints-and-Icons.pdf" }]);
      signed++;
      return storageError ? { error: storageError } : { data: { signedUrl: "https://example.invalid/book" } };
    }};
  }}
};
function load(path, modules) {
  const source = readFileSync(path, "utf8");
  const { outputText, diagnostics } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true
  });
  assert.equal(diagnostics.some(d => d.category === ts.DiagnosticCategory.Error), false);
  const exports = {};
  new Function("exports", "require", outputText)(exports, key => {
    assert.ok(key in modules, "Unexpected dependency: " + key);
    return modules[key];
  });
  return exports;
}
async function run() {
  const modules = { "next/server": { NextResponse: Response }, "@/lib/supabaseAdmin": { supabaseAdmin: db } };
  modules["@/lib/waitlistIdentity"] = load("lib/waitlistIdentity.ts", modules);
  const signup = load("app/api/waitlist/signup/route.ts", modules);
  const book = load("app/api/waitlist/reward/route.ts", modules);
  const share = load("app/api/waitlist/share/route.ts", modules);
  const account = load("app/api/waitlist/account/route.ts", modules);
  const progress = load("app/api/waitlist/progress/route.ts", modules);
  const req = (method = "POST", token = true) => new Request("https://example.invalid", {
    method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer session" } : {}) },
    ...(method === "POST" ? { body: JSON.stringify({ userId: "fake", email: "fake", referralCode: "a".repeat(24) }) } : {})
  });

  for (const endpoint of [signup.POST, book.GET, book.POST, share.GET, account.GET, account.POST]) {
    assert.equal((await endpoint(req("POST", false))).status, 401);
    authUser = { ...identity, email_confirmed_at: null };
    assert.equal((await endpoint(req())).status, 401);
    authUser = { ...identity, is_anonymous: true };
    assert.equal((await endpoint(req())).status, 401);
    authUser = identity;
    assert.equal((await endpoint(req("POST", false))).status, 401);
  }

  const registered = await signup.POST(req());
  assert.equal(registered.status, 200);
  assert.deepEqual(await registered.json(), { success: true, redirect: "/welcome" });
  assert.deepEqual(calls, [["register_campaign_waitlist_user", { p_email: "owner@example.invalid", p_clerk_user_id: "supabase:account", p_campaign: "join", p_referral_code: "a".repeat(24) }]]);
  const emptyBody = await signup.POST(new Request("https://example.invalid", { method: "POST", headers: { Authorization: "Bearer session" } }));
  assert.equal(emptyBody.status, 200);
  assert.deepEqual(calls[1], ["register_campaign_waitlist_user", { p_email: "owner@example.invalid", p_clerk_user_id: "supabase:account", p_campaign: "join" }]);
  const started = await signup.POST(new Request("https://example.invalid",{method:"POST",headers:{Authorization:"Bearer session","Content-Type":"application/json"},body:JSON.stringify({campaign:"start"})}));
  assert.deepEqual(await started.json(),{success:true,redirect:"/start/welcome"});
  assert.equal(calls[2][1].p_campaign,"start");
  registerError = { message: "Account identity conflict" };
  assert.equal((await signup.POST(req())).status, 409);
  registerError = null;

  user = null;
  assert.equal((await book.GET(req("GET"))).status, 404);
  assert.equal((await book.POST(req())).status, 404);
  user = { id: "owner", email_verified_at: null };
  assert.equal((await book.POST(req())).status, 404);
  user = { id: "owner", email_verified_at: "2026-12-28" };
  reward = null;
  assert.equal((await (await book.GET(req("GET"))).json()).rewardUnlocked, false);
  assert.equal((await book.POST(req())).status, 403);
  assert.equal(signed, 0);

  reward = { id: "reward", unlocked_at: "2026-12-28" };
  const status = await book.GET(req("GET"));
  assert.deepEqual(await status.json(), { success: true, rewardUnlocked: true });
  assert.equal(status.headers.get("cache-control"), "private, no-store");
  const download = await book.POST(req());
  assert.equal(download.status, 200);
  assert.deepEqual(await download.json(), { url: "https://example.invalid/book" });
  assert.equal(download.headers.get("cache-control"), "private, no-store");
  assert.equal(signed, 1);
  storageError = { message: "unavailable" };
  assert.equal((await book.POST(req())).status, 503);
  user=null;
  assert.equal((await share.GET(req("GET"))).status,404);
  user={id:"owner",email_verified_at:"2026-12-28",referral_code:"b".repeat(24)};
  const invitation=await share.GET(req("GET"));
  assert.equal(invitation.status,200);
  assert.deepEqual(await invitation.json(),{success:true,referralCode:"b".repeat(24),verifiedReferrals:2});
  assert.equal(invitation.headers.get("cache-control"),"private, no-store");
  user={id:"owner",email_verified_at:"2026-12-28",signup_campaign:"start",ebook_page_seen_at:null};
  assert.deepEqual(await (await account.GET(req("GET"))).json(),{signupCampaign:"start",ebookSeen:false});
  assert.deepEqual(await (await account.POST(req())).json(),{signupCampaign:"start",ebookSeen:true});
  assert.deepEqual(await (await account.GET(req("GET"))).json(),{signupCampaign:"start",ebookSeen:true});
  user={id:"owner",email_verified_at:"2026-12-28",signup_campaign:"join",ebook_page_seen_at:"2026-12-28"};
  assert.deepEqual(await (await account.GET(req("GET"))).json(),{signupCampaign:"join",ebookSeen:true});
  user=null;
  assert.equal((await account.POST(req())).status,404);
  const tally=await progress.GET();
  assert.deepEqual(await tally.json(),{verifiedCount:4});
  countError={message:"unavailable"};
  assert.equal((await progress.GET()).status,503);
  console.log("Waitlist signup, ebook reward, sharing and progress tests passed.");
}
run().catch(error => { console.error(error); process.exitCode = 1; });
