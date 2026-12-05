'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const os=require('node:os');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');
const widths=[1920,1536,1366,1024,768,412,390,360,320];
const artifactDir=process.env.AUSTA_V419_ARTIFACT_DIR||path.join(os.tmpdir(),'austa-v419-chromium');

function contentType(file){return file.endsWith('.html')?'text/html':file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.webp')?'image/webp':file.endsWith('.jpg')?'image/jpeg':file.endsWith('.png')?'image/png':'application/octet-stream';}

async function screenshotPixelBounds(page,images){
 const encoded=[];
 for(const image of images)encoded.push(Buffer.from(await image.screenshot()).toString('base64'));
 return page.evaluate(async sources=>Promise.all(sources.map(async source=>{
  const image=new Image();image.src='data:image/png;base64,'+source;await image.decode();
  const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
  const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(image,0,0);
  const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;let minX=canvas.width,minY=canvas.height,maxX=-1,maxY=-1;
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
   const i=(y*canvas.width+x)*4;
   if(pixels[i]<220&&pixels[i+1]<220&&pixels[i+2]<220){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
  }
  return {width:maxX-minX+1,height:maxY-minY+1,left:minX,top:minY};
 })),encoded);
}

test('V4.19 restores the original 17 homepage categories and equalizes store-badge pixels in Chromium',async t=>{
 fs.mkdirSync(artifactDir,{recursive:true});
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  const file=path.resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end('not found');return;}
  res.writeHead(200,{'content-type':contentType(file),'cache-control':'no-store'});fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 const origin='http://127.0.0.1:'+server.address().port;
 const beforeDir=fs.mkdtempSync(path.join(os.tmpdir(),'austa-v419-before-'));
 execFileSync('git',['worktree','add','--detach',beforeDir,'1de14fd0f0eef5bb1937d16f124eeb81cf25a7f6'],{cwd:root,stdio:'ignore'});
 const beforeServer=http.createServer((req,res)=>{const url=new URL(req.url,'http://127.0.0.1');const file=path.resolve(beforeDir,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));if(!file.startsWith(beforeDir+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end('not found');return;}res.writeHead(200,{'content-type':contentType(file),'cache-control':'no-store'});fs.createReadStream(file).pipe(res);});
 await new Promise(resolve=>beforeServer.listen(0,'127.0.0.1',resolve));
 const beforeOrigin='http://127.0.0.1:'+beforeServer.address().port;
 t.after(()=>{beforeServer.close();execFileSync('git',['worktree','remove','--force',beforeDir],{cwd:root,stdio:'ignore'});});
 const browser=await chromium.launch();t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:1,serviceWorkers:'block'});t.after(()=>context.close());
 const beforePage=await context.newPage();
 await beforePage.route('**/*',route=>{const url=route.request().url();if(url.includes('cdn.jsdelivr.net/npm/@supabase/supabase-js@2'))return route.fulfill({status:200,contentType:'application/javascript',body:"window.supabase={createClient(){return {auth:{getUser:async()=>({data:{user:null},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from(){return {select(){return this},eq(){return this},in(){return this},order(){return this},range:async()=>({data:[],error:null}),maybeSingle:async()=>({data:null,error:null})}},rpc:async()=>({data:[],error:null})}}}"});return url.startsWith(beforeOrigin+'/')?route.continue():route.abort();});
 await beforePage.goto(beforeOrigin+'/?v419=before-base',{waitUntil:'load',timeout:90000});
 await beforePage.waitForFunction(()=>document.querySelectorAll('#austaV107ListingCategories [data-austa-v107-category]').length===17,undefined,{timeout:15000});
 await beforePage.locator('#austaMobilePromotion .v34-store img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
 assert.equal(await beforePage.locator('#austaV107ListingCategories [data-austa-v107-category]').count(),17,'baseline has the original 17 categories');
 assert.equal(await beforePage.locator('#austaV107ListingCategories').isVisible(),false,'baseline screenshot reproduces the missing category panel');
 await beforePage.screenshot({path:path.join(artifactDir,'before-main-1920.png'),fullPage:true,animations:'disabled'});
 await beforePage.locator('#austaMobilePromotion').screenshot({path:path.join(artifactDir,'before-store-badges-1920.png'),animations:'disabled'});
 await beforePage.close();
 const page=await context.newPage();
 const pageErrors=[];page.on('pageerror',error=>pageErrors.push(error.stack||error.message));
 await page.addInitScript(()=>{
  window.__v419Frames=[];window.__v419Fcp=null;
  try{new PerformanceObserver(list=>{for(const entry of list.getEntries())if(entry.name==='first-contentful-paint')window.__v419Fcp=entry.startTime;}).observe({type:'paint',buffered:true});}catch{}
  const frame=()=>{if(window.__v419Frames.length<400){const section=document.querySelector('#austaV107ListingCategories');window.__v419Frames.push({time:performance.now(),fcp:window.__v419Fcp,categories:section?.querySelectorAll('[data-austa-v107-category]').length||0,visible:!!section&&!!section.getClientRects().length,legacy:!!document.getElementById('austaV53ListingOverlay'),homeMode:document.documentElement.dataset.v35Home||''});requestAnimationFrame(frame);}};requestAnimationFrame(frame);
 });
 await page.route('**/*',route=>{
  const url=route.request().url();
  if(url.includes('cdn.jsdelivr.net/npm/@supabase/supabase-js@2'))return route.fulfill({status:200,contentType:'application/javascript',body:"window.supabase={createClient(){return {auth:{getUser:async()=>({data:{user:null},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from(){return {select(){return this},eq(){return this},in(){return this},order(){return this},range:async()=>({data:[],error:null}),maybeSingle:async()=>({data:null,error:null})}},rpc:async()=>({data:[],error:null})}}}"});
  return url.startsWith(origin+'/')?route.continue():route.abort();
 });
 await page.goto(origin+'/?v419=first-paint',{waitUntil:'load',timeout:90000});
 await page.waitForFunction(()=>document.querySelectorAll('#austaV107ListingCategories [data-austa-v107-category]').length===17,undefined,{timeout:15000});
 await page.waitForTimeout(100);
 const first=await page.evaluate(()=>{
  const fcp=window.__v419Fcp,frame=window.__v419Frames.find(item=>fcp!==null&&item.time>=fcp);
  const section=document.querySelector('#austaV107ListingCategories');
  return {fcp,frame,sectionVisible:!!section&&!!section.getClientRects().length,scrollWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth};
 });
 assert(first.fcp!==null,'Chromium reports first contentful paint');assert(first.frame,'filmstrip has a frame at first contentful paint');
 assert.equal(first.frame.categories,17,'all original 17 categories exist in the first painted frame');assert.equal(first.frame.visible,true,'category panel is visible in the first painted frame');assert.equal(first.frame.legacy,false,'no legacy listing form appears in the first painted frame');assert.equal(first.frame.homeMode,'true','first painted frame uses the current homepage');
 await page.screenshot({path:path.join(artifactDir,'first-painted-homepage.png'),fullPage:true,animations:'disabled'});
 const keys=['cars','dealer','rent','parts','accessories','moto','special','bus','water','caravan','trailer','plate','service','mechanic','leasing','insurance','sober_driver'];
 const names=['Avtomobillər','Avtosalon','Rent a Car','Ehtiyat hissələri','Aksesuarlar','Moto / Moped','Xüsusi texnika','Avtobuslar','Su nəqliyyatı','Karavanlar','Qoşqu / Treyler','Qeydiyyat nömrələri','Avtoservislər','Usta profilləri','Lizinq şirkətləri','Avtomobil sığorta şirkətləri','Ayıq sürücü şirkətləri'];
 const categories=page.locator('#austaV107ListingCategories [data-austa-v107-category]');
 assert.equal(await categories.count(),17);assert.deepEqual(await categories.evaluateAll(nodes=>nodes.map(node=>node.dataset.austaV107Category)),keys,'the original category keys and order remain');assert.deepEqual(await categories.evaluateAll(nodes=>nodes.map(node=>node.querySelector('.austa-v107-category-name')?.textContent.trim())),names,'the original category titles remain');
 assert.equal(await page.locator('#austaV107ListingCategories').count(),1,'no duplicate category panel is created');assert(await page.locator('#austaV107ListingCategories').isVisible(),'the category panel is rendered');
 const serviceCards=page.locator('#austaTopUrgentV24[data-map-cards="six"]>*');assert.equal(await serviceCards.count(),6,'all six service cards are preserved');
 assert.equal(await page.locator('#austaV169DBrandCatalog .austa-v169d-brand').count(),213,'all 213 vehicle brands remain');
 await page.evaluate(()=>{
  window.__v419CategoryClicks=[];window.__v419V22Tabs=[];
  document.addEventListener('click',event=>{const tab=event.target.closest('#austaV22Tabs [data-v22-cat]');if(tab)window.__v419V22Tabs.push(tab.dataset.v22Cat);},true);
  window.AUSTA_MARKET_V106={category:key=>window.__v419CategoryClicks.push(key)};
  window.AUSTA_V151_MARKETPLACE.openCategory=key=>window.__v419CategoryClicks.push(key);
 });
 for(const key of keys){
  await page.evaluate(()=>{window.__v419CategoryClicks.length=0;window.__v419V22Tabs.length=0;});
  if(key==='cars'||key==='rent'){const other=key==='cars'?'rent':'cars';await page.evaluate(value=>document.querySelector('#austaV22Tabs [data-v22-cat="'+value+'"]').click(),other);}
  await page.locator('#austaV107ListingCategories [data-austa-v107-category="'+key+'"]').click();
  if(key==='cars'||key==='rent'){assert(await page.locator('#austaV22Tabs [data-v22-cat="'+key+'"]').evaluate(node=>node.classList.contains('active')),'category '+key+' switches the existing marketplace tab');continue;}
  const dispatch=await page.evaluate(()=>window.__v419CategoryClicks);
  const expected=key==='mechanic'?'usta':key;
  assert(dispatch.includes(expected),'category '+key+' calls its existing marketplace route: '+JSON.stringify(dispatch));
 }

 const imageLocators=await page.locator('#austaMobilePromotion .v34-store img').all();assert.equal(imageLocators.length,2,'the two existing store images remain');
 assert.deepEqual(await page.locator('#austaMobilePromotion .v34-store img').evaluateAll(nodes=>nodes.map(node=>node.alt)),['App Store','Google Play']);
 for(const width of [1920,1536,1366,1024,768,412,390,360,320]){
  await page.setViewportSize({width,height:1000});await page.waitForTimeout(60);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow at '+width+'px');
  await page.screenshot({path:path.join(artifactDir,'homepage-'+width+'.png'),fullPage:true,animations:'disabled'});
  await page.locator('#austaMobilePromotion .v34-stores').screenshot({path:path.join(artifactDir,'store-badges-'+width+'.png'),animations:'disabled'});
  const bounds=await screenshotPixelBounds(page,imageLocators);
  assert(bounds.every(item=>item.width>0&&item.height>0),'both original badge artworks have measurable pixels at '+width+'px');
  assert(Math.abs(bounds[0].height-bounds[1].height)<=1,'real screenshot pixel heights differ by at most 1px at '+width+'px: '+JSON.stringify(bounds));
  assert(Math.abs(bounds[0].width-bounds[1].width)<=1,'real screenshot pixel widths differ by at most 1px at '+width+'px: '+JSON.stringify(bounds));
  assert(Math.abs(bounds[0].left-bounds[1].left)<=1,'badge artwork is centered consistently within each image at '+width+'px: '+JSON.stringify(bounds));
 }
 assert.deepEqual(pageErrors,[],'homepage and category clicks have no uncaught JavaScript errors');
});
