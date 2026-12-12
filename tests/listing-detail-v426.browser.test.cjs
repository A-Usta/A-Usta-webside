'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const css=fs.readFileSync(path.join(root,'assets/marketplace/listing-detail-v36.css'),'utf8');
const js=fs.readFileSync(path.join(root,'assets/marketplace/listing-detail-v36.js'),'utf8');
const cards=fs.readFileSync(path.join(root,'assets/marketplace/listing-cards.js'),'utf8');
const screenshots=process.env.V36_SCREENSHOTS||process.env.RUNNER_TEMP||path.join(root,'..','artifacts');
const description='Bu avtomobilin təsviri yalnız test fixture məlumatıdır. '.repeat(12);
const html = `<!doctype html><html lang="az"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
*{box-sizing:border-box}html,body{margin:0;min-height:100%;font:14px Arial,sans-serif;color:#374151}body{overflow-x:hidden;background:#fff}
#austaFinalListingPage{position:fixed;inset:0;z-index:9999;overflow:auto;background:#fff}.austa-final-page{min-height:100vh;background:#fff}
.austa-final-top{position:sticky;top:0;z-index:50;background:#fff}.site-header{width:100%;height:80px;background:#071727;color:#fff;display:flex;align-items:center;padding:16px}.site-header nav{display:flex;gap:16px}
.v351-ad-host{height:92px;display:flex;align-items:center;justify-content:center;background:#f3f4f6;color:#374151}
.austa-final-wrap{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:28px;width:calc(100% - 48px);max-width:1240px;margin:auto;padding:18px 0 48px}.austa-final-main,.austa-final-sidebar{min-width:0}
.austa-final-title{min-width:0;overflow-wrap:anywhere}.austa-v36-heading-row{display:flex;align-items:center;gap:12px}.austa-v36-title-actions{display:flex;gap:10px}
.austa-v38-title-facts{display:flex;gap:8px;color:#6b7280}.austa-final-gallery{margin-top:10px}.austa-v147-main-stage{position:relative;height:420px;overflow:hidden}
.austa-v147-main-image{position:relative;z-index:1;width:100%;height:100%;object-fit:contain}.austa-v147-main-video{position:relative;z-index:1;width:100%;height:100%;object-fit:contain}
.austa-final-thumbs{display:flex;gap:8px;overflow-x:auto;padding:10px 0}.austa-final-thumb{flex:0 0 74px;width:74px;height:52px}
.austa-v36-metadata{display:flex;gap:8px;color:#8a929b}.austa-v36-spec-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:26px}
.austa-v36-spec{display:grid;grid-template-columns:minmax(100px,.9fr) minmax(0,1.1fr);gap:10px}.austa-v36-spec dt{color:#929aa3}.austa-v36-spec dd{margin:0;color:#4b5563}
.austa-final-side-sticky{position:sticky;top:120px;display:grid;gap:12px}.austa-final-side-card{padding:12px}.austa-final-price{font-size:22px;font-weight:700}
.austa-final-phone,.austa-final-message{width:100%;min-height:46px}.austa-final-description-text{white-space:pre-wrap}
@media(max-width:900px){.austa-final-wrap{grid-template-columns:1fr}.austa-final-side-sticky{position:static}}
@media(max-width:640px){.austa-final-title{font-size:17px}.austa-v147-main-stage{height:280px}.austa-v36-spec-row{grid-template-columns:1fr}}
</style></head><body>
<header id="austaMainHeader" class="site-header"><strong>A-USTA</strong><nav aria-label="Əsas naviqasiya"><span>Kateqoriyalar</span><span>Elanlar</span><span>Hesab</span></nav></header>
<div id="austaFinalListingPage" class="austa-v168a-detail"><div class="austa-final-page"><header class="austa-final-top"><button type="button" class="austa-final-back">Geri</button></header>
<div class="austa-final-wrap"><main class="austa-final-main"><div class="austa-final-category">Avtomobillər</div>
<div class="austa-v36-heading-row"><h1 class="austa-final-title">Mercedes B 200, 2.0 L</h1><div class="austa-v36-title-actions"><button type="button" class="austa-v36-favorite">♡ Seçilmişlərdə saxla</button><button type="button">Şikayət et</button></div></div>
<div class="austa-v38-title-facts"><span>2.0 L</span><span>2006</span><span>247 000 km</span></div>
<section class="austa-final-gallery"><div class="austa-final-main-media" data-austa-final-main-media><div class="austa-v147-main-stage"><img class="austa-v147-main-image" alt="TEST avtomobil şəkli" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='500'%3E%3Crect width='800' height='500' fill='%233b5368'/%3E%3C/svg%3E"></div></div><div class="austa-final-thumbs"><button class="austa-final-thumb" type="button">1</button><button class="austa-final-thumb" type="button">2</button><button class="austa-final-thumb" type="button">3</button></div></section>
<div class="austa-v36-metadata"><span>№ 10001</span><span>Baxışların sayı: 27</span><span>Yeniləndi: 12.12.2026</span></div>
<section class="austa-final-info-section"><div class="austa-v36-spec-table"><div class="austa-v36-spec-row"><dl class="austa-v36-spec"><dt>Şəhər</dt><dd>Bakı</dd></dl><dl class="austa-v36-spec"><dt>Sürətlər qutusu</dt><dd>Avtomat</dd></dl></div><div class="austa-v36-spec-row"><dl class="austa-v36-spec"><dt>Marka</dt><dd>Mercedes-Benz</dd></dl><dl class="austa-v36-spec"><dt>Ötürücü</dt><dd>Ön</dd></dl></div></div></section>
<section class="austa-final-description"><div class="austa-final-description-text">LONG_DESCRIPTION</div></section>
<section class="austa-final-info-section austa-v36-equipment"><ul><li>ABS</li><li>Kondisioner</li><li>Lyuk</li></ul></section><section class="austa-final-similar"><h2>Bənzər elanlar</h2></section></main>
<aside class="austa-final-sidebar"><div class="austa-final-side-sticky"><section class="austa-final-side-card"><div class="austa-final-price">10 300 ₼</div><div class="austa-final-seller">Test satıcı</div><div class="austa-v36-seller-place">Bakı</div><button class="austa-final-phone" type="button" data-austa-phone data-phone="+994501234567">Nömrəni göstər</button><button class="austa-final-message" type="button">Mesaj yaz</button></section>
<section class="austa-v36-promotion-card"><button type="button">↑ İrəli çək</button><button type="button">VIP</button><button type="button">Premium</button></section></div></aside></div></div></div></body></html>`.replace('LONG_DESCRIPTION',description);

