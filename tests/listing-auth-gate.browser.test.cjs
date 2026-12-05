'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const experience=fs.readFileSync(path.join(root,'assets/marketplace/listing-experience.js'),'utf8');
const pageHtml=fs.readFileSync(path.join(root,'index.html'),'utf8');
const mediaStyle=pageHtml.match(/<style id="austa-v153d-14-category-media-css">([\s\S]*?)<\/style>/)[1];
const previewStart=pageHtml.indexOf('function renderPreview(){'),previewEnd=pageHtml.indexOf('\n\n/* =========================================================\n   SAFE FILE NAME',previewStart),realPreview=pageHtml.slice(previewStart,previewEnd);
const categories=['cars','rent','dealer','service','parts','accessories','moto','special','bus','water','caravan','trailer','plate','usta','leasing','insurance','sober_driver'];
async function fixture(page){
 await page.setContent(`<!doctype html><html lang="az"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body>
 <a href="#account" id="headerAccountLink">Hesab</a>
 <main id="austaAccountModal"><button type="button" data-action="login">Giriş / qeydiyyat</button><button type="button" class="austa-v39-close">Bağla</button></main>
 <div id="austaV153COverlay"><section id="austaV153CModal"><div class="austa-v153c-head"><h2>Elan yerləşdir</h2></div><div class="austa-v153c-body"><label class="austa-v153c-category-label">Kateqoriya<select id="austaV153CCategory">${categories.map(k=>`<option value="${k}">${k}</option>`).join('')}</select></label><div id="austaV153CFields"><div class="austa-v153c-field"><label for="test-field">Məlumat</label><input id="test-field" data-v153c-key="title" data-v153c-label="Başlıq"></div></div><div class="austa-v153c-actions"><button id="austaV153CSave">Elana ön baxış</button></div><p id="austaV153CStatus"></p><p class="austa-v153c-note">Məlumat qeydi</p><button id="austaV153CClose" type="button">Bağla</button></div></section></div></body></html>`);
 await page.evaluate(keys=>{
  window.__user=null;window.__authListener=null;window.__accountOpens=0;window.__loginOpens=0;
  Object.defineProperty(window,'localStorage',{configurable:true,value:{setItem(){},getItem(){return null},removeItem(){}}});
  window.AUSTA_SUPABASE={auth:{getUser:async()=>({data:{user:window.__user},error:null}),getSession:async()=>({data:{session:window.__user?{user:window.__user,access_token:'synthetic-token'}:null},error:null}),signInWithPassword:async({email,password})=>{if(password!=='Safe-test-password')return{data:{session:null},error:{message:'Invalid login credentials'}};window.__user={id:'test-owner',email};window.__authListener?.('SIGNED_IN',{user:window.__user,access_token:'synthetic-token'});return {data:{session:{user:window.__user,access_token:'synthetic-token'}},error:null};},onAuthStateChange:fn=>{window.__authListener=fn;return {data:{subscription:{unsubscribe(){}}}};}}};
  window.AUSTA_SUPABASE.from=()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null,error:null})})})});
  window.AUSTA_V153C={categories:Object.fromEntries(keys.map(k=>[k,{fields:[]}]))};
  document.getElementById('headerAccountLink').addEventListener('click',e=>{e.preventDefault();window.__accountOpens++;});
  document.querySelector('.austa-v39-close').addEventListener('click',()=>{document.getElementById('austaAccountModal').dataset.closed='true';});
 },categories);
 await page.addScriptTag({content:experience});
 await page.addStyleTag({content:mediaStyle});
 await page.addScriptTag({content:fs.readFileSync(path.join(root,'assets/account/web-auth.js'),'utf8')});
 await page.waitForSelector('.austa-listing-auth-gate');
}
test('guest create is blocked for all 17 categories and existing login/register resumes the form',async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{
  const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',error=>errors.push(error.message));await fixture(page);
  const overlay=page.locator('#austaV153COverlay');assert.equal(await overlay.evaluate(el=>el.hidden),true);
  assert.equal(await overlay.evaluate(el=>getComputedStyle(el).display),'none','prepared categories stay unpainted while the guest auth check is pending');
  assert.equal(await overlay.locator('[data-v354-category]').count(),17,'all 17 categories are prebuilt behind the hidden auth gate');
  assert.equal(await overlay.locator('[data-v354-category]').first().isVisible(),false,'prebuilt categories are not visible to guests');
  await page.getByRole('button',{name:'Qeydiyyatdan keç'}).click();
  await page.waitForSelector('#austaWebAuthDialog[open]');assert.equal(await page.locator('#austaWebAuthDialog').getAttribute('data-mode'),'signup');
  assert.equal(await page.evaluate(()=>window.__accountOpens),1);
  await page.locator('#austaWebAuthDialog [data-mode="signin"]').click();await page.locator('#austaWebAuthDialog [name="email"]').fill('qa@example.test');await page.locator('#austaWebAuthDialog [name="password"]').fill('wrong-password');await page.locator('#austaWebAuthDialog .pa-auth-submit').click();await page.getByRole('alert').waitFor();assert.match(await page.getByRole('alert').innerText(),/E-poçt və ya parol yanlışdır/);await page.locator('#austaWebAuthDialog [name="password"]').fill('Safe-test-password');await page.locator('#austaWebAuthDialog .pa-auth-submit').click();
  await page.waitForFunction(()=>document.querySelector('#austaV153COverlay')?.dataset.austaAuthPassed==='true');
  assert.equal(await page.locator('#austaV153COverlay').evaluate(el=>el.hidden),false);
  assert.equal(await page.locator('[data-v354-category]').count(),17);
  for(const category of categories){await page.locator(`[data-v354-category="${category}"]`).click();assert.equal(await page.locator('#austaV153CCategory').inputValue(),category);if(category!==categories.at(-1))await page.locator('.v354-back').click();}
  await page.locator('#test-field').evaluate(el=>{el.required=true;});
  await page.evaluate(()=>window.alert('SQLSTATE 42501 PGRST204 Bearer secret-value'));
  assert.equal(await page.locator('#austaV153CStatus').innerText(),'Elan yerləşdirilmədi. Məlumatlarınız saxlanılıb. Sahələri və bağlantını yoxlayıb yenidən cəhd edin.');
  await page.waitForFunction(()=>document.activeElement?.id==='test-field');
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
test('a signed-out or expired session hides an already open listing form again',async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{
  const page=await browser.newPage({viewport:{width:390,height:844}});await fixture(page);
  await page.evaluate(()=>{window.__user={id:'owner'};window.__authListener?.('SIGNED_IN',{user:window.__user,access_token:'synthetic-token'});});
  await page.waitForFunction(()=>document.querySelector('#austaV153COverlay')?.dataset.austaAuthPassed==='true');
  await page.evaluate(()=>{window.__user=null;window.__authListener?.('SIGNED_OUT',null);});
  await page.waitForSelector('.austa-listing-auth-gate');assert.equal(await page.locator('#austaV153COverlay').evaluate(el=>el.hidden),true);
 }finally{await browser.close();}
});
test('creation media accumulates repeat selections, avoids duplicates, and supports cover/order/removal/drop',async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{
  const page=await browser.newPage({viewport:{width:390,height:844}});await fixture(page);
  await page.evaluate(()=>{window.__user={id:'owner'};window.__authListener?.('SIGNED_IN',{user:window.__user,access_token:'synthetic-token'});});
  await page.waitForFunction(()=>document.querySelector('#austaV153COverlay')?.dataset.austaAuthPassed==='true');
  await page.locator('[data-v354-category="cars"]').click();await page.waitForFunction(()=>document.querySelector('#austaV153COverlay')?.dataset.v354View==='form');await page.locator('#austaV153CFields').waitFor({state:'visible'});
  await page.evaluate(()=>{const box=document.createElement('section');box.id='austaV153CMediaBox';box.innerHTML='<div class="austa-v153d-media-title">📷 Elanın şəkil və videosu</div><div class="austa-v153d-media-help">Bir neçə real şəkil əlavə edə bilərsiniz. Video da əlavə edə bilərsiniz. İlk şəkil əsas şəkil olacaq.</div><div class="austa-v153d-media-row"><div class="austa-v153d-media-field"><label>Şəkillər</label><input id="austaV153DImages" type="file" accept="image/*" multiple></div><div class="austa-v153d-media-field"><label>Video</label><input id="austaV153DVideo" type="file" accept="video/*"></div></div><div id="austaV153DPreview"></div><div id="austaV153DUploadProgress"></div>';document.querySelector('#austaV153CFields').append(box);});
  await page.addScriptTag({content:`function selectedFiles(){return {images:[...(document.getElementById('austaV153DImages')?.files||[])],videos:[...(document.getElementById('austaV153DVideo')?.files||[])]};}\n${realPreview}`});
  await page.locator('#austaV153DImages').evaluate(el=>el.addEventListener('change',renderPreview));
  await page.waitForFunction(()=>document.querySelector('#austaV153DImages')?.dataset.v354SelectionBound==='true');
  await page.locator('#austaV153CMediaBox').scrollIntoViewIfNeeded();await page.waitForFunction(()=>document.querySelector('#austaV153CMediaBox')?.getClientRects().length>0);assert.equal(await page.locator('.v354-steps button').count(),0,'media controls remain on the same scrollable form');
  const make=(name)=>({name,mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jra8AAAAASUVORK5CYII=','base64'),lastModified:1700000000000});
  assert.equal(await page.locator('#austaV153DImages').evaluate(el=>el.multiple),false,'one-at-a-time native selection avoids Ctrl/Shift');
  for(let i=1;i<=5;i++){await page.locator('#austaV153DImages').setInputFiles(make(`image-${i}.png`));await page.waitForFunction(n=>document.getElementById('austaV153DImages').files.length===n,i);}
  assert.equal(await page.locator('#austaV153DImagesCount').innerText(),'5 / 10 şəkil seçilib');
  for(let i=6;i<=10;i++){await page.locator('#austaV153DImages').setInputFiles(make(`image-${i}.png`));await page.waitForFunction(n=>document.getElementById('austaV153DImages').files.length===n,i);}
  await page.waitForFunction(()=>document.querySelectorAll('.austa-v153d-preview-item').length===10);await page.waitForFunction(()=>{const card=document.querySelectorAll('.austa-v153d-preview-item')[9];return [...(card?.querySelectorAll('button')||[])].some(button=>button.textContent==='Əsas et'&&button.getClientRects().length>0&&!button.disabled);});
  assert.equal(await page.locator('#austaV153DImagesCount').innerText(),'10 / 10 şəkil seçilib');
  if(process.env.AUSTA_V412_SCREENSHOTS){fs.mkdirSync(process.env.AUSTA_V412_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.AUSTA_V412_SCREENSHOTS,'v412-listing-images-mobile.png'),fullPage:true});await page.setViewportSize({width:1536,height:1000});await page.screenshot({path:path.join(process.env.AUSTA_V412_SCREENSHOTS,'v412-listing-images-desktop.png'),fullPage:true});await page.setViewportSize({width:390,height:844});}
  await page.locator('#austaV153DImages').setInputFiles(make('image-11.png'));await page.waitForFunction(()=>document.getElementById('austaV153DImages').files.length===10);assert.match(await page.locator('#austaV153CStatus').innerText(),/Maksimum 10 şəkil/);
  await page.evaluate(()=>{const input=document.getElementById('austaV153DImages'),same=input.files[9],transfer=new DataTransfer();transfer.items.add(same);input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));});
  assert.equal(await page.locator('#austaV153DImages').evaluate(el=>el.files.length),10);
  await page.locator('.austa-v153d-preview-item').nth(9).getByRole('button',{name:'Əsas et'}).click();
  assert.equal(await page.locator('#austaV153DImages').evaluate(el=>el.files[0].name),'image-10.png');
  await page.locator('.austa-v153d-preview-item').first().getByRole('button',{name:'Sil'}).click();
  assert.equal(await page.locator('#austaV153DImages').evaluate(el=>el.files.length),9);assert.equal(await page.locator('#austaV153DImagesCount').innerText(),'9 / 10 şəkil seçilib');
  await page.evaluate(()=>{const transfer=new DataTransfer();transfer.items.add(new File(['dropped'], 'dropped.png',{type:'image/png'}));const box=document.getElementById('austaV153CMediaBox');box.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));});
  assert.equal(await page.locator('#austaV153DImages').evaluate(el=>el.files.length),10);
 }finally{await browser.close();}
});
