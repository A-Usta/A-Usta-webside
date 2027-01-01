/**
 * V4.71 isolated, staged request-pressure contract.
 * Actual Fastify routes and production admission/diagnostics hooks; no socket,
 * real accounts, service writes, external API, Supabase project or credentials.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";
import Fastify from "fastify";
import { Admission, admissionPolicy, installAdmission } from "../src/diagnostics/admission.js";
import { diagnosticsOptions, installDiagnostics } from "../src/diagnostics/foundation.js";
import { ReadPool } from "../src/config/read-pool.js";

const localUrl = "https://austa-load-fixture.invalid";
process.env.SUPABASE_URL = localUrl;
process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-only-never-a-real-key";
process.env.NOTIFICATION_PUSH_WORKER_ENABLED = "false";
// Fail closed even if a future route bypasses the SDK stubs. No outbound fetch.
// This test runs in its own Node test process, never in the deployed server.
globalThis.fetch = async () => { throw new Error("External network prohibited in load fixture"); };
const { supabase } = await import("../src/config/supabase.js");
const { authRoutes } = await import("../src/routes/auth.js");
const { serviceOrderRoutes } = await import("../src/routes/service-orders.js");
const { providerServiceTariffRoutes } = await import("../src/routes/provider-service-tariffs.js");

const listingId = "11111111-1111-4111-8111-111111111111";
const sellerId = "22222222-2222-4222-8222-222222222222";
const providerId = "33333333-3333-4333-8333-333333333333";
const tariffId = "44444444-4444-4444-8444-444444444444";
type Kind = "health" | "account" | "orders" | "tariff" | "adminDenied" | "malformed";
const pattern: Kind[] = ["health","orders","tariff","health","account","orders","tariff","health","adminDenied","malformed"];
const userId = (i: number) => "00000000-0000-4000-8000-" + String(i + 1).padStart(12, "0");
const kindURL: Record<Kind, string> = {
  health: "/health", account: "/auth/me", orders: "/service-orders",
  tariff: "/provider-service-tariffs/" + listingId + "?service_code=tow_service&quantity=3",
  adminDenied: "/admin/provider-service-tariffs", malformed: "/auth/me"
};
const expected: Record<Kind, number> = {health:200, account:200, orders:200, tariff:200, adminDenied:403, malformed:401};
const upstreamMs = 5; // Synthetic fixed input, not measured network or DB latency.
let activeAuth=0, peakAuth=0, activeDB=0, peakDB=0, authCalls=0, dbCalls=0, blockedAttempts=0;

function installFixture() {
  activeAuth=peakAuth=activeDB=peakDB=authCalls=dbCalls=blockedAttempts=0;
  supabase.auth.getUser = (async (token: string) => {
    authCalls++; activeAuth++; peakAuth=Math.max(peakAuth, activeAuth);
    try {
      await delay(upstreamMs);
      const match = /^fixture-([0-9]{1,5})$/.exec(token);
      assert.ok(match, "malformed credentials must not reach upstream");
      return {data:{user:{id:userId(Number(match[1]))}},error:null};
    } finally { activeAuth--; }
  }) as typeof supabase.auth.getUser;
  (supabase as any).rpc = () => { blockedAttempts++; throw new Error("Fixture RPC prohibited"); };
  (supabase.storage as any).from = () => { blockedAttempts++; throw new Error("Fixture storage prohibited"); };
  (supabase as any).from = (table: string) => {
    const filters = new Map<string, unknown>();
    let selected = "";
    const read = async () => {
      dbCalls++; activeDB++; peakDB=Math.max(peakDB,activeDB);
      try {
        await delay(upstreamMs);
        let data: unknown;
        switch(table) {
          case "service_orders": {
            const owner = filters.get("customer_id");
            assert.equal(typeof owner,"string");
            assert.match(String(owner),/^00000000-0000-4000-8000-\d{12}$/);
            assert.equal(selected,"*");
            data=[{id:"order-"+owner,customer_id:owner,status:"pending",evidence_files:[]}];
            break;
          }
          case "service_order_assignments":
            assert.ok(Array.isArray(filters.get("order_id")));
            assert.ok((filters.get("order_id") as string[]).every(x=>x.startsWith("order-00000000-0000-4000-8000-")));
            assert.deepEqual(filters.get("status"),["accepted","completed"]); data=[]; break;
          case "service_provider_listings":
            assert.equal(filters.get("id"),listingId); assert.equal(filters.get("status"),"active");
            data={id:listingId,owner_id:providerId,seller_profile_id:sellerId,provider_type:"tow",status:"active"}; break;
          case "seller_profiles":
            assert.equal(filters.get("id"),sellerId);
            data={id:sellerId,owner_id:providerId,business_type:"tow",status:"active",verification_status:"verified"}; break;
          case "profiles":
            if(filters.get("role")==="admin") {
              assert.match(String(filters.get("id")),/^00000000-0000-4000-8000-\d{12}$/);
              assert.equal(filters.get("is_active"),true); data=null;
            } else {
              assert.equal(filters.get("id"),providerId);
              data={id:providerId,role:"tow",is_active:true};
            }
            break;
          case "provider_service_tariffs":
            assert.equal(filters.get("provider_listing_id"),listingId);
            assert.equal(filters.get("service_code"),"tow_service"); assert.equal(filters.get("status"),"approved");
            data={id:tariffId,provider_listing_id:listingId,service_code:"tow_service",pricing_model:"per_km",minimum_minor:200,maximum_minor:200,unit_code:"km",currency:"AZN",effective_from:"2026-01-01T00:00:00Z",effective_until:null}; break;
          default: blockedAttempts++; throw new Error("Unexpected fixture table: "+table);
        }
        return {data,error:null};
      } finally { activeDB--; }
    };
    const q:any = {
      select(value:string){selected=value;return q;},
      eq(key:string,value:unknown){filters.set(key,value);return q;},
      in(key:string,value:unknown){filters.set(key,value);return q;},
      order(){return q;}, limit(){return q;}, lte(){return q;}, or(){return q;},
      maybeSingle(){return read();},
      then(resolve:any,reject:any){return read().then(resolve,reject);},
      insert(){blockedAttempts++;throw new Error("Fixture write prohibited");},
      update(){blockedAttempts++;throw new Error("Fixture write prohibited");},
      delete(){blockedAttempts++;throw new Error("Fixture write prohibited");}
    };
    return q;
  };
}

type Sample = {kind:Kind; status:number; ms:number};
function percentile(values:number[], p:number) {
  if(!values.length) return null;
  const sorted=[...values].sort((a,b)=>a-b);
  return Math.round(sorted[Math.ceil(sorted.length*p)-1]*100)/100;
}
function timings(values:number[]) { return {p50:percentile(values,.5),p95:percentile(values,.95),p99:percentile(values,.99)}; }
function histogram(samples:Sample[]) {
  const status:Record<string,number>={};
  for(const s of samples) status[s.status]=(status[s.status]??0)+1;
  return {count:samples.length,status,all_ms:timings(samples.map(s=>s.ms)),success_ms:timings(samples.filter(s=>s.status===200).map(s=>s.ms))};
}

async function stage(total:number, batchLimit:number, nominal=false) {
  installFixture();
  const state=new Admission();
  const app=Fastify({...diagnosticsOptions,logger:false});
  installDiagnostics(app); installAdmission(app,state);
  app.get("/health",async()=>({status:"ok"})); // Same unthrottled health surface; no workers.
  await app.register(authRoutes);
  await app.register(serviceOrderRoutes);
  await app.register(providerServiceTariffRoutes);
  await app.ready();
  const samples:Sample[]=[];
  const loop=monitorEventLoopDelay({resolution:10});
  const rssStart=process.memoryUsage().rss;
  let peakRSS=rssStart, inFlight=0, peakInFlight=0;
  loop.enable();
  const memTimer=setInterval(()=>{peakRSS=Math.max(peakRSS,process.memoryUsage().rss);},10);
  memTimer.unref();
  const start=performance.now();
  try {
    await delay(20); // prime lag sampling, outside per-request latency.
    const run=async (i:number, kind:Kind) => {
      const started=performance.now();
      inFlight++; peakInFlight=Math.max(peakInFlight,inFlight);
      try {
        const response=await app.inject({
          method:"GET",url:kindURL[kind],
          headers:kind==="health"||kind==="tariff"?{}:{authorization:kind==="malformed"?"Bearer fixture bad":"Bearer fixture-"+i}
        });
        samples.push({kind,status:response.statusCode,ms:performance.now()-started});
        assert.match(String(response.headers["cache-control"]),/\bno-store\b/);
        assert.ok(response.headers["x-request-id"]);
        const body=response.json();
        if(response.statusCode===429) {
          assert.ok(!nominal && kind!=="health","nominal health/request must never be throttled");
          const retry=Number(response.headers["retry-after"]);
          assert.ok(Number.isSafeInteger(retry)&&retry>0);
          assert.equal(body.error,"Too Many Requests");
          assert.equal(body.retry_after_seconds,retry);
          assert.equal(body.request_id,response.headers["x-request-id"]);
          assert.ok(!("user" in body)&&!("orders" in body)&&!("tariffs" in body)&&!("tariff" in body));
          return;
        }
        assert.equal(response.statusCode,expected[kind],kind+" unexpected status");
        switch(kind) {
          case "health": assert.equal(body.status,"ok"); break;
          case "account": assert.equal(body.authenticated,true); assert.equal(body.user.id,userId(i)); break;
          case "orders": assert.equal(body.orders.length,1);
            assert.equal(body.orders[0].customer_id,userId(i)); assert.equal(body.orders[0].id,"order-"+userId(i)); break;
          case "tariff": assert.equal(body.tariff.id,tariffId); assert.equal(body.estimate_available,true); break;
          case "adminDenied": case "malformed":
            assert.ok(!("user" in body)&&!("orders" in body)&&!("tariffs" in body)&&!("tariff" in body)); break;
        }
      } finally { inFlight--; }
    };
    // Each wave really starts concurrently, with a hard upper bound. A failure
    // drains the current wave and aborts subsequent waves/stages. No retry storm.
    for(let offset=0;offset<total;offset+=batchLimit) {
      const count=Math.min(batchLimit,total-offset);
      const outcomes=await Promise.allSettled(Array.from({length:count},(_,j)=>run(offset+j,pattern[(offset+j)%pattern.length])));
      const errors=outcomes.filter(x=>x.status==="rejected");
      assert.deepEqual(errors,[],"unexpected status, privacy, or fixture contract failure");
      assert.ok(performance.now()-start<30_000,"isolated stage exceeded 30 s safety budget");
      assert.ok(process.memoryUsage().rss<768*1048576,"isolated stage exceeded 768 MiB RSS safety budget");
      assert.equal(state.sizes.active,0,"admission slots leaked");
      assert.equal(activeAuth,0); assert.equal(activeDB,0);
      assert.equal(blockedAttempts,0);
      assert.ok(state.sizes.counters<=admissionPolicy.maxKeys);
    }
    await delay(20);
    assert.equal(samples.length,total);
    assert.equal(peakInFlight,batchLimit);
    const result={
      scope:"isolated Fastify injection with synthetic upstream; not hosted users",
      mode:nominal?"nominal-paced":"overload-burst",
      planned_requests:total,max_concurrent_requests:peakInFlight,fixture_upstream_ms:upstreamMs,
      elapsed_ms:Math.round(performance.now()-start),
      ...histogram(samples),
      customer_success_ms:timings(samples.filter(s=>s.kind!=="health"&&s.status===200).map(s=>s.ms)),
      per_route:Object.fromEntries([...new Set(pattern)].map(kind=>[kind,histogram(samples.filter(s=>s.kind===kind))])),
      auth_calls:authCalls,peak_auth:peakAuth,db_calls:dbCalls,peak_db:peakDB,
      event_loop_p95_ms:Math.round(loop.percentile(95)/1e4)/100,
      rss_start_mib:Math.round(rssStart/1048576),rss_peak_sampled_mib:Math.round(Math.max(peakRSS,process.memoryUsage().rss)/1048576),
      active_slots_after:state.sizes.active,counter_keys:state.sizes.counters,blocked_writes_or_rpc:blockedAttempts
    };
    // Sanity: under overload, at least one successful health probe and one
    // proper 429. Healthy signals alone cannot be counted as customer capacity.
    if(!nominal) {
      assert.ok(samples.some(s=>s.status===429),"load shedding did not activate");
      assert.ok(samples.some(s=>s.kind==="health"&&s.status===200));
    }
    assert.ok(peakAuth<=admissionPolicy.slots.auth+admissionPolicy.slots["auth-sensitive"]);
    console.log("V471_LOAD_RESULT "+JSON.stringify(result));
  } finally {
    clearInterval(memTimer);loop.disable();await app.close();
  }
}

test("V4.71 staged mixed requests, security and overload contracts", {timeout:120_000}, async()=>{
  await stage(pattern.length,1,true); // one normal request at a time: every route must respond correctly
  await stage(100,4,true); // normal bounded traffic: no 429, all legitimate reads must succeed
  for(const n of [100,500,1000]) await stage(n,n);
  // Explicit local extended workload: 10,000 total requests in ten waves,
  // retaining admission state; never claim 10,000 simultaneous hosted users.
  if(process.env.AUSTA_LOCAL_LOAD_LARGE==="1") await stage(10000,1000);
});

test("V4.71 actual read pool refuses excess queued work and drains", {timeout:30_000}, async()=>{
  for(const total of [64,100,500,1000]) {
    const pool=new ReadPool(8,64,3000);
    let running=0,peak=0;
    const start=performance.now();
    const results=await Promise.allSettled(Array.from({length:total},(_,i)=>pool.run(async()=>{
      running++;peak=Math.max(peak,running);
      try { await delay(upstreamMs); return i; } finally { running--; }
    })));
    const fulfilled=results.filter(x=>x.status==="fulfilled").length;
    const refused=results.filter(x=>x.status==="rejected");
    assert.equal(fulfilled,Math.min(total,72));
    assert.equal(refused.length,Math.max(0,total-72));
    assert.ok(refused.every(x=>x.status==="rejected"&&x.reason instanceof Error&&x.reason.message==="Read capacity exhausted"));
    assert.equal(peak,8);assert.equal(running,0);
    assert.equal(await pool.run(()=>123),123); // capacity restored with no stranded queue
    console.log("V471_POOL_RESULT "+JSON.stringify({requests:total,completed:fulfilled,capacity_refused:refused.length,peak_active:peak,elapsed_ms:Math.round(performance.now()-start),recovery:true}));
  }
});