let server;

test('V4.26 Chromium detail shell, sticky layout, gallery backdrop and teardown pass at 10 WEB widths',async()=>{
 const browser=await chromium.launch({executablePath:process.env.AUSTA_CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const page=await browser.newPage({viewport:{width:1366,height:900}});
  server=http.createServer((_req,res)=>res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(html));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  await page.goto('http://127.0.0.1:'+server.address().port+'/?listing=10001&source=vehicle',{waitUntil:'domcontentloaded'});
  await page.evaluate(() => {
    window.__breadcrumbCalls = [];
    window.AUSTA_LISTING_DETAIL = {
      lookup: async () => ({listing:{brand:'Mercedes-Benz',model:'B 200',listing_type:'sale',category:'cars'}}),
      close: () => { window.__breadcrumbCalls.push('close'); }
    };
    window.AUSTA_V151_MARKETPLACE = { openCategory: (type, filters) => window.__breadcrumbCalls.push({type,filters}) };
  });
  await page.addStyleTag({content:css});
  await page.addScriptTag({content:js});
  assert.equal(await page.locator('#austaFinalListingPage').evaluate(node=>node.classList.contains('austa-v426-detail')),false,'detail shell remains inactive without austa_detail=1');
  await page.evaluate(()=>{
    const url=new URL(window.location.href);
    url.searchParams.set('austa_detail','1');
    history.replaceState(null,'',url.toString());
    const trigger=document.createElement('i');
    document.body.append(trigger);
    trigger.remove();
  });
  await page.waitForFunction(()=>document.querySelector('#austaFinalListingPage')?.classList.contains('austa-v426-detail'));
  assert.equal(await page.locator('#austaMainHeader').locator('xpath=..').getAttribute('class'),'austa-final-top');
  assert.equal(await page.locator('.austa-final-top .austa-final-back').count(),0,'standalone detail omits duplicate back control');
  await page.waitForSelector('.austa-v426-breadcrumb a');
  assert.deepEqual(await page.locator('.austa-v426-breadcrumb a').allTextContents(),['Mercedes-Benz','B 200']);
  await page.locator('.austa-v426-breadcrumb a').nth(1).click();
  assert.deepEqual(await page.evaluate(()=>window.__breadcrumbCalls),['close',{type:'cars',filters:{brand:'Mercedes-Benz',model:'B 200'}}]);
  // The real header-ad runtime may mount its element after the detail shell is already active.
  assert.equal(await page.locator('#austaV351TopAd').count(),0,'TOP ad is genuinely absent before its late mount');
  await page.locator('.austa-final-top').evaluate(top=>{
    const ad=document.createElement('div');ad.id='austaV351TopAd';ad.className='v351-ad-host';ad.textContent='TEST reklam yerləşimi';
    top.insertBefore(ad,document.getElementById('austaMainHeader'));
  });
  await page.waitForFunction(()=>{
    const header=document.querySelector('#austaMainHeader');
    const ad=document.querySelector('#austaV351TopAd');
    const wrap=document.querySelector('.austa-final-wrap');
    return header?.parentElement?.classList.contains('austa-final-top') &&
      ad?.parentElement?.classList.contains('austa-final-page') &&
      Boolean(ad.compareDocumentPosition(header)&Node.DOCUMENT_POSITION_FOLLOWING) &&
      Boolean(header.compareDocumentPosition(wrap)&Node.DOCUMENT_POSITION_FOLLOWING);
  });
  assert.equal(await page.locator('#austaV351TopAd').locator('xpath=..').getAttribute('class'),'austa-final-page');
  assert.deepEqual(await page.locator('#austaV351TopAd').evaluate(ad=>({
    adBeforeHeader:ad.nextElementSibling?.classList.contains('austa-final-top'),
    headerBeforeListing:ad.nextElementSibling?.nextElementSibling?.classList.contains('austa-final-wrap')
  })),{adBeforeHeader:true,headerBeforeListing:true},'TOP ad must precede the header and listing details');
  assert.match(await page.locator('.austa-final-title').innerText(),/2006 il/);
  assert.match(await page.locator('.austa-final-title').innerText(),/247 000 km/);
  assert.equal(await page.locator('.austa-v426-backdrop').count(),1);
  assert.equal(await page.locator('.austa-v426-clamp').count(),1);
  assert.equal(await page.locator('.austa-v426-more').innerText(),'Davamını oxu');
  await page.locator('.austa-v426-more').click();
  assert.equal(await page.locator('.austa-v426-clamp').evaluate(n=>n.classList.contains('expanded')),true);
  assert.equal(await page.locator('.austa-v426-more').getAttribute('aria-expanded'),'true');
  await page.locator('.austa-v426-more').click();
  assert.equal(await page.locator('.austa-v426-clamp').evaluate(n=>n.classList.contains('expanded')),false);

  // The presentation-only fixture does not load the separate router: mark
  // its synthetic page as standalone for this exact phone regression.
  await page.locator('#austaFinalListingPage').evaluate(node=>node.classList.add('austa-v426-fullpage'));
  await page.evaluate(()=>{window.__legacyPhoneAlert=false;document.addEventListener("click",event=>{if(event.target.closest("[data-phone]")){window.__legacyPhoneAlert=true;alert("Legacy phone alert");}},true);});
  await page.locator("[data-austa-phone]").click();
  assert.equal(await page.locator("[data-v426-call-link]").count(),1,"phone reveals inline with no separate popup");
  assert.match(await page.locator("[data-v426-call-link]").getAttribute("href"),/^tel:\+994/);
  assert.equal(await page.evaluate(()=>window.__legacyPhoneAlert),false,"old document phone alert is intercepted");
  await page.locator('#austaFinalListingPage').evaluate(node=>node.classList.remove('austa-v426-fullpage'));

  for(const width of [1920,1536,1366,1280,1024,768,412,390,360,320]){
   await page.setViewportSize({width,height:900});
   const m=await page.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,columns:getComputedStyle(document.querySelector('.austa-final-wrap')).gridTemplateColumns,sidebar:getComputedStyle(document.querySelector('.austa-final-side-sticky')).position,title:getComputedStyle(document.querySelector('.austa-v36-heading-row')).position,stage:document.querySelector('.austa-v147-main-stage').getBoundingClientRect().width}));
   assert(m.scrollWidth<=width,'horizontal overflow at '+width+'px');
   assert.equal(m.sidebar,width<=900?'static':'sticky','seller panel at '+width+'px');
   assert.equal(m.title,'sticky','listing title at '+width+'px');
   assert(m.stage<=width,'gallery overflow at '+width+'px');
   assert.equal(m.columns.split(' ').length,width>900?2:1,'columns at '+width+'px');
   if(process.env.V36_SCREENSHOTS){fs.mkdirSync(process.env.V36_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.V36_SCREENSHOTS,'v426-detail-'+width+'.png'),fullPage:true});}
  }

  // Simulate BFCache pagehide/pageshow and verify that the shared shell is reattached.
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  await page.waitForFunction(()=>document.querySelector('#austaMainHeader')?.parentElement===document.body);
  assert.equal(await page.locator('#austaFinalListingPage').evaluate(el=>el.classList.contains('austa-v426-detail')),false);
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  await page.waitForFunction(()=>document.querySelector('#austaMainHeader')?.parentElement?.classList.contains('austa-final-top'));
  assert.equal(await page.locator('#austaFinalListingPage').evaluate(el=>el.classList.contains('austa-v426-detail')),true);

  await page.evaluate(()=>document.querySelector('#austaFinalListingPage').remove());
  await page.waitForFunction(()=>{const h=document.querySelector('#austaMainHeader'),a=document.querySelector('#austaV351TopAd');return h?.parentElement===document.body&&a?.parentElement===document.body&&a.nextElementSibling===h;});
 }finally{await browser.close();if(typeof server!=='undefined')await new Promise(resolve=>server.close(resolve));}
});


