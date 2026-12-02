'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const experience=fs.readFileSync(path.join(root,'assets/marketplace/listing-experience.js'),'utf8');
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
 await page.addScriptTag({content:fs.readFileSync(path.join(root,'assets/account/web-auth.js'),'utf8')});
 await page.waitForSelector('.austa-listing-auth-gate');
}
test('guest create is blocked for all 17 categories and existing login/register resumes the form',async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{
  const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',error=>errors.push(error.message));await fixture(page);
  assert.equal(await page.locator('#austaV153COverlay').evaluate(el=>el.hidden),true);
  assert.equal(await page.locator('#austaV153COverlay [data-v354-category]').count(),0);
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
  await page.evaluate(()=>{const box=document.createElement('section');box.id='austaV153CMediaBox';box.innerHTML='<label>Şəkillər<input id="austaV153DImages" type="file" accept="image/*" multiple></label><label>Video<input id="austaV153DVideo" type="file" accept="video/*"></label><div id="austaV153DPreview"></div>';document.querySelector('#austaV153CFields').append(box);const render=()=>{const preview=document.getElementById('austaV153DPreview');preview.replaceChildren();for(const file of [...document.getElementById('austaV153DImages').files]){const card=document.createElement('div');card.className='austa-v153d-preview-item';const image=document.createElement('span');image.textContent=file.name;card.append(image);preview.append(card);}};document.getElementById('austaV153DImages').addEventListener('change',render);});
  await page.waitForFunction(()=>document.querySelector('#austaV153DImages')?.dataset.v354SelectionBound==='true');
  await page.getByRole('button',{name:/Şəkil və video/}).click();await page.waitForFunction(()=>document.querySelector('#austaV153CMediaBox')?.getClientRects().length>0);
  const make=(name)=>({name,mimeType:'image/png',buffer:Buffer.from('synthetic image '+name),lastModified:1700000000000});
  await page.locator('#austaV153DImages').setInputFiles(Array.from({length:5},(_,i)=>make(`image-${i+1}.png`)));
  await page.waitForFunction(()=>document.getElementById('austaV153DImages').files.length===5);
  await page.locator('#austaV153DImages').setInputFiles(Array.from({length:5},(_,i)=>make(`image-${i+6}.png`)));
  await page.waitForFunction(()=>document.getElementById('austaV153DImages').files.length===10);await page.waitForFunction(()=>document.querySelectorAll('.austa-v153d-preview-item').length===10);await page.waitForFunction(()=>{const card=document.querySelectorAll('.austa-v153d-preview-item')[9];return [...(card?.querySelectorAll('button')||[])].some(button=>button.textContent==='Əsas et'&&button.getClientRects().length>0&&!button.disabled);});
  await page.evaluate(()=>{const input=document.getElementById('austaV153DImages'),same=input.files[9],transfer=new DataTransfer();transfer.items.add(same);input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}));});
  assert.equal(await page.locator('#austaV153DImages').evaluate(el=>el.files.length),10);
  await page.locator('.austa-v153d-preview-item').nth(9).getByRole('button',{name:'Əsas et'}).click();
  assert.equal(await page.locator('#austaV153DImages').evaluate(el=>el.files[0].name),'image-10.png');
  await page.locator('.austa-v153d-preview-item').first().getByRole('button',{name:'Sil'}).click();
  assert.equal(await page.locator('#austaV153DImages').evaluate(el=>el.files.length),9);
  await page.evaluate(()=>{const transfer=new DataTransfer();transfer.items.add(new File(['dropped'], 'dropped.png',{type:'image/png'}));const box=document.getElementById('austaV153CMediaBox');box.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));});
  assert.equal(await page.locator('#austaV153DImages').evaluate(el=>el.files.length),10);
 }finally{await browser.close();}
});
