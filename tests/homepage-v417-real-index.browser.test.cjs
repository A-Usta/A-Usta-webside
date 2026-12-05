'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const os=require('node:os');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const widths=[1920,1536,1366,1024,768,412,390,360,320];
function contentType(file){return file.endsWith('.html')?'text/html':file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.webp')?'image/webp':file.endsWith('.jpg')?'image/jpeg':file.endsWith('.png')?'image/png':'application/octet-stream';}

test('V4.17 actual index: six service cards, badges, brand directory and price focus at nine widths',async t=>{
 const server=http.createServer((req,res)=>{const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);const file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end('not found');return;}res.writeHead(200,{'content-type':contentType(file),'cache-control':'no-store'});fs.createReadStream(file).pipe(res);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 await page.addInitScript(()=>{window.__v417ClickProbe=[];window.addEventListener('click',event=>{const card=event.target?.closest?.('#austaTopUrgentV24 > *');if(card)window.__v417ClickProbe.push(card.id||card.dataset.v22TopTitle||card.dataset.austaChargingOpen||card.className);},true);});
 const v417Errors=[];page.on('pageerror',error=>{if(/assetBase|v417|arrangeHomeCards|useStoreArtwork|removeBrandSearch/i.test(error.message))v417Errors.push(error.message);});
 await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
 await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction(()=>document.querySelector('#austaTopUrgentV24')?.dataset.v417Arranged==='1',undefined,{timeout:30000});
 await page.waitForFunction(()=>document.querySelectorAll('#austaMobilePromotion .v34-store img').length===2,undefined,{timeout:15000});
 await page.waitForFunction(()=>document.querySelectorAll('#austaV169DBrandCatalog .austa-v169d-brand').length===213,undefined,{timeout:15000});
 const cards=page.locator('#austaTopUrgentV24').locator(':scope > *');
 assert.equal(await cards.count(),6,'homepage has exactly six top service cards');
 assert.equal(await page.locator('#austaTopUrgentV24 .austa-carcarekiosk-link').count(),1,'CarCareKiosk link is moved once into the top grid');
 assert.equal(await page.locator('.austa-carcarekiosk-link-wrap').count(),0,'old standalone wrapper is removed');
 assert.equal(await page.locator('#austaV169DBrandCatalog .v34-brand-search').count(),0,'brand search is removed');
 assert.equal(await page.locator('#austaV169DBrandCatalog .austa-v169d-brand').count(),213,'all existing brand links remain');
 assert.equal(await page.locator('#austaV169DBrandCatalog .austa-v169d-brand[hidden]').count(),0,'no brands remain filtered out');
 assert.deepEqual(await page.locator('#austaMobilePromotion .v34-store img').evaluateAll(images=>images.map(image=>image.alt)),['App Store','Google Play']);
 assert.equal(await page.locator('#austaMobilePromotion .v341-store-state').count(),0,'no text caption is rendered under store badges');
 for(const image of await page.locator('#austaMobilePromotion .v34-store img').all())assert(await image.evaluate(node=>node.complete&&node.naturalWidth>0),'supplied store artwork loads');
 const carcare=page.locator('#austaTopUrgentV24 .austa-carcarekiosk-link');
 assert.equal(await carcare.getAttribute('href'),'https://www.carcarekiosk.com/');assert.equal(await carcare.getAttribute('target'),'_blank');
 const focus=await page.locator('#austaHomeSearch [name=price_min]').evaluate(node=>{node.focus();const style=getComputedStyle(node);return {background:style.backgroundColor,outline:style.outlineColor,outlineStyle:style.outlineStyle};});
 assert.equal(focus.background,'rgb(255, 255, 255)');assert.equal(focus.outlineStyle,'solid');assert.notEqual(focus.outline,'rgba(255, 0, 0, 0.2)');
 const bg=await page.locator('#austaTopUrgentV24 > .austa-carcarekiosk-link').evaluate(node=>getComputedStyle(node,'::before').backgroundImage);assert.match(bg,/v417-diagnostics\.webp/);
 for(const width of widths){await page.setViewportSize({width,height:1000});await page.waitForTimeout(100);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow at '+width+'px');assert.equal(await cards.count(),6,'six service cards remain at '+width+'px');const dir=process.env.AUSTA_V417_SCREENSHOTS||path.join(os.tmpdir(),'austa-v417-homepage');fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:path.join(dir,'homepage-'+width+'.png'),fullPage:true,animations:'disabled'});}
 for(const id of ['v34MechanicEntry','austaMapEntry']){const node=page.locator('#'+id);assert.equal(await node.count(),1,id+' remains mounted');}
 const clickTargets=await page.evaluate(()=>{const grid=document.getElementById('austaTopUrgentV24');for(const node of [...grid.children])node.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window}));return window.__v417ClickProbe;});assert.equal(clickTargets.length,6,'all six retained service cards receive real DOM click events before delegated handlers');
 assert.deepEqual(v417Errors,[],'V4.17 homepage presentation has no uncaught JavaScript errors');
});
