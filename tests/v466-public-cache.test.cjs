'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const load=file=>fs.readFileSync(path.join(__dirname,'../assets/marketplace/',file),'utf8');
const defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
const profile=id=>({id,business_type:'dealer',display_name:'Public '+id,status:'active',verification_status:'verified',official_status:'approved',official_scope:{private:'DO NOT CACHE'},phone:'PRIVATE'});
function identityFixture(read){
 let now=1000,auth,events={};
 const sb={auth:{onAuthStateChange(cb){auth=cb;return {data:{subscription:{unsubscribe(){}}}};}},from(table){assert.equal(table,'seller_profiles');return {select(columns){assert.ok(!columns.includes('phone'));return this;},in(_column,ids){return read(ids);}};}};
 const window={AUSTA_SUPABASE:sb,addEventListener(name,cb){events[name]=cb;}};
 vm.runInNewContext(load('seller-identity.js'),{window,Date:{now:()=>now},console:{warn(){}}});
 return {api:window.AUSTA_SELLER_IDENTITY,window,sb,events,clock:ms=>{now+=ms;},auth:(...args)=>auth(...args)};
}
test('WEB public identity LRU touches hits, bounds negative/error records, expires and strips private data',async()=>{
 let calls=0,fail=false;
 const f=identityFixture(async ids=>{calls++;return fail?{error:new Error('offline')}:{data:ids.map(profile)};});
 const input=id=>({seller_profile_id:id});
 await f.api.hydrate(Array.from({length:1000},(_,i)=>input('seller'+i)));
 assert.equal(calls,5);assert.equal(f.api.get('seller0').phone,undefined);assert.equal(f.api.get('seller0').official_scope,null);
 await f.api.hydrate([input('extra')]);assert.ok(f.api.get('seller0'));assert.equal(f.api.get('seller1'),null);
 await f.api.hydrate([input('seller0')]);assert.equal(calls,6);
 f.clock(60001);await f.api.hydrate([input('seller0')]);assert.equal(calls,7);
 fail=true;await f.api.hydrate([input('fail')]);await f.api.hydrate([input('fail')]);assert.equal(calls,8);
 f.clock(5001);fail=false;await f.api.hydrate([input('fail')]);assert.equal(calls,9);
 f.events['austa:listings:changed']();assert.equal(f.api.get('seller0'),null);
});
test('fresh seller details replace old pending results without invalidating unrelated identities; session switch is isolated',async()=>{
 let calls=0;const pending=defer();
 const f=identityFixture(async ids=>{calls++;if(calls===2)return pending.promise;return {data:ids.map(profile)};});
 await f.api.hydrate([{seller_profile_id:'other'}]);
 const stale=f.api.hydrate([{seller_profile_id:'seller'}]);await Promise.resolve();
 const [a,b]=await Promise.all([f.api.resolveFresh('seller'),f.api.resolveFresh('seller')]);
 assert.equal(calls,3);assert.equal(a.display_name,b.display_name);assert.ok(f.api.get('other'));
 pending.resolve({data:[{...profile('seller'),display_name:'STALE'}]});await stale;assert.equal(f.api.get('seller').display_name,'Public seller');
 f.auth('SIGNED_OUT',null);assert.equal(f.api.get('seller'),null);
});
const uid=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
const categories=['cars','rent','parts','accessories','moto','special','bus','water','caravan','trailer','plate','service','usta','dealer','leasing','insurance','sober_driver'];
function feedFixture(read){
 const calls=[],events={};let ready,auth,sign=0,now=0;
 const client={auth:{onAuthStateChange(cb){auth=cb;return {data:{subscription:{unsubscribe(){}}}};}},rpc(name,args){calls.push([name,args]);return read?read(name,args):Promise.resolve({data:Array.from({length:Math.min(41,85-(args.p_after_id?Number(args.p_after_id.slice(-12)):0))},(_,i)=>{const n=(args.p_after_id?Number(args.p_after_id.slice(-12)):0)+i+1;return {id:uid(n),category:args.p_category,source:'vehicle',sort_bucket:3,sort_at:'2026-12-31T20:15:00.123456+00:00',status:'active',payload:{brand:'BMW',details:{kind:'original'}}};})});}};
 const window={AUSTA_SUPABASE:client,AUSTA_V153:{fetchCategory(){throw Error('legacy reader invoked');}},AUSTA_CATEGORY_FILTERS:{normalize(_type,filters){return {...filters};}},AUSTA_V151_MARKETPLACE:{async hydrateVehicleCardMedia(rows){for(const row of rows)row._austaV151Image='signed-'+(++sign);}},addEventListener(name,cb){events[name]=cb;}};
 vm.runInNewContext(load('seller-page.js'),{window,document:{readyState:'loading',addEventListener(name,cb){if(name==='DOMContentLoaded')ready=cb;}},Date:{now:()=>now},console});
 ready();
 return {fetch:window.AUSTA_V153.fetchCategory,calls,events,auth:(...args)=>auth(...args),clock:ms=>{now+=ms;},window};
}
test('WEB all 17 categories retain canonical RPC, fresh page authorization and independent row objects',async()=>{
 const f=feedFixture();
 for(const type of categories){
  const r=await f.fetch(type);assert.equal(r.category,type);assert.equal(r.items.length,40);
  assert.equal(f.calls.at(-1)[0],type==='dealer'?'austa_public_dealer_listing_page':type==='parts'?'austa_public_parts_listing_page':'austa_public_listing_page');
 }
 const before=f.calls.length;
 const [a,b]=await Promise.all([f.fetch('dealer',1),f.fetch('dealer',1)]);
 assert.equal(f.calls.length,before+1);a.items[0].details.kind='changed';assert.equal(b.items[0].details.kind,'original');assert.notEqual(a.items[0]._austaV151Image,b.items[0]._austaV151Image);
 const c=await f.fetch('dealer',1);assert.equal(f.calls.length,before+2);assert.notEqual(c.items[0]._austaV151Image,b.items[0]._austaV151Image);
});
test('WEB checkpoint cache reuses only cursors; filters, expiry, mutation and capacity isolate sessions',async()=>{
 const f=feedFixture(),filters={daily_price_min:25,region:'Bakı'};
 await f.fetch('rent',1,filters);
 assert.equal(f.calls[0][1].p_price_field,'daily_price');assert.equal(f.calls[0][1].p_price_bounds.AZN.min,25);assert.equal(f.calls[0][1].p_filters.daily_price_min,undefined);
 const second=await f.fetch('rent',2,filters);assert.equal(f.calls.length,2);assert.equal(second.items[0].id,uid(41));
 await f.fetch('rent',2,{region:'Bakı',daily_price_min:25});assert.equal(f.calls.length,3);
 f.clock(15001);await f.fetch('rent',2,filters);assert.equal(f.calls.length,5);
 f.events['austa:listings:changed']();await f.fetch('rent',2,filters);assert.equal(f.calls.length,7);
 for(let i=0;i<8;i++)await f.fetch('cars',1,{brand:'brand'+i});
 const before=f.calls.length;await f.fetch('rent',2,filters);assert.equal(f.calls.length,before+2);
});
test('WEB old-session pending rows rejected and 32 distinct reads admitted at most',async()=>{
 const d=defer();const f=feedFixture(()=>d.promise);
 const pending=Array.from({length:32},(_,i)=>f.fetch('cars',1,{brand:'brand'+i}));
 await assert.rejects(f.fetch('cars',1,{brand:'overflow'}),/məşğuldur/);
 f.auth('SIGNED_OUT',null);d.resolve({data:[]});
 const outcomes=await Promise.allSettled(pending);assert.ok(outcomes.every(o=>o.status==='rejected'&&/Sessiya dəyişdi/.test(o.reason.message)));
 const fresh=await f.fetch('cars');assert.equal(fresh.items.length,0);
});
