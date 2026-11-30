const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const cp=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const html=require('./helpers/e2b-baseline.cjs').normalize(fs.readFileSync(path.join(root,'index.html'),'utf8'));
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
 assertP2D1Configuration();
 const categoryDelta='        "dealer",\n        "leasing",\n        "insurance",\n        "sober_driver"';
 assert.equal(html.split(categoryDelta).length,2,'exact V3.7 primary category additions in current HTML');
 const main=cp.execFileSync('git',['show','19c91a76502dad439811fa86d95af0fac922c88a:index.html'],{cwd:root,encoding:'utf8',maxBuffer:1e7});
 const blocks=text=>[...text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
 let normalized=require('./helpers/seller-integration-baseline.cjs').withoutSellerPresentation(require('./helpers/seller-integration-baseline.cjs').withBaselineOwnerDelete(html,main));
 normalized=normalized.replace('service_provider_listings:item.details?.service_category || item.provider_type','service_provider_listings:item.provider_type').replace(/,\n    leasing:'Lizinq şirkətləri',insurance:'Avtomobil sığorta şirkətləri',sober_driver:'Ayıq sürücü şirkətləri'/,'');
 assert.equal(normalized.includes(categoryDelta),false,'historical baseline normalization removes the verified V3.7 category delta');
 const v154Pattern=/<script id="austa-v154e-global-promotion-pagination">[\s\S]*?<\/script>/;
 const v154=normalized.match(v154Pattern)?.[0];assert.ok(v154,'V154-E script remains present');
 require('./helpers/v4322-feed-contract.cjs').assertCanonicalFeedIntegration(fs.readFileSync(path.join(root,'index.html'),'utf8'));
 const historicalV154=main.match(v154Pattern)?.[0];assert.ok(historicalV154,'historical V154-E baseline remains present');
 // V4.3.22 replaces the old whole-table client loader with the exact-hash-pinned
 // server cursor feed. Compare all other inline scripts byte-for-byte.
 normalized=normalized.replace(v154,historicalV154);
 const v36Import='<script src="assets/marketplace/listing-detail-v36.js"></script>';if(normalized.includes(v36Import)){assert.equal(normalized.split(v36Import).length,2,'exact V3.6 detail module import');normalized=normalized.replace(v36Import,'');}
 const runtimeImport='<script src="assets/runtime/environment.js"></script>';assert.equal(normalized.split(runtimeImport).length,2,'exact V4.6.1 guarded TEST runtime import');normalized=normalized.replace(runtimeImport,'');
 const runtimeMediaApi="const AUSTA_LISTING_MEDIA_API =\n  window.AUSTA_ENVIRONMENT.apiBase();";assert.equal(normalized.split(runtimeMediaApi).length,2,'exact V4.6.1 TEST-aware media API base');normalized=normalized.replace(runtimeMediaApi,"const AUSTA_LISTING_MEDIA_API =\n  'https://a-usta-webside.onrender.com';");
 // V3.9.1 removes only the V48 document-wide textContent click association.
 // Restore that exact reviewed baseline in this historical script comparison.
 const v48Pattern=/<script id="austa-v48-master">[\s\S]*?<\/script>/;
 const historicalV48=main.match(v48Pattern)?.[0],currentV48=html.match(v48Pattern)?.[0];assert.ok(historicalV48&&currentV48,'V48 script remains present');
 const legacyV48Binding=historicalV48.match(/function bindUstaCreate\(\)\{[\s\S]*?\n\}/)?.[0]+'\n';assert.ok(legacyV48Binding.trim(),'historical V48 click association is found');
 const oldV48Ready='document.addEventListener("DOMContentLoaded",()=>{addUstaListingType();bindUstaCreate();renderUstaListings();setTimeout(addUstaListingType,500);setTimeout(renderUstaListings,900)});';
 const newV48Ready='document.addEventListener("DOMContentLoaded",()=>{addUstaListingType();renderUstaListings();setTimeout(addUstaListingType,500);setTimeout(renderUstaListings,900)});';
 assert.equal(historicalV48.replace(legacyV48Binding,'').replace(oldV48Ready,newV48Ready),currentV48,'only the obsolete V48 click binding and its invocation were removed');
 const old=blocks(main),now=blocks(normalized);assert.equal(now.length,old.length);
 const accountController=now.find(block=>block[1].includes('id="austa-v39-account-js"'));
 assert.ok(accountController,'reviewed Account controller is present');
 assert.equal(require('node:crypto').createHash('sha256').update(accountController[2]).digest('hex'),'123cc5a925eac0cb62027f42884177cf71de0215a10832a4872a159f7d350825','exact Account controller after OTP-only normalization to V4.3.15 history');
 const v461InlineHashes={
  73:'a2dd1dcdddc9d0c505ed6fd1e0438722749dbc6269699af76ad7c004c6224776',
  74:'04df12b2d6d2b589fb1d1322223785cd4e328247c200cf3d08f09b938dfc9999',
  75:'dd3eed722a4f7e908988d796b14e209ab656094b8826f9f5cfc6e482ad2ca66b',
  76:'5e341ab386fdbb45ba547d880c77d55f65c2db735e40d5fdfa3962707f463235',
  77:'0864f9b616ee74b33457e6c3f544c464cec0182ee5f7e979dce43f27d2f005c6',
  79:'6a88aa918a9bb2412e89092c3b0539129c651d62fdb5f4b6a4fd8a4edb6cf777',
  88:'c699ebd6e6b2a9b8b908c432d463b6c4d3bfec717b52f51f31af4c0ca02e5406',
  91:'8a8cf66118672e24489113b817e25ded23e2351ebe9ea450024ed5a1cab4274b',
  100:'a58f4d946700b3377d35cab7c30ccaea72adb59d7de4fa46b0e9d14b6ee4a0c4'
 };
 for(let i=0;i<old.length;i++){
  if(now[i][1].includes('id="austa-v39-account-js"'))continue;
  if(['austa-v153b-all-real-listing-router','austa-v153c-real-listing-form-js','austa-v153d-14-category-media-js'].some(id=>now[i][1].includes(id)))continue;
  if(Object.hasOwn(v461InlineHashes,i)){assert.equal(require('node:crypto').createHash('sha256').update(now[i][0]).digest('hex'),v461InlineHashes[i],'exact reviewed V4.6.1 inline contract '+i);continue;}
  assert.equal(now[i][0],old[i][0]);
 }
 require('./helpers/server-key-baseline.cjs').assertConfig();
 const changed=cp.execFileSync('git',['diff','--name-only','19c91a76502dad439811fa86d95af0fac922c88a','--','assets','backend',':(exclude)backend/a-usta56/tools/v453-final-e2e.ps1',':(exclude).github/workflows/v39-service-category-discovery.yml'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean);
 require('./helpers/personal-account-baseline.cjs').assertSellerMount(fs.readFileSync(path.join(root,'assets/marketplace/seller-verification.js'),'utf8'));
 assert.deepEqual(changed.filter(p=>!require('./helpers/homepage-baseline.cjs').isReviewedFile(p)&&!['backend/a-usta56/src/config/privileged-fetch.ts','backend/a-usta56/tests/privileged-fetch.test.ts','backend/a-usta56/src/config/supabase.ts','assets/account/my-vehicles.js','assets/account/my-vehicles.css','assets/account/vehicle-data.js','assets/account/maintenance-reminders.js','assets/account/personal-account.js','assets/account/personal-account.css','assets/marketplace/seller-verification.js','assets/marketplace/seller-intent.js','assets/marketplace/media-manager.js','assets/marketplace/listing-preview.js','assets/marketplace/listing-lifecycle.js','assets/marketplace/listing-detail.js','backend/a-usta56/tests/listing-media.test.ts','backend/a-usta56/src/config/server.ts','backend/a-usta56/.env.example','backend/a-usta56/src/config/cors.ts','backend/a-usta56/src/config/env.ts','backend/a-usta56/tests/cors.test.ts','backend/a-usta56/src/diagnostics/foundation.ts','backend/a-usta56/src/diagnostics/admission.ts','backend/a-usta56/src/authority/worker.ts','backend/a-usta56/tests/durable-uploads.test.ts','backend/a-usta56/src/authority/reconcile-uploads.ts','backend/a-usta56/src/authority/upload-reservations.ts','backend/a-usta56/src/authority/durable-quotas.ts','backend/a-usta56/src/routes/listing-media.ts','backend/a-usta56/src/routes/service-orders.ts','backend/a-usta56/src/validation/service-orders.ts','backend/a-usta56/tests/service-orders.test.ts','backend/a-usta56/package.json','backend/a-usta56/package-lock.json','backend/a-usta56/.gitignore','backend/a-usta56/tools/test-auth-bootstrap.mjs','backend/a-usta56/tools/test-auth-bootstrap.test.mjs','backend/a-usta56/src/routes/google-places.ts','backend/a-usta56/tests/google-places.test.ts','backend/a-usta56/src/payments/provider.ts','backend/a-usta56/tests/payment-provider.test.ts'].includes(p)),[]);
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
  "backend/a-usta56/src/config/server.ts": "94a52b6cd6ce78eeae8879cb5d455a4cb161d8b07ec70f18105171503e05a8a4",
  "backend/a-usta56/.env.example": "ec156a5a9081202759d5576019c3c998997dc15fef2edfa7be70196d9f932078",
  "backend/a-usta56/src/config/cors.ts": "24b3ffa59a096bfb74c42e26fa2c76e1a8e95dbe747e9383deb0a3eb65082c7e",
  "backend/a-usta56/src/config/env.ts": "18043abbd03da353f481e46674563b2de063a47cfd63c0f819ab5a3c804ebe83",
  "backend/a-usta56/tests/cors.test.ts": "bb91f9f8bc1c02146ab6819d14615019e889d9f9494bebdae8ade6bd3587763c",
  "backend/a-usta56/src/diagnostics/foundation.ts": "fc6a6cdeda3f510326baf785c3c779d3ccc1719f52e1f1bdffde73437700acee",
  "backend/a-usta56/package.json": "cfee11ceea3568a764983e5d4e1b132500c6c4dedce963d2083445b9e4544802",
  "backend/a-usta56/package-lock.json": "fb3575fd4b25888badc2e0fd3192cba2f756a216d21d1c72c950e6506cfa9d19",
  "backend/a-usta56/.gitignore": "a459038af144bb649dd32c98f20e160838ec500ed5580fb1669ed0860196e140",
  ".node-version": "9185b9f67843cabfa8054f65ce47ce0b52036b0bfe07ae5a6b834d97cc127140",
  "backend/a-usta56/src/routes/google-places.ts": "9ce9199937878bc8b872d0754d02bf84347da8bcab5bc9e41814c95513d2772f",
  "backend/a-usta56/tests/google-places.test.ts": "d9c142e527c6c59960124e5769218fb26362c4164e8695e3102be588484b374f",
  ".github/workflows/main.yml": "f7ce340a5c028c1bc7ec18bf04eb215d40cd9f7b0d3f415ae91d7d8985e22b12"
};
 for(const [file,sha256] of Object.entries(reviewed)){
  assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),sha256,file);
 }
}
test('P2.D.1 approved dependency/runtime files retain exact reviewed contents',assertP2D1Configuration);