test('real listing card opens a new tab with exact listing ID, source and standalone flag',async()=>{
 const cardServer=http.createServer((_req,res)=>{
  res.writeHead(200,{'content-type':'text/html; charset=utf-8'});
  res.end('<!doctype html><html lang="az"><meta charset="utf-8"><title>A-USTA test listing</title><body>TEST detail destination</body></html>');
 });
 await new Promise(resolve=>cardServer.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.AUSTA_CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const origin='http://127.0.0.1:'+cardServer.address().port;
  await page.goto(origin+'/?home=1');
  await page.evaluate(()=>{
   window.AUSTA_MARKETPLACE_CARD_DATA={source:type=>type==='cars'||type==='rent'?'vehicle':'marketplace',heart:()=>''};
   window.AUSTA_LISTING_DETAIL={url:(id,source)=>{
    const url=new URL(location.href);url.searchParams.set('listing',id);url.searchParams.set('source',source);url.hash='';return url.href;
   }};
   window.AUSTA_VEHICLE_VIN={valid:()=>false};
  });
  await page.addScriptTag({content:cards});
  const id='v426-card-open-10001';
  await page.evaluate(listing=>{
   document.body.insertAdjacentHTML('beforeend',window.AUSTA_LISTING_CARDS.render('cars',{
    id:listing,listing_type:'sale',brand:'Mercedes-Benz',model:'B 200',year:2006,price:10300,region:'Bakı'
   }));
  },id);
  const link=page.locator('a[data-v425-detail-link]');
  assert.equal(await link.getAttribute('target'),'_blank');
  assert.equal(await link.getAttribute('rel'),'noopener');
  const href=new URL(await link.getAttribute('href'));
  assert.equal(href.searchParams.get('listing'),id);
  assert.equal(href.searchParams.get('source'),'vehicle');
  assert.equal(href.searchParams.get('austa_detail'),'1');
  const [popup]=await Promise.all([page.waitForEvent('popup'),link.click()]);
  // The shared card controller initially opens about:blank, then transfers the
  // TEST-only credential and navigates with location.replace. Waiting solely
  // for domcontentloaded observes the initial about:blank page too early.
  await popup.waitForURL(url=>url.searchParams.get('listing')===id&&
    url.searchParams.get('source')==='vehicle'&&
    url.searchParams.get('austa_detail')==='1',{waitUntil:'domcontentloaded'});
  let opened=new URL(popup.url());
  assert.equal(opened.searchParams.get('listing'),id);
  assert.equal(opened.searchParams.get('source'),'vehicle');
  assert.equal(opened.searchParams.get('austa_detail'),'1');
  assert.equal(await popup.evaluate(()=>window.opener===null),true,'new detail tab must not retain a window.opener reference');
  await popup.reload({waitUntil:'domcontentloaded'});
  opened=new URL(popup.url());
  assert.equal(opened.searchParams.get('listing'),id,'listing ID survives refresh');
  assert.equal(opened.searchParams.get('source'),'vehicle','listing source survives refresh');
  assert.equal(opened.searchParams.get('austa_detail'),'1','standalone flag survives refresh');
  await popup.close();
 }finally{
  if(browser)await browser.close();
  await new Promise(resolve=>cardServer.close(resolve));
 }
});
