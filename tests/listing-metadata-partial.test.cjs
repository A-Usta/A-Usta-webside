const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const cp=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const html=require('./helpers/e2b-baseline.cjs').normalize(require('./helpers/v4224-service-flow-baseline.cjs').normalizeReviewedServiceUi(fs.readFileSync(path.join(root,'index.html'),'utf8')));
const baseline=cp.execFileSync('git',['show','a755d25b7ea953bec268bdcc105382330bc91c7b:index.html'],{cwd:root,encoding:'utf8',maxBuffer:6000000});
function script(html,id){const m=html.match(new RegExp('<script id="'+id+'">([\\s\\S]*?)</script>'));assert.ok(m,id);return m[1];}
function fixture(source=html){
 const state={writes:[],row:{id:'listing',owner_id:'owner',title:'Old',rating:4.8,reviews_count:57,latitude:40.4,longitude:49.8,year:2022,condition:'used',currency:'USD',experience:'10 years',message_contact:'contact'}};
 const sb={auth:{getSession:async()=>({data:{session:{user:{id:'owner'}}}})},from(table){
  const q={op:'read',filters:[],select(){return this},eq(k,v){this.filters.push([k,v]);return this},limit(){return this},single(){return this},insert(row){this.op='insert';this.row=row;return this},update(row){this.op='update';this.row=row;return this},then(resolve,reject){return Promise.resolve().then(()=>{
   if(table==='marketplace_listing_media')return {data:[],error:null};
   if(this.op==='read'){
    assert.ok(this.filters.some(([k,v])=>k==='id'&&v==='listing'));
    assert.ok(this.filters.some(([k,v])=>k==='owner_id'&&v==='owner'));
    return {data:{details:state.row.details??{}},error:null};
   }
   const row=JSON.parse(JSON.stringify(this.row));state.writes.push({table,row,filters:this.filters,op:this.op});Object.assign(state.row,row);return {data:{...state.row},error:null};
  }).then(resolve,reject)}};return q;}};
 const window={AUSTA_SUPABASE:sb,dispatchEvent(){}};
 const document={readyState:'loading',addEventListener(){},getElementById(){return null}};
 const context=vm.createContext({window,document,console,CustomEvent:class{},setTimeout(){},clearTimeout(){}});
 for(const file of ['assets/vehicle/technical.js','assets/vehicle/vin.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context);
 window.AUSTA_MARKETPLACE_CARD_DATA={salePayload:()=>({})};
 vm.runInContext(script(source,'austa-v153b-all-real-listing-router'),context);
 let form=script(source,'austa-v153c-real-listing-form-js');const end=form.lastIndexOf('})();');form=form.slice(0,end)+'window.__input=buildRouterInput;'+form.slice(end);vm.runInContext(form,context);
 return {state,api:window.AUSTA_V153,input:window.__input};
}
const marketplace=['parts','accessories','moto','special','bus','water','caravan','trailer','plate'];
for(const type of [...marketplace,'service','usta']){
 test(type+': sparse metadata update preserves absent columns and owner scope',async()=>{
  const f=fixture();await f.api.updateListing(type,'listing',{phone:'new',about:'text',price:15});
  const {row,filters}=f.state.writes.at(-1);
  for(const key of ['year','condition','currency','latitude','longitude','rating','reviews_count','experience','message_contact','details','title'])assert.ok(!Object.hasOwn(row,key),key);
  assert.equal(f.state.row.rating,4.8);assert.equal(f.state.row.reviews_count,57);assert.equal(f.state.row.latitude,40.4);assert.equal(f.state.row.currency,'USD');
  assert.ok(filters.some(([k,v])=>k==='owner_id'&&v==='owner'));assert.ok(filters.some(([k,v])=>k==='id'&&v==='listing'));
 });
}
for(const type of ['parts','service','usta'])for(const value of [undefined,null,false,0,'']){
 test(type+': explicit '+String(value)+' follows existing normalizers; undefined omitted',async()=>{
  const f=fixture();const input={description:value,about:value,latitude:value,longitude:value,rating:value,reviews_count:value};
  if(value===false){await assert.rejects(f.api.updateListing(type,'listing',input));assert.equal(f.state.writes.length,0);return;}
  await f.api.updateListing(type,'listing',input);const row=f.state.writes.at(-1).row;
  if(value===undefined){for(const k of ['latitude','longitude','rating','reviews_count','about','description'])assert.ok(!Object.hasOwn(row,k));return;}
  assert.equal(row.latitude,value===null||value===''?null:Number(value));
  const textKey=type==='parts'?'description':'about';assert.equal(row[textKey],value===null||value===''?null:String(value));
  if(type!=='parts'){assert.ok(!Object.hasOwn(row,'rating'));assert.ok(!Object.hasOwn(row,'reviews_count'));assert.equal(f.state.row.rating,4.8);assert.equal(f.state.row.reviews_count,57);}
 });
}
for(const [type,data,absent] of [
 ['parts',{part_name:'Filter'},['year','condition']],['accessories',{accessory_name:'Mat'},['year','condition']],
 ['bus',{brand:'Bus',model:'1'},['condition']],['plate',{plate_number:'10-AA-100'},['brand','model','year','condition']]
])test(type+': real form router does not synthesize missing controls',async()=>{
 const f=fixture(),input=f.input(type,{phone:'123',price:'25',region_address:'Bakı',details:{},...data});for(const key of absent)assert.ok(!Object.hasOwn(input,key),key);
 await f.api.updateListing(type,'listing',input);for(const key of absent)assert.ok(!Object.hasOwn(f.state.writes.at(-1).row,key),key);
});
test('present marketplace controls retain explicit clear and zero',async()=>{
 const f=fixture(),input=f.input('moto',{brand:'',model:'',year:'',condition:'',price:'0',details:{}});
 await f.api.updateListing('moto','listing',input);const row=f.state.writes.at(-1).row;
 for(const k of ['brand','model','year','condition'])assert.equal(row[k],null);assert.equal(row.price,0);
});
test('provider aliases retain zero and explicit clear',async()=>{
 const f=fixture();await f.api.updateListing('usta','listing',{reviews:0,hours:'',message:null,rating:0});const r=f.state.writes.at(-1).row;assert.ok(!Object.hasOwn(r,'reviews_count'));assert.ok(!Object.hasOwn(r,'rating'));assert.equal(f.state.row.reviews_count,57);assert.equal(f.state.row.rating,4.8);assert.equal(r.working_hours,null);assert.equal(r.message_contact,null);
});
test('service specialty-only update does not synthesize a title',async()=>{
 const f=fixture();await f.api.updateListing('service','listing',{specialty:'Repair'});assert.ok(!Object.hasOwn(f.state.writes.at(-1).row,'title'));
});
for(const type of [...marketplace,'service','usta'])test(type+': create payload defaults unchanged against approved base',async()=>{
 const current=fixture(),old=fixture(baseline),input={title:'Listing',name:'Name',phone:'123',price:25,specialty:'Repair'};
 await current.api.saveListing(type,input,{});await old.api.saveListing(type,input,{});
 const normalize=f=>{const row=f.state.writes.at(-1).row;delete row.published_at;delete row.rating;delete row.reviews_count;row.seller_profile_id??=null;return row;};assert.deepEqual(normalize(current),normalize(old));
});
test('protected scripts and modules unchanged outside P1.1G boundaries',()=>{
 require('./helpers/homepage-baseline.cjs').assertV4246Files();
 const runtimeSource=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const runtimeImport='<script src="assets/runtime/environment.js"></script>\n';
 assert.equal(runtimeSource.split(runtimeImport).length,2,'exact V4.6.1 guarded TEST runtime import in current source');
 const runtimeMediaApi="const AUSTA_LISTING_MEDIA_API =\n  window.AUSTA_ENVIRONMENT.apiBase();";
 assert.equal(runtimeSource.split(runtimeMediaApi).length,2,'exact V4.6.1 TEST-aware media API base in current source');
 assertP2D1Configuration();
 const categoryDelta='        "dealer",\n        "leasing",\n        "insurance",\n        "sober_driver"';
 assert.equal(html.split(categoryDelta).length,2,'exact V3.7 primary category additions in current HTML');
 const main=cp.execFileSync('git',['show','19c91a76502dad439811fa86d95af0fac922c88a:index.html'],{cwd:root,encoding:'utf8',maxBuffer:1e7});
 const blocks=text=>[...text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
 let normalized=require('./helpers/seller-integration-baseline.cjs').withoutSellerPresentation(require('./helpers/seller-integration-baseline.cjs').withBaselineOwnerDelete(html,main));
 normalized=normalized.replace('service_provider_listings:item.details?.service_category || item.provider_type','service_provider_listings:item.provider_type').replace(/,\n    leasing:'Lizinq şirkətləri',insurance:'Avtomobil sığorta şirkətləri',sober_driver:'Ayıq sürücü şirkətləri'/,'');
 const homepageBaseline=require('./helpers/homepage-baseline.cjs');
 normalized=homepageBaseline.normalizeV455Index(normalized);
 const v4252VideoPattern=/<script id="austa-v159-real-home-videos">([\s\S]*?)<\/script>/;
 const normalizedVideo=normalized.match(v4252VideoPattern),historicalVideo=main.match(v4252VideoPattern);
 assert.ok(normalizedVideo&&historicalVideo,'V4.25.2 video controller and historical baseline are present');
 assert.equal(require('node:crypto').createHash('sha256').update(normalizedVideo[1]).digest('hex'),'fd07e79026395e445c940bd51730b226c04a1bf7b3fd02ea7692ce451001e836','exact seller-normalized V4.25.2 video controller');
 normalized=normalized.replace(normalizedVideo[0],historicalVideo[0]);
 normalized=homepageBaseline.normalizeV4252IndexDelta(normalized);
 normalized=homepageBaseline.normalizeV4251IndexDelta(normalized);
 assert.equal(normalized.includes(categoryDelta),false,'historical baseline normalization removes the verified V3.7 category delta');
 const v154Pattern=/<script id="austa-v154e-global-promotion-pagination">[\s\S]*?<\/script>/;
 const v154=normalized.match(v154Pattern)?.[0];assert.ok(v154,'V154-E script remains present');
 require('./helpers/v4322-feed-contract.cjs').assertCanonicalFeedIntegration(fs.readFileSync(path.join(root,'index.html'),'utf8'));
 const historicalV154=main.match(v154Pattern)?.[0];assert.ok(historicalV154,'historical V154-E baseline remains present');
 // V4.3.22 replaces the old whole-table client loader with the exact-hash-pinned
 // server cursor feed. Compare all other inline scripts byte-for-byte.
 normalized=normalized.replace(v154,historicalV154);
 const v36Import='<script src="assets/marketplace/listing-detail-v36.js"></script>';if(normalized.includes(v36Import)){assert.equal(normalized.split(v36Import).length,2,'exact V3.6 detail module import');normalized=normalized.replace(v36Import,'');}
 // V3.9.1 removes only the V48 document-wide textContent click association.
 // Restore that exact reviewed baseline in this historical script comparison.
 const v48Pattern=/<script id="austa-v48-master">[\s\S]*?<\/script>/;
 const historicalV48=main.match(v48Pattern)?.[0],currentV48=html.match(v48Pattern)?.[0];assert.ok(historicalV48&&currentV48,'V48 script remains present');
 const legacyV48Binding=historicalV48.match(/function bindUstaCreate\(\)\{[\s\S]*?\n\}/)?.[0]+'\n';assert.ok(legacyV48Binding.trim(),'historical V48 click association is found');
 const oldV48Ready='document.addEventListener("DOMContentLoaded",()=>{addUstaListingType();bindUstaCreate();renderUstaListings();setTimeout(addUstaListingType,500);setTimeout(renderUstaListings,900)});';
 const newV48Ready='document.addEventListener("DOMContentLoaded",()=>{addUstaListingType();renderUstaListings();setTimeout(addUstaListingType,500);setTimeout(renderUstaListings,900)});';
 assert.equal(historicalV48.replace(legacyV48Binding,'').replace(oldV48Ready,newV48Ready),currentV48,'only the obsolete V48 click binding and its invocation were removed');
 // V4.19 initializes the existing V107 home panel synchronously so its
 // categories are present in the first paint. Normalize only that exact
 // readiness gate before the historical byte-for-byte script comparison.
 const v107Pattern=/<script id="austa-v107-final-home-js">[\s\S]*?<\/script>/;
 const historicalV107=main.match(v107Pattern)?.[0],currentV107=normalized.match(v107Pattern)?.[0];assert.ok(historicalV107&&currentV107,'V107 home script remains present');
 const historicalV107Ready=/if\(\s*document\.readyState ===\s*"loading"\s*\)\{\s*document\.addEventListener\(\s*"DOMContentLoaded",\s*initV107Home,\s*\{\s*once:true\s*\}\s*\);\s*\}else\{\s*initV107Home\(\);\s*\}/;
 const currentV107Ready=/initV107Home\(\);(?=\s*\}\)\(\);\s*<\/script>)/;
 const oldV107Match=historicalV107.match(historicalV107Ready),newV107Match=currentV107.match(currentV107Ready);assert.ok(oldV107Match,'exact historical V107 readiness gate is present');
 if(newV107Match)assert.equal(historicalV107.replace(oldV107Match[0],newV107Match[0]),currentV107,'V107 differs only by synchronous first-paint initialization');else assert.equal(currentV107,historicalV107,'V107 was already normalized to the historical readiness gate');
 normalized=normalized.replace(currentV107,historicalV107);
 const v421AccountGuard="if(!b||b.closest('#austaAccountModal'))return;";
 const v422AccountOrdersGuard="if(b.closest('#austaAccountModal')&&(b.matches('[data-page=\"orders\"],[data-order-view]')||/sifarişlərim|sifarislerim/i.test(b.innerText||b.textContent||'')))return;";
 if(normalized.includes(v421AccountGuard)){
  assert.equal(normalized.split(v421AccountGuard).length,2,'one exact V4.21 protected Usta account click guard');
  normalized=normalized.replace(v421AccountGuard,'if(!b)return;');
 }
 if(normalized.includes(v422AccountOrdersGuard)){
  assert.equal(normalized.split(v422AccountOrdersGuard).length,2,'one exact V4.22 account-orders routing guard');
  normalized=normalized.replace(v422AccountOrdersGuard,'');
 }
 const protectedClickStart=normalized.indexOf('function protectedClick(e)'),protectedClickEnd=normalized.indexOf("\nwindow.addEventListener('click',protectedClick",protectedClickStart);
 const protectedClickBlock=normalized.slice(protectedClickStart,protectedClickEnd);
 assert.ok(protectedClickStart>=0&&protectedClickEnd>protectedClickStart,'normalized protected Usta click handler');
 assert.equal(protectedClickBlock.split('if(!b)return;').length,2,'one normalized protected Usta click target guard');
 const v55Tag='<script id="austa-v55-protected-service-forms">';
 const v55Start=normalized.indexOf(v55Tag),v55End=normalized.indexOf('</script>',v55Start)+9;
 const historicalV55Start=main.indexOf(v55Tag),historicalV55End=main.indexOf('</script>',historicalV55Start)+9;
 assert.ok(v55Start>=0&&v55End>v55Start&&historicalV55Start>=0&&historicalV55End>historicalV55Start,'protected V55 form and historical comparison block');
 const normalizedV55=normalized.slice(v55Start,v55End);
 assert.equal(require('node:crypto').createHash('sha256').update(normalizedV55).digest('hex'),'1cd0abcbdd2208c7b4ec404660b9683a930ec7929bad54ea2711ec4e61151487','exact V4.22.4 protected form after reviewed-current normalization');
 normalized=normalized.replace(normalizedV55,main.slice(historicalV55Start,historicalV55End));
 const reviewedMarketplaceModuleImports=[
  '<script src="assets/marketplace/seller-intent.js"></script>',
  '<script src="assets/marketplace/listing-preview.js"></script>',
  '<script src="assets/marketplace/listing-lifecycle.js"></script>',
  '<script src="assets/marketplace/media-manager.js"></script>'
 ];
 for(const tag of reviewedMarketplaceModuleImports){
  const count=normalized.split(tag).length-1;
  assert.ok(count===0||count===1,'at most one exact reviewed V4.25.3 WEB presentation import: '+tag);
  if(count)normalized=normalized.replace(tag,'');
 }
 normalized=homepageBaseline.normalizeV4252HomeGrouping(normalized,main);
 const old=blocks(main),now=blocks(normalized);
 const scriptCounts=list=>{const counts=new Map();for(const block of list){const label=block[1].match(/\bid="([^"]+)"/)?.[1]||block[1].match(/\bsrc="([^"]+)"/)?.[1]||'(anonymous)';counts.set(label,(counts.get(label)||0)+1);}return counts;};
 const oldCounts=scriptCounts(old),nowCounts=scriptCounts(now),scriptDelta=[...new Set([...oldCounts.keys(),...nowCounts.keys()])].map(key=>[key,oldCounts.get(key)||0,nowCounts.get(key)||0]).filter(([,before,after])=>before!==after);
 assert.equal(now.length,old.length,'historical script-block count delta: '+JSON.stringify(scriptDelta));
 const accountController=now.find(block=>block[1].includes('id="austa-v39-account-js"'));
 assert.ok(accountController,'reviewed Account controller is present');
 assert.equal(require('node:crypto').createHash('sha256').update(accountController[2]).digest('hex'),'123cc5a925eac0cb62027f42884177cf71de0215a10832a4872a159f7d350825','exact Account controller after OTP-only normalization to V4.3.15 history');
 const v461InlineHashesById={
  'austa-v153b-all-real-listing-router':'197ef5a2bc89a70c98294e20036ba2a0da7a02f3c8e9c5e8c699fd2625efdf0e',
  'austa-v153c-real-listing-form-js':'0a289317855af5ead88e1387ae1df3870b5e4eb865489bf425cd64476b3598c7',
  'austa-v153d-14-category-media-js':'214976822bca2b9edd100c065befa8104851774cd3d542b3de5629fa24413842'
 };
 for(let i=0;i<old.length;i++){
  if(now[i][1].includes('id="austa-v39-account-js"'))continue;
  const v461Id=now[i][1].match(/\bid="([^"]+)"/)?.[1];
  if(Object.hasOwn(v461InlineHashesById,v461Id)){
   assert.equal(require('node:crypto').createHash('sha256').update(now[i][0]).digest('hex'),v461InlineHashesById[v461Id],'exact reviewed V4.6.1 inline contract '+v461Id);
   continue;
  }
  assert.equal(now[i][0],old[i][0]);
 }
 assert.deepEqual(Object.keys(v461InlineHashesById).sort(),['austa-v153b-all-real-listing-router','austa-v153c-real-listing-form-js','austa-v153d-14-category-media-js'].sort(),'only the three reviewed V4.6.1 inline modules receive explicit fingerprints');
 require('./helpers/server-key-baseline.cjs').assertConfig();
 const changed=cp.execFileSync('git',['diff','--name-only','19c91a76502dad439811fa86d95af0fac922c88a','--','assets','backend',':(exclude)backend/a-usta56/tools/v453-final-e2e.ps1',':(exclude)backend/a-usta56/tools/v4222-test-runner.ps1',':(exclude)backend/a-usta56/tools/v4224-functional-e2e.mjs',':(exclude)backend/a-usta56/tools/v4224-load-test.sql',':(exclude)backend/a-usta56/tools/v4225-live-e2e.mjs',':(exclude).github/workflows/v39-service-category-discovery.yml',...require('./helpers/homepage-baseline.cjs').v416ExactAssetExclusions,...require('./helpers/homepage-baseline.cjs').v4241ExactScopeExclusions,...require('./helpers/homepage-baseline.cjs').v4245ExactScopeExclusions,...require('./helpers/homepage-baseline.cjs').v4246ExactScopeExclusions,...require('./helpers/homepage-baseline.cjs').v4251ExactScopeExclusions,...require('./helpers/homepage-baseline.cjs').v4252ExactScopeExclusions,':(exclude)assets/homepage/google-play-v419.webp'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean);
 require('./helpers/personal-account-baseline.cjs').assertSellerMount(fs.readFileSync(path.join(root,'assets/marketplace/seller-verification.js'),'utf8'));
 assert.deepEqual(changed.filter(p=>!require('./helpers/homepage-baseline.cjs').isReviewedFile(p)&&!['backend/a-usta56/src/config/privileged-fetch.ts','backend/a-usta56/tests/privileged-fetch.test.ts','backend/a-usta56/src/config/supabase.ts','assets/account/my-vehicles.js','assets/account/my-vehicles.css','assets/account/vehicle-data.js','assets/account/maintenance-reminders.js','assets/account/personal-account.js','assets/account/personal-account.css','assets/marketplace/seller-verification.js','assets/marketplace/seller-intent.js','assets/marketplace/media-manager.js','assets/marketplace/listing-preview.js','assets/marketplace/listing-lifecycle.js','assets/marketplace/listing-detail.js','backend/a-usta56/tests/listing-media.test.ts','backend/a-usta56/src/config/server.ts','backend/a-usta56/src/routes/provider-service-tariffs.ts','backend/a-usta56/.env.example','backend/a-usta56/src/config/cors.ts','backend/a-usta56/src/config/env.ts','backend/a-usta56/tests/cors.test.ts','backend/a-usta56/src/diagnostics/foundation.ts','backend/a-usta56/src/diagnostics/admission.ts','backend/a-usta56/src/authority/worker.ts','backend/a-usta56/tests/durable-uploads.test.ts','backend/a-usta56/src/authority/reconcile-uploads.ts','backend/a-usta56/src/authority/upload-reservations.ts','backend/a-usta56/src/authority/durable-quotas.ts','backend/a-usta56/src/routes/listing-media.ts','backend/a-usta56/src/routes/service-orders.ts','backend/a-usta56/src/validation/service-orders.ts','backend/a-usta56/tests/service-orders.test.ts','backend/a-usta56/package.json','backend/a-usta56/package-lock.json','backend/a-usta56/.gitignore','backend/a-usta56/tools/test-auth-bootstrap.mjs','backend/a-usta56/tools/test-auth-bootstrap.test.mjs','backend/a-usta56/tools/v4222-test-runner.ps1','backend/a-usta56/src/routes/google-places.ts','backend/a-usta56/tests/google-places.test.ts','backend/a-usta56/src/payments/provider.ts','backend/a-usta56/tests/payment-provider.test.ts','backend/a-usta56/src/notifications/push-worker.ts','backend/a-usta56/src/notifications/worker.ts','backend/a-usta56/src/notifications/worker-gate.ts','supabase/migrations/20261201100000_v474_notification_outbox_realtime.sql'].includes(p)),[]);
});
for(const type of ['cars','rent'])test(type+': existing Vehicle technical partial update retained',async()=>{
 const f=fixture();await f.api.updateListing(type,'listing',{phone:'123',mileage:0});const r=f.state.writes.at(-1).row;
 assert.equal(r.mileage,0);for(const k of ['year','latitude','longitude','engine_volume','horsepower','has_video'])assert.ok(!Object.hasOwn(r,k),k);
});
test('213-brand / 822-model shared catalog retained',()=>{
 const c=vm.createContext({window:{}});vm.runInContext(fs.readFileSync(path.join(root,'assets/vehicle/catalog.js'),'utf8'),c);
 const catalog=c.window.AUSTA_VEHICLE_CATALOG;assert.equal(catalog.brands.length,213);assert.equal(Object.values(catalog.models).reduce((n,m)=>n+m.length,0),822);
});

// P2.D.1 exact reviewed configuration, including newly introduced files.
function assertP2D1Configuration(){
 require('./helpers/e2b-baseline.cjs').assertScope();
 const reviewed={
  "backend/a-usta56/src/diagnostics/admission.ts": "02d2cee6a650ffd3962ba39b4a284bd62540b756c7ece2ba8b3390e0f6b4ee8b",
  "backend/a-usta56/src/routes/listing-media.ts": "c5856ed33bac19d6f0a30b4cb4dc30e0a8831712af949350a1fc61021b9bdbe8",
  "backend/a-usta56/src/config/server.ts": "3d02e1e30e031f64f82b56e9f7b5203b6af545d8b4adfeb2d96dcd063f1808d2",
  "backend/a-usta56/src/routes/provider-service-tariffs.ts": "2f0c25a1c89d29935578eb9f0f42e1259d96204e6b3f465b7387eb972a322291",
  "backend/a-usta56/src/notifications/worker-gate.ts": "f6ba58b0ecde70a3baf63fd7db3a200e6cc8d0684b276c7e3fa1f90868640dcc",
  "backend/a-usta56/.env.example": "d18549a278fc9fd5b95e57243b423d8f6ba8a44942be50221e5c82e616149fdc",
  "backend/a-usta56/src/config/cors.ts": "24b3ffa59a096bfb74c42e26fa2c76e1a8e95dbe747e9383deb0a3eb65082c7e",
  "backend/a-usta56/src/config/env.ts": "cce30ee7759f81465f19d3edaf7cc462df2cce84ac89a29dc8366a5001394807",
  "backend/a-usta56/tests/cors.test.ts": "bb91f9f8bc1c02146ab6819d14615019e889d9f9494bebdae8ade6bd3587763c",
  "backend/a-usta56/src/diagnostics/foundation.ts": "fc6a6cdeda3f510326baf785c3c779d3ccc1719f52e1f1bdffde73437700acee",
  "backend/a-usta56/package.json": "248af11340cbc91db2e2960df06dd5a5982e8a5ef3ebfe1e114466ba1100bc18",
  "backend/a-usta56/package-lock.json": "fb3575fd4b25888badc2e0fd3192cba2f756a216d21d1c72c950e6506cfa9d19",
  "backend/a-usta56/.gitignore": "a459038af144bb649dd32c98f20e160838ec500ed5580fb1669ed0860196e140",
  ".node-version": "9185b9f67843cabfa8054f65ce47ce0b52036b0bfe07ae5a6b834d97cc127140",
  "backend/a-usta56/src/routes/google-places.ts": "9ce9199937878bc8b872d0754d02bf84347da8bcab5bc9e41814c95513d2772f",
  "backend/a-usta56/tests/google-places.test.ts": "d9c142e527c6c59960124e5769218fb26362c4164e8695e3102be588484b374f",
  ".github/workflows/main.yml": "c018434015ffff24bd328aebcb4d87198b2ef8db767d83fd226aa0c42cf53518"
};
 // V4.70 security review: only these exact existing runtime fingerprints advance.
 const v470Reviewed={
  "backend/a-usta56/src/diagnostics/admission.ts": "752dd8ad417dcd805ce44d1ad3b00fddbaaf819a4e15852a00b5fb302aa2ba6d",
  "backend/a-usta56/src/diagnostics/foundation.ts": "612886f01dcd2d42b8716739caa6a8dd4dd904ca762fbba32ea952d61950b636",
  "backend/a-usta56/src/middleware/auth.ts": "96bdac82ec949a78b8720feda0c1a8d5a9306dc80c742135c8a8aaed70ba67e0",
 };
 for(const [file,sha256] of Object.entries({...reviewed,...v470Reviewed})){
  assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),sha256,file);
 }
}
test('P2.D.1 approved dependency/runtime files retain exact reviewed contents',assertP2D1Configuration);
test('Full Regression dispatch uses the checked out commit and main merge base in all authority gates',()=>{
 const workflow=fs.readFileSync(path.join(root,'.github/workflows/main.yml'),'utf8');
 assert.equal((workflow.match(/EVENT_NAME" == "workflow_dispatch"/g)||[]).length,3);
 assert.equal((workflow.match(/base="\$\(git merge-base "\$authority" "\$head"\)"/g)||[]).length,3);
});
