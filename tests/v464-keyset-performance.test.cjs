'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
const stamp='2026-12-31T20:05:00.123456+00:00',id='00000000-0000-4000-8000-000000000001';
const extract=(p,fn)=>{const src=read(p),start=src.indexOf('function '+fn+'('),end=src.indexOf('\n}',start)+2;assert.ok(start>=0&&end>start);return vm.runInNewContext(src.slice(start,end)+';'+fn);};
test('seller keyset is in the same mixed-direction order as the public feed RPC',()=>{
 const next=extract('assets/marketplace/seller-page.js','sellerAfter');
 assert.equal(next({sort_bucket:2,sort_at:stamp,source:'vehicle',id}),`sort_bucket.gt.2,and(sort_bucket.eq.2,sort_at.lt.${stamp}),and(sort_bucket.eq.2,sort_at.eq.${stamp},source.gt.vehicle),and(sort_bucket.eq.2,sort_at.eq.${stamp},source.eq.vehicle,id.lt.${id})`);
 for(const input of [{id:'bad),status.eq.draft'},{sort_bucket:4},{source:'private'},{sort_at:stamp+',status.eq.draft'}])assert.throws(()=>next({sort_bucket:2,sort_at:stamp,source:'vehicle',id,...input}),/Invalid public-feed cursor/);
 const src=read('assets/marketplace/seller-page.js');assert.match(src,/\.limit\(BATCH_SIZE\+1\)/);assert.match(src,/if\(state.cursor\)query=query.or\(state.cursor\)/);assert.match(src,/select\('\*',state.cursor\?\{\}:\{count:'exact'\}\)/);assert.match(src,/sellerAfter\(consumed.at\(-1\)\)/);assert.doesNotMatch(src,/state.offset/);
});
test('WEB dealer videos preserve timestamp precision and guard iteration',()=>{
 const next=extract('assets/homepage/v48-homepage.js','videoAfter');
 assert.equal(next({created_at:stamp,id}),`created_at.lt.${stamp},and(created_at.eq.${stamp},id.lt.${id})`);
 assert.throws(()=>next({created_at:stamp,id:'x),status.eq.draft'}),/Invalid video cursor/);
 const src=read('assets/homepage/v48-homepage.js');assert.match(src,/order\('created_at',\{ascending:false\}\).order\('id',\{ascending:false\}\).limit\(80\)/);assert.match(src,/rows.length===80\?videoAfter\(rows.at\(-1\)\)/);assert.match(src,/next===cursor/);assert.doesNotMatch(src,/\.range\(offset/);
});

test('seller pages preserve exact initial count and authorize every page before rendering',async()=>{
 const source=read('assets/marketplace/seller-page.js'),cut=source.indexOf('async function resolve(state)');
 const core=source.slice(0,cut).replace('async function loadBatch(state){','async function loadBatch(state){');
 const rows=Array.from({length:42},(_,i)=>({id:'00000000-0000-4000-8000-'+String(100-i).padStart(12,'0'),source:'vehicle',category:'cars',status:'active',sort_bucket:3,sort_at:stamp,payload:{seller_profile_id:'seller'}}));
 const calls=[],rendered=[],count={textContent:''};
 const state={root:{isConnected:true},profile:{},id:'seller',session:1,listingType:'sale',cursor:null,hasMore:true,loading:false,seen:new Set(),header:{querySelector(sel){return sel==='[data-bc-count]'?count:null;}},message:{},retry:{},more:{},grid:{insertAdjacentHTML(_where,markup){rendered.push(markup);}}};
 const sb={from(table){assert.equal(table,'austa_public_listing_feed');const call={filters:[],orders:[]};calls.push(call);return {select(_cols,opts){call.opts=opts;return this;},eq(...a){call.filters.push(a);return this;},order(...a){call.orders.push(a);return this;},limit(n){call.limit=n;return this;},or(v){call.cursor=v;return this;},then(resolve){return Promise.resolve({data:call.cursor?rows.slice(40):rows.slice(0,41),count:call.cursor?null:42,error:null}).then(resolve);}};}};
 const window={AUSTA_SUPABASE:sb,AUSTA_V151_MARKETPLACE:{hydrateVehicleCardMedia:async()=>{},vehicleCardHtml(){}},AUSTA_LISTING_CARDS:{render(_cat,item){return item.id+';';}}};
 const api=vm.runInNewContext(core+'\nwindow.setup=(s)=>{current=s;session=s.session;return loadBatch(s)};})();window.setup;', {window,AbortController,console});
 await api(state);assert.equal(state.seen.size,40);assert.equal(count.textContent,'42 aktiv elan');assert.equal(state.hasMore,true);
 await api(state);assert.equal(state.seen.size,42);assert.equal(count.textContent,'42 aktiv elan');assert.equal(state.hasMore,false);
 assert.equal(calls.length,2);assert.equal(calls[0].opts.count,'exact');assert.equal(calls[1].opts.count,undefined);assert.match(calls[1].cursor,new RegExp(rows[39].id+'\\)$'));assert.ok(calls.every(c=>c.limit===41&&JSON.stringify(c.filters)===JSON.stringify([['payload->>seller_profile_id','seller'],['status','active'],['category','cars']])));
 assert.equal(rendered.join('').split(';').filter(Boolean).length,42);
});
