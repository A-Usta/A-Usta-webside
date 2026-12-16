'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const js = read('assets/marketplace/listing-detail-v36.js');
const css = read('assets/marketplace/listing-detail-v36.css');
const html = read('index.html');
const cards = read('assets/marketplace/listing-cards.js');
const router = read('assets/marketplace/listing-detail.js');
const sellerMessaging = read('assets/marketplace/seller-messaging.js');
const integrationStart = js.indexOf('/* V4.26 integration start */');
const integrationEnd = js.indexOf('/* V4.26 integration end */', integrationStart);
const v426 = integrationStart >= 0 && integrationEnd > integrationStart
  ? js.slice(integrationStart, integrationEnd)
  : '';

test('V4.26 is consolidated into the already-loaded V3.6 assets without new HTML imports', () => {
  assert.equal((html.match(/assets\/marketplace\/listing-detail-v36\.js/g) || []).length, 1);
  assert.equal((html.match(/assets\/marketplace\/listing-detail-v36\.css/g) || []).length, 1);
  assert.doesNotMatch(html, /listing-detail-v426\.(?:js|css)/);
  assert.equal(fs.existsSync(path.join(root, 'assets/marketplace/listing-detail-v426.js')), false);
  assert.equal(fs.existsSync(path.join(root, 'assets/marketplace/listing-detail-v426.css')), false);
  assert.match(js, /\/\* V4\.26 integration start \*\//);
  assert.match(js, /searchParams\.get\('austa_detail'\)\s*===\s*'1'/);
  assert.match(js, /austaMainHeader/);
  assert.match(js, /austaV351TopAd/);
  assert.match(css, /#austaFinalListingPage\.austa-v426-detail/);
  assert.match(cards, /target="_blank"/);
  assert.match(cards, /rel="noopener"/);
  assert.match(cards, /searchParams\.set\('austa_detail','1'\)/);
});

test('V4.26 positions the TOP advertisement above the shared header and listing content', () => {
  assert.match(v426, /body\.insertBefore\(ad, top\)/);
  assert.match(v426, /state\.ad = \{ node: ad, parent: state\.header\.parent, next: state\.header\.node \}/);
  assert.match(css, /#austaFinalListingPage\.austa-v426-detail #austaV351TopAd/);
});

test('listing card links open a safe standalone detail tab with the listing source and ID', () => {
  assert.match(cards, /target="_blank" rel="noopener" data-v425-detail-link/);
  assert.match(cards, /target\.searchParams\.set\('austa_detail','1'\)/);
  assert.match(cards, /window\.open\('about:blank','_blank'\)/);
  assert.match(cards, /target\.opener=null/);
  assert.match(cards, /target\.location\.replace\(link\.href\)/);
});

test('V4.26 standalone router and legacy modal routes stay separate', () => {
  assert.match(router, /searchParams\.get\('austa_detail'\)\s*===\s*'1'/);
  assert.match(router, /page\.classList\.add\('austa-v426-fullpage'\)/);
  assert.match(router, /if\(standalone\)[\s\S]*?else\{/);
  assert.match(router, /page\.setAttribute\('aria-modal','true'\)/);
  assert.match(router, /body\.style\.overflow='hidden'/);
  assert.match(v426, /body\.classList\.add\('austa-v426-document'\)/);
  assert.match(v426, /document\.body\.classList\.remove\('austa-v426-document'\)/);
  assert.match(css, /body\.austa-v426-document/);
  assert.match(css, /#austaFinalListingPage\.austa-v426-fullpage/);
});

test('V4.26 positions the TOP advertisement before the shared header and listing details', () => {
  assert.match(v426, /body\.insertBefore\(ad, top\)/);
  assert.match(v426, /state\.ad = \{ node: ad, parent: state\.header\.parent, next: state\.header\.node \}/);
});

test('V4.26 reuses the loaded V3.6 detail actions and V3.8 seller/messaging module contracts', () => {
  assert.match(html, /assets\/marketplace\/listing-detail-v36\.js/);
  assert.match(html, /assets\/marketplace\/seller-messaging\.js/);
  assert.match(js, /const api=window\.AUSTA_LISTING_DETAIL/);
  assert.match(js, /api\.lookup\(c\.id,c\.source\)/);
  assert.match(js, /austa_get_listing_detail_metadata/);
  assert.match(js, /data-favorite-source/);
  assert.match(js, /data-austa-phone/);
  assert.match(js, /data-v36-report/);
  assert.match(js, /data-v36-price-history/);
  assert.match(sellerMessaging, /austa_get_listing_seller_registered_at/);
  assert.match(sellerMessaging, /austa_get_public_seller_avatar/);
  assert.match(sellerMessaging, /austa_open_listing_conversation/);
  assert.doesNotMatch(v426, /\.rpc\s*\(/);
  assert.doesNotMatch(v426, /\.insert\s*\(/);
  assert.doesNotMatch(v426, /\.update\s*\(/);
});

test('V4.26 layout stays responsive and seller sidebar becomes non-sticky below desktop width', () => {
  assert.match(css, /@media\s*\(max-width:900px\)[\s\S]*?\.austa-final-side-sticky\{position:static!important/);
  assert.match(css, /\.austa-v36-spec-row\{grid-template-columns:1fr!important/);
  assert.match(css, /austa-final-wrap/);
  assert.match(css, /austa-v36-heading-row/);
});

test('V4.26 title facts use V3.8 server values and de-duplicate before hiding their source row', () => {
  const start=v426.indexOf('  function facts(page)'),end=v426.indexOf('  function gallery(page)',start);
  assert(start>=0&&end>start);
  const facts=vm.runInNewContext('('+v426.slice(start,end).trim()+')');
  for(const category of ['cars','rent','moto','special','bus','water','caravan','trailer','parts','accessories','plate','service','usta','dealer','leasing','insurance','sober_driver']){
    const title={textContent:'Harley-Davidson C1000'},host={hidden:false,classList:{remove(){}},querySelectorAll:()=>['Marka: Harley-Davidson','Model: C1000','İl: 2020','Mühərrik: 1000 sm³'].map(textContent=>({textContent}))};
    const page={dataset:{},querySelector:selector=>selector==='.austa-final-title'?title:host,classList:{contains:()=>category==='cars'}};
    facts(page);facts(page);
    assert.equal(title.textContent,'Harley-Davidson C1000, 2020 il, 1000 sm³',category+' uses one de-duplicated heading');
    assert.equal(host.hidden,true,category+' removes the separate facts row');
  }
  for(const [value,expected]of [['Yürüş: 1000','1000 km'],['OEM: 1234','1234'],['Mühərrik: 1000 sm³','1000 sm³']]){
    const title={textContent:'Elan'},host={hidden:false,classList:{remove(){}},querySelectorAll:()=>[{textContent:value}]};
    facts({dataset:{},querySelector:selector=>selector==='.austa-final-title'?title:host});assert.equal(title.textContent,'Elan, '+expected);
  }
  const preserved={textContent:'Haojue UHR 150, 150 sm³, 2026 il, yeni'},legacy={hidden:false,classList:{remove(){}},querySelectorAll:()=>[{textContent:'Yürüş: 0'}]};
  facts({dataset:{v429Title:'1'},querySelector:selector=>selector==='.austa-final-title'?preserved:legacy});
  assert.equal(preserved.textContent,'Haojue UHR 150, 150 sm³, 2026 il, yeni');assert.equal(legacy.hidden,true);
  assert.match(v426, /austa-v38-title-facts/);
  assert.match(v426, /currentTitle\.toLocaleLowerCase\('az'\)/);
  assert.match(v426, /normalizedValues\.filter/);
  assert.match(v426, /host\.hidden = true/);
  assert.ok(sellerMessaging.includes('window.AUSTA_LISTING_DETAIL?.lookup?.(id,source)'));
  assert.ok(sellerMessaging.includes('installFacts(page,item)'));
  assert.doesNotMatch(v426, /Date\.now\(\).*title/i);
});

test('V4.26 restores the shared A-USTA header and late-created top advertisement', () => {
  assert.match(js, /restoreRemovedPages/);
  assert.match(js, /state\.header\.parent\.insertBefore/);
  assert.match(js, /moveAdIntoPage/);
  assert.match(js, /austaV351TopAd/);
});

test('V4.26 breadcrumb uses real category data and the existing marketplace filter route', () => {
  assert.match(js, /AUSTA_V151_MARKETPLACE/);
  assert.match(js, /openCategory\(type, filters\)/);
  assert.match(js, /const brandValue = typeof item\.brand/);
  assert.match(js, /source === 'vehicle'.*item\.listing_type === 'rent'/);
  assert.match(js, /source === 'marketplace'.*item\.category/);
  assert.match(js, /source === 'service_provider'.*item\.provider_type/);
  assert.match(js, /source === 'auto_dealer'.*'dealer'/);
  assert.match(css, /austa-v426-breadcrumb/);
});

test('V4.26 presentation observer is inert in the browserless V3.6 catalog test environment', () => {
  const start = js.indexOf('/* Category-specific optional equipment for V3.6 listing create/edit forms. */');
  assert.notEqual(start, -1);
  const context = { window: {} };
  assert.doesNotThrow(() => vm.runInNewContext(js.slice(start), context));
  assert.ok(context.window.AUSTA_LISTING_EQUIPMENT_V36);
});

test('V4.26.5 public promotions are read-only unless fresh ownership is verified; price uses manat', () => {
  const render = js.slice(js.indexOf('async function installContactAndPromotions'), js.indexOf('const pendingPromotions'));
  const handler = js.slice(js.indexOf('async function handlePromotion'), js.indexOf('// V4.26.2: the legacy'));
  assert.doesNotMatch(render, /button\.onclick\s*=/, 'promotion tiles rely on a single delegated handler');
  assert.match(js, /event\.stopImmediatePropagation\(\);return handlePromotion\(page,c,promotion\)/);
  assert.match(handler, /if\(promotion\.disabled\)return/);
  assert.match(handler, /let owner=false/);
  assert.match(handler, /!session\?\.error&&userId/);
  assert.match(handler, /await api\.lookup\(c\.id,c\.source\)/);
  assert.match(handler, /String\(current\.listing\.owner_id\)===String\(userId\)/);
  assert.match(handler, /if\(owner\)\{[\s\S]*?await api\.promote\(c\.id,c\.source,type\);\s*return;\s*\}/);
  assert.match(handler, /showPromotionTariffs\(page,type\)/);
  assert.match(js, /toLocaleString\('az-AZ'\)/);
  assert.match(js, /\+' ₼'/);
});

test('V4.26.5 promotion delegation checks current authorization and never pays for visitors', async () => {
  const start=js.indexOf('async function handlePromotion');
  const end=js.indexOf('// V4.26.2: the legacy',start);
  const calls=[];
  let actor=null,ownerId='owner',valid=true,lookupError=false;
  const page={querySelector:()=>null};
  const c={id:'listing',source:'vehicle',valid:()=>valid};
  const button={disabled:false,isConnected:true,dataset:{v36Promotion:'vip'}};
  const context={
    window:{AUSTA_SUPABASE:{auth:{getSession:async()=>{if(actor==='error')throw Error('session');return {data:{session:actor?{user:{id:actor}}:null}};}}}},
    api:{lookup:async()=>{if(lookupError)throw Error('lookup');return {listing:{owner_id:ownerId}};},promote:async(...args)=>calls.push(['checkout',...args])},
    pendingPromotions:new WeakSet(),
    showPromotionTariffs:(_page,type)=>calls.push(['tariffs',type])
  };
  vm.createContext(context);
  vm.runInContext(js.slice(start,end),context);
  for(const type of ['boost','vip','premium']){
    button.dataset.v36Promotion=type;
    for(actor of [null,'visitor','error','owner']){
      calls.length=0;
      await context.handlePromotion(page,c,button);
      assert.deepEqual(calls,actor==='owner'?[['checkout','listing','vehicle',type]]:[['tariffs',type]]);
    }
  }
  calls.length=0;lookupError=true;
  await context.handlePromotion(page,c,button);
  assert.deepEqual(calls,[['tariffs','premium']]);
  calls.length=0;lookupError=false;ownerId='other';
  await context.handlePromotion(page,c,button);
  assert.deepEqual(calls,[['tariffs','premium']]);
  calls.length=0;valid=false;
  await context.handlePromotion(page,c,button);
  assert.deepEqual(calls,[]);
  valid=true;button.disabled=true;
  await context.handlePromotion(page,c,button);
  assert.deepEqual(calls,[]);
  button.disabled=false;button.dataset.v36Promotion='invalid';
  await context.handlePromotion(page,c,button);
  assert.deepEqual(calls,[]);
});

test('V4.26.2 standalone phone reveal intercepts old alert handler and yields a tel link', () => {
  assert.match(js, /window\.addEventListener\('click',event=>\{/);
  assert.match(js, /\.austa-v426-fullpage \[data-austa-phone\]/);
  assert.match(js, /event\.stopImmediatePropagation\(\)/);
  assert.match(js, /link\.href='tel:'\+dial/);
  assert.match(js, /button\.replaceWith\(link\)/);
  assert.match(css, /#austaV153COverlay/);
  assert.match(css, /#austaAccountModal/);
});

test('V4.26.2 standalone messaging routes reuse the shared participant-checked inbox', () => {
  assert.match(js, /messaging\.openThreadPage\(/);
  assert.match(sellerMessaging, /openThreadPage:args=>openThread/);
  assert.match(sellerMessaging, /austa_open_listing_conversation/);
  assert.match(sellerMessaging, /austa_get_listing_messages/);
  assert.match(sellerMessaging, /austa_send_listing_message/);
  assert.match(sellerMessaging, /austaHeaderMessages/);
  assert.match(sellerMessaging, /openInboxDialog\(true\)/);
  assert.doesNotMatch(sellerMessaging, /\bservice_role\b/);
});

test('V4.26.2 gallery counter remains coupled to thumbnails through media transitions', () => {
  assert.match(js, /data-v426-inline-count/);
  assert.match(js, /counter\.textContent!==label/);
  assert.match(js, /inline\.textContent!==label/);
  assert.match(js, /data-austa-media-prev/);
  assert.match(js, /data-austa-media-next/);
  assert.match(css, /austa-v426-inline-count/);
});

test('V4.26.2 retains the real shared footer and mobile app section without cloning', () => {
  assert.match(js, /getElementById\('austaMobilePromotion'\)/);
  assert.doesNotMatch(js, /getElementById\('mobileApp'\)/);
  assert.match(js, /getElementById\('austaProfessionalFooter'\)/);
  assert.match(js, /state\.footer=savePosition\(footer\)/);
  assert.match(js, /state\.app=savePosition\(app\)/);
  assert.match(js, /for\(const saved of \[state\.footer,state\.app\]\)/);
  assert.match(html, /id="austaProfessionalFooter"/);
  assert.match(html, /id="mobileApp"/);
});

test('V4.26.2 removes duplicate seller actions even if V3.8 inserts one after mount', () => {
  assert.match(js, /const dedupe=\(\)=>\{/);
  assert.match(js, /buttons\.slice\(1\)\.forEach\(node=>node\.remove\(\)\)/);
  assert.match(js, /observer\.observe\(side,\{childList:true,subtree:true\}\)/);
  assert.match(js, /button\.removeAttribute\('data-austa-detail-message'\)/);
});

test('V4.34.2 thumbnail window keeps every selected photo reachable in one row on desktop and mobile',()=>{
 const start=js.indexOf(' const syncThumbStrip=()=>{'),end=js.indexOf(' const syncCounter=()=>{',start);
 assert.ok(start>=0&&end>start);
 const snippet=js.slice(start,end);
 for(const [width,tile,gap,padding] of [[900,66,6,0],[390,52,5,0],[1536,66,6,10],[320,52,5,10]]){
  const capacity=Math.floor((width-2*padding+gap)/(tile+gap)),count=30,thumbStrip={clientWidth:width},buttons=Array.from({length:count},(_,index)=>({index,outside:false,classList:{contains:()=>false},toggleAttribute(name,value){assert.equal(name,'data-v434-outside-strip');this.outside=value;}}));
  const ctx={thumbStrip,thumbButtons:()=>buttons,c:{valid:()=>true},getComputedStyle:()=>({paddingLeft:String(padding),paddingRight:String(padding),columnGap:String(gap),getPropertyValue:()=>String(tile)})};
  const sync=vm.runInNewContext(snippet+'\nsyncThumbStrip;',ctx);
  for(let active=0;active<count;active++){
   for(const button of buttons)button.classList.contains=()=>button.index===active;
   sync();
   const visible=buttons.filter(b=>!b.outside);
   assert.equal(visible.length,capacity);assert.ok(visible.some(b=>b.index===active));
   assert.ok(visible.every((b,i)=>i===0||b.index===visible[i-1].index+1),'one contiguous thumbnail window');
   assert.ok(visible.length*tile+(visible.length-1)*gap<=width-2*padding,'row fits without scrolling');
  }
 }
});
