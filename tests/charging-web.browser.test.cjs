const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const browserAvailable=fs.existsSync(chromium.executablePath());

test('web charging CTA renders company-wide monthly packages and an empty real directory without fabricated stations',{skip:!browserAvailable},async()=>{
  const browser=await chromium.launch({args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('https://charging.test/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head></head><body><div id="serviceGrid"></div></body></html>'}));
    await page.goto('https://charging.test/');
    await page.evaluate(()=>{
      const plans=[
        {plan_code:'START',display_name:'START',monthly_price_minor:1990,min_stations:1,max_stations:3,trial_days:30,reservation_commission_bps:0,included_features:[],is_active:true},
        {plan_code:'BUSINESS',display_name:'BİZNES',monthly_price_minor:4990,min_stations:4,max_stations:10,trial_days:30,reservation_commission_bps:0,included_features:[],is_active:true},
        {plan_code:'NETWORK',display_name:'ŞƏBƏKƏ',monthly_price_minor:9990,min_stations:11,max_stations:null,trial_days:30,reservation_commission_bps:0,included_features:[],is_active:true},
      ];
      window.AUSTA_SUPABASE={
        from(table){let row={table,limit:300};const q={select(){return q},eq(){return q},order(){return q},limit(n){row.limit=n;return q},maybeSingle(){return q},then(resolve,reject){return Promise.resolve({data:table==='charging_subscription_plans'?plans:table==='charging_public_stations'?[]:null,error:null}).then(resolve,reject)}};return q;},
        auth:{getUser:async()=>({data:{user:null},error:null})},storage:{from(){return{getPublicUrl(path){return{data:{publicUrl:'https://storage.test/'+path}}}}}},rpc:async()=>({data:null,error:null})
      };
    });
    await page.addScriptTag({content:`document.addEventListener('click',event=>{const legacy=event.target.closest('.austa-v36-service-btn,[data-service],.service-card');if(legacy){window.__legacyServiceClick=true;event.stopImmediatePropagation();}},true);`});
    await page.addScriptTag({path:path.join(root,'assets/charging/charging.js')});
    await page.addStyleTag({path:path.join(root,'assets/charging/charging.css')});
    assert.equal(await page.locator('#serviceGrid [data-austa-charging-open]').count(),1);
    const trigger=page.locator('#serviceGrid [data-austa-charging-open]');
    assert.equal(await trigger.evaluate(node=>node.matches('.austa-v36-service-btn,[data-service],.service-card')),false);
    await trigger.click();
    assert.equal(await page.evaluate(()=>window.__legacyServiceClick||false),false);
    await page.locator('#austa-charging-dialog[aria-hidden="false"]').waitFor();
    const visual=await page.locator('#austa-charging-dialog').evaluate(node=>({shell:getComputedStyle(node.querySelector('.ac-shell')).backgroundColor,activeTab:getComputedStyle(node.querySelector('.ac-tabs button[aria-pressed="true"]')).backgroundColor,mapHeight:getComputedStyle(node.querySelector('.ac-map')).height}));
    assert.deepEqual(visual,{shell:'rgb(244, 246, 248)',activeTab:'rgb(23, 98, 68)',mapHeight:'260px'},'WEB charging interior follows the MOBILE visual palette and compact map scale');
    const text=await page.locator('#austa-charging-dialog').innerText();
    for(const expected of ['START','19,90 AZN / ay','1–3 məntəqə','BİZNES','49,90 AZN / ay','4–10 məntəqə','ŞƏBƏKƏ','99,90 AZN / ay','0% rezervasiya komissiyası','Hələ ictimai məntəqə yoxdur'])assert(text.includes(expected),`missing ${expected}`);
    assert.equal(await page.locator('#austa-charging-dialog .ac-station').count(),0);
    assert.equal(await page.locator('#austa-charging-dialog [data-ac-tab="directory"]').count(),1);
    assert.equal(await page.locator('#austa-charging-dialog [data-ac-tab="operator"]').count(),1);
    assert.equal(await page.locator('#austa-charging-dialog').evaluate(node=>node.hidden),false);
    await page.locator('#austa-charging-dialog [data-ac-close]').click();
    assert.equal(await page.locator('#austa-charging-dialog').evaluate(node=>node.hidden),true);
    assert.equal(await page.locator('#austa-charging-dialog').getAttribute('aria-hidden'),'true');
    assert.equal(await page.evaluate(()=>document.body.style.overflow),'');
    await trigger.press('Enter');
    await page.locator('#austa-charging-dialog[aria-hidden="false"]').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#austa-charging-dialog').evaluate(node=>node.hidden),true);
  }finally{await browser.close();}
});

const {execFileSync}=require('node:child_process');

