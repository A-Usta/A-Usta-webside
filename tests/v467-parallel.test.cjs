const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/homepage/v48-homepage.js'),'utf8');
test('V4.67 WEB background statistics never exceed four concurrent reads or overlap a card',async()=>{
 const start=source.indexOf('const backgroundCards='),end=source.indexOf('const viewed=',start);
 assert.ok(start>0&&end>start);
 let active=0,peak=0;const calls=[],gates=[];
 const ctx={document:{hidden:false},pendingLikes:new Set(),engagementKey:card=>card.id,statusNode:()=>({}),
  refresh:async card=>{calls.push(card.id);active++;peak=Math.max(peak,active);await new Promise(r=>gates.push(r));active--;}};
 vm.runInNewContext(source.slice(start,end)+'\nthis.schedule=scheduleRefresh;',ctx);
 const cards=Array.from({length:8},(_,id)=>({id,isConnected:true}));
 cards.forEach(ctx.schedule);cards.forEach(ctx.schedule);
 assert.deepEqual(calls,[0,1,2,3]);cards[4].isConnected=false;ctx.pendingLikes.add(5);
 gates.splice(0).forEach(r=>r());await new Promise(r=>setImmediate(r));
 assert.deepEqual(calls,[0,1,2,3,6,7]);assert.equal(peak,4);
 gates.splice(0).forEach(r=>r());await new Promise(r=>setImmediate(r));
 ctx.document.hidden=true;ctx.schedule(cards[0]);assert.equal(calls.length,6);
});
test('V4.67 WEB comments and independent summary begin separately; mutations remain outside background queue',()=>{
 assert.match(source,/statsRead=Promise\.resolve\(\)\.then\(\(\)=>rpc\('get',args\(card\)\)\).*await rpc\('comments',args\(card\)\)/);
 assert.match(source,/const stats=await statsRead;if\(!stats\|\|revision!==loadRevision\|\|!root\.isConnected\)/);
 assert.match(source,/await rpc\('like',args\(card\)\)/);
 assert.match(source,/await rpc\('add',/);
});
