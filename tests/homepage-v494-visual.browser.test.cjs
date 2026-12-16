'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
if(process.env.AUSTA_CHROMIUM_EXECUTABLE_PATH){const launch=chromium.launch.bind(chromium);chromium.launch=(options={})=>launch({...options,executablePath:process.env.AUSTA_CHROMIUM_EXECUTABLE_PATH,args:[...(options.args||[]),'--no-sandbox']});}

const root=path.resolve(__dirname,'..');
test('WEB uses byte-identical mobile nearby and diagnostic card images',()=>{
 for(const [web,mobile] of [['v434-nearby.webp','nearby.webp'],['v417-diagnostics.webp','carcare.webp']])assert.deepEqual(fs.readFileSync(path.join(root,'assets/austa-home',web)),fs.readFileSync(path.join(root,'mobile/assets/service-cards',mobile)));
 assert.match(fs.readFileSync(path.join(root,'assets/map/map.js'),'utf8'),/img\.src='assets\/austa-home\/v434-nearby\.webp'/);
 assert.match(fs.readFileSync(path.join(root,'assets/homepage/premium-homepage.css'),'utf8'),/austa-carcarekiosk-link::before\{background-image:[^\n]*v417-diagnostics\.webp/);
});
const widths=[1920,1536,1366,1024,768,412,390,360,320];
const cardImageStyles=fs.readFileSync(path.join(root,'index.html'),'utf8').match(/<style id="austa-v497-service-card-images">[\s\S]*?<\/style>/)?.[0]||'';
test('V4.9.4 compact search, legal contact and five functional service cards at desktop/mobile widths',async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('http://v494.test/**',route=>{
   const pathname=new URL(route.request().url()).pathname;
   const file=path.join(root,pathname);
   if(fs.existsSync(file)&&fs.statSync(file).isFile()){
    const type=file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.webp')?'image/webp':file.endsWith('.png')?'image/png':'application/octet-stream';
    return route.fulfill({body:fs.readFileSync(file),contentType:type});
   }
   return route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="az"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;color:#171717}button,input,select{font:inherit}</style><link rel="stylesheet" href="/assets/homepage/homepage.css"><link rel="stylesheet" href="/assets/homepage/v48-homepage.css"><link rel="stylesheet" href="/assets/map/map.css"><link rel="stylesheet" href="/assets/charging/charging.css">${cardImageStyles}</head><body><main id="home"><button data-top-service="Usta çağır" hidden></button><div id="austaTopUrgentV24"><button data-v22-top-title="Evakuator" type="button">Evakuator</button><button data-v22-top-title="Yük daşıma — Damas / Doblo">Yükdaşıma</button><div id="austaMapEntry" class="am-home-card" role="button" tabindex="0" aria-label="Yaxın xidmətlər — A-USTA Xidmət Xəritəsi"><img src="/assets/austa-home/v434-nearby.webp" alt=""><span><strong>Yaxın xidmətlər</strong><small>Ustalar və məntəqələr xəritədə</small></span></div></div><section id="services"><div id="serviceGrid"></div></section></main><footer class="footer"></footer><script>window.AUSTA_VEHICLE_CATALOG={brands:['BMW'],models:{BMW:['X5']}};window.AUSTA_CATEGORY_FILTERS={normalize:(category,values)=>Object.fromEntries(Object.entries(values).filter(([,value])=>value!==''))};window.AUSTA_V151_MARKETPLACE={openCategory:(...args)=>{window.__search=args}};document.addEventListener('click',event=>{if(event.target.closest('.austa-v36-service-btn,[data-service],.service-card')){window.__legacyServiceClick=true;event.stopImmediatePropagation()}},true);document.querySelector('[data-top-service]').onclick=()=>{window.__mechanic=(window.__mechanic||0)+1};document.querySelector('#austaMapEntry').onclick=()=>{window.__map=(window.__map||0)+1};document.querySelector('[data-v22-top-title="Evakuator"]').onclick=()=>{window.__tow=(window.__tow||0)+1};document.querySelector('[data-v22-top-title^="Yük"]').onclick=()=>{window.__cargo=(window.__cargo||0)+1};</script><script src="/assets/homepage/mobile-links.js"></script><script src="/assets/homepage/company-contact.js"></script><script src="/assets/charging/charging.js"></script><script src="/assets/homepage/homepage.js"></script></body></html>`});
  });
  await page.goto('http://v494.test/');
  await page.waitForFunction(()=>document.querySelectorAll('#austaTopUrgentV24>*').length===5&&document.querySelector('#austaHomeSearch')&&document.querySelector('.v34-store')&&[...document.styleSheets].some(sheet=>sheet.href?.endsWith('/assets/homepage/v48-homepage.css')));
  const filter=page.locator('#austaHomeSearch'),form=filter.locator('form');
  assert.equal(await filter.locator('.v34-search-heading').count(),0);
  assert.equal(await filter.locator('.v34-search-actions p').count(),0);
  assert.doesNotMatch(await filter.innerText(),/AVTOMOBİL BAZARI|Növbəti avtomobilinizi tapın|A-USTA xidmətləri|Marka, model və büdcənizə görə axtarın/);
  assert.equal(await filter.getAttribute('aria-label'),'Avtomobil elanlarının axtarışı');
  assert.equal(await form.locator('.v494-price-pair label').count(),2);
  const pricePositions=await form.locator('.v494-price-pair label').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().top));
  assert(Math.abs(pricePositions[0]-pricePositions[1])<1,'minimum and maximum price are aligned');
  await form.locator('[name=brand]').selectOption('BMW');
  await form.locator('[name=model]').selectOption('X5');
  await form.locator('[name=price_min]').fill('5000');
  await form.locator('[name=price_max]').fill('50000');
  const actions=filter.locator('.v34-search-actions');
  assert.deepEqual(await actions.locator('button').allTextContents().then(xs=>xs.map(x=>x.trim())),['Daha çox filtr','Sıfırla','Elanları axtar →']);
  for(const button of await actions.locator('button').all())assert(await button.evaluate(node=>node.closest('form')===document.querySelector('#austaHomeSearch form')));
  await actions.getByRole('button',{name:'Daha çox filtr'}).click();
  assert.equal(await form.locator('#v494AdvancedFilters').evaluate(node=>node.hidden),false);
  const yearPositions=await form.locator('.v494-year-pair label').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect().top));
  assert(Math.abs(yearPositions[0]-yearPositions[1])<1,'minimum and maximum year are aligned');
  await form.locator('[name=year_min]').fill('2018');
  await form.locator('[name=year_max]').fill('2024');
  await actions.getByRole('button',{name:'Elanları axtar'}).click();
  assert.deepEqual(await page.evaluate(()=>window.__search),['cars',{brand:'BMW',model:'X5',price_min:'5000',price_max:'50000',year_min:'2018',year_max:'2024'}]);
  await actions.getByRole('button',{name:'Sıfırla'}).click();
  assert.equal(await form.locator('#v494AdvancedFilters').evaluate(node=>node.hidden),true);
  assert.equal(await form.locator('[name=brand]').inputValue(),'');
  assert.equal(await page.locator('#austaHomeSearch button[type=submit]').evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(23, 98, 68)');

  const serviceLabels=await page.locator('#austaTopUrgentV24>*').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label')||node.querySelector('h3,strong')?.textContent.trim()));
  assert.deepEqual(serviceLabels,['Usta çağır — xidmət sifarişi','Evakuator sifarişi','Yükdaşıma sifarişi','Yaxın xidmətlər — A-USTA Xidmət Xəritəsi','Elektrik şarj — şirkətlər, stansiyalar və rezervasiyalar']);
  const backgroundOf=selector=>page.locator(selector).evaluate(node=>getComputedStyle(node,'::before').backgroundImage);
  assert.match(await backgroundOf('#v34MechanicEntry'),/usta-profilleri\.webp/,'Usta keeps the original mechanic image');
  assert.match(await backgroundOf('[data-v22-top-title="Evakuator"]'),/evakuator\.webp/,'Evakuator image uses its service identifier');
  assert.match(await backgroundOf('[data-v22-top-title^="Yük"]'),/yukdasima\.webp/,'Cargo image uses its service identifier');
  const mapImage=page.locator('#austaMapEntry img');await mapImage.evaluate(image=>image.decode());assert.match(await mapImage.getAttribute('src'),/assets\/austa-home\/v434-nearby\.webp$/,'Nearby services uses the mobile Bugatti image');
  assert.match(await page.locator('#austaTopUrgentV24 [data-austa-charging-open] .service-icon').evaluate(node=>getComputedStyle(node).backgroundImage),/data:image\/svg\+xml;base64,/,'Charging image is scoped to the charging card');
  assert.doesNotMatch(fs.readFileSync(path.join(root,'index.html'),'utf8'),/#austaTopUrgentV24\s*>\s*button:(?:first-child|last-child)::before/,'service images must not depend on card order');
  await page.locator('#v34MechanicEntry').click();assert.equal(await page.evaluate(()=>window.__mechanic),1);
  await page.locator('[data-v22-top-title="Evakuator"]').click();assert.equal(await page.evaluate(()=>window.__tow),1);
  await page.locator('[data-v22-top-title^="Yük"]').click();assert.equal(await page.evaluate(()=>window.__cargo),1);
  await page.locator('#austaMapEntry').click();assert.equal(await page.evaluate(()=>window.__map),1);
  const chargingCard=page.locator('#austaTopUrgentV24 [data-austa-charging-open]');assert.equal(await chargingCard.evaluate(node=>node.matches('.austa-v36-service-btn,[data-service],.service-card')),false);await chargingCard.click();assert.equal(await page.evaluate(()=>window.__legacyServiceClick||false),false);assert.equal(await page.locator('#austa-charging-dialog[aria-hidden="false"]').count(),1);

  const promotion=page.locator('#austaMobilePromotion');
  assert.equal(await promotion.locator('.v34-store').count(),2);
  assert.deepEqual(await promotion.locator('.v341-store-name').allTextContents(),['App Store','Google Play']);assert.deepEqual(await promotion.locator('.v341-store-state').allTextContents(),['Tətbiq hələ mağazada yayımlanmayıb','Tətbiq hələ mağazada yayımlanmayıb']);
  const contact=promotion.locator('[data-company-contact="promotion"]');
  assert.equal(await contact.locator('strong').innerText(),'USTALINE MMC');
  assert.equal(await contact.locator('.austa-contact-whatsapp').innerText(),'+994 99 234 27 62');
  assert.equal(await contact.locator('.austa-contact-email').innerText(),'austa@a-usta.az');assert.equal(await contact.locator('.austa-contact-whatsapp svg').count(),1);assert.equal(await contact.locator('.austa-contact-email svg').count(),1);
  assert.equal(await contact.locator('.austa-contact-copy p').innerText(),'Yalnız WhatsApp vasitəsilə — bizə yazın, sizə köməklik göstərək!');
  assert.equal(await page.locator('.v343-contact-strip').count(),0);
  const storesBox=await promotion.locator('.v34-stores').boundingBox(),contactBox=await contact.boundingBox();
  assert(contactBox.y>=storesBox.y+storesBox.height-1,'USTALINE contact block follows App Store and Google Play');

  const legalBar=page.locator('.v34-footer-bottom');
  assert.equal(await legalBar.locator('p').count(),3);
  assert.equal(await legalBar.locator('.v34-footer-copyright').innerText(),'© 2026 USTALINE MMC');
  assert.equal(await legalBar.locator('.v34-footer-disclaimer').innerText(),'Saytın administrasiyası reklam bannerlərinin və yerləşdirilmiş elanların məzmununa görə məsuliyyət daşımır.');
  assert.equal(await legalBar.locator('.v34-footer-locale').innerText(),'Azərbaycan dili · Avtomobil xidmətləri və elanlar');
  assert.equal(await page.locator('.v343-disclaimer').count(),0);
  assert.equal(await legalBar.evaluate(node=>getComputedStyle(node).backgroundColor),'rgb(255, 0, 0)');
  assert.equal(await legalBar.locator('p').evaluateAll(nodes=>nodes.every(node=>getComputedStyle(node).color==='rgb(255, 255, 255)')),true);
  const desktopCenters=await legalBar.locator('p').evaluateAll(nodes=>nodes.map(node=>{const box=node.getBoundingClientRect();return box.top+box.height/2}));
  assert(Math.max(...desktopCenters)-Math.min(...desktopCenters)<1,'copyright, disclaimer and language share one desktop row');

  await page.locator('#austa-charging-dialog [data-ac-close]').click();
  assert.equal(await page.locator('#austa-charging-dialog').evaluate(node=>node.hidden),true);
  assert.deepEqual(await page.evaluate(()=>{const footer=document.querySelector('#austaProfessionalFooter'),children=[...document.body.children];return children.slice(children.indexOf(footer)+1).filter(node=>{if(node.hidden)return false;const style=getComputedStyle(node),box=node.getBoundingClientRect();return style.display!=='none'&&style.visibility!=='hidden'&&box.width>0&&box.height>0}).map(node=>node.id||node.tagName.toLowerCase())}),[],'footer is the last visible content and the closed charging panel is out of flow');
  if(process.env.AUSTA_V494_SCREENSHOTS)fs.mkdirSync(process.env.AUSTA_V494_SCREENSHOTS,{recursive:true});
  for(const width of widths){await page.setViewportSize({width,height:1080});await page.waitForTimeout(40);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`horizontal scroll at ${width}px`);const expected=width>900?5:width>650?3:2;const columns=await page.locator('#austaTopUrgentV24').evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(/\s+/).length);assert.equal(columns,expected,`service card grid at ${width}px`);assert(await actions.locator('button').evaluateAll(nodes=>nodes.every(node=>node.scrollWidth<=node.clientWidth+1)),`search button text clipped at ${width}px`);const bar=page.locator('.v34-footer-bottom'),paragraphs=bar.locator('p');assert(await paragraphs.evaluateAll(nodes=>nodes.every(node=>node.scrollWidth<=node.clientWidth+1)),`legal text clipped at ${width}px`);if(width>650){const centers=await paragraphs.evaluateAll(nodes=>nodes.map(node=>{const box=node.getBoundingClientRect();return box.top+box.height/2}));assert(Math.max(...centers)-Math.min(...centers)<1,`legal fields leave desktop row at ${width}px`);}if(process.env.AUSTA_V494_SCREENSHOTS){await page.locator('#austaHomeSearch').screenshot({path:path.join(process.env.AUSTA_V494_SCREENSHOTS,`homepage-v495-filter-${width}.png`)});await bar.screenshot({path:path.join(process.env.AUSTA_V494_SCREENSHOTS,`homepage-v495-footer-${width}.png`)});await page.screenshot({path:path.join(process.env.AUSTA_V494_SCREENSHOTS,`homepage-v494-${width}.png`),fullPage:true});}}
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