test('real homepage loads all six service cards with GitHub Pages base path and opens the charging panel',async()=>{
  const screenshotDir=process.env.AUSTA_V498_SCREENSHOTS||path.join(require('node:os').tmpdir(),'austa-v498-service-cards');
  fs.mkdirSync(screenshotDir,{recursive:true});
  const baselineSha=execFileSync('git',['merge-base','HEAD','origin/main'],{cwd:root,encoding:'utf8'}).trim();
  const changedFiles=['index.html','assets/homepage/homepage.js','assets/homepage/homepage.css','assets/homepage/premium-homepage.css','assets/homepage/premium-homepage.js','assets/homepage/v48-homepage.css','assets/charging/charging.js','assets/runtime/environment.js'];
  const parentFiles=new Map(changedFiles.map(file=>[file,execFileSync('git',['show',baselineSha+':'+file],{cwd:root,encoding:'utf8',maxBuffer:10_000_000})]));
  const browser=await chromium.launch({args:['--no-sandbox']});
  try{
    const context=await browser.newContext({viewport:{width:1920,height:1080},serviceWorkers:'block'});
    let version='before';
    const failedLocalAssets=[];
    await context.route('https://**',route=>route.abort());
    // The staged vanity host is not yet activated. Keep all real HTTPS blocked,
    // and exercise the PostgREST error path with an explicit, offline fixture.
    const chargingPlanRequests=[];
    await context.route(url=>url.origin==='https://a-usta.supabase.co'&&['/rest/v1/charging_subscription_plans','/rest/v1/charging_public_stations'].includes(url.pathname),async route=>{
      const request=route.request();
      const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET, OPTIONS','access-control-allow-headers':request.headers()['access-control-request-headers']||'apikey, authorization, x-client-info, accept-profile, content-type'};
      if(request.method()==='OPTIONS')return route.fulfill({status:204,headers});
      assert.equal(request.method(),'GET','charging plan fixture permits read-only requests');
      if(new URL(request.url()).pathname==='/rest/v1/charging_public_stations')return route.fulfill({status:200,headers,contentType:'application/json',body:'[]'});
      chargingPlanRequests.push(request.url());
      return route.fulfill({status:404,headers,contentType:'application/json',body:JSON.stringify({code:'PGRST205',details:null,hint:null,message:"Could not find the table 'public.charging_subscription_plans' in the schema cache"})});
    });
    await context.route('http://austa.test/**',async route=>{
      const pathname=decodeURIComponent(new URL(route.request().url()).pathname);
      if(!pathname.startsWith('/A-Usta-webside/')){await route.fulfill({status:404,body:'Not Found'});return;}
      let relative=pathname.slice('/A-Usta-webside/'.length);
      if(!relative||relative.endsWith('/'))relative+='index.html';
      const filename=path.resolve(root,relative);
      if(!filename.startsWith(root+path.sep)){await route.fulfill({status:403,body:'Forbidden'});return;}
      let content;
      try{content=version==='before'&&parentFiles.has(relative)?parentFiles.get(relative):fs.readFileSync(filename);}catch{await route.fulfill({status:404,body:'Not Found'});return;}
      const ext=path.extname(filename).toLowerCase();
      const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml'};
      await route.fulfill({status:200,contentType:types[ext]||'application/octet-stream',body:content});
    });
    async function openRealPage(which){
      version=which;
      const page=await context.newPage();
      page.on('response',response=>{const u=new URL(response.url());if(u.hostname==='austa.test'&&/\.(?:css|js|webp|png|jpe?g|svg)$/i.test(u.pathname)&&response.status()>=400)failedLocalAssets.push(u.pathname+': '+response.status());});
      const response=await page.goto('http://austa.test/A-Usta-webside/',{waitUntil:'domcontentloaded'});
      assert.equal(response.status(),200);
      await page.locator('#austaTopUrgentV24').waitFor();
      try{await page.waitForFunction(expected=>{const count=document.querySelectorAll('#austaTopUrgentV24 > *').length;return expected===null?count>=3:count===expected;},which==='before'?null:6);}catch(error){const state=await page.evaluate(()=>({count:document.querySelectorAll('#austaTopUrgentV24 > *').length,cards:[...document.querySelectorAll('#austaTopUrgentV24 > *')].map(node=>node.innerText),readyState:document.readyState,scripts:[...document.scripts].map(node=>node.getAttribute('src')).filter(Boolean)}));throw new Error(`Service card render timed out for ${which}: ${JSON.stringify(state)}; ${error.message}`);}
      const requiredStyles=['/assets/homepage/homepage.css','/assets/homepage/premium-homepage.css','/assets/homepage/service-experience.css','/assets/homepage/v48-homepage.css','/assets/charging/charging.css'];try{await page.waitForFunction(paths=>paths.every(path=>[...document.styleSheets].some(sheet=>sheet.href?.includes(path)&&(()=>{try{return sheet.cssRules.length>0;}catch{return false;}})())),requiredStyles,{timeout:15000});}catch(error){const state=await page.evaluate(()=>[...document.styleSheets].map(sheet=>({href:sheet.href,disabled:sheet.disabled,ruleCount:(()=>{try{return sheet.cssRules.length;}catch(e){return e.name+': '+e.message;}})()})));throw new Error(`Stylesheet readiness timed out for ${which}: ${JSON.stringify(state)}; failed assets: ${failedLocalAssets.join(', ')}; ${error.message}`);}
      await page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
      return page;
    }
    const cardSelector='#austaTopUrgentV24';
    const before=await openRealPage('before');
    await before.locator(cardSelector).screenshot({path:path.join(screenshotDir,'service-cards-before.png')});
    await before.close();
    failedLocalAssets.length=0; // Ignore known root-relative 404s in the historical baseline; validate only the fixed page.
    const page=await openRealPage('after');
    const details=await page.locator(cardSelector).evaluate(async grid=>{
      const cards=[...grid.children];
      const loadImage=src=>new Promise(resolve=>{const image=new Image();image.onload=()=>resolve({src,loaded:true,width:image.naturalWidth,height:image.naturalHeight});image.onerror=()=>resolve({src,loaded:false,width:0,height:0});image.src=src;});
      const result=cards.map(card=>{
        const before=getComputedStyle(card,'::before');
        const icon=card.querySelector('.service-icon');
        const iconBackground=icon?getComputedStyle(icon).backgroundImage:'';
        const image=card.querySelector('img');
        const background=before.backgroundImage;
        const source=background.match(/url\(["']?(.*?)["']?\)/)?.[1]||'';
        const cardRect=card.getBoundingClientRect(),iconRect=icon?.getBoundingClientRect();return {text:card.innerText||'',id:card.id||'',service:card.getAttribute('data-v22-top-title')||'',diagnostic:card.dataset.v417Diagnostic||'',href:card.getAttribute('href')||'',tagName:card.tagName,chargingOpen:card.getAttribute('data-austa-charging-open'),cardPosition:getComputedStyle(card).position,iconOffsetParentIsCard:!!icon&&icon.offsetParent===card,cardRect:{left:cardRect.left,top:cardRect.top,right:cardRect.right,bottom:cardRect.bottom},iconDisplay:icon?getComputedStyle(icon).display:'none',iconRect:iconRect?{left:iconRect.left,top:iconRect.top,right:iconRect.right,bottom:iconRect.bottom,width:iconRect.width,height:iconRect.height}:null,background,source,beforeWidth:before.width,beforeHeight:before.height,beforeTop:before.top,beforeBottom:before.bottom,beforeDisplay:before.display,iconBackground,imageSrc:image?.currentSrc||'',imageLoaded:!!image?.complete&&image.naturalWidth>0};
      });
      const loaded=await Promise.all(result.filter(item=>item.source.startsWith('http')).map(item=>loadImage(item.source)));
      return {cards:result,loaded};
    });
    assert.equal(details.cards.length,6,'ana səhifədə altı xidmət kartı olmalıdır');
    const mechanic=details.cards.find(card=>card.id==='v34MechanicEntry'),tow=details.cards.find(card=>card.service.toLocaleLowerCase('az-AZ').includes('evakuator')),cargo=details.cards.find(card=>card.service.toLocaleLowerCase('az-AZ').includes('yük')),map=details.cards.find(card=>card.id==='austaMapEntry'),charging=details.cards.find(card=>card.chargingOpen==='true'),diagnostic=details.cards.find(card=>card.diagnostic==='true');
    const missing=[['Usta çağır',mechanic],['Evakuator',tow],['Yükdaşıma',cargo],['Yaxın xidmətlər',map],['Elektrik şarj',charging],['Diaqnostika',diagnostic]].filter(([,item])=>!item).map(([name])=>name);
    assert.deepEqual(missing,[],'çatışmayan xidmət kartları: '+missing.join(', '));
    assert.equal(diagnostic.tagName,'A');assert.equal(diagnostic.href,'https://www.carcarekiosk.com/');assert.match(diagnostic.text,/Avtomobilinizdəki/i);assert.match(diagnostic.background,/avtoservisler\.webp/);
    assert.equal(mechanic.tagName,'BUTTON');
    assert.equal(mechanic.chargingOpen,null);
    assert.doesNotMatch(mechanic.iconBackground,/data:image\/svg\+xml/,'şarj ikonu usta kartına tətbiq edilməməlidir');
    assert.equal(charging.tagName,'ARTICLE');
    assert.equal(charging.chargingOpen,'true');
    assert.equal(charging.cardPosition,'relative','charging card establishes the icon containing block');
    if(charging.iconRect.width>0&&charging.iconRect.height>0){
      assert.equal(charging.iconOffsetParentIsCard,true,'visible charging icon offsetParent is its own card');
      assert(charging.iconRect.left>=charging.cardRect.left&&charging.iconRect.top>=charging.cardRect.top&&charging.iconRect.right<=charging.cardRect.right&&charging.iconRect.bottom<=charging.cardRect.bottom,'visible charging icon stays within its card bounds');
    }else{
      assert.equal(charging.iconDisplay,'none','the photo-card presentation intentionally hides the legacy icon');
      assert.match(charging.background,/v417-stations\.webp/,'photo-card presentation shows the station photo');
    }
    assert.match(mechanic.background,/usta-profilleri\.webp/);
    assert.doesNotMatch(mechanic.background,/charg|elektr|yukdasima|evakuator/i);
    assert.match(tow.background,/evakuator\.webp/);
    assert.match(cargo.background,/yukdasima\.webp/);
    assert.match(map.background,/butun-funksiyalar\.webp/,'xəritə kartı mobil Bugatti şəklindən istifadə edir');
    assert.match(charging.iconBackground,/data:image\/svg\+xml/,'şarj kartı yalnız mövcud şarj təsvirindən istifadə etməlidir');
    for(const item of [mechanic,tow,cargo,map,charging,diagnostic]){
      const cardWidth=item.cardRect.right-item.cardRect.left,cardHeight=item.cardRect.bottom-item.cardRect.top;
      assert(Math.abs(Number.parseFloat(item.beforeWidth)-cardWidth)<3,'fon şəkli kartın enini doldurmalıdır: '+item.service);
      assert(Math.abs(Number.parseFloat(item.beforeHeight)-cardHeight)<3,'fon şəkli kartın hündürlüyünü doldurmalıdır: '+item.service);
      assert.equal(Number.parseFloat(item.beforeTop),0,'fon kartın yuxarı kənarından başlamalıdır: '+item.service);
      assert.equal(Number.parseFloat(item.beforeBottom),0,'fon kartın aşağı kənarına çatmalıdır: '+item.service);
      assert.equal(item.beforeDisplay,'block');
      assert(item.source.includes('/A-Usta-webside/assets/austa-home/'),'şəkil GitHub Pages baza yolundan yüklənməlidir');
    }
    assert.equal(details.loaded.length,6);assert(details.loaded.some(image=>image.src.includes('v417-stations.webp')));assert(details.loaded.some(image=>image.src.includes('avtoservisler.webp')));assert(details.loaded.some(image=>image.src.includes('butun-funksiyalar.webp')));
    for(const image of details.loaded)assert.equal(image.loaded,true,'xidmət kartının background şəkli yüklənməlidir: '+image.src);
    assert.deepEqual(failedLocalAssets,[]);
    await page.locator(cardSelector).screenshot({path:path.join(screenshotDir,'service-cards-after.png')});
    await page.locator('#v34MechanicEntry').screenshot({path:path.join(screenshotDir,'usta-call-card.png')});
    await page.locator('#austaTopUrgentV24 > article[data-austa-charging-open="true"]').screenshot({path:path.join(screenshotDir,'electric-charging-card.png')});
    await page.locator(cardSelector+' [data-austa-charging-open]').click();
    const dialog=page.locator('#austa-charging-dialog[aria-hidden="false"]');
    await dialog.waitFor();
    await dialog.locator('[data-ac-retry]').waitFor({state:'visible'});
    assert(chargingPlanRequests.length>0,'charging panel must request plans from the exact staged vanity host');
    const errorText=await dialog.innerText();
    assert.match(errorText,/Could not find the table 'public\.charging_subscription_plans' in the schema cache/);
    assert.match(errorText,/Yenidən cəhd et/);
    assert.match(errorText,/PGRST205/);
    assert.equal(await dialog.locator('.ac-station').count(),0,'real məlumat gəlmədikdə uydurma stansiya göstərilməməlidir');
    await dialog.screenshot({path:path.join(screenshotDir,'charging-panel.png')});
    const initialPlanRequests=chargingPlanRequests.length;
    await Promise.all([
      page.waitForRequest(request=>request.method()==='GET'&&new URL(request.url()).origin==='https://a-usta.supabase.co'&&new URL(request.url()).pathname==='/rest/v1/charging_subscription_plans'),
      dialog.locator('[data-ac-retry]').click()
    ]);
    await page.locator('#austa-charging-dialog[aria-hidden="false"] [data-ac-retry]').waitFor();
    assert(chargingPlanRequests.length>initialPlanRequests,'retry requests the plans again');
    assert.match(await dialog.innerText(),/PGRST205/);
    await page.close();
    await context.close();
  }finally{await browser.close();}
});
