const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const read = p => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');
function load(p) {
  const mod={exports:{}};
  vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:mod.exports,module:mod});
  return mod.exports;
}
const {createNotificationLaunchGate}=load('src/lib/notification-launch.ts');
const {vehicleCardSummary,listingCardCity,listingCardDateTime,listingCardFooter,listingCardWidth}=load('src/lib/listing-card-layout.ts');
const now=1_800_000_000_000;
const tap=(id,date=now)=>({id,date,action:'default'});
function fixture(){
 let raw=null,cleared=0,opened=0;
 const store={getItem:async()=>raw,setItem:async(_key,value)=>{raw=value;}};
 const gate=()=>createNotificationLaunchGate(store,async()=>{cleared++;},'default',()=>now);
 return {gate,store,get cleared(){return cleared;},get opened(){return opened;},open:()=>{opened++;}};
}
test('ordinary cold launch and old legacy notification stay on Home',async()=>{
 const f=fixture();
 await f.gate()(tap('legacy',now-3600000),true,f.open);
 assert.equal(f.opened,0);
 assert.equal(f.cleared,1);
 await f.gate()(null,true,f.open);
 await f.gate()(tap('legacy',now-3600000),true,f.open);
 assert.equal(f.opened,0);
});
test('fresh cold tap and foreground tap navigate once, are persisted and cleared',async()=>{
 const f=fixture();const gate=f.gate();
 await Promise.all([gate(tap('fresh'),true,f.open),gate(tap('fresh'),false,f.open)]);
 assert.equal(f.opened,1);
 await f.gate()(tap('fresh'),true,f.open);
 assert.equal(f.opened,1);
 // An actual older notification tapped after migration is not discarded.
 await f.gate()(tap('older-unseen',now-86400000),true,f.open);
 assert.equal(f.opened,2);
 await gate(tap('live'),false,f.open);
 assert.equal(f.opened,3);
 assert.equal(f.cleared,5);
});
test('unknown action and unmounted navigation do not route; cold storage failure fails closed',async()=>{
 const f=fixture();
 await f.gate()({...tap('custom'),action:'dismiss'},true,f.open);
 await f.gate()(tap('unmounted'),false,f.open,()=>false);
 assert.equal(f.opened,0);
 const bad=createNotificationLaunchGate({getItem:async()=>{throw Error('storage');},setItem:async()=>{}},async()=>{},'default',()=>now);
 await bad(tap('old'),true,f.open);
 await bad(tap('live'),false,f.open);
 await bad(tap('live'),false,f.open);
 assert.equal(f.opened,1);
});
test('explicit Home anchor and stable response listener preserve validated detail links',()=>{
 const layout=read('src/app/_layout.tsx'),tabs=read('src/app/(drawer)/(tabs)/_layout.tsx'),root=read('src/app/index.tsx');
 assert.match(tabs,/anchor: 'index'/);
 assert.match(tabs,/backBehavior="initialRoute"/);
 assert.match(tabs,/lazy: true/);
 assert.match(root,/A-Usta\.Az/);
 assert.match(root,/<Redirect href="\/\(drawer\)\/\(tabs\)"/);
 assert.match(layout,/if \(!navigationReady\) return;/);
 assert.match(layout,/\}, \[navigationReady\]\);/);
 assert.match(layout,/createNotificationLaunchGate\(AsyncStorage/);
 assert.match(layout,/router\.push\(\{ pathname: '\/\(drawer\)\/\(tabs\)\/messages', params: \{ conversation_id: message\[1\] \}/);
});
test('card specs keep horsepower and mileage together; footer shows city, date and time without district',()=>{
 const today=new Date('2026-12-16T15:00:00Z');
 const data={year:2026,engine_volume:2,mileage:125000,fuel_type:'Benzin',horsepower:200,region:'Bakı',district:'Nəsimi',published_at:'2026-12-16T14:05:00Z',created_at:'2026-12-15T13:00:00Z'};
 const meta=Array.from(vehicleCardSummary(data));
 assert.deepEqual(meta.slice(0,3),['2026','2 L','200 a.g.']);
 assert.match(meta[3],/^125[\s.,]?000 km$/);
 assert.equal(meta.length,4);
 assert.equal(listingCardCity(data),'Bakı');
 assert.equal(listingCardFooter(data,today),'Bakı · bu gün, 18:05');
 assert.doesNotMatch(listingCardFooter(data,today),/Nəsimi/);
 assert.equal(listingCardCity({region:'  ',details:{city:'Gəncə'},district:'Kəpəz'}),'Gəncə');
 assert.equal(listingCardFooter({district:'Nəsimi',details:{district:'Sabunçu'}}),'');
 assert.equal(listingCardFooter({region:'Gəncə',published_at:'invalid',created_at:'2026-12-15'},today),'Gəncə · dünən');
 assert.equal(listingCardDateTime({created_at:'2026-12-15T13:00:00Z'},today),'dünən, 17:00');
 assert.equal(listingCardFooter({region:'Bakı',published_at:'invalid'}),'Bakı');
 assert.deepEqual(Array.from(vehicleCardSummary({mileage:0,horsepower:'150'})),['150 a.g.','0 km']);
 assert.deepEqual(Array.from(vehicleCardSummary({mileage:null,engine_volume:'bad',horsepower:null})),[]);
 assert.deepEqual(Array.from(vehicleCardSummary({horsepower:-1})),[]);
 const screens=read('src/components/MarketplaceScreens.tsx');
 const card=screens.slice(screens.indexOf('function ListingCard('),screens.indexOf('export function videoCarouselCardWidth'));
 assert.match(card,/category==='cars'\|\|category==='rent'\?vehicleCardSummary\(item\)/);
 assert.match(card,/styles\.meta[^\n]*summary\.map/);
 assert.match(card,/styles\.cardFoot[^\n]*listingCardFooter\(item\)/);
 assert.doesNotMatch(card,/fuel_type|\.district\b/);
 assert.match(screens,/headerBrand[^\n]*A-Usta\.Az<\/Text>/);
 for(const width of [320,360,390,412]) assert.ok(listingCardWidth(width)*2+34<=width);
});
test('relative card dates use Baku midnight, show full dates for older listings and do not invent clock times',()=>{
 const today=new Date('2026-12-16T20:02:00Z'); // 17 December, 00:02 in Azerbaijan
 assert.equal(listingCardDateTime({published_at:'2026-12-16T20:00:00Z'},today),'bu gün, 00:00');
 assert.equal(listingCardDateTime({published_at:'2026-12-16T19:59:00Z'},today),'dünən, 23:59');
 assert.equal(listingCardDateTime({published_at:'2026-12-15T19:59:00Z'},today),'15.12.2026');
 assert.equal(listingCardFooter({region:'Bakı',published_at:'2026-12-13T14:05:00Z'},new Date('2026-12-16T15:00:00Z')),'Bakı · 13.12.2026');
 assert.equal(listingCardDateTime({created_at:'2026-12-17'},today),'bu gün');
 assert.equal(listingCardDateTime({published_at:'invalid',created_at:'invalid'},today),'');
 assert.equal(listingCardDateTime({created_at:'2027-01-01T00:00:00+04:00'},new Date('2027-01-02T00:00:00+04:00')),'dünən, 00:00');
 assert.equal(listingCardDateTime({created_at:'2026-12-31T23:59:00+04:00'},new Date('2027-01-01T00:00:00+04:00')),'dünən, 23:59');
});
test('primary feed can settle independently of delayed optional sections and media errors',()=>{
 const screens=read('src/components/MarketplaceScreens.tsx');
 const home=screens.slice(screens.indexOf('export function MarketplaceHomeScreen()'),screens.indexOf('export function MarketplaceCategoryScreen()'));
 const primary=home.slice(home.indexOf('const load=useCallback'),home.indexOf('const loadPromotions=useCallback'));
 assert.match(primary,/setRows\(previous=>retainCardMedia\(previous,selected\.slice\(0,12\)\)\);setLoading\(false\);setRefreshing\(false\)/);
 assert.doesNotMatch(primary,/listHomeVideos|getFavoriteKeys|listHome\(/);
 assert.match(primary,/withListingTimeout\(listCategory[\s\S]*?,10000\)/);
 assert.match(primary,/setRows\(previous=>mergeMedia\(previous,items\)\)/);
 assert.match(home,/\},\[sb,querySearch\]\);/);
 assert.match(home,/\},\[sb\]\);/);
 assert.match(home,/title="Son elanlar"[\s\S]*?\{loading\?<State/);
 assert.doesNotMatch(home,/\{loading\?<State[^\n]*\n[^\n]*Sizin üçün videolar/);
});
