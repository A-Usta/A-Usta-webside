'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const os=require('node:os');
const cp=require('node:child_process');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const widths=[1920,1536,1366,1024,768,412,390,360,320];
function type(file){return file.endsWith('.html')?'text/html':file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.webp')?'image/webp':file.endsWith('.jpg')?'image/jpeg':file.endsWith('.png')?'image/png':'application/octet-stream';}

test('V4.25.3 footer links, contacts, brand directory and responsive screenshots',async t=>{
 const server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end('not found');return;}res.writeHead(200,{'content-type':type(file),'cache-control':'no-store'});fs.createReadStream(file).pipe(res);});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true,args:['--no-sandbox'],executablePath:process.env.CHROMIUM_PATH||undefined});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1920,height:1100},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{const url=route.request().url();if(url.startsWith('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'))return route.fulfill({status:200,contentType:'application/javascript',body:"window.supabase={createClient(){const result=()=>Promise.resolve({data:[],error:null});return {auth:{getSession:async()=>({data:{session:null},error:null}),getUser:async()=>({data:{user:null},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from(){const q={select(){return q},eq(){return q},in(){return q},order(){return q},limit(){return q},range(){return q},maybeSingle:async()=>({data:null,error:null}),single:async()=>({data:null,error:null}),then(resolve){return result().then(resolve)}};return q},rpc:async()=>({data:null,error:null}),storage:{from(){return {getPublicUrl:path=>({data:{publicUrl:path}}),createSignedUrl:async()=>({data:null,error:null})}}}}}}"});return url.startsWith(origin+'/')?route.continue():route.abort();});
 const base=process.env.AUSTA_V4253_BASE||'e2ab0757b9d7a9d770e29b49ed978cbf90d52715',oldFiles=new Map(['assets/homepage/homepage.js','assets/homepage/homepage.css','assets/homepage/company-contact.js'].map(file=>[file,cp.execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8',maxBuffer:4e6})]));
 const out=process.env.AUSTA_V4253_SCREENSHOTS||path.join(os.tmpdir(),'austa-v4253-footer');fs.mkdirSync(out,{recursive:true});
 const before=await browser.newPage({viewport:{width:1920,height:1100},deviceScaleFactor:1});await before.route('**/*',route=>{const request=route.request();if(!request.url().startsWith(origin+'/'))return route.abort();const pathname=new URL(request.url()).pathname.slice(1);if(oldFiles.has(pathname))return route.fulfill({status:200,contentType:type(pathname),body:oldFiles.get(pathname)});return route.continue();});await before.goto(origin+'/index.html',{waitUntil:'domcontentloaded',timeout:60000});await before.waitForFunction(()=>document.querySelectorAll('#austaV169DBrandCatalog .austa-v169d-brand').length===213,undefined,{timeout:20000});for(const width of [1920,390]){await before.setViewportSize({width,height:1100});await before.screenshot({path:path.join(out,'before-'+width+'.png'),fullPage:true,animations:'disabled'});}await before.close();
 await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForSelector('#austaProfessionalFooter .v4253-footer-nav a',{timeout:30000});
 await page.waitForFunction(()=>document.querySelectorAll('#austaV169DBrandCatalog .austa-v169d-brand').length===213,undefined,{timeout:20000});
 const nav=page.locator('#austaProfessionalFooter .v4253-footer-nav');
 assert.deepEqual(await nav.locator('a').allTextContents(),['Haqqımızda','Qaydalar','İstifadəçi razılaşması','Məxfilik siyasəti','Dəstək və əlaqə','Reklam yerləşdirin']);
 assert.deepEqual(await nav.locator('a').evaluateAll(nodes=>nodes.map(a=>new URL(a.href).hash)),['#about','#rules','#agreement','#privacy','#contact','#advertising']);
 assert.equal(await page.locator('#austaProfessionalFooter .v34-footer-group').count(),0,'old four-column groups are removed');assert.equal(await page.locator('#austaProfessionalFooter').getByText('Platformanı tanıyın',{exact:false}).count(),0,'old platform discovery link is removed');
 const footerOrder=await page.evaluate(()=>{const footer=document.querySelector('#austaProfessionalFooter'),brand=document.querySelector('#austaV169DBrandCatalog'),nav=document.querySelector('.v4253-footer-nav'),strip=footer.querySelector('.v34-footer-bottom'),children=[...footer.children];return{sameParent:brand.parentElement===nav.parentElement&&nav.parentElement===strip.parentElement,brandIndex:children.indexOf(brand),navIndex:children.indexOf(nav),ribbonIndex:children.indexOf(strip),children:children.map(node=>node.id||node.className)};});assert(footerOrder.sameParent&&footerOrder.brandIndex>=0&&footerOrder.brandIndex<footerOrder.navIndex&&footerOrder.navIndex<footerOrder.ribbonIndex,'brand directory → six-link menu → preserved red ribbon: '+JSON.stringify(footerOrder));
 assert.equal(await page.locator('#austaV169DBrandCatalog .austa-v169d-brand').count(),213,'all 213 actual brand entries remain');
 assert.equal(await page.locator('#austaMobilePromotion .v341-web-action').count(),0,'green mobile-site button removed');
 assert.equal(await page.locator('#austaMobilePromotion .v34-mobile-link').count(),0,'QR mobile-site text link removed');
 assert.equal(await page.locator('#austaMobilePromotion .v34-store img').count(),2,'App Store and Google Play badges remain');
 assert.equal(await page.locator('#austaMobilePromotion .v34-mobile-copy>p:not(.v34-kicker):not(.v341-store-heading)').innerText(),'A-USTA ilə elanları, avtomobillərinizi və servis tarixçənizi bir yerdən idarə edin.');
 assert.equal(await page.locator('#austaMobilePromotion .v34-qr h3').innerText(), 'Skan edin.\nYola davam edin.');
 const qr=page.locator('#austaMobilePromotion .v34-qr img');assert.equal(await qr.getAttribute('src'),new URL('/assets/homepage/website-qr.png',origin).href);assert(await qr.evaluate(i=>i.complete&&i.naturalWidth===i.naturalHeight&&i.naturalWidth>0),'QR image remains square and decodable image asset loads');
 const wa=page.locator('#austaMobilePromotion .austa-contact-whatsapp'),email=page.locator('#austaMobilePromotion .austa-contact-email');
 assert.equal(await wa.getAttribute('href'),'https://wa.me/994992342762');assert.equal(await wa.locator('svg').count(),1);assert.equal(await wa.locator('span').innerText(),'+994 99 234 27 62');
 assert.equal(await email.getAttribute('href'),'mailto:austa@a-usta.az');assert.equal(await email.locator('svg').count(),1);assert.equal(await email.locator('span').innerText(),'austa@a-usta.az');
 assert.equal(await page.locator('#austaMobilePromotion .austa-contact-copy strong').innerText(),'USTALINE MMC');
 assert.equal(await page.locator('#austaMobilePromotion .austa-contact-copy p').innerText(),'Yalnız WhatsApp vasitəsilə — bizə yazın, sizə köməklik göstərək!');
 const fb=page.locator('#austaMobilePromotion .v48-social-link[aria-label="Facebook"]');assert.equal(await fb.getAttribute('href'),'https://www.facebook.com/profile.php?id=61594034547072');assert.equal(await fb.getAttribute('target'),'_blank');assert.equal(await fb.getAttribute('rel'),'noopener noreferrer');
 assert.equal(await nav.locator('a').count(),6);await nav.getByRole('link',{name:'Dəstək və əlaqə'}).click();await page.waitForURL(/info\/index\.html#contact$/);assert.equal(await page.locator('#austaMobilePromotion').count(),0);const infoLinks=await page.locator('.info-nav nav a').evaluateAll(nodes=>nodes.map(a=>new URL(a.href).hash));for(const hash of ['#about','#rules','#agreement','#privacy','#contact','#advertising'])assert(infoLinks.includes(hash),'information page keeps footer destination '+hash+' accessible');
 await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});await page.waitForSelector('.v4253-footer-nav a');
 for(const width of widths){await page.setViewportSize({width,height:1100});await page.waitForTimeout(80);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal overflow at '+width+'px');assert.equal(await nav.locator('a').count(),6,'all footer destinations remain visible at '+width+'px');const rect=await page.locator('#austaProfessionalFooter .v4253-footer-nav').boundingBox();assert(rect&&rect.width>0,'footer nav is visible at '+width+'px');await page.screenshot({path:path.join(out,'footer-'+width+'.png'),fullPage:true,animations:'disabled'});}
 assert.deepEqual(errors,[],'no uncaught browser errors');
});
