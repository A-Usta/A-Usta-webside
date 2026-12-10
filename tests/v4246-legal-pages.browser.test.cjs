'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');
const expectedClause='A-USTA müştərilər və müstəqil xidmət təminatçıları arasında əlaqə yaradan vasitəçi platformadır. Tərəflər öz aralarında razılaşdırdıqları xidmətin icrasına, keyfiyyətinə, qiymətinə və müqavilə öhdəliklərinə görə məsuliyyət daşıyırlar. Qanunvericiliklə A-USTA-nın üzərinə qoyulan və istisna edilə bilməyən məsuliyyətlər qüvvədə qalır.';

for(const viewport of [{name:'desktop',width:1440,height:960},{name:'mobile',width:390,height:844}])for(const documentName of ['privacy','terms'])test(`${documentName} draft page is responsive and clearly marked on ${viewport.name}`,async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:viewport.width,height:viewport.height}});
  await page.goto(pathToFileURL(path.join(root,'info',`${documentName}.html`)).href,{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('h1').innerText(),documentName==='privacy'?'Məxfilik siyasəti':'İstifadə şərtləri');
  assert.match(await page.locator('.draft').innerText(),/LAYİHƏ — hüquqi təsdiq gözləyir/);
  assert.equal(await page.locator('.meta').innerText().then(t=>t.includes('draft-2026-12-10')),true);
  assert.match(await page.locator('.meta').innerText(),/Qüvvəyə minmə tarixi: müəyyən edilməyib/);
  assert.equal(await page.locator('a[href="terms.html"],a[href="privacy.html"]').count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'legal page has no horizontal overflow');
  assert.equal(await page.locator('a[href="https://wa.me/994992342762"]').count(),documentName==='privacy'||documentName==='terms'?1:0);
  if(documentName==='terms')assert.equal(await page.locator('blockquote').innerText(),expectedClause);
  const dir=process.env.AUSTA_V4246_LEGAL_SCREENSHOTS;if(dir){fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:path.join(dir,`${documentName}-${viewport.name}-${viewport.width}.png`),fullPage:true});}
 }finally{await browser.close();}
});
