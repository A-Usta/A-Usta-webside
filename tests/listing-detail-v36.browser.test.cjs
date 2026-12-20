'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const js=fs.readFileSync(path.join(root,'assets/marketplace/listing-detail-v36.js'),'utf8');
const favorites=fs.readFileSync(path.join(root,'assets/marketplace/card-data.js'),'utf8');
const cards=fs.readFileSync(path.join(root,'assets/marketplace/listing-cards.js'),'utf8');
const cardsCss=fs.readFileSync(path.join(root,'assets/marketplace/listing-cards.css'),'utf8');
const css=fs.readFileSync(path.join(root,'assets/marketplace/listing-detail-v36.css'),'utf8');
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>
*{box-sizing:border-box}body{margin:0;font:14px Arial;color:#26332d}#austaFinalListingPage{position:fixed;inset:0;overflow:auto}.austa-final-wrap{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:26px;max-width:1440px;margin:auto;padding:24px}.austa-final-main{min-width:0}.austa-final-side-sticky{display:grid;gap:14px}.austa-final-side-card,.austa-final-info-section{padding:16px;background:white}.austa-final-gallery{margin-top:10px}.austa-final-main-media{aspect-ratio:16/10;background:#111}.austa-v147-main-stage{position:relative;height:100%}.austa-v147-main-image,.austa-v147-main-video{width:100%;height:100%;object-fit:contain}.austa-final-thumb{width:70px;height:46px}.austa-final-spec-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.austa-final-spec{padding:8px}.austa-final-spec small,.austa-final-spec strong{display:block}.austa-final-title{font-size:28px}.austa-final-price{font-size:28px}.austa-final-section-title{font-size:16px}
</style></head><body><div id="austaFinalListingPage"><div class="austa-final-page"><header class="austa-final-top"><button class="austa-final-back">← Geri</button></header><div class="austa-final-wrap"><main class="austa-final-main"><div class="austa-final-category">Avtomobil</div><h1 class="austa-final-title">Mercedes-Benz E-Class</h1><span class="austa-p16-status">Aktiv</span><section class="austa-final-gallery"><div class="austa-final-main-media" data-austa-final-main-media><div class="austa-v147-main-stage"><img class="austa-v147-main-image" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="></div></div><div class="austa-final-thumbs" data-austa-final-thumbs></div></section><section class="austa-final-info-section"><h3 class="austa-final-section-title">AVTOMOBİL HAQQINDA</h3><div class="austa-final-spec-grid">${[['Şəhər','Bakı'],['Sürətlər qutusu','Avtomat'],['Marka','Mercedes-Benz'],['Ötürücü','Arxa'],['Buraxılış ili','2023'],['Vəziyyəti','Yaxşı']].map(([k,v])=>`<div class="austa-final-spec"><small>${k}</small><strong>${v}</strong></div>`).join('')}</div></section><section class="austa-final-description">Təsvir</section></main><aside class="austa-final-sidebar"><div class="austa-final-side-sticky"><section class="austa-final-side-card"><div class="austa-final-price">42 000 AZN</div><div data-professional-seller></div><div class="austa-final-seller">Elan sahibi</div></section><section class="austa-final-side-card" data-austa-final-owner hidden><button data-owner-vip>VIP</button></section></div></aside></div></div>
<script>window.favoriteWrites=[];window.AUSTA_LISTING_DETAIL={lookup:async()=>({listing:{id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',owner_id:'owner',__austa_source:'vehicle',region:'Bakı',updated_at:'2026-11-18T12:00:00Z'}}),share:async()=>{window.__shared=true},promote:async(_id,_source,type)=>{window.__promoted=type}};window.AUSTA_SUPABASE={auth:{getSession:async()=>({data:{session:{user:{id:'owner'}}}}),getUser:async()=>({data:{user:{id:'owner'}},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from:()=>({select(){return this},eq(){return this},in:async()=>({data:window.favoriteRows||[],error:null}),insert:async(row)=>{window.favoriteWrites.push(row);return {error:null}},delete(){return this},then(resolve){resolve({error:null})}}),rpc:async(name)=>({data:name==='austa_get_listing_detail_metadata'?[{public_number:1254565,view_count:12817,updated_at:'2026-11-18T12:00:00Z'}]:name==='austa_get_listing_price_history'?[{price:45000,currency:'AZN',changed_at:'2026-11-17T12:00:00Z',initial_known:true},{price:42000,currency:'AZN',changed_at:'2026-11-18T12:00:00Z',initial_known:true}]:null,error:null})};</script><script>${favorites.replace(/<\/script/gi,'<\\/script')}</script><script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`;
let server,origin;
test('seller chat uses the existing participant messaging RPCs and presents the related listing',()=>{
 assert.match(js,/function installSellerChat\(/);assert.match(js,/austa_open_listing_conversation/);assert.match(js,/austa_get_listing_messages/);assert.match(js,/austa_send_listing_message/);assert.match(js,/austa_mark_listing_messages_read/);assert.match(js,/austa-v36-chat-listing/);assert.match(css,/austa-v36-chat-dialog/);assert.match(css,/austa-v36-chat-button\{background:#4884ef/);
});
test('V3.6 listing detail layout and actions fit desktop/tablet/mobile viewports',async(t)=>{
 server=http.createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html);});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin=`http://127.0.0.1:${server.address().port}`;
 let browser;
 try{
  try{browser=await chromium.launch({executablePath:process.env.AUSTA_CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});}
  catch(error){t.skip(`Chromium unavailable in this environment: ${error.message.split('\n')[0]}`);return;}
  for(const width of [1920,1536,1366,900,390]){
   const page=await browser.newPage({viewport:{width,height:1000}});await page.goto(origin+'/?listing=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa&source=vehicle');await page.addStyleTag({content:css});
    // Use the actual checkout catalogue, but mock identity and checkout only.
    const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
    const catalog=index.match(/const AUSTA_V157_PACKAGE_CATALOG = Object\.freeze\(\{[\s\S]*?\n\}\);/);
    assert.ok(catalog,'real V157 catalogue is available');
    await page.addScriptTag({content:catalog[0]+';window.AUSTA_PROMOTION_V157={catalog:AUSTA_V157_PACKAGE_CATALOG};'});
// Earlier document capture listener models the legacy router that swallowed promotion clicks.
await page.evaluate(()=>{window.legacyPromotionClicks=0;document.addEventListener('click',event=>{if(event.target.closest('[data-v36-promotion]')){window.legacyPromotionClicks++;event.stopImmediatePropagation();}},true);});
await page.addScriptTag({content:js});await page.evaluate(()=>document.body.appendChild(document.getElementById('austaFinalListingPage')));
   await page.waitForSelector('[data-v36-listing-metadata] span');
   assert.equal(await page.locator('.austa-v36-title-actions button').count(),2,'favorite and report only; no Share action');
   assert.equal(await page.locator('.austa-v36-spec-row').count(),3);
   assert.equal(await page.locator('[data-v36-promotion]').count(),3);
   assert.equal(await page.locator('[data-v36-promotion] .austa-v4263-icon').count(),3);
   assert.equal(await page.locator('[data-v36-promotion="vip"] svg .austa-vip-letter').count(),1);
   assert.equal(await page.locator('[data-v36-promotion="premium"] svg .austa-crown-cutout').count(),1);
   for(const type of ['vip','premium']){const svg=page.locator('[data-v36-promotion="'+type+'"] svg');assert.equal(await svg.getAttribute('viewBox'),'0 0 24 24');assert.equal(await svg.locator('.austa-promo-face').count(),1);assert.equal(await svg.locator('.austa-promo-facet').count(),1);assert.equal(await svg.isVisible(),true);const box=await svg.boundingBox();assert.ok(box.width>=21&&box.height>=21,'professional badge has a clear visible size');}
   assert.equal(await page.locator('.austa-v36-promotion-card').isVisible(),true,'owner sees the three existing promotion entry points');
   assert.equal(await page.locator('[data-owner-vip]').count(),1,'existing owner promotion control remains in the DOM');
   assert.match(await page.locator('[data-v36-listing-metadata]').innerText(),/№ 1254565[\s\S]*Baxışların sayı: 12 817[\s\S]*Yeniləndi: 18\.11\.2026 16:00/);
   assert.equal(await page.locator('[data-v36-listing-metadata]').evaluate(node=>node.previousElementSibling?.classList.contains('austa-final-gallery')),true,'metadata qalereyanın dərhal altındadır');
   assert.doesNotMatch((await page.locator('#austaFinalListingPage').innerText()),/YERLƏŞMƏ|ELAN MƏLUMATI/);
   if(width===1536){
    await page.evaluate(()=>{
     window.promotionCalls=[];
     window.promotionActor=null;
     window.AUSTA_SUPABASE.auth.getSession=async()=>{if(window.promotionActor==='error')throw new Error('session unavailable');return {data:{session:window.promotionActor?{user:{id:window.promotionActor}}:null}};};
     window.AUSTA_LISTING_DETAIL.promote=async(id,source,type)=>window.promotionCalls.push({id,source,type});
    });
    for(const actor of [null,'visitor','error','owner']){
     await page.evaluate(actor=>{window.promotionActor=actor;},actor);
     for(const type of ['boost','vip','premium']){
      const tile=page.locator('[data-v36-promotion="'+type+'"]');
      const minimum=await page.evaluate(type=>Math.min(...AUSTA_PROMOTION_V157.catalog[type].plans.map(p=>p.price)).toLocaleString('az-AZ',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₼-dan',type);
      assert.equal(await tile.locator('small').innerText(),minimum);
      const count=await page.evaluate(()=>window.promotionCalls.length);
      const price=tile.locator('small');
      await price.hover();
      await page.waitForFunction(type=>getComputedStyle(document.querySelector('[data-v36-promotion="'+type+'"] small')).color==='rgb(40, 118, 206)',type);
      await price.click();
      if(actor==='owner'){
       await page.waitForFunction(n=>window.promotionCalls.length===n+1,count);
       assert.equal(await page.locator('dialog.austa-v4265-tariffs[open]').count(),0);
       assert.deepEqual(await page.evaluate(()=>window.promotionCalls.at(-1)),{id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',source:'vehicle',type});
      }else{
       const dialog=page.locator('dialog.austa-v4265-tariffs[open]');
       await dialog.waitFor();
       const expected=await page.evaluate(type=>{const pack=AUSTA_PROMOTION_V157.catalog[type];return {name:pack.name,description:pack.description,plans:pack.plans.map(p=>[p.label,p.detail,p.price.toLocaleString('az-AZ',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₼'].join(' · '))};},type);
       assert.equal(await dialog.locator('h2').innerText(),expected.name);
       assert.match(await dialog.innerText(),/Elanı yalnız sahibi aktivləşdirə bilər/);
       assert.ok((await dialog.innerText()).includes(expected.description));
       assert.deepEqual(await dialog.locator('li').evaluateAll(nodes=>nodes.map(li=>[li.querySelector('strong').textContent,li.querySelector('small').textContent,li.querySelector('b').textContent].join(' · '))),expected.plans);
       assert.equal(await page.evaluate(()=>window.promotionCalls.length),count,'read-only tariff must not reach checkout');
       await dialog.getByRole('button',{name:'Bağla'}).click();
       await dialog.waitFor({state:'detached'});
      }
     }
    }
    assert.equal(await page.evaluate(()=>window.legacyPromotionClicks),0,'promotion is intercepted before the legacy document-capture router');
    // Identity can change without remounting the listing; checkout must fail closed.
    await page.evaluate(()=>{window.promotionActor='visitor';});
    await page.locator('[data-v36-promotion="vip"]').click();
    await page.locator('dialog.austa-v4265-tariffs[open]').waitFor();
    assert.equal(await page.evaluate(()=>window.promotionCalls.length),3);
    await page.locator('dialog.austa-v4265-tariffs[open]').getByRole('button',{name:'Bağla'}).click();
    await page.evaluate(()=>{window.promotionActor='owner';});
    const favorite=page.locator('.austa-v36-title-actions .austa-v36-favorite');await page.waitForFunction(()=>{const b=document.querySelector('.austa-v36-favorite');return b&&b.getAttribute('aria-busy')==='false';});
    await favorite.click();await page.waitForFunction(()=>window.favoriteWrites.length===1);
    assert.equal(await favorite.getAttribute('aria-pressed'),'true');assert.equal(await favorite.isDisabled(),false);
    await page.locator('.austa-v147-main-image').click();
    assert.equal(await page.locator('.austa-v425-gallery-open').count(),1);
    assert.equal(await page.locator('.austa-v425-gallery-close:visible').isVisible(),true);
    assert.match(await page.locator('.austa-v425-watermarked').evaluate(el=>getComputedStyle(el,'::after').content),/A-USTA.AZ/);
    await page.locator('.austa-v425-gallery-close:visible').click();
    assert.equal(await page.locator('.austa-v425-gallery-open').count(),0);
    await page.locator('[data-v36-price-history]').click();await page.waitForSelector('.austa-v36-history-page [data-v36-history]');
    const history=page.locator('.austa-v36-history-page');
    assert.match(await history.locator('[data-v36-history]').innerText(),/İlkin qiymət.*17\.11\.2026.*45,000 AZN.*Qiymət yeniləndi.*18\.11\.2026.*42,000 AZN.*Əvvəlki qiymət: 45,000 AZN.*Qiymət azalıb.*-6\.67%/s);
    assert.equal(await history.getAttribute('aria-modal'),'true','price history is a dedicated accessible page');
    await history.locator('[data-v36-close]').click();assert.equal(await page.locator('.austa-v36-history-page').count(),0);
   }
   const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,specColumns:getComputedStyle(document.querySelector('.austa-v36-spec-row')).gridTemplateColumns,wrap:getComputedStyle(document.querySelector('.austa-final-wrap')).gridTemplateColumns}));
   assert.equal(layout.overflow,false,`horizontal overflow at ${width}px`);
   assert.equal(layout.specColumns.split(' ').length,width<=600?1:2,`spec columns at ${width}px`);
   if(width<=1000)assert.equal(layout.wrap.split(' ').length,1,`content columns at ${width}px`);
   if(process.env.V36_SCREENSHOTS){fs.mkdirSync(process.env.V36_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.V36_SCREENSHOTS,`detail-${width}.png`),fullPage:true});}
   await page.close();
  }
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});

const cardExamples=[
 ['cars',{listing_type:'sale',brand:'Mercedes-Benz',model:'E-Class',year:2023,engine:'2.0 L',mileage:45000,price:35000,region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['rent',{listing_type:'rent',brand:'Toyota',model:'Camry',year:2022,daily_price:80,rental_type:'Günlük',deposit:300,mileage:50000,region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['parts',{title:'Ön fara',price:150,condition:'used',details:{part_name:'Ön fara',compatibility:'Toyota Camry 2020–2023',oem:'81150-06A30',stock:'Anbarda'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['accessories',{title:'Döşəmə örtüyü',price:70,brand:'Toyota',model:'Camry',condition:'new',details:{stock:'Anbarda'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['moto',{title:'Yamaha NMAX',year:2024,price:7000,condition:'used',details:{moto_type:'Skuter',mileage:8000},region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['special',{title:'Mini ekskavator',year:2021,price:25000,details:{special_type:'Ekskavator',work_hours:1200,sale_rent:'Satış'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['bus',{title:'Yol avtobusu',year:2020,price:90000,details:{capacity:45,sale_rent:'Satış'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['water',{title:'Motorlu qayıq',year:2022,price:18000,condition:'used',details:{water_type:'Qayıq',engine:'90 hp'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['caravan',{title:'Səyahət karavanı',year:2023,price:22000,details:{caravan_type:'Karavan',beds:4,sale_rent:'Satış'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['trailer',{title:'Yük qoşqusu',year:2021,price:6000,condition:'used',details:{trailer_type:'Qoşqu',load_capacity:1500},region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['plate',{title:'10-AA-100',price:12000,details:{plate_number:'10-AA-100',plate_series:'10 AA',document_status:'Sənədlər qaydasında'},region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['service',{name:'Servis Mərkəzi',specialty:'Mühərrik təmiri',experience:'12 il',working_hours:'09:00–18:00',price:50,region:'Bakı',created_at:'2026-11-19T02:42:00Z',details:{price_policy:'Diaqnostika 50 AZN'}}],
 ['usta',{name:'Usta Rauf',specialty:'Avtoelektrik',experience:'8 il',working_hours:'09:00–18:00',region:'Gəncə',created_at:'2026-11-19T02:42:00Z'}],
 ['dealer',{dealer_name:'A-USTA Avtosalon',details:{brands:'Toyota / Lexus',working_hours:'10:00–19:00',vehicle_condition:'Yeni və işlənmiş',credit_available:true},region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['leasing',{title:'Lizinq şirkəti',price:300,region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['insurance',{title:'Sığorta şirkəti',price:50,region:'Bakı',created_at:'2026-11-19T02:42:00Z'}],
 ['sober_driver',{title:'Ayıq sürücü',price:25,region:'Bakı',created_at:'2026-11-19T02:42:00Z'}]
];
test('V3.6 all active category cards preserve category data and align at desktop/mobile',async(t)=>{
 let browser;
 try{browser=await chromium.launch({executablePath:process.env.AUSTA_CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});}
 catch(error){t.skip(`Chromium unavailable in this environment: ${error.message.split('\n')[0]}`);return;}
 try{
  const page=await browser.newPage({viewport:{width:1536,height:1100}});
  await page.setContent('<!doctype html><html lang="az"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;padding:24px;background:#f5f7f5;font:14px Arial}.qa-card-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}@media(max-width:600px){body{padding:12px}.qa-card-grid{grid-template-columns:1fr}}</style><main class="qa-card-grid"></main>');
  await page.addStyleTag({content:cardsCss});
  await page.addScriptTag({content:`window.AUSTA_MARKETPLACE_CARD_DATA={heart:()=>''};window.AUSTA_VEHICLE_TECHNICAL={engineLabel:item=>({text:item.engine||'',fuelIncluded:false})};window.AUSTA_VEHICLE_VIN={valid:()=>false};${cards}`});
  await page.evaluate(rows=>{const grid=document.querySelector('.qa-card-grid');rows.forEach(([type,item],i)=>grid.insertAdjacentHTML('beforeend',AUSTA_LISTING_CARDS.render(type,{...item,id:'QA-'+i})));},cardExamples);
  for(const width of [1536,390]){
   await page.setViewportSize({width,height:1100});
   const checks=await page.locator('.austa-market-card').evaluateAll(nodes=>nodes.map(card=>{const content=card.querySelector('.austa-card-content'),price=content.querySelector('.austa-card-price'),title=content.querySelector('.austa-card-title'),summary=content.querySelector('.austa-card-summary'),location=content.querySelector('.austa-card-location-time');const typography=n=>n?{color:getComputedStyle(n).color,weight:getComputedStyle(n).fontWeight,size:getComputedStyle(n).fontSize}:null;return {category:card.dataset.cardCategory,width:card.getBoundingClientRect().width,overflow:card.scrollWidth>card.clientWidth,order:[price,title,summary,location].filter(Boolean).map(n=>n.className),align:getComputedStyle(title||content).textAlign,locationAlign:getComputedStyle(location||content).textAlign,summary:getComputedStyle(summary||content).whiteSpace,priceStyle:typography(price),titleStyle:typography(title),summaryStyle:typography(summary),locationStyle:typography(location)};}));
   assert.equal(checks.length,17);assert.equal(new Set(checks.map(x=>x.category)).size,17);
   assert(checks.every(x=>x.width>0&&!x.overflow&&x.align==='left'&&x.locationAlign==='left'&&x.summary==='normal'),`card overflow/alignment at ${width}px`);
   assert(checks.every(x=>x.order.at(-1)==='austa-card-location-time'&&x.order.includes('austa-card-title')&&(['dealer','service','leasing','insurance','sober_driver'].includes(x.category)?!x.order.includes('austa-card-summary'):x.order.includes('austa-card-summary'))),`card content order at ${width}px`);
   for(const x of checks){if(x.priceStyle)assert.deepEqual(x.priceStyle,{color:'rgb(0, 0, 0)',weight:'700',size:width<=480?'17px':'20px'},x.category+' price');assert.deepEqual(x.titleStyle,{color:'rgb(55, 65, 81)',weight:'600',size:width<=480?'14px':'17px'},x.category+' title');if(x.summaryStyle)assert.deepEqual(x.summaryStyle,{color:'rgb(55, 65, 81)',weight:'550',size:width<=480?'10.5px':'13px'},x.category+' summary');assert.deepEqual(x.locationStyle,{color:'rgb(75, 85, 99)',weight:'500',size:width<=480?'10px':'13px'},x.category+' date');}
   if(process.env.V36_SCREENSHOTS){fs.mkdirSync(process.env.V36_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.V36_SCREENSHOTS,`cards-all-categories-${width}.png`),fullPage:true});}
  }
 }finally{await browser.close();}
});

test('V4.26.9 standalone promotion icons and real V157 modal stay visible for the correct actor',async(t)=>{
 const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const start=index.indexOf('const AUSTA_V157_PACKAGE_CATALOG = Object.freeze({');
 const apiStart=index.indexOf('window.AUSTA_PROMOTION_V157 = {',start);
 const end=index.indexOf('\n};',apiStart)+3;
 assert.ok(start>=0&&apiStart>start&&end>apiStart,'real V157 catalogue and UI source');
 const v157=index.slice(start,end);
 const standalone=html.slice(0,html.lastIndexOf('<script>')).concat('</body></html>').replace('<div id="austaFinalListingPage">','<div id="austaMainHeader">A-USTA</div><div id="austaFinalListingPage" class="austa-v426-fullpage">').replace('<div class="austa-final-seller">Elan sahibi</div>','<div class="austa-final-seller">Elan sahibi</div><button class="austa-final-message">Mesaj yaz</button>');
 const srv=http.createServer((req,res)=>{res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(standalone);});
 await new Promise(resolve=>srv.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  try{browser=await chromium.launch({executablePath:process.env.AUSTA_CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});}
  catch(error){t.skip('Chromium unavailable: '+error.message.split('\n')[0]);return;}
  const page=await browser.newPage({viewport:{width:1536,height:1000}});
  await page.goto('http://127.0.0.1:'+srv.address().port+'/?austa_detail=1&listing=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa&source=vehicle');
  await page.addStyleTag({content:css});
  await page.addScriptTag({content:v157});
  await page.evaluate(()=>{
   window.promotionActor='visitor';window.promotionCalls=[];window.checkoutWrites=0;
   window.AUSTA_SUPABASE.auth.getSession=async()=>({data:{session:window.promotionActor?{user:{id:window.promotionActor}}:null}});
   window.AUSTA_MY_LIFECYCLE={authorizePromotion:async item=>{if(window.promotionActor!=='owner')throw Error('not owner');return item;}};
   window.AUSTA_LISTING_DETAIL.promote=async(id,source,type)=>{window.promotionCalls.push(type);await window.AUSTA_PROMOTION_V157.open({id,owner_id:'owner',status:'active',category:'cars',__austa_source:source,__austa_title:'Mercedes-Benz E-Class'},type);};
   window.AUSTA_SUPABASE.rpc=async name=>{if(/promotion|payment|checkout/i.test(name))window.checkoutWrites++;return {data:null,error:null};};
   window.standaloneFixture=document.getElementById('austaFinalListingPage');window.standaloneFixture.remove();
  });
  await page.addScriptTag({content:js});
  await page.evaluate(()=>document.body.appendChild(window.standaloneFixture));
  await page.waitForSelector('body.austa-v426-document #austaFinalListingPage.austa-v426-fullpage.austa-v426-detail [data-v36-promotion]');
  // V4.34: promotion controls follow the real message button with no blank card below it.
  assert.equal(await page.locator('.austa-v4265-promotions').evaluate(node=>node.previousElementSibling?.matches('.austa-final-message')),true);
  assert.equal(await page.locator('.austa-v4265-promotion strong').first().evaluate(node=>getComputedStyle(node).flexDirection),'row');
  assert.equal(await page.locator('.austa-v4265-promotion small').first().evaluate(node=>getComputedStyle(node).color),'rgb(40, 118, 206)');
  for(const width of [1536,390]){
   await page.setViewportSize({width,height:1000});
   const image=page.locator('.austa-v147-main-image');
   assert.equal(await image.evaluate(node=>getComputedStyle(node).objectFit),'cover');
   const thumbs=page.locator('.austa-final-thumbs');
   await thumbs.evaluate(node=>{
    for(let i=0;i<30;i++){const button=document.createElement('button');button.className='austa-final-thumb'+(i===0?' active':'');button.dataset.galleryIndex=String(i);button.textContent=String(i+1);node.append(button);}
    const gallery=node.closest('.austa-final-gallery'),stage=gallery.querySelector('.austa-v147-main-stage');
    // Simulate the canonical media selection callback; the presentation must
    // keep the active thumbnail visible without horizontal scrolling.
    for(const dir of [-1,1]){
     const arrow=document.createElement('button');arrow.type='button';arrow.className='austa-v147-arrow '+(dir<0?'austa-v147-prev':'austa-v147-next');
     arrow.setAttribute(dir<0?'data-austa-media-prev':'data-austa-media-next','');arrow.textContent=dir<0?'‹':'›';arrow.dataset.fixtureArrow='';
     // The isolated fixture lacks index.html's canonical arrow positioning rules.
     Object.assign(arrow.style,{position:'absolute',top:'50%',[dir<0?'left':'right']:'10px',zIndex:'6'});
     arrow.onclick=()=>{const buttons=[...node.querySelectorAll('[data-gallery-index]')],index=buttons.findIndex(b=>b.classList.contains('active')),next=(index+dir+buttons.length)%buttons.length;buttons.forEach((b,i)=>b.classList.toggle('active',i===next));};
     stage.append(arrow);
    }
   });
   const checkStrip=async()=>{
    await page.waitForFunction(()=>{const strip=document.querySelector('.austa-final-thumbs'),buttons=[...strip.querySelectorAll('[data-gallery-index]')],visible=buttons.filter(b=>getComputedStyle(b).display!=='none');return visible.length>0&&visible.length<buttons.length&&visible.includes(buttons.find(b=>b.classList.contains('active')))&&strip.scrollWidth<=strip.clientWidth+1;});
    const state=await thumbs.evaluate(node=>{const visible=[...node.querySelectorAll('[data-gallery-index]')].filter(b=>getComputedStyle(b).display!=='none'),style=getComputedStyle(node);return {wrap:style.flexWrap,overflow:style.overflowX,oneRow:visible.every(b=>Math.abs(b.getBoundingClientRect().top-visible[0].getBoundingClientRect().top)<1)};});
    assert.deepEqual(state,{wrap:'nowrap',overflow:'hidden',oneRow:true});
   };
   await checkStrip();
   await page.locator('[data-austa-media-prev]').click();
   await checkStrip();
   assert.equal(await thumbs.locator('[data-gallery-index="29"]').evaluate(n=>getComputedStyle(n).display!=='none'),true,'previous arrow reveals the last photo in the same row');
   await page.locator('[data-austa-media-next]').click();
   await checkStrip();
   await image.click();
   const expanded=page.locator('.austa-v425-gallery-open .austa-final-main-media');
   await expanded.waitFor();
   const viewport=await page.locator('.austa-v425-gallery-open').evaluate(n=>{const r=n.getBoundingClientRect();return {direct:n.parentElement.id==='austaFinalListingPage',x:r.x,y:r.y,w:r.width,h:r.height,iw:innerWidth,ih:innerHeight};});
   assert(viewport.direct&&Math.abs(viewport.x)<2&&Math.abs(viewport.y)<2&&Math.abs(viewport.w-viewport.iw)<2&&Math.abs(viewport.h-viewport.ih)<2,'expanded gallery occupies the viewport, outside the centered listing column');
   const box=await expanded.boundingBox(),stage=await image.boundingBox();
   assert(box&&stage&&box.height>500&&Math.abs(stage.height-box.height)<4&&Math.abs(stage.width-box.width)<4,'enlarged media uses the available frame');
   assert.equal(await image.evaluate(node=>getComputedStyle(node).objectFit),'cover','enlarged photo fills the frame');
   await checkStrip();
   await page.locator('[data-austa-media-prev]').click();
   await checkStrip();
   await page.getByRole('button',{name:'Tam şəkli göstər'}).click();
   assert.equal(await image.evaluate(node=>getComputedStyle(node).objectFit),'contain','full uncropped photo remains available');
   await page.locator('.austa-v425-gallery-close:visible').click();
   assert.equal(await page.locator('.austa-final-main .austa-final-gallery').count(),1,'the original gallery returns to the listing column');
   await checkStrip();
   await thumbs.evaluate(node=>node.replaceChildren());
   await page.locator('[data-fixture-arrow]').evaluateAll(nodes=>nodes.forEach(n=>n.remove()));
   const tile=page.locator('[data-v36-promotion="vip"]');
   await tile.hover();
   // Background and border transition independently: wait for both exact final colors.
   await page.waitForFunction(()=>{const c=getComputedStyle(document.querySelector('[data-v36-promotion="vip"]'));return c.backgroundColor==='rgb(237, 245, 255)'&&c.borderColor==='rgb(40, 118, 206)'&&c.borderRadius==='0px';});
   assert.deepEqual(await tile.evaluate(node=>{const c=getComputedStyle(node);return [c.borderColor,c.borderRadius]}),['rgb(40, 118, 206)','0px']);
  }
  await page.setViewportSize({width:1536,height:1000});
  const baselineWrites=await page.evaluate(()=>window.checkoutWrites);
  for(const actor of [null,'visitor','owner']){
   await page.evaluate(actor=>{window.promotionActor=actor;},actor);
   for(const type of ['boost','vip','premium']){
    const tile=page.locator('[data-v36-promotion="'+type+'"]');
    const icon=tile.locator('.austa-v4263-icon');
    assert.equal(await icon.isVisible(),true,type+' icon is actually visible in standalone CSS');
    const size=await icon.boundingBox();assert.ok(size.width>=16&&size.height>=16);
    await tile.locator('small').hover();
    await page.waitForFunction(type=>getComputedStyle(document.querySelector('[data-v36-promotion="'+type+'"] small')).color==='rgb(40, 118, 206)',type);
    await tile.locator('small').click();
    if(actor==='owner'){
     const overlay=page.locator('#austaV157Overlay');
     await overlay.waitFor({state:'visible'});
     assert.equal(await overlay.locator('#austaV157Checkout').isVisible(),true);
     assert.equal(await overlay.locator('#austaV157Modal').isVisible(),true);
     assert.equal(await overlay.locator('[data-v157-package="'+type+'"].active').count(),1);
     const count=await page.evaluate(type=>AUSTA_PROMOTION_V157.catalog[type].plans.length,type);
     assert.equal(await overlay.locator('[data-v157-plan]').count(),count);
     await overlay.locator('#austaV157Close').click();
     await overlay.waitFor({state:'detached'});
    }else{
     const preview=page.locator('dialog.austa-v4265-tariffs[open]');
     await preview.waitFor({state:'visible'});
     const count=await page.evaluate(type=>AUSTA_PROMOTION_V157.catalog[type].plans.length,type);
     assert.equal(await preview.locator('li').count(),count);
     assert.equal(await page.locator('#austaV157Overlay').count(),0);
     await preview.getByRole('button',{name:'Bağla'}).click();
     await preview.waitFor({state:'detached'});
    }
   }
  }
  assert.deepEqual(await page.evaluate(()=>window.promotionCalls),['boost','vip','premium']);
  assert.equal(await page.evaluate(()=>window.checkoutWrites),baselineWrites,'opening previews and checkout never starts payment');
  await page.close();
 }finally{if(browser)await browser.close();await new Promise(resolve=>srv.close(resolve));}
});
