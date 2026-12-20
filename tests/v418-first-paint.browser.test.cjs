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
const artifactDir=process.env.AUSTA_V418_ARTIFACT_DIR||path.join(os.tmpdir(),'austa-v418-first-paint');
function contentType(file){return file.endsWith('.html')?'text/html':file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.webp')?'image/webp':file.endsWith('.jpg')?'image/jpeg':file.endsWith('.png')?'image/png':'application/octet-stream';}
async function markFrame(page,name){
 const file=path.join(artifactDir,name);let lastError;
 for(let attempt=0;attempt<6;attempt++){
  try{await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.screenshot({path:file,fullPage:false,animations:'disabled',timeout:15000});return;}
  catch(error){lastError=error;await new Promise(resolve=>setTimeout(resolve,100));}
 }
 throw lastError;
}

test('V4.18 first paint, legacy-free listing picker, brand directory and nine responsive widths',async t=>{
 fs.mkdirSync(artifactDir,{recursive:true});
 const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://127.0.0.1');const pathname=decodeURIComponent(url.pathname);const file=path.resolve(root,pathname==='/'?'index.html':pathname.slice(1));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end('not found');return;}res.writeHead(200,{'content-type':contentType(file),'cache-control':'public,max-age=3600'});fs.createReadStream(file).pipe(res);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width:1920,height:1080},serviceWorkers:'block',deviceScaleFactor:1});t.after(()=>context.close());
 const page=await context.newPage();
 const pageErrors=[];page.on('pageerror',error=>pageErrors.push(error.stack||error.message));
 await page.addInitScript(()=>{
  window.__v418Frames=[];window.__v418Shifts=[];window.__v418Paint=[];window.__v418ModalFirstFrame=null;
  try{new PerformanceObserver(list=>{for(const entry of list.getEntries())window.__v418Shifts.push({value:entry.value,hadRecentInput:entry.hadRecentInput,startTime:entry.startTime});}).observe({type:'layout-shift',buffered:true});}catch{}
  try{new PerformanceObserver(list=>{for(const entry of list.getEntries())window.__v418Paint.push({name:entry.name,startTime:entry.startTime});}).observe({type:'paint',buffered:true});}catch{}
  const snap=()=>{if(document.body&&window.__v418Frames.length<1200){const body=getComputedStyle(document.body),home=document.getElementById('home'),header=document.getElementById('austaMainHeader'),homeBox=home?.getBoundingClientRect(),headerBox=header?.getBoundingClientRect();window.__v418Frames.push({time:performance.now(),readyState:document.readyState,theme:document.documentElement.dataset.v35Home||'',bodyBackground:body.backgroundColor,bodyColor:body.color,search:!!document.getElementById('austaHomeSearch'),promotion:!!document.getElementById('austaMobilePromotion'),headerAd:!!document.getElementById('austaV351TopAd'),brandCount:document.querySelectorAll('#austaV169DBrandCatalog .austa-v169d-brand').length,homeTop:homeBox?.top??null,headerHeight:headerBox?.height??null,layoutWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth});}if(window.__v418Frames.length<1200)requestAnimationFrame(snap);};requestAnimationFrame(snap);
  window.addEventListener('click',event=>{if(event.target?.closest?.('#austaHeaderAddListing,#austaHomeAddListing'))requestAnimationFrame(()=>{const overlay=document.getElementById('austaV153COverlay');window.__v418ModalFirstFrame=overlay?{visible:!!overlay.getClientRects().length,legacy:!!document.getElementById('austaV53ListingOverlay'),count:document.querySelectorAll('#austaV153COverlay').length,view:overlay.dataset.v354View||'',categories:overlay.querySelectorAll('.v354-category').length,background:getComputedStyle(overlay).backgroundColor}:null;});},true);
 });
 const routeAssets=route=>{const url=route.request().url();if(url.includes('cdn.jsdelivr.net/npm/@supabase/supabase-js@2'))return route.fulfill({status:200,contentType:'application/javascript',body:"window.supabase={createClient(){return {auth:{getUser:async()=>({data:{user:null},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from(){return {select(){return this},eq(){return this},in(){return this},order(){return this},range:async()=>({data:[],error:null}),maybeSingle:async()=>({data:null,error:null})}},rpc:async()=>({data:[],error:null})}}}"});return url.startsWith(origin+'/')?route.continue():route.abort();};await page.route('**/*',routeAssets);

 const tracePath=path.join(artifactDir,'v418-first-paint-trace.zip');let traceStarted=false,traceStopped=false;await context.tracing.start({screenshots:true,snapshots:true,sources:true});traceStarted=true;t.after(async()=>{if(traceStarted&&!traceStopped)await context.tracing.stop({path:tracePath}).catch(()=>{});});
 await page.goto(origin+'/?v418=cold-direct',{waitUntil:'commit',timeout:90000});
 await markFrame(page,'00-response-commit.png');
 await page.waitForFunction(()=>{const link=[...document.querySelectorAll('link[rel=stylesheet]')].find(item=>item.href.includes('/assets/homepage/v48-homepage.css'));return !!link?.sheet;},{},{timeout:30000});
 await markFrame(page,'01-critical-css-ready.png');
 await page.waitForLoadState('domcontentloaded',{timeout:90000});await markFrame(page,'02-domcontentloaded.png');
 await page.waitForLoadState('load',{timeout:90000});
 await page.waitForFunction(()=>document.querySelectorAll('#austaV169DBrandCatalog .austa-v169d-brand').length===213&&document.documentElement.dataset.v35Home==='true',{},{timeout:30000});
 await page.waitForTimeout(250);await markFrame(page,'03-first-complete-frame.png');
 const firstPaint=await page.evaluate(()=>({frames:window.__v418Frames,paint:window.__v418Paint,shifts:window.__v418Shifts,hasServiceWorker:!!navigator.serviceWorker?.controller,theme:document.documentElement.dataset.v35Home,css:[...document.querySelectorAll('link[rel=stylesheet]')].some(link=>link.href.includes('/assets/homepage/v48-homepage.css')&&!!link.sheet),search:!!document.getElementById('austaHomeSearch'),promotion:!!document.getElementById('austaMobilePromotion'),headerAd:!!document.getElementById('austaV351TopAd')}));
 assert.equal(firstPaint.theme,'true','home design state is present before first paint');assert(firstPaint.css,'V4.8 critical CSS is loaded from the initial head stylesheet list');assert(firstPaint.search&&firstPaint.promotion&&firstPaint.headerAd,'first complete frame contains the composed homepage');assert.equal(firstPaint.hasServiceWorker,false,'no service worker controls the first-load result');
 const fcp=firstPaint.paint.find(entry=>entry.name==='first-contentful-paint');assert(fcp,'Chromium reports a first contentful paint');const firstVisible=firstPaint.frames.find(frame=>frame.time>=fcp.startTime);assert(firstVisible,'filmstrip contains the first visible frame');assert.equal(firstVisible.theme,'true','first visible frame uses the final homepage mode');assert.equal(firstVisible.bodyBackground,'rgb(255, 255, 255)','first visible frame uses the approved white surface');assert(firstVisible.search&&firstVisible.promotion&&firstVisible.headerAd,'first visible frame has no legacy homepage composition');assert.equal(firstVisible.layoutWidth,firstVisible.viewportWidth,'first visible frame has no horizontal overflow');

 const directory=page.locator('#austaV169DBrandCatalog');assert.equal(await directory.locator('h2').count(),0,'brand section contains no legacy title');assert.equal(await directory.locator('.v341-directory-caption').count(),0,'brand section contains no legacy caption');assert.equal(await directory.locator('.austa-v169d-brand').count(),213,'all 213 brand entries remain');assert.equal(await directory.locator('.v341-directory-head:visible').count(),0,'empty search heading wrapper leaves no gap');
 for(const width of widths){await page.setViewportSize({width,height:1000});await page.waitForTimeout(60);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow at '+width+'px');assert.equal(await directory.locator('.austa-v169d-brand').count(),213,'213 brands remain at '+width+'px');await page.screenshot({path:path.join(artifactDir,'homepage-'+width+'.png'),fullPage:true,animations:'disabled'});
  await page.locator('#austaMobilePromotion .v34-store.v417-store-artwork img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
  const badgeData=await page.locator('#austaMobilePromotion .v34-store.v417-store-artwork').evaluateAll(badges=>badges.map(badge=>{const img=badge.querySelector('img'),box=img.getBoundingClientRect(),scale=new DOMMatrixReadOnly(getComputedStyle(img).transform).a||1,fit=Math.min(img.offsetWidth/img.naturalWidth,img.offsetHeight/img.naturalHeight),visibleRatio=1;return {name:img.alt,visibleHeight:img.naturalHeight*fit*scale*visibleRatio,top:badge.getBoundingClientRect().top,height:badge.getBoundingClientRect().height,left:badge.getBoundingClientRect().left,right:badge.getBoundingClientRect().right,loaded:img.complete&&img.naturalWidth>0};}));
  assert.equal(badgeData.length,2,'both original store artworks remain at '+width+'px');assert(badgeData.every(badge=>badge.loaded),'both store images load at '+width+'px');assert(Math.abs(badgeData[0].visibleHeight-badgeData[1].visibleHeight)<=1,'visible App Store and Google Play heights match at '+width+'px: '+JSON.stringify(badgeData));assert(Math.abs((badgeData[0].top+badgeData[0].height/2)-(badgeData[1].top+badgeData[1].height/2))<=1,'store badges align on the same level at '+width+'px');assert(badgeData[1].left>=badgeData[0].right-1,'store badges remain side by side without overlap at '+width+'px');
  await page.locator('#austaMobilePromotion').screenshot({path:path.join(artifactDir,'store-badges-'+width+'.png'),animations:'disabled'});}
 const brandNames=await directory.locator('.austa-v169d-brand span').allTextContents();assert.equal(brandNames.length,213);const expectedBrandNames=await page.evaluate(()=>[...window.AUSTA_VEHICLE_CATALOG.brands].sort((a,b)=>a.localeCompare(b,'az')));assert.deepEqual(brandNames,expectedBrandNames,'brand order matches the existing Azerbaijani catalog ordering');

 // Warm cache, direct URL and Ctrl+F5-equivalent cache bypass.
 await page.setViewportSize({width:1366,height:900});await page.reload({waitUntil:'load'});await markFrame(page,'04-warm-cache-reload.png');
 const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});await page.reload({waitUntil:'load'});await markFrame(page,'05-hard-reload-cache-bypass.png');await cdp.send('Network.setCacheDisabled',{cacheDisabled:false});
 await page.goto(origin+'/index.html?v418=direct-url',{waitUntil:'load'});await markFrame(page,'06-direct-url.png');

 // Slow 3G plus 4x CPU throttle checks the render-blocking critical path.
 await page.setViewportSize({width:1366,height:900});await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:400,downloadThroughput:500*1024/8,uploadThroughput:500*1024/8,connectionType:'cellular3g'});await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await page.goto(origin+'/?v418=slow3g',{waitUntil:'commit',timeout:90000});await markFrame(page,'07-slow3g-response.png');await page.waitForLoadState('load',{timeout:120000});await page.waitForFunction(()=>document.documentElement.dataset.v35Home==='true'&&!!document.getElementById('austaMobilePromotion')&&document.getElementById('austaV169DBrandCatalog')?.querySelectorAll('.austa-v169d-brand').length===213,undefined,{timeout:60000});await page.waitForTimeout(250);await markFrame(page,'08-slow3g-first-complete-frame.png');
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1,connectionType:'none'});

 // Authenticated local stub isolates the presentation test from any backend.
 await page.evaluate(()=>{window.AUSTA_SUPABASE={auth:{getUser:async()=>({data:{user:{id:'v418-local-user'}},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}};});
 await page.locator('#austaHeaderAddListing').click();await page.waitForFunction(()=>document.querySelector('#austaV153COverlay')?.dataset.v354View==='categories'&&document.querySelectorAll('#austaV153COverlay .v354-category').length===17,undefined,{timeout:15000});
 const modal=page.locator('#austaV153COverlay');assert.equal(await modal.count(),1,'exactly one listing modal opens');assert.equal(await page.locator('#austaV53ListingOverlay').count(),0,'legacy listing overlay never opens');assert.equal(await page.locator('.austa-v39-listing-overlay,.austa-v153-legacy-overlay').count(),0,'no duplicate legacy modal exists');assert.equal(await modal.locator('.v354-category').count(),17,'the initial frame directly shows all 17 categories');assert.equal(await modal.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(255, 255, 255)','new full-screen form has no legacy dim overlay');
 const modalFrame=await page.evaluate(()=>window.__v418ModalFirstFrame);assert(modalFrame,'first modal animation frame is recorded');assert.equal(modalFrame.visible,true);assert.equal(modalFrame.legacy,false);assert.equal(modalFrame.count,1);assert.equal(modalFrame.view,'categories');assert.equal(modalFrame.categories,17);await markFrame(page,'09-listing-modal-first-frame.png');
 await modal.locator('.v354-category').first().click();await page.waitForFunction(()=>document.querySelector('#austaV153COverlay')?.dataset.v354View==='form'&&!document.querySelector('#austaV153CFields')?.hidden,undefined,{timeout:10000});assert.equal(await modal.locator('.v354-category').count(),17,'all category actions remain mounted after the picker opens');await markFrame(page,'10-listing-form-open.png');
 await page.locator('#austaV153CClose').click();await page.locator('#austaHeaderAddListing').click();await page.waitForFunction(()=>document.querySelector('#austaV153COverlay')?.dataset.v354View==='categories'&&document.querySelectorAll('#austaV153COverlay .v354-category').length===17,undefined,{timeout:15000});assert.equal(await page.locator('#austaV153COverlay').count(),1,'repeated header click opens one prepared modal');assert.equal(await page.locator('#austaV53ListingOverlay').count(),0,'repeated header click never opens the legacy listing modal');await markFrame(page,'11-listing-button-repeat-first-frame.png');

 // Guest access still routes to the account gate; the listing form stays hidden.
 const guest=await context.newPage();await guest.route('**/*',routeAssets);await guest.goto(origin+'/?v418=guest',{waitUntil:'load'});await guest.evaluate(()=>{window.AUSTA_SUPABASE={auth:{getUser:()=>new Promise(resolve=>{window.__finishGuestAuth=resolve;}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}};});await guest.locator('#austaHeaderAddListing').click();await guest.waitForFunction(()=>document.querySelector('#austaV153COverlay')?.hidden===true,undefined,{timeout:5000});assert.equal(await guest.locator('.austa-listing-auth-gate[open]').count(),0,'auth gate waits for session verification');await guest.evaluate(()=>window.__finishGuestAuth({data:{user:null},error:null}));await guest.waitForSelector('.austa-listing-auth-gate[open]',{timeout:15000});assert.equal(await guest.locator('#austaV153COverlay').evaluate(node=>node.hidden),true,'guest cannot view the prepared listing form');assert.equal(await guest.locator('#austaV153COverlay').evaluate(node=>getComputedStyle(node).display),'none','guest form overlay is not painted');assert.equal(await guest.locator('.austa-listing-auth-gate[open]').count(),1,'guest receives one authentication gate');await guest.close();
 assert.deepEqual(pageErrors,[],'first-paint and listing flows have no uncaught JavaScript errors');
 await context.tracing.stop({path:tracePath});traceStopped=true;
});
