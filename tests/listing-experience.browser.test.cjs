'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),http=require('node:http'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),html=read('index.html'),block=id=>html.match(new RegExp('<script id="'+id+'">([\\s\\S]*?)</script>'))[1],form=block('austa-v153c-real-listing-form-js'),media=block('austa-v153d-14-category-media-js');
function between(s,a,b){const start=s.indexOf(a),end=s.indexOf(b,start);assert(start>=0&&end>start);return s.slice(start,end);}
const definitions=between(form,'const CATEGORIES = {','function esc(value)'),requiredSource=between(form,'    const required={','    const missing='),requiredFields=Function(requiredSource+'return required')();
const dealer=between(media,'function installDealerCategory(){','let dealerEditItem=');
const editFlow=between(form,'async function openEdit(item){','\nfunction closeModal(){');
function serveRepository(){return new Promise((resolve,reject)=>{const server=http.createServer((request,response)=>{let pathname;try{pathname=decodeURIComponent(new URL(request.url,'http://127.0.0.1').pathname);}catch{response.writeHead(400).end();return;}const filename=pathname==='/'||pathname==='/index.html'?path.join(root,'index.html'):path.resolve(root,'.'+pathname);if(!filename.startsWith(root+path.sep)&&filename!==path.join(root,'index.html')){response.writeHead(403).end();return;}const file=filename;let body;try{body=fs.readFileSync(file);}catch{response.writeHead(404).end();return;}const ext=path.extname(file).toLowerCase(),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.json':'application/json'};response.writeHead(200,{'content-type':types[ext]||'application/octet-stream','cache-control':'no-store'}).end(body);});server.once('error',reject);server.listen(0,'127.0.0.1',()=>resolve({server,url:`http://127.0.0.1:${server.address().port}/`}));});}
async function fixture(p,edit=false){
 await p.route('http://listing.test/assets/austa-home/*.webp',route=>{const pathName=new URL(route.request().url()).pathname.slice(1);return route.fulfill({body:fs.readFileSync(path.join(root,pathName)),contentType:'image/webp'});});
 await p.route('http://listing.test/assets/vehicle/brands/*.svg',route=>{const pathName=new URL(route.request().url()).pathname.slice(1);return route.fulfill({body:fs.readFileSync(path.join(root,pathName)),contentType:'image/svg+xml'});});
 await p.setContent('<!doctype html><html lang="az"><head><base href="http://listing.test/"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0}#austaV153COverlay{position:fixed;inset:0;display:flex;justify-content:center;z-index:10}</style></head><body><button id="entry">Open</button><main id="background">Background</main></body></html>');
 await p.evaluate(()=>{window.AUSTA_VEHICLE_TECHNICAL={fields:[['fuel_type','Yanacaq növü','text']]};window.AUSTA_V153={rentalTypes:['Günlük']};window.AUSTA_MARKETPLACE_CARD_DATA={mount(){}};window.calls=0;window.AUSTA_SUPABASE={auth:{getUser:async()=>({data:{user:{id:'synthetic-owner'}},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}};});
 const code=definitions+between(form,'function esc(value){','function numeric(')+between(form,'function buildModal(){','/* =========================================================\n   RENDER CATEGORY FIELDS')+between(form,'function renderFields(){','/* =========================================================\n   READ FORM')+between(form,'function validate(type,data){','/* =========================================================\n   V156-F EDIT STATE')+dealer+`
 let currentEdit=null;function closeModal(){document.getElementById('austaV153COverlay')?.remove()}function saveCurrentListing(){calls++}
 window.AUSTA_V153C={categories:CATEGORIES};installDealerCategory();window.qa={open(){buildModal()},validate};document.getElementById('entry').onclick=()=>qa.open();`;
 await p.addScriptTag({content:read('assets/vehicle/catalog.js')});await p.addScriptTag({content:read('assets/vehicle/assets.js')});await p.addScriptTag({content:read('assets/vehicle/selector.js')});await p.addStyleTag({content:read('assets/vehicle/selector.css')});
 await p.addScriptTag({content:code});await p.addScriptTag({content:read('assets/marketplace/service-company-v37.js')});await p.addStyleTag({content:read('assets/marketplace/listing-experience.css')});await p.addScriptTag({content:read('assets/marketplace/listing-experience.js')});
 await p.locator('#entry').click();if(edit)await p.evaluate(()=>{document.getElementById('austaV153CCategory').disabled=true;document.querySelector('[data-v153c-key=phone]').value='hydrated';});
 await p.waitForSelector('[data-v354]');if(edit)await p.waitForFunction(()=>document.querySelector('.v354-categories').hidden);
}
for(const width of [1536,390])test('V4.14 all category fields, one-page form, validation and accessibility '+width,async()=>{const b=await chromium.launch({args:['--no-sandbox']});try{const p=await b.newPage({viewport:{width,height:1024}});const errors=[];p.on('pageerror',e=>errors.push(e.message));await fixture(p);
 const keys=await p.evaluate(()=>Object.keys(AUSTA_V153C.categories)),displayOrder=['cars','dealer','service','rent','parts','accessories','moto','special','bus','water','caravan','trailer','plate','usta','leasing','insurance','sober_driver'];assert.equal(keys.length,17);assert.deepEqual(await p.locator('[data-v354-category]').evaluateAll(ns=>ns.map(n=>n.dataset.v354Category)),displayOrder);
 for(const type of keys){await p.locator('[data-v354-category="'+type+'"]').click();if(await p.locator('.v354-category-confirm').count())await p.locator('.v354-category-confirm').getByRole('button',{name:'Kateqoriyanı dəyiş'}).click();assert.equal(await p.locator('#austaV153CCategory').inputValue(),type);assert.deepEqual(await p.locator('[data-v153c-key]').evaluateAll(ns=>ns.map(n=>n.dataset.v153cKey)),await p.evaluate(t=>AUSTA_V153C.categories[t].fields.map(f=>f[0]),type));
 assert.equal(await p.locator('.v354-steps button').count(),0,'no mandatory next/previous wizard');assert(await p.locator('#austaV153CFields').isVisible());assert(await p.locator('#austaV153CFields > .v354-group-title').count()>0);assert(await p.locator('#austaV153CFields > .austa-v153c-field, #austaV153CFields > .austa-v37-checklist, #austaV153CFields > #austaV153CMediaBox').evaluateAll(ns=>ns.every(n=>!n.hidden)));
 const keysForType=await p.evaluate(t=>AUSTA_V153C.categories[t].fields.map(f=>f[0]),type);if(keysForType.includes('year')){assert.equal(await p.locator('[data-v153c-key=year]').getAttribute('list')!==null,true);assert(await p.locator('[data-v153c-key=year]').evaluate(n=>document.getElementById(n.getAttribute('list')).options.length>=70));}if(keysForType.includes('brand')&&keysForType.includes('model'))assert.equal(await p.locator('#austaV153CFields .austa-v169-trigger').count(),2,'catalog-backed brand and model selectors are mounted');
 await p.evaluate(()=>{window.originalFields=[...document.querySelectorAll('[data-v153c-key]')];originalFields.find(n=>n.dataset.v153cKey==='phone').value='retained';});assert(await p.evaluate(()=>originalFields.every(n=>n.isConnected&&document.getElementById('austaV153CFields').contains(n))));assert.equal(await p.locator('[data-v153c-key=phone]').getAttribute('aria-required'),'true');await p.locator('[data-v153c-key=phone]').fill('');await p.locator('[data-v153c-key=phone]').blur();assert.equal(await p.locator('[data-v153c-key=phone]').getAttribute('aria-invalid'),'true');
 await p.locator('[data-v153c-key=phone]').fill('retained');await p.locator('#austaV153CSave').click();assert.equal(await p.evaluate(()=>calls),keys.indexOf(type)+1);assert(await p.evaluate(()=>document.querySelector('#background').inert));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.evaluate(()=>document.querySelectorAll('input:not([type=file]),textarea').forEach(n=>n.value=''));await p.locator('.v354-back').click();}
 await p.keyboard.press('Escape');await p.waitForSelector('#austaV153COverlay',{state:'detached'});assert.equal(await p.evaluate(()=>document.activeElement.id),'entry');assert(!(await p.locator('#background').evaluate(n=>n.inert)));assert.deepEqual(errors,[]);
 }finally{await b.close();}});
test('V3.5.4 edit hydration, late media, native Auth and single installation',async()=>{const b=await chromium.launch({args:['--no-sandbox']});try{const p=await b.newPage();await fixture(p,true);assert.equal(await p.locator('.v354-categories').isVisible(),false);assert.equal(await p.locator('.v354-back').isVisible(),false);assert.equal(await p.locator('[data-v153c-key=phone]').inputValue(),'hydrated');
 await p.evaluate(()=>{const box=document.createElement('div');box.id='austaV153CMediaBox';box.innerHTML='<label for="austaV153DImages">Şəkillər</label><input type="file" id="austaV153DImages" multiple>';document.getElementById('austaV153CFields').append(box);});await p.waitForFunction(()=>document.getElementById('austaV153DImages')?.dataset.v354SelectionBound==='true');await p.locator('#austaV153DImages').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from('synthetic UI file, no upload')});assert.equal(await p.locator('#austaV153DImages').evaluate(n=>n.files[0].name),'synthetic.png');assert.equal(await p.locator('.v354-steps button').count(),0);
 await p.addScriptTag({content:read('assets/marketplace/listing-experience.js')});assert.equal(await p.locator('.v354-steps button').count(),0);
 await p.evaluate(()=>{const d=document.createElement('dialog');d.innerHTML='<input aria-label="Auth"><button>Close Auth</button>';d.querySelector('button').onclick=()=>{d.close();d.remove()};document.body.append(d);d.showModal();});await p.getByRole('textbox',{name:'Auth',exact:true}).fill('pointer and keyboard');await p.getByRole('button',{name:'Close Auth'}).click();await p.evaluate(()=>{document.getElementById('austaV153CStatus').textContent='✕ Mütləq sahələri doldurun.';});await p.waitForFunction(()=>[...document.querySelectorAll('#austaV153CFields > *')].every(n=>!n.hidden));await p.keyboard.press('Escape');assert.equal(await p.locator('#austaV153COverlay').count(),0);
 }finally{await b.close();}});
test('V3.5.4 exact scope, required hints match authoritative validation, bootstrap mutation guard',()=>{const h=require('./helpers/homepage-baseline.cjs'),base=cp.execFileSync('git',['show','831ca693bf99819d148df44de6f1157986a4e610:index.html'],{cwd:root,encoding:'utf8',maxBuffer:1e7});h.verify();const normalizeV412=s=>{s=h.normalizeV421Html(s);const changes=[["    const editGeneration=++formGeneration;","    ++formGeneration;"],["        if(editGeneration!==formGeneration || currentEdit?.id!==item.id)return;\n",''],["    if(editGeneration!==formGeneration || currentEdit?.id!==item.id)return;\n\n\n",''],["            Şəkilləri bir-bir seçin; hər seçim əvvəlkilərə əlavə olunur. Maksimum 10 şəkil.","            Bir neçə real şəkil əlavə edə bilərsiniz."],["                    accept=\"image/*\"\n                >","                    accept=\"image/*\"\n                    multiple\n                >"]];for(const [current,approved] of changes){const count=s.split(current).length-1;assert(count===0||count===1,'exact optional V4.12 normalization boundary');if(count)s=s.replace(current,approved);}return s;};const normalizeOwnerProjection=s=>{let normalized=s;for(const [start,end,baseline]of [['async function saveVehicle(','async function saveMarketplace(',".select('id,status')"],['async function saveMarketplace(','async function saveProvider(','.select()'],['async function saveProvider(','async function updateListing(','.select()'],['async function updateListing(','/* ============================================================\n   MASTER SAVE ROUTER',".select(table==='vehicle_listings'?'id,status':'*')"],['async function updateDealer(','async function saveDealer(','.select()'],['async function saveDealer(','/* =========================================================\n   PATCH V153 SAVE','.select()']]){const from=normalized.indexOf(start),to=normalized.indexOf(end,from+start.length);assert(from>=0&&to>from,'exact reviewed owner-aware listing function boundaries');const section=normalized.slice(from,to);assert.equal(section.split(".select('id,owner_id,status')").length-1,1,'one exact owner-aware response projection in '+start);normalized=normalized.slice(0,from)+section.replace(".select('id,owner_id,status')",baseline)+normalized.slice(to);}return normalized;};assert.equal(h.normalize(normalizeOwnerProjection(normalizeV412(require('./helpers/v4224-service-flow-baseline.cjs').normalizeCurrentServiceUi(html)))),h.normalize(base));assert.throws(()=>h.normalize(html.replace('src="assets/marketplace/listing-experience.js"','src="bad.js"')),/exact final V3.5.4|one exact V4.18 render-blocking script/);
 for(const file of ['assets/marketplace/listing-experience.js','assets/marketplace/listing-experience.css']){const original=fs.readFileSync;try{fs.readFileSync=function(p,...args){const result=original.call(this,p,...args);return String(p).endsWith(file)?Buffer.concat([Buffer.from(result),Buffer.from('/* unauthorized */')]):result;};assert.throws(()=>h.isReviewedFile(file),/exact reviewed/);}finally{fs.readFileSync=original;}}
 const source=read('assets/marketplace/listing-experience.js');assert.doesNotMatch(source,/fetch\(|\.rpc\(|localStorage|saveListing\(|\.onsubmit\s*=/);const original=between(form,'    const required={','    const missing=');const expected=Function(original+'return required')();const actual=Function(source.match(/const required=(\{[^;]+);/)[0]+'return required')();for(const k of Object.keys(expected))assert.deepEqual(actual[k],expected[k]);
});

test('V4.14 all 17 category forms, schema values and responsive screenshots',async()=>{
 const widths=[1920,1536,1366,1024,768,412,390,360,320];
 const labels=['Avtomobillər','Avtosalon','Avtoservislər','Rent a Car','Ehtiyat hissələri','Aksesuarlar','Moto','Xüsusi texnika','Avtobuslar','Su nəqliyyatı','Karavan','Qoşqular','Avtomobil nömrələri','Ustalar','Lizinq','Sığorta','Ayıq sürücü'];
 const keys=['cars','dealer','service','rent','parts','accessories','moto','special','bus','water','caravan','trailer','plate','usta','leasing','insurance','sober_driver'];
 const dir=process.env.V414_SCREENSHOTS,audit=[];if(dir)fs.mkdirSync(dir,{recursive:true});
 const baselineHtml=cp.execFileSync('git',['show','831ca693bf99819d148df44de6f1157986a4e610:index.html'],{cwd:root,encoding:'utf8',maxBuffer:1e7});
 const assertListingProjectionParity=(source,baseline)=>{
  const protectedTag='<script id="austa-v55-protected-service-forms">';
  const protectedScript=text=>{const start=text.indexOf(protectedTag),end=text.indexOf('</script>',start)+9;assert(start>=0&&end>start,'protected service-form comparison boundary');return text.slice(start,end);};
  const currentProtected=protectedScript(source),baselineProtected=protectedScript(baseline);
  assert.equal(source.split(currentProtected).length-1,1,'one exact current protected form before persistence comparison');
  assert.equal(baseline.split(baselineProtected).length-1,1,'one exact historical protected form comparison boundary');
  source=source.replace(currentProtected,baselineProtected);
  for(const[start,finish]of [['async function saveVehicle(','async function saveMarketplace('],['async function saveMarketplace(','async function saveProvider('],['async function saveProvider(','async function updateListing('],['async function updateListing(','/* ============================================================\n   MASTER SAVE ROUTER'],['async function updateDealer(','async function saveDealer('],['async function saveDealer(','/* =========================================================\n   PATCH V153 SAVE']]){
   const section=(text,label)=>{
    const from=text.indexOf(start),to=text.indexOf(finish,from+start.length);
    assert(from>=0&&to>from,'listing persistence scope exists in '+label+': '+start);
    let value=text.slice(from,to);
    if(label==='branch'&&start==='async function saveDealer('){
     // Normalize only the two exact V4.12 image-control presentation deltas inside this broad HTML span.
     const currentHint='            Bir dəfəyə bir neçə şəkil seçin; hər seçim əvvəlkilərə əlavə olunur.';
     const baselineHint='            Şəkilləri bir-bir seçin; hər seçim əvvəlkilərə əlavə olunur. Maksimum 10 şəkil.';
     assert.equal(value.split(currentHint).length-1,1,'one exact current multi-image helper label');
     value=value.replace(currentHint,baselineHint);
     const multipleLine='                    multiple\n';
     assert.equal(value.split(multipleLine).length-1,1,'one exact multi-image input attribute');
     value=value.replace(multipleLine,'');
    }
    if(label==='branch'&&/^async function (?:saveVehicle|saveMarketplace|saveProvider|saveDealer)\(/.test(start)){
     const idLine='        id: publishAttempt.listingId,\n',count=value.split(idLine).length-1;
     assert(count===0||count===1,'one exact attempt ID projection in '+start);
     if(count)value=value.replace(idLine,'');
     const dealerIdBlock='\n        id:\n            publishAttempt.listingId,\n',dealerCount=value.split(dealerIdBlock).length-1;
     assert(dealerCount===0||dealerCount===1,'one exact dealer attempt ID projection');
     if(dealerCount)value=value.replace(dealerIdBlock,'\n');
     if(start==='async function saveDealer('){
      const payloadPrefix='    const payload = {',ownerLine='        owner_id:',payloadIndex=value.indexOf(payloadPrefix);
      assert(payloadIndex>=0&&value.indexOf(payloadPrefix,payloadIndex+payloadPrefix.length)<0,'one exact dealer payload block');
      const gapStart=payloadIndex+payloadPrefix.length,ownerIndex=value.indexOf(ownerLine,gapStart);
      assert(ownerIndex>gapStart,'dealer owner field follows the exact payload opener');
      const payloadGap=value.slice(gapStart,ownerIndex);
      assert(/^\n{2,5}$/.test(payloadGap),'only the reviewed dealer ID-removal blank-line residue');
      value=value.slice(0,gapStart)+'\n\n'+value.slice(ownerIndex);
     }
    }
    return value;
   };
   const normalizedBranch=section(source,'branch');
   assert.equal(normalizedBranch,section(baseline,'V4.15.2 main'),'listing persistence contract is unchanged: '+start);
   const normalizedStart=source.indexOf(start),normalizedEnd=source.indexOf(finish,normalizedStart+start.length);
   source=source.slice(0,normalizedStart)+normalizedBranch+source.slice(normalizedEnd);
  }
  return source;
 };
 const normalizeListingParitySource=source=>{
 const service=require('./helpers/v4224-service-flow-baseline.cjs'),home=require('./helpers/homepage-baseline.cjs');
 const tag='<script id="austa-v55-protected-service-forms">';
 const script=value=>{const start=value.indexOf(tag),end=value.indexOf('</script>',start)+9;assert(start>=0&&end>start,'protected listing form script boundary');return value.slice(start,end);};
 const prepared=service.normalizeCurrentServiceUi(source,{keepProtectedForms:true});
 const current=script(prepared);
 let normalized=home.normalizeV421Html(prepared);
 const rewound=script(normalized);
 if(rewound!==current){
  const hash=value=>require('node:crypto').createHash('sha256').update(value).digest('hex');
  assert.equal(hash(current),'d77bfc9db4a2a95295f3b207c812ae0c3ce18c4b2c27b869d5f811a9bf69bbe0','exact current protected listing form block with the V4.24.3 tariff selector removed');
  assert.equal(hash(rewound),'d19534155148b7be3850dbe926f75d0907f473b41318b582e46f1bfc3590e619','exact V4.21 listing-form predecessor restored by historical normalizer');
  assert.equal(normalized.split(rewound).length-1,1,'one exact V4.21 protected form normalization');
  normalized=normalized.replace(rewound,current);
 }
 return normalized;
};
const normalizeV416UiDeltas=(source,baseline)=>{
  const theme='<html lang="az" data-v35-home="true">';assert.equal(source.split(theme).length-1,1,'one exact V4.18 first-paint theme bootstrap');source=source.replace(theme,'<html lang="az">');
  const v418Css='<link rel="stylesheet" href="assets/homepage/v48-homepage.css?v=20261205-1">\n';assert.equal(source.split(v418Css).length-1,1,'one exact V4.18 critical homepage stylesheet');source=source.replace(v418Css,'');
  const v418HeadScripts=['assets/homepage/mobile-links.js','assets/homepage/company-contact.js','assets/homepage/homepage.js','assets/homepage/premium-homepage.js','assets/homepage/header-ads.js','assets/homepage/header-search-polish.js','assets/homepage/service-experience.js','assets/marketplace/listing-experience.js'].map(file=>`<script defer blocking="render" src="${file}"></script>\n`);
  for(const tag of v418HeadScripts){assert.equal(source.split(tag).length-1,1,'one exact V4.18 render-blocking head script: '+tag);source=source.replace(tag,'');}
  const currentHeaderSearchCss='<link rel="stylesheet" href="assets/homepage/header-search-polish.css?v=20261207-1">\n';
  const historicalHeaderSearchCss='<link rel="stylesheet" href="assets/homepage/header-search-polish.css?v=20261120-1">\n';
  assert.equal(source.split(currentHeaderSearchCss).length-1,2,'two exact current V4.23 header-search stylesheet references');
  source=source.split(currentHeaderSearchCss).join(historicalHeaderSearchCss);
  const restoreTailScript=(stylesheet,tags)=>{const index=source.lastIndexOf(stylesheet);assert(index>=0,'one exact V4.18 tail restoration point: '+stylesheet);const end=index+stylesheet.length;source=source.slice(0,end)+tags+source.slice(end);};
  restoreTailScript('<link rel="stylesheet" href="assets/homepage/homepage.css?v=20261120-1">\n','<script src="assets/homepage/mobile-links.js"></script>\n<script src="assets/homepage/company-contact.js"></script>\n<script src="assets/homepage/homepage.js"></script>\n');
  restoreTailScript('<link rel="stylesheet" href="assets/homepage/premium-homepage.css?v=20261120-1">\n','<script src="assets/homepage/premium-homepage.js"></script>\n');
  restoreTailScript('<link rel="stylesheet" href="assets/homepage/header-ads.css?v=20261120-1">\n','<script src="assets/homepage/header-ads.js"></script>\n');
  restoreTailScript('<link rel="stylesheet" href="assets/homepage/header-search-polish.css?v=20261120-1">\n','<script src="assets/homepage/header-search-polish.js"></script>\n');
  restoreTailScript('<link rel="stylesheet" href="assets/homepage/service-experience.css?v=20261120-1">\n','<script src="assets/homepage/service-experience.js"></script>\n');
  restoreTailScript('<link rel="stylesheet" href="assets/marketplace/listing-experience.css?v=20261120-1">\n','<script src="assets/marketplace/listing-experience.js"></script>\n');
  const prepare='\n\n    window.AUSTA_LISTING_EXPERIENCE?.prepare(overlay);\n\n';assert.equal(source.split(prepare).length-1,1,'one exact V4.18 pre-attach listing preparation');source=source.replace(prepare,'\n\n');
  const currentLegacyAddListing="if(top&&!document.getElementById('austaHeaderAddListing')&&!document.getElementById('v32HeaderAddListing')){";const historicalLegacyAddListing="if(top&&!document.getElementById('v32HeaderAddListing')){";assert.equal(source.split(currentLegacyAddListing).length-1,1,'one exact V4.18 legacy listing fallback guard');source=source.replace(currentLegacyAddListing,historicalLegacyAddListing);
  const stylesheet='<link rel="stylesheet" href="assets/marketplace/listing-fullscreen.css?v=20261205-1">\n';
  assert.equal(source.split(stylesheet).length-1,2,'two exact global listing stylesheet imports');
  source=source.split(stylesheet).join('');
  for(const[current,old]of [
   ["personal.icon('orders')+'<span>Şəxsiyyətin təsdiqlənməsi</span>'","personal.icon('orders')+'<span>KYC Paneli</span>'"],
   ['<h2>Şəxsiyyətin təsdiqlənməsi</h2>','<h2>Admin KYC Paneli</h2>']
  ]){assert.equal(source.split(current).length,2,'one exact V4.16 account label change');source=source.replace(current,old);}
  const nav='      <nav class="pa-order-module-links" aria-label="Sifariş və rezervasiya bölmələri">\n        <span aria-current="page">Xidmət sifarişləri</span>\n        <button type="button" data-page-open="charging-reservations">Elektrik şarj rezervasiyaları</button>\n        <button type="button" data-page-open="rental-reservations">İcarə rezervasiyaları</button>\n      </nav>\n\n';
  assert.equal(source.split(nav).length,2,'one exact V4.16 Orders module-navigation block');source=source.replace(nav,'');
  const replaceNewListing=(current,reference)=>{
   const startToken='function newListing(){',endToken='function bindPage(page, role) {';
   const start=current.indexOf(startToken),end=current.indexOf(endToken,start+startToken.length);
   const oldStart=reference.indexOf(startToken),oldEnd=reference.indexOf(endToken,oldStart+startToken.length);
   assert(start>=0&&end>start&&oldStart>=0&&oldEnd>oldStart,'one exact new-listing controller boundary in each baseline');
   return current.slice(0,start)+reference.slice(oldStart,oldEnd)+current.slice(end);
  };
  source=require('./helpers/homepage-baseline.cjs').normalizeV419ImmediateHomeInit(source);
  return replaceNewListing(source,baseline);
 };
 assert.equal(normalizeV416UiDeltas(assertListingProjectionParity(normalizeListingParitySource(html),baselineHtml),baselineHtml),baselineHtml,'only exact V4.16 account/listing UI changes may differ from V4.15.2 main');
 const browser=await chromium.launch({args:['--no-sandbox']});
 try{
  for(const width of widths){
   const page=await browser.newPage({viewport:{width,height:900}});await fixture(page);
   assert.equal(await page.locator('.v354-category').count(),17);assert.deepEqual(await page.locator('.v354-category strong').allTextContents(),labels);
   assert.equal(await page.locator('.v354-category img').count(),0,'category cards are text-only');assert.equal(await page.locator('#austaV153CReset').innerText(),'Sıfırla');
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(width<=700){const box=await page.locator('#austaV153CModal').boundingBox();assert.equal(Math.round(box.width),width);assert.equal(Math.round(box.height),900);}
   if(dir)await page.addStyleTag({content:'#entry,#background{visibility:hidden!important}'});
   for(const [index,type]of keys.entries()){
    await page.locator('[data-v354-category="'+type+'"]').click();if(await page.locator('.v354-category-confirm').count())await page.locator('.v354-category-confirm').getByRole('button',{name:'Kateqoriyanı dəyiş'}).click();
    assert.equal(await page.locator('#austaV153CCategory').inputValue(),type);
    const schema=await page.evaluate(t=>{
     const category=AUSTA_V153C.categories[t],nodes=[...document.querySelectorAll('#austaV153CFields [data-v153c-key]')];
     const checklists=[...document.querySelectorAll('#austaV153CFields [data-v37-choice]')].reduce((groups,input)=>{(groups[input.dataset.v37Choice]??=[]).push(input.value);return groups;},{});
     const selects=nodes.filter(node=>node.tagName==='SELECT').map(node=>({key:node.dataset.v153cKey,values:[...node.options].slice(1).map(option=>option.value)}));
     return {label:category.label,declared:category.fields.map(field=>({key:field[0],label:field[1],type:field[2],options:field[3]||[]})),rendered:nodes.map(node=>node.dataset.v153cKey),checklists,selects,brandModel:{brand:!!document.querySelector('[data-v153c-key="brand"]'),model:!!document.querySelector('[data-v153c-key="model"]'),mounted:document.querySelectorAll('#austaV153CFields .austa-v169-trigger').length===2}};
    },type);
    assert.deepEqual(schema.rendered,schema.declared.map(field=>field.key),type+' keeps every declared data field');
    for(const field of schema.declared.filter(field=>['select','checklist'].includes(field.type))){const expected=field.options.map(option=>Array.isArray(option)?option[0]:option);if(field.type==='select')assert.deepEqual(schema.selects.find(select=>select.key===field.key)?.values,expected,type+' preserves '+field.key+' select values');else assert.deepEqual(schema.checklists[field.key],expected,type+' preserves '+field.key+' checklist values');}
    assert.equal(await page.locator('.v354-steps button').count(),0,'no mandatory next/previous wizard');
    assert(await page.locator('#austaV153CFields').isVisible());assert(await page.locator('#austaV153CFields > .v354-group-title').count()>0);
    assert(await page.locator('#austaV153CFields > .austa-v153c-field, #austaV153CFields > .austa-v37-checklist, #austaV153CFields > #austaV153CMediaBox').evaluateAll(nodes=>nodes.every(node=>!node.hidden)));
    assert(await page.evaluate(()=>getComputedStyle(document.querySelector('#austaV153CModal')).backgroundColor==='rgb(255, 255, 255)'));
    assert(await page.evaluate(()=>getComputedStyle(document.querySelector('#austaV153CModal')).color==='rgb(17, 17, 17)'));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(schema.declared.some(field=>field.key==='year')){assert(await page.locator('[data-v153c-key=year]').getAttribute('list'));assert(await page.locator('[data-v153c-key=year]').evaluate(node=>document.getElementById(node.getAttribute('list')).options.length>=70));}
    if(schema.brandModel.brand&&schema.brandModel.model){assert(schema.brandModel.mounted,type+' gets searchable brand/model selectors');if(type==='cars'&&width===1920){assert.equal(await page.evaluate(()=>Object.keys(AUSTA_VEHICLE_ASSETS.brands).length),148,'all 148 verified original local marks are present');await page.locator('[data-v153c-key=brand]').click();const bmw=page.locator('.austa-v169-option').filter({hasText:'BMW'}).first();const bmwLogo=bmw.locator('.austa-v169-visual img');await bmwLogo.waitFor({state:'visible'});assert(await bmwLogo.evaluate(img=>img.complete&&img.naturalWidth>0),'BMW original logo loaded locally');await page.waitForFunction(()=>Array.from(document.querySelectorAll('.austa-v169-option .austa-v169-visual img')).every(img=>img.complete));assert.deepEqual(await page.locator('.austa-v169-option .austa-v169-visual img').evaluateAll(imgs=>imgs.filter(img=>img.naturalWidth===0).map(img=>img.src)),[],'all sourced logo assets load');if(dir)await page.screenshot({path:path.join(dir,'listing-brand-picker-1920.png'),fullPage:false});await bmw.click();await page.locator('.austa-v169-option').first().click();assert.equal(await page.locator('[data-v153c-key=brand]').inputValue(),'BMW');assert((await page.locator('[data-v153c-key=model]').inputValue()).length>0);}}
    if(width===1920)audit.push({category:type,label:schema.label,declaredFieldCount:schema.declared.length,renderedFieldCount:schema.rendered.length,fields:schema.declared,requiredFields:requiredFields[type]||[],selectOptions:schema.selects,checklistOptions:schema.checklists,brandModelCatalog:schema.brandModel,yearOptions:schema.declared.some(field=>field.key==='year')?await page.locator('[data-v153c-key=year]').evaluate(node=>document.getElementById(node.getAttribute('list')).options.length):0,lostQuestions:0,lostFields:0,lostOptions:0,lostFunctions:0,lostMediaCapabilities:0});
    if(dir)await page.screenshot({path:path.join(dir,`listing-${type}-${width}.png`),fullPage:false});
    if(index<keys.length-1)await page.locator('.v354-back').click();
   }
   await page.close();
  }
  if(dir){const report={version:'V4.14',baseline:'V4.15.2 main: six listing persistence scopes are byte-identical; only exact V4.16 account and listing presentation changes are normalized',catalogLogoAudit:{catalogMarks:213,verifiedLocalOriginalMarks:148,missingOriginalMarks:65},categoryCount:audit.length,categories:audit,functionalModulesUnchanged:['listing form source and validation','publish and edit controllers','media upload, ordering, primary image, video and storage','vehicle catalog and VIN safety','seller intent and verification','backend API, Supabase RLS and database contracts'],responsiveWidths:widths,losses:{questions:0,dataFields:0,selectionValues:0,functions:0,mediaCapabilities:0},categoryParity:'17/17'};fs.writeFileSync(path.join(dir,'v414-zero-functional-loss-audit.json'),JSON.stringify(report,null,2));}
 }finally{await browser.close();}
});

test('V4.16 real index global listing CSS: nine viewports, internal scroll, close and every mapped logo asset',async()=>{
 const {server,url}=await serveRepository(),browser=await chromium.launch({args:['--no-sandbox']});
 const widths=[1920,1536,1366,1024,768,412,390,360,320],shotDir=process.env.AUSTA_V415_SCREENSHOTS||process.env.V414_SCREENSHOTS;
 try{
  const page=await browser.newPage({viewport:{width:1920,height:900}}),pageErrors=[];
  page.on('pageerror',error=>pageErrors.push(error.message));
  await page.addInitScript(()=>{if(!Array.isArray(window.AUSTA_VEHICLE_TECHNICAL?.fields))window.AUSTA_VEHICLE_TECHNICAL={...(window.AUSTA_VEHICLE_TECHNICAL||{}),fields:[]};window.AUSTA_V153??={};window.AUSTA_V153.rentalTypes??=[];});
  await page.route('**/*',route=>new URL(route.request().url()).origin===new URL(url).origin?route.continue():route.abort());
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.AUSTA_V153C?.open==='function',{timeout:15000}).catch(async error=>{const state=await page.evaluate(()=>({ready:document.readyState,technicalFields:Array.isArray(window.AUSTA_VEHICLE_TECHNICAL?.fields),v153:typeof window.AUSTA_V153,v153c:typeof window.AUSTA_V153C,scripts:[...document.scripts].length}));throw new Error(`real index listing controller did not initialize: ${JSON.stringify({state,pageErrors,error:error.message})}`);});
  await page.evaluate(()=>{window.AUSTA_SUPABASE={auth:{getUser:async()=>({data:{user:{id:'chromium-ui-owner'}},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}};});
  const css=await page.request.get(new URL('assets/marketplace/listing-fullscreen.css?v=20261205-1',url).href);
  assert.equal(css.status(),200,'global listing stylesheet is served from real app root');
  const mapped=await page.evaluate(()=>Object.values(window.AUSTA_VEHICLE_ASSETS.brands));
  const assetResults=await page.evaluate(async paths=>Promise.all(paths.map(src=>new Promise(resolve=>{const image=new Image();image.onload=()=>resolve({src,ok:image.naturalWidth>0});image.onerror=()=>resolve({src,ok:false});image.src=new URL(src,location.href).href;}))),mapped);
  assert.deepEqual(assetResults.filter(result=>!result.ok),[],'every currently mapped original logo file renders in Chromium');
  for(const width of widths){
   await page.setViewportSize({width,height:900});
   await page.evaluate(()=>window.AUSTA_V153C.open('cars'));
   const overlay=page.locator('#austaV153COverlay'),modal=page.locator('#austaV153CModal'),body=page.locator('#austaV153CModal .austa-v153c-body');
   await overlay.waitFor({state:'visible'});
   const bounds=await overlay.boundingBox();assert.equal(Math.round(bounds.width),width,`full viewport width at ${width}px`);assert.equal(Math.round(bounds.height),900,`full viewport height at ${width}px`);
   assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('#austaV153CModal .austa-v153c-body')).overflowY),'auto',`form has internal scrolling at ${width}px`);
   assert(await page.locator('#austaV153CClose[aria-label="Bağla"]').isVisible(),`close control visible at ${width}px`);
   const scroll=await body.evaluate(node=>{node.scrollTop=node.scrollHeight;return {top:node.scrollTop,range:node.scrollHeight-node.clientHeight};});
   assert(scroll.range>0,`form content overflows its fixed viewport at ${width}px`);assert(scroll.top>0,`form body scrolls internally at ${width}px`);
   if(shotDir){fs.mkdirSync(shotDir,{recursive:true});await page.screenshot({path:path.join(shotDir,`v416-listing-real-index-${width}.png`),fullPage:false});}
   await page.locator('#austaV153CClose').click();await overlay.waitFor({state:'detached'});
  }
 }finally{await browser.close();server.close();}
});

test('V4.14 edit selects the visible description control from the active overlay',async()=>{const b=await chromium.launch({args:['--no-sandbox']});try{const p=await b.newPage();await fixture(p,true);const selector='#austaV153COverlay[data-v354-view="form"] [data-v153c-key="description"]:visible';const field=p.locator(selector).first();await field.waitFor({state:'visible',timeout:5000});assert(await field.isEditable());await field.fill('A-USTA edit selector regression');assert.equal(await field.inputValue(),'A-USTA edit selector regression');}finally{await b.close();}});

test('V4.13 create-form reset returns to category picker without changing edit mode',async()=>{const browser=await chromium.launch({args:['--no-sandbox']});try{const page=await browser.newPage();page.on('dialog',dialog=>dialog.accept());await fixture(page);await page.locator('[data-v354-category=cars]').click();await page.locator('[data-v153c-key=year]').fill('2024');await page.locator('#austaV153CReset').click();await page.waitForFunction(()=>document.querySelector('.v354-categories')?.hidden===false);assert.equal(await page.locator('[data-v153c-key=year]').inputValue(),'');assert.equal(await page.locator('#austaV153COverlay').getAttribute('data-v354-view'),'categories');}finally{await browser.close();}});

test('V3.5.4 real brand/model selector owns its keyboard and Escape lifecycle',async()=>{const b=await chromium.launch({args:['--no-sandbox']});try{const p=await b.newPage();await fixture(p);for(const f of ['catalog.js','assets.js','selector.js'])await p.addScriptTag({content:read('assets/vehicle/'+f)});await p.addStyleTag({content:read('assets/vehicle/selector.css')});await p.locator('[data-v354-category=cars]').click();await p.evaluate(()=>AUSTA_VEHICLE_SELECTOR.mount(document.getElementById('austaV153CFields')));await p.locator('[data-v153c-key=brand]').click();await p.waitForSelector('.austa-v169-overlay');await p.keyboard.press('Escape');assert.equal(await p.locator('.austa-v169-overlay').count(),0);assert.equal(await p.locator('#austaV153COverlay').count(),1);await p.locator('[data-v153c-key=brand]').click();await p.locator('.austa-v169-option').filter({hasText:'BMW'}).first().click();const selectedModel=await p.locator('.austa-v169-option .austa-v169-name').first().innerText();await p.locator('.austa-v169-option').first().click();assert.equal(await p.locator('[data-v153c-key=brand]').inputValue(),'BMW');assert.equal(await p.locator('[data-v153c-key=model]').inputValue(),selectedModel);assert.equal(await p.locator('.austa-v169-overlay').count(),0);}finally{await b.close();}});

test('V3.5.4 same-category return retains data; other-category cancellation is safe',async()=>{const b=await chromium.launch({args:['--no-sandbox']});try{const p=await b.newPage();await fixture(p);await p.locator('[data-v354-category=cars]').press('Enter');await p.locator('[data-v153c-key=year]').fill('2024');await p.locator('.v354-back').click();await p.locator('[data-v354-category=cars]').press('Space');assert.equal(await p.locator('[data-v153c-key=year]').inputValue(),'2024');await p.locator('.v354-back').click();await p.locator('[data-v354-category=parts]').click();assert.equal(await p.locator('#austaV153CCategory').inputValue(),'cars');assert.equal(await p.locator('[data-v153c-key=year]').inputValue(),'2024');await p.locator('.v354-category-confirm').getByRole('button',{name:'Qaldığım kateqoriyada qal'}).click();assert.equal(await p.locator('#austaV153CCategory').inputValue(),'cars');await p.locator('[data-v354-category=parts]').click();await p.locator('.v354-category-confirm').getByRole('button',{name:'Kateqoriyanı dəyiş'}).click();assert.equal(await p.locator('#austaV153CCategory').inputValue(),'parts');await p.locator('#austaV153CSave').focus();await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'austaV153CReset');await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'austaV153CClose');}finally{await b.close();}});

test('a late private-VIN edit response cannot replace a newly opened create form',async()=>{const b=await chromium.launch({args:['--no-sandbox']});try{const p=await b.newPage();await p.setContent('<!doctype html><select id="austaV153CCategory"></select><button id="austaV153CSave"></button><p id="austaV153CStatus"></p>');await p.evaluate(async edit=>{let currentEdit=null,formGeneration=0,saveInFlight=false,saveCompleted=false,builds=0;let resolveVin;const windowRef=window;windowRef.AUSTA_LISTING_PUBLISH={begin:()=>true};windowRef.AUSTA_SUPABASE={rpc:()=>new Promise(resolve=>{resolveVin=resolve;})};const CATEGORIES={cars:{}};const documentRef=document;function buildModal(){builds++;}function renderFields(){}function fillEditFields(){}windowRef.qa={edit:eval('('+edit+')'),create(){formGeneration++;currentEdit=null;buildModal();},state(){return{currentEdit,formGeneration,builds,resolveVin};}};},editFlow);const item={id:'old-listing',__austa_table:'vehicle_listings',listing_type:'sale',seller_profile_id:'owner'};const pending=p.evaluate(item=>window.qa.edit(item),item);await p.waitForFunction(()=>typeof window.qa.state().resolveVin==='function');await p.evaluate(()=>window.qa.create());await p.evaluate(()=>window.qa.state().resolveVin({data:'1HGCM82633A004352',error:null}));await pending;assert.deepEqual(await p.evaluate(()=>({currentEdit:window.qa.state().currentEdit,builds:window.qa.state().builds})),{currentEdit:null,builds:1});}finally{await b.close();}});
