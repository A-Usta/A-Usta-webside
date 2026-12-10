Warning: truncated output (original token count: 28067)
Total output lines: 877

// Exact reviewed V3.4 and V3.7 file fingerprints. All older regression boundaries remain authoritative.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),digest=s=>createHash('sha256').update(s).digest('hex');
const suffix="\n<!-- V3.4 Home presentation; existing application contracts remain authoritative. -->\n<link rel=\"stylesheet\" href=\"assets/homepage/homepage.css\">\n<script src=\"assets/homepage/mobile-links.js\"></script>\n<script src=\"assets/homepage/company-contact.js\"></script>\n<script src=\"assets/homepage/homepage.js\"></script>\n";
const footer="<footer class=\"footer\" id=\"austaProfessionalFooter\"><div class=\"v34-footer-inner\"><strong>A-USTA</strong><p>Avtomobil d\u00fcnyas\u0131. Bir \u00fcnvanda.</p><nav aria-label=\"M\u0259lumat v\u0259 d\u0259st\u0259k\"><a href=\"info/index.html#about\">Haqq\u0131m\u0131zda</a><a href=\"info/index.html#contact\">\u018flaq\u0259</a><a href=\"info/index.html#services\">Xidm\u0259tl\u0259rimiz</a><a href=\"info/index.html#advertising\">Reklam yerl\u0259\u015fdirm\u0259</a><a href=\"info/index.html#agreement\">\u0130stifad\u0259\u00e7i raz\u0131la\u015fmas\u0131</a><a href=\"info/index.html#privacy\">M\u0259xfilik siyas\u0259ti</a><a href=\"info/index.html#rules\">Qaydalar</a><a href=\"info/index.html#listing-rules\">Elan yerl\u0259\u015fdirm\u0259 qaydalar\u0131</a><a href=\"info/index.html#help\">Yard\u0131m m\u0259rk\u0259zi</a><a href=\"info/index.html#faq\">Tez-tez veril\u0259n suallar</a><a href=\"info/index.html#technical-support\">Texniki d\u0259st\u0259k</a><a href=\"info/index.html#complaints\">\u015eikay\u0259t v\u0259 m\u00fcraci\u0259tl\u0259r</a><a href=\"info/index.html#brands\">Avtomobil markalar\u0131</a><a href=\"info/index.html#categories\">Avtomobil kateqoriyalar\u0131</a><a href=\"info/index.html#parts\">Ehtiyat hiss\u0259l\u0259ri</a><a href=\"info/index.html#service\">Avtoservisl\u0259r</a></nav></div></footer>",oldFooter="<footer class=\"footer\"><div class=\"footer-grid\"><div><div class=\"brand\"><span class=\"brand-logo brand-logo-full\">A-USTA</span><span class=\"brand-text\"><strong>A-USTA</strong><small>Avtomobiliniz \u00fc\u00e7\u00fcn h\u0259r \u015fey</small></span></div><p>A-USTA \u2014 avtomobil xidm\u0259tl\u0259ri, ehtiyat hiss\u0259l\u0259ri, elan v\u0259 n\u0259qliyyat xidm\u0259tl\u0259rini bir platformada birl\u0259\u015fdir\u0259n sistem.</p></div><div><h4>\u018fsas b\u00f6lm\u0259l\u0259r</h4><a href=\"#services\">Xidm\u0259tl\u0259r</a><a href=\"#austaAllFunctions\">Avtomobil bazar\u0131</a><a href=\"#austaAllFunctions\">Ehtiyat hiss\u0259l\u0259ri</a><a href=\"#austaAllFunctions\">Xaricd\u0259n sifari\u015f</a><a href=\"#austaAllFunctions\">Logistika</a></div><div><h4>M\u0259lumat</h4><a href=\"#austaAllFunctions\">Haqq\u0131m\u0131zda</a><a href=\"#austaAllFunctions\">\u0130stifad\u0259 \u015f\u0259rtl\u0259ri</a><a href=\"#austaAllFunctions\">M\u0259xfilik siyas\u0259ti</a><a href=\"#austaAllFunctions\">T\u0259r\u0259fda\u015fl\u0131q</a></div><div><h4>D\u0259st\u0259k</h4><a href=\"#austaAllFunctions\">FAQ</a><a href=\"#austaAllFunctions\">Canl\u0131 d\u0259st\u0259k</a><a href=\"tel:+994501234567\">+994 50 123 45 67</a><a href=\"mailto:support@a-usta.az\">support@a-usta.az</a></div><div><h4>T\u0259tbiql\u0259rimiz</h4><div class=\"apps\"><span class=\"app-badge\">\u25b6 Google Play</span><span class=\"app-badge\">\uf8ff App Store</span></div><p>\ud83c\udde6\ud83c\uddff Az\u0259rbaycan dili\u2304</p></div></div><div class=\"copyright\"><span>\u00a9 2026 A-USTA. B\u00fct\u00fcn h\u00fcquqlar qorunur.</span><span>Premium platform UI \u2022 Az\u0259rbaycan</span></div></footer>";
const v35suffix="<!-- V3.5 compact Home composition; original loaders and contracts retained. -->\n<link rel=\"stylesheet\" href=\"assets/homepage/premium-homepage.css\">\n<script src=\"assets/homepage/premium-homepage.js\"></script>\n";
const v351suffix="<!-- V3.5.1 header and Home advertising only. -->\n<link rel=\"stylesheet\" href=\"assets/homepage/header-ads.css\">\n<script src=\"assets/homepage/header-ads.js\"></script>\n";
const v352suffix="<!-- V3.5.2 header/search presentation; existing contracts retained. -->\n<link rel=\"stylesheet\" href=\"assets/homepage/header-search-polish.css\">\n<script src=\"assets/homepage/header-search-polish.js\"></script>\n";
const v353suffix="<!-- V3.5.3 service presentation and Home cleanup only. -->\n<link rel=\"stylesheet\" href=\"assets/homepage/service-experience.css\">\n<script src=\"assets/homepage/service-experience.js\"></script>\n";
const serviceExports=[["window.AUSTA_V54={openService,addCategoryImages};", "window.AUSTA_V54={openService,addCategoryImages,categories:Object.freeze(Object.keys(Q))};"], ["window.AUSTA_V55_PROTECTED={openProtected,lockOldUstaUI};", "window.AUSTA_V55_PROTECTED={openProtected,lockOldUstaUI,categories:Object.freeze(Object.keys(FORMS))};"]];
function normalizeServiceCardIdentitySelectors(html){
 const selectors=[['button[data-v22-top-title="Evakuator"]','button:first-child'],['button[data-v22-top-title*="Yük"]','button:last-child']];
 for(const [current,baseline] of selectors){
  const count=html.split(current).length-1;
  assert(count===0||count===4,'exact four service-card image selector boundaries: '+current);
  if(count)html=html.replaceAll(current,baseline);
 }
 const imageStyle="<style id=\"austa-v497-service-card-images\">#home #austaTopUrgentV24 [data-v22-top-title=\"Evakuator\"]::before{background-image:url(\"assets/austa-home/evakuator.webp\")!important}#home #austaTopUrgentV24 [data-v22-top-title*=\"Yük\"]::before{background-image:url(\"assets/austa-home/yukdasima.webp\")!important}#home #austaTopUrgentV24>article[data-austa-charging-open=\"true\"]>.service-icon{background:#fff1f1 url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA5NiA5NiIgZmlsbD0ibm9uZSI+CiAgPHJlY3QgeD0iMTkiIHk9IjkiIHdpZHRoPSI0MyIgaGVpZ2h0PSI3MiIgcng9IjgiIGZpbGw9IiNmZmYiIHN0cm9rZT0iIzIwMjAyMCIgc3Ryb2tlLXdpZHRoPSI0Ii8+CiAgPHJlY3QgeD0iMjciIHk9IjE4IiB3aWR0aD0iMjciIGhlaWdodD0iMTAiIHJ4PSIzIiBmaWxsPSIjZmYwMDAwIi8+CiAgPHBhdGggZD0ibTQzIDM0LTEwIDE1aDlsLTQgMTQgMTQtMTloLTlsNS0xMFoiIGZpbGw9IiNmZjAwMDAiLz4KICA8cGF0aCBkPSJNNjIgMjhoOGE3IDcgMCAwIDEgNyA3djE3YTkgOSAwIDAgMS05IDloLTUiIHN0cm9rZT0iIzIwMjAyMCIgc3Ryb2tlLXdpZHRoPSI0IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KICA8cGF0aCBkPSJNNjMgNThoLTV2MTFoOFY1OCIgZmlsbD0iI2ZmZiIgc3Ryb2tlPSIjMjAyMDIwIiBzdHJva2Utd2lkdGg9IjMiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz4KICA8cGF0aCBkPSJNMTMgODJoNTgiIHN0cm9rZT0iIzIwMjAyMCIgc3Ryb2tlLXdpZHRoPSI0IiBzdHJva2UtbGluZWNhcD0icm91bmQiLz4KICA8cGF0aCBkPSJNMTQgNzZoMTBsNi03aDI1bDggN2g5djdIMTR2LTdaIiBmaWxsPSIjZmYwMDAwIiBzdHJva2U9IiMyMDIwMjAiIHN0cm9rZS13aWR0aD0iMyIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPgogIDxjaXJjbGUgY3g9IjI3IiBjeT0iODMiIHI9IjQiIGZpbGw9IiMyMDIwMjAiLz48Y2lyY2xlIGN4PSI1NyIgY3k9IjgzIiByPSI0IiBmaWxsPSIjMjAyMDIwIi8+Cjwvc3ZnPgo=') center/contain no-repeat!important;font-size:0!important}</style>";
 if(html.includes('id="austa-v497-service-card-images"')){
  assert.equal(html.split(imageStyle).length,2,'exact WEB charging card image style');
  html=html.replace('\n'+imageStyle,'');
 }
 return html;
}
function normalizeV414OwnerAwareListingProjections(html){
 const changed=".select('id,owner_id,status')";
 const mappings=[
  ['async function saveVehicle(','async function saveMarketplace(',".select('id,status')"],
  ['async function saveMarketplace(','async function saveProvider(','.select()'],
  ['async function saveProvider(','async function updateListing(','.select()'],
  ['async function updateListing(','/* ============================================================\n   MASTER SAVE ROUTER',".select(table==='vehicle_listings'?'id,status':'*')"],
  ['async function updateDealer(','async function saveDealer(','.select()'],
  ['async function saveDealer(','/* =========================================================\n   PATCH V153 SAVE','.select()']
 ];
 for(const [start,end,baseline] of mappings){
  const from=html.indexOf(start),to=html.indexOf(end,from+start.length);
  if(from<0||to<=from)continue;
  const section=html.slice(from,to),count=section.split(changed).length-1;
  assert(count===0||count===1,'exact V4.14 owner-aware listing response boundary: '+start);
  if(count)html=html.slice(0,from)+section.replace(changed,baseline)+html.slice(to);
 }
 return html;
}
exports.normalizeV414OwnerAwareListingProjections=normalizeV414OwnerAwareListingProjections;
function normalizeV412ListingPublish(html){
 const exact=(from,to,label)=>{
  const count=html.split(from).length-1;
  assert(count===0||count===1,'exact V4.12 '+label);
  if(count)html=html.replace(from,to);
 };
 exact('    const editGeneration=++formGeneration;','    ++formGeneration;','edit generation boundary');
 exact("        if(editGeneration!==formGeneration || currentEdit?.id!==item.id)return;\n        item={...item,vin:typeof privateVin==='string'?privateVin:null};","        item={...item,vin:typeof privateVin==='string'?privateVin:null};",'post-RPC stale edit guard');
 exact('    if(editGeneration!==formGeneration || currentEdit?.id!==item.id)return;\n\n\n    buildModal();','    buildModal();','pre-render stale edit guard');
 exact('            Şəkilləri bir-bir seçin; hər seçim əvvəlkilərə əlavə olunur. Maksimum 10 şəkil.','            Bir neçə real şəkil əlavə edə bilərsiniz.','media selection help');
 exact('                    id="austaV153DImages"\n                    type="file"\n                    accept="image/*"\n                >','                    id="austaV153DImages"\n                    type="file"\n                    accept="image/*"\n                    multiple\n                >','single-selection input');
 return html;
}
// V4.21 exact reviewed script regions only; any mutated region remains visible to historical guards.
const v421Scripts={
  "austa-v26-final-fix": ["f5e2fd6d053ac0ab4fd3944e72ebbfd27161fb3d75a17414b23b99fb294399c8","33ca571c27fa7faa442e2b906ac21732127c81504f1a95320ce788e069ae79c3"],
  "austa-v31-final-repair": ["7c2a20a785c69d65aeb7401c55ad8ae19f2ea2da79fda829b589eb6875251f51","b60e84efcd4e6696800f368e3f6a485c5f0daaaacaec8af4d732aca7219c8515"],
  "austa-v55-protected-service-forms": ["d77bfc9db4a2a95295f3b207c812ae0c3ce18c4b2c27b869d5f811a9bf69bbe0","04bfc881c2c94f5425d1fd56484baacb78cc2b77bab053765986e2336399fc4b"],
  "austa-real-provider-service-flow": [
    "bc918ba35bc09a250740473741b642ce021ac7273c47871ba6e62104c7fdd4d0",
    "5e341ab386fdbb45ba547d880c77d55f65c2db735e40d5fdfa3962707f463235"
  ],
  "austa-real-customer-service-orders": [
    "9dc1eefd6921bc8372316e629cdbfe1aed919c62dcdc84df410f056e8b8aa5d0",
    "0864f9b616ee74b33457e6c3f544c464cec0182ee5f7e979dce43f27d2f005c6"
  ],
  "austa-v39-account-js": [
    "7e7dc6b5f1c83f4c2665e1602b85635951c2ad28591f0a09ef8ec31c4050058f",
    "ebc5d96c603918a8edf27d04c08167f58710dc220106ffc84f4697779d693c73"
  ],
  "austa-v151-marketplace-js": [
    "017171abdaff4b48f473d4808bba3363a9df72372ed9895344506db0d5696a9d",
    "dfa868cbb638f42e3b806b8bec6807174f0fd4681330b2a0a5028c0695209e35"
  ],
  "austa-v153d-14-category-media-js": [
    "c03923ec58ab88231cd50efe6c32763f70d8bbe18db361e4c9fb376515bf9900",
    "a7477b580fc87db0d417a79914d97daee415bbd4138c564bcf22729eab1a1861"
  ]
};
function normalizeV421Html(html){
 html=normalizeV4226Promotion(html);
 const accountRoutingGuards=[
  ["if(el.closest('#austaAccountModal')&&(el.matches('[data-page=\"orders\"],[data-order-view]')||/sifarişlərim|sifarislerim/i.test(el.innerText||el.textContent||'')))return;","if(el.closest('#austaAccountModal'))return;",2,"account urgent/cargo routing guards"],
  ["if(!b)return;if(b.closest('#austaAccountModal')&&(b.matches('[data-page=\"orders\"],[data-order-view]')||/sifarişlərim|sifarislerim/i.test(b.innerText||b.textContent||'')))return;","if(!b||b.closest('#austaAccountModal'))return;",1,"account protected-click guard"]
 ];
 for(const [current,previous,expected,label] of accountRoutingGuards){
  const count=html.split(current).length-1;
  assert(count===0||count===expected,"exact reviewed V4.21 "+label);
  if(count)html=html.split(current).join(previous);
 }
 let base;
 for(const [id,[current,previous]] of Object.entries(v421Scripts)){
  const tag='<script id="'+id+'">',start=html.indexOf(tag);if(start<0)continue;
  const end=html.indexOf('</script>',start)+9;if(end<=start)continue;
  const value=html.slice(start,end);if(digest(value)!==current)continue;
  base??=require('node:child_process').execFileSync('git',['show','17580ac0549cff37abc877560feb21dbe412819a:index.html'],{encoding:'utf8',maxBuffer:10000000});
  const a=base.indexOf(tag),b=base.indexOf('</script>',a)+9,original=base.slice(a,b);
  assert.equal(digest(original),previous,'exact V4.21 predecessor: '+id);
  html=html.slice(0,start)+original+html.slice(end);
 }
 return html;
}
exports.normalizeV421Html=normalizeV421Html;

function normalizeV4226Promotion(html){
 const start=html.indexOf('async function austaV157Open(');if(start<0)return html;
 const end=html.indexOf('/*\n * Public API.',start);if(end<0)return html;
 const value=html.slice(start,end);if(digest(value)!=='a1114a004bfc019a852a6d633e625f6a21824bd98687a5dace6563bbd8ffd71d')return html;
 const base=require('node:child_process').execFileSync('git',['show','711e4bf33dacaa1c4f570fd7b304164d367d8fd8:index.html'],{cwd:root,encoding:'utf8',maxBuffer:1e7});
 const a=base.indexOf('async function austaV157Open('),b=base.indexOf('/*\n * Public API.',a),previous=base.slice(a,b);
 assert.equal(digest(previous),'cb2ea9fd617fab6078b1af3b83ac22b53aaa9912ff3d23a076364afca7015572','exact V4.22.6 promotion predecessor');
 return html.slice(0,start)+previous+html.slice(end);
}
exports.normalizeV461Runtime=html=>{
 html=normalizeV421Html(html);
 html=normalizeV412ListingPublish(html);
 const runtimeTag='<script src="assets/runtime/environment.js"></script>\n';
 if(html.includes(runtimeTag)){assert.equal(html.split(runtimeTag).length,2,'one exact V4.6 runtime module import');html=html.replace(runtimeTag,'');}
 const from="const austaRuntime = window.AUSTA_ENVIRONMENT.resolve(SUPABASE_URL,SUPABASE_ANON_KEY);\nconst supabaseClient = austaRuntime ? window.supabase.createClient(austaRuntime.url,austaRuntime.key) : null;\nwindow.AUSTA_RUNTIME_ENV = austaRuntime?.environment || 'unavailable';\nwindow.AUSTA_API_BASE = window.AUSTA_ENVIRONMENT.apiBase();\nwindow.AUSTA_SUPABASE = supabaseClient;\nif(!austaRuntime && window.AUSTA_ENVIRONMENT.mode()==='test'){\n  window.dispatchEvent(new CustomEvent('austa:runtime:blocked',{detail:{environment:'test'}}));\n}";
 const to="const supabaseClient = window.supabase.createClient(\n  SUPABASE_URL,\n  SUPABASE_ANON_KEY\n);\n\nwindow.AUSTA_SUPABASE = supabaseClient;";
 if(html.includes(from)){assert.equal(html.split(from).length,2,'exact fail-closed TEST runtime bootstrap');html=html.replace(from,()=>to);}
 const createTemplate="`${window.AUSTA_ENVIRONMENT.apiBase()}/service-orders`";
 if(html.includes(createTemplate)){assert.equal(html.split(createTemplate).length,2,'exact V4.6 service-order create API base');html=html.replace(createTemplate,"'https://a-usta-webside.onrender.com/service-orders'");}
 const dispatchTemplate="`${window.AUSTA_ENVIRONMENT.apiBase()}/service-orders/${";
 if(html.includes(dispatchTemplate)){assert.equal(html.split(dispatchTemplate).length,2,'exact V4.6 service-order dispatch API base');html=html.replace(dispatchTemplate,'`https://a-usta-webside.onrender.com/service-orders/${');}
 const api='window.AUSTA_ENVIRONMENT.apiBase();';
 const replacements=[
  ["const AUSTA_LISTING_MEDIA_API =\n  "+api,"const AUSTA_LISTING_MEDIA_API =\n  'https://a-usta-webside.onrender.com';",1],
  ["const AUSTA_API_BASE =\n  "+api,"const AUSTA_API_BASE =\n  'https://a-usta-webside.onrender.com';",1],
  ["const API_BASE =\n    "+api,'const API_BASE =\n    "https://a-usta-webside.onrender.com";',2],
  ["const BACKEND=\n  "+api,"const BACKEND=\n  'https://a-usta-webside.onrender.com';",1]
 ];
 for(const [from,to,count] of replacements){if(html.includes(from)){assert.equal(html.split(from).length,count+1,'exact V4.6 backend endpoint boundary');html=html.split(from).join(to);}}
 const vehicleProjection='id,owner_id,listing_type,status,brand,model,year,mileage,body_type,fuel_type,transmission,engine,color,price,daily_price,currency,deposit,region,district,address,description,phone,has_video,created_at,updated_at,published_at,expires_at,promotion_type,promotion_started_at,promotion_until,last_boosted_at,engine_volume,horsepower,drivetrain,vehicle_condition,seats,damage_condition,market,barter_available,credit_available,seller_profile_id,vin_public,rental_type,contact_name,details';
 const doubleProjection=`.select(\"${vehicleProjection}\")`,singleProjection=`.select(\'${vehicleProjection}\')`;
 if(html.includes(doubleProjection)){assert.equal(html.split(doubleProjection).length,3,'exact two V4.6 Vehicle detail column allowlists');html=html.replaceAll(doubleProjection,'.select(\"*\")');}
 if(html.includes(singleProjection)){assert.equal(html.split(singleProjection).length,3,'exact two V4.6 Vehicle detail click column allowlists');html=html.replaceAll(singleProjection,".select('*')");}
 const queryGuards=[
  [".select('id,status')",'.select()',1,'owner status guard'],
  [".select(table==='vehicle_listings'?'id,status':'*')",'.select()',1,'table-specific status guard'],
  [`.select(\"${vehicleProjection}\", {`,'.select("*", {',2,'table detail projection'],
  [` .select(config.table==='vehicle_listings'?'${vehicleProjection}':'*')`,' .select("*")',1,'lifecycle detail projection']
 ];
 for(const [from,to,count,label] of queryGuards){if(html.includes(from)){assert.equal(html.split(from).length,count+1,'exact V4.6 '+label);html=html.split(from).join(to);}}
 const v461VinFormatting="\n\n\n\n    delete details['VIN-kod']; // VIN authority is the dedicated production column only.";
 if(html.includes(v461VinFormatting)){assert.equal(html.split(v461VinFormatting).length,2,'exact V4.6.1 VIN cleanup formatting');html=html.replace(v461VinFormatting,"\n\n\n    delete details['VIN-kod']; // VIN authority is the dedicated production column only.");}
 const ownerVehicleSelect="price,daily_price,region,district,has_video,barter_available,credit_available,promotion_type,";
 if(html.includes(ownerVehicleSelect)){assert.equal(html.split(ownerVehicleSelect).length,2,'exact V4.6 owner-only Account vehicle projection');html=html.replace(ownerVehicleSelect,"price,daily_price,region,district,vin,has_video,barter_available,credit_available,promotion_type,");}
 const consentMarkup=`.join('') + (type==='cars' ? '<div class=\"austa-v153c-field full austa-vin-consent\"><label><input type=\"checkbox\" data-austa-vin-public> VIN kodunu ictimai elanda paylaş</label><small>Alıcılar VIN-i yalnız aktiv elanda görə bilər. Mövcud VIN-lər razılıq verilmədən ictimai göstərilmir.</small></div>' : '');`;
 if(html.includes(consentMarkup)){assert.equal(html.split(consentMarkup).length,2,'exact owner VIN consent control');html=html.replace(consentMarkup,".join('');");}
 const consentPayload="    if(type==='cars')values.vin_public=Boolean(document.querySelector('#austaV153CFields [data-austa-vin-public]')?.checked);";
 if(html.includes(consentPayload)){assert.equal(html.split(consentPayload).length,2,'exact owner VIN consent payload');html=html.replace(consentPayload,'');}
 const privateVin=`    if(item.__austa_table==='vehicle_listings'){
        const client=window.AUSTA_SUPABASE;
        if(!client)throw new Error('Elan VIN-i üçün sessiya mövcud deyil.');
        const {data:privateVin,error}=await client.rpc('austa_get_owned_vehicle_listing_vin',{p_listing_id:item.id});
        if(error)throw new Error('VIN yalnız elan sahibinin sessiyası ilə oxuna bilər.');
        item={...item,vin:typeof privateVin==='string'?privateVin:null};
    }

`;
 if(html.includes(privateVin)){assert.equal(html.split(privateVin).length,2,'exact owner-only private VIN hydration');html=html.replace(privateVin,'');}
 const videoEdits=[
  ['let activeIndex=-1,closed=false,scrollFrame=0,viewerMuted=true;try{viewerMuted=localStorage.getItem(\"austa:video:muted:v1\")!==\"false\";}catch{}','let activeIndex=-1,closed=false,scrollFrame=0,viewerMuted=true;',1,'persistent video mute restore'],
  ['video.controls=true;video.muted=viewerMuted;video.loop=true;video.playsInline=true;','video.controls=true;video.muted=true;video.playsInline=true;',1,'video loop and mute state'],
  ['const pauseWhenHidden=()=>{if(document.hidden)videos.forEach(video=>video.pause());};document.addEventListener(\'visibilitychange\',pauseWhenHidden);root._austaViewerCleanup=()=>{closed=true;cancelAnimationFrame(scrollFrame);resizeObserver.disconnect();document.removeEventListener(\'visibilitychange\',pauseWhenHidden);videos.forEach(video=>video.pause());};', 'root._austaViewerCleanup=()=>{closed=true;cancelAnimationFrame(scrollFrame);resizeObserver.disconnect();videos.forEach(video=>video.pause());};',1,'video background cleanup'],
  ["if(event.target.closest('.austa-v159-viewer-mute')){viewerMuted=!video.muted;videos.forEach(v=>{v.muted=viewerMuted;});try{localStorage.setItem('austa:video:muted:v1',String(viewerMuted));}catch{}return;}","if(event.target.closest('.austa-v159-viewer-mute')){viewerMuted=!video.muted;videos.forEach(v=>{v.muted=viewerMuted;});return;}",1,'persistent video mute write'],
 ];
 for(const [from,to,count,label] of videoEdits){if(html.includes(from)){assert.equal(html.split(from).length,count+1,'exact V4.6 '+label);html=html.replace(from,to);}}
 return normalizeServiceCardIdentitySelectors(html);
};
exports.withoutServiceCatalog=html=>{html=exports.normalizeV461Runtime(html);for(const [old,next]of serviceExports){if(html.includes(next)){assert.equal(html.split(next).length,2,"exact V3.5.3 catalog export");html=html.replace(next,()=>old);}else assert.equal(html.split(old).length,2,"exact V3.5.3 baseline catalog export");}return html;};
const v354suffix="<!-- V3.5.4 listing presentation; existing publication controller retained. -->\n<link rel=\"stylesheet\" href=\"assets/marketplace/listing-experience.css\">\n<script src=\"assets/marketplace/listing-experience.js\"></script>\n";
function normalizeV416ListingStyles(html){const line='<link rel="stylesheet" href="assets/marketplace/listing-fullscreen.css?v=20261205-1">\n';const count=html.split(line).length-1;if(!count)return html;assert(count===1||count===2,'only the exact V4.16 listing stylesheet imports are present');return html.split(line).join('');}
const v355suffix="<!-- V3.5.5 opt-in automotive map; existing service and listing controllers retained. -->\n<link rel=\"stylesheet\" href=\"assets/map/map.css\">\n<script src=\"assets/map/config.js\"></script>\n<script src=\"assets/map/data.js\"></script>\n<script src=\"assets/map/publication.js\"></script>\n<script src=\"assets/map/map.js\"></script>\n";
function reverseV36Equipment(html){
  const oldDetailKeys="// P1.1B: only existing category/form keys may patch details. No deep merge.\nconst LISTING_DETAIL_KEYS = Object.freeze({\n    parts: ['name','part_name','oem','compatibility','stock'],\n    accessories: ['name','accessory_name','stock'],\n    moto: ['name','moto_type','mileage'],\n    special: ['name','special_type','work_hours','sale_rent'],\n    bus: ['name','capacity','sale_rent'],\n    water: ['name','water_type','engine'],\n    caravan: ['name','caravan_type','beds','sale_rent'],\n    trailer: ['name','trailer_type','load_capacity'],\n    plate: ['name','plate_number','plate_series','document_status'],\n    service: ['owner_name','brands','price_policy'],\n    usta: [],\n    dealer: ['contact_name','message_contact','working_hours','brands','vehicle_condition',\n        'credit_available','leasing_available','barter_available','delivery_available']\n});\n…16067 tokens truncated…,
 "assets/vehicle/brands/SOURCES.md": "d7ca6ae4748dfe7991dffb119692eb3da078d6ec13098985107f966e7a68b28c",
 "assets/vehicle/brands/THESVG-LICENSE.txt": "6939154278390624ff407100daf95fc9e437c20a5ee975e59dc2fb97bda72225",
 "assets/vehicle/brands/VEHICLESPECS-BRAND-LOGOS-LICENSE.txt": "1c413310fe3cb67efcf2c712dbe686a21dc4f3a0c76a8e330cb96e72eb4be85d",
 "assets/vehicle/brands/abarth-logo.svg": "02c73b67f0b3123061dd3546b9eae87f0b4ebe5537960059cb666e49941c2e9b",
 "assets/vehicle/brands/acura-logo.svg": "e4226fa8377fcf4aa9c3aca75e2f475a7db4959a1c6ccd3ec329105cfdf53d8c",
 "assets/vehicle/brands/aito-logo.svg": "a705a1191846c2cec755590f9aa507a0967cc7b08c3ebbb8ae6cf0f025f364dd",
 "assets/vehicle/brands/alfa-romeo-logo.svg": "6b5c8119431c56d6bce2bf19ac264ee6856ff8efb326514b849f6c47e0e3395a",
 "assets/vehicle/brands/aprilia.png": "b23231da889a51c41d46021fb37134a4375e9c52f9570cc6aca0a47ab54e2481",
 "assets/vehicle/brands/aston-martin-logo.svg": "99b00743a6b723ea887c8d26a4768964c1be844f4c00061230286a2fbc4de445",
 "assets/vehicle/brands/audi-logo.svg": "9076b14ed426ac9cdcd29a4060e1ad2251b0193db9c092b3091eb55642f3acb5",
 "assets/vehicle/brands/avatr-logo.svg": "1c852080aeb2e472bb5b3fbc0e9b60f74ab71f58e5b8836e883ba8ef2cb007cc",
 "assets/vehicle/brands/baic-logo.svg": "61573d54e2131c1916c1e35c21ab0aabdef6b3a4da0742c365d23e1e7df4fc41",
 "assets/vehicle/brands/bajaj-auto.svg": "e671f99251c01784fbf2f80df8b8f387134bb4d8f2c0790365ccfa770a55efed",
 "assets/vehicle/brands/baw-logo.svg": "bf091100b38073f3bda6e514ccf8f3a59ad2912cf44e6cb8e69c07a68ac63ca1",
 "assets/vehicle/brands/bentley-logo.svg": "bc1622d53e30cc62b6efd12cfdc04ca863e17803d9a09dd2f16773e2f5ac3111",
 "assets/vehicle/brands/bmw-logo.svg": "aafad991a0aa01e08253062560f7dfbb2c5cc18c152c006cfa512547b849aba6",
 "assets/vehicle/brands/buick-logo.png": "7f8652f3017f2b7a0fac58a4b9a7066eb2f62886dadc0c1e747a907f59e802cb",
 "assets/vehicle/brands/byd-logo.svg": "532ce729e2ecf9cfeddbc020262a99391079479613799c92c30ea36da5dad9fb",
 "assets/vehicle/brands/cadillac-logo.svg": "fb049fdbe98d894bd3bbe78f5a37394e3ecf4110d7c6fe6afe2c204f12d44325",
 "assets/vehicle/brands/carset-bestune.png": "070039f960e59d4b5bbba46c9715f6b23d29457af249b157dd25ff0b47f00fab",
 "assets/vehicle/brands/carset-daf.png": "a3aa0fa5b9bae49c3309314c4f1cb0699803e03b6bfde6c8144528eaa10dfa2a",
 "assets/vehicle/brands/carset-dayun.png": "8270773359f25a135abe7cb5afc7e3ad81e0dda574d6819938abe9866b27ccb2",
 "assets/vehicle/brands/carset-foton.png": "fafb3c8d7ad8830f530efaec58f70f97cfb86cf0940d78752f74e9cb00c652ce",
 "assets/vehicle/brands/carset-haima.png": "245768f2e09734e98d02840c0eb2de615ecc70a444e506d088bfbb78dcc79bf3",
 "assets/vehicle/brands/carset-im.png": "c5347009695199db3bb27f90b096bae91643fe33ac6a0ee75d24bf4deb323feb",
 "assets/vehicle/brands/carset-jawa.png": "6951741a8cd96cd631fe1ff290512f0c5ac7d9520cd3373f18b782a0d6176a83",
 "assets/vehicle/brands/carset-jmc.png": "0e1c4d946a42d9ca958af9197afb16eb9ba3f0562e03ed334d52ab5eb407e207",
 "assets/vehicle/brands/carset-kaiyi.png": "2b95a36a4b99cf25a59c044218c926a9b1dde74a5f8b13463be74ede9e9c037c",
 "assets/vehicle/brands/carset-kamaz.png": "39c2ab621387c1b5600ead6aa89b473d534df3813f24e33dbf60fd8155e55e80",
 "assets/vehicle/brands/carset-lifan.png": "bfbaf6f5813f40937af4353bb35142e15b9dc357f7605f21273eb0f76b6bf6c4",
 "assets/vehicle/brands/carset-mack.png": "e4e55e7725fa9be9d578da59f0068aa7db08c274d8785d4c69612146df8dac88",
 "assets/vehicle/brands/carset-maextro.png": "f3af080315be7fbf92061a5a5da88dd005cd1ac8a608e89516b477e873d99f3c",
 "assets/vehicle/brands/carset-maz.png": "9a2f4784ee447bfc3ec5568e4ffa1093288b2b61188964031fd00e8a2bd57b41",
 "assets/vehicle/brands/carset-mhero.png": "ea65cde34c9299b7c74d81cd12614067b59fa653fffd6222bf2b79b231148723",
 "assets/vehicle/brands/carset-renault-samsung.png": "c0c85e2b91b47205a8ee52d1f179756e4912eb3100fb505cc6725b0e2c7d5ad8",
 "assets/vehicle/brands/carset-saipa.png": "ced8b0b780f16c89d1692c86087075ba23bf47a30c49265d67c67b046e9e8dba",
 "assets/vehicle/brands/carset-scania.png": "7503c28ee3a5f8236d1eaf0166ab02e29d224f4bcd42641f307ec376fbed0b26",
 "assets/vehicle/brands/carset-shacman.png": "a575fba0a4d117fee5c9130822a8624da857a67030680563a3b3e00ff1b3780a",
 "assets/vehicle/brands/carset-soueast.png": "fb395d8034b3740533ea3c9e9ba81c087a06180b158cc3e84c95473bd7e147a0",
 "assets/vehicle/brands/carset-voyah.png": "2cec615c0762a3e6ad16748afbce0451a2847300d1128d6d18b4166ed19b7a8a",
 "assets/vehicle/brands/carset-wuling.png": "4e1ae4b10aa8cee412e88e1cdc79b5cceaebda482c371a91974fb6f9cc053fab",
 "assets/vehicle/brands/carset-yutong.png": "079033f02b4685f4f08eaa03bf9a3eba2bed798aea754a103dac7fe7b48bac9f",
 "assets/vehicle/brands/carset-zhongtong.png": "246ade3302165b678e041d9400f130d11a4cde389ddb193f15c71f1450b3cc64",
 "assets/vehicle/brands/changan-logo.svg": "3a49a4030296420a48f6a75b7de1736e83af548b7c186990004e066bb8c98059",
 "assets/vehicle/brands/chery-logo.svg": "d016d22aa815ec6b27e68dc141907e47005f1a798d12d4b665bfa4f62f04b1f4",
 "assets/vehicle/brands/chevrolet-logo.svg": "ee81bf20a3b3cbd2bd235e5ca54786f82b6835c295f3fe26bce04a6172b100e9",
 "assets/vehicle/brands/chrysler-logo.svg": "afaa011d7cdc683d9d13519d43652549b17cf947c905841028051db79e86d6f0",
 "assets/vehicle/brands/citroen-logo.svg": "83cc9d20a175437759c02296f003c57dd238e1a9596736904440b5461b7e4a79",
 "assets/vehicle/brands/cupra-logo.svg": "27ff4f603e847c8e1594cc59489a67625bdfbecc9e1e8e64a1b23c1d0c2a3a77",
 "assets/vehicle/brands/dacia-logo.svg": "43e1f87b07825c356f89f3c9785a4c8ce9f35fa75e51b64fca20a20e8fd24ea3",
 "assets/vehicle/brands/daewoo-logo.svg": "980c50fbdd3786433c7601462b67ec9fefae33af52a87f170033cb79a1b30cb8",
 "assets/vehicle/brands/daihatsu-logo.svg": "4e10f5fceb9b50a86cfc255262acdf952cd1f1f83188f80d46749def453728d5",
 "assets/vehicle/brands/denza-logo.svg": "4d5eda8fff7699a40996183e257ee7d7169a18814d17f13304ceaa4fc5afc26d",
 "assets/vehicle/brands/dfsk-logo.svg": "80c283f2874f3a30aeb2d0f61774faff5df8859fbaad2bc8613bbb25f200e130",
 "assets/vehicle/brands/dodge-logo.svg": "627874f1e79918341bfaf4a67f05fe697c2367a0731ac37a93e8cb6888381598",
 "assets/vehicle/brands/dongfeng-logo.svg": "57ea87101be6c51a4227816306ae5d979477f1856dcaf81b7e0a5e132e6c13fb",
 "assets/vehicle/brands/ducati.png": "8c92a3836336e4f73970ad115259cfac3a8659d3c8c1f734251e9badf96a5f90",
 "assets/vehicle/brands/exeed-logo.svg": "c45a54f48979cb91b5d2984798326ebb1e49065bfd78ad52873cc4ace392eae2",
 "assets/vehicle/brands/faw-logo.svg": "b41b4c61d659181203ef871243bd9d4a25a966ca0f7c8272f762bee8b395349d",
 "assets/vehicle/brands/ferrari-logo.svg": "0acaebf66371d4fdd0efd798568b98679942a07a1b453753676aec59ea39a44a",
 "assets/vehicle/brands/fiat-logo.svg": "920b8e10ea4f0421155f251371bc3a1f88f4e8558e172662b623d66d76d4c4bc",
 "assets/vehicle/brands/ford-logo.svg": "fdaae6e3dfcf5955f5ce7d9e0923117dbfffb4e088b1d809df1368487106128c",
 "assets/vehicle/brands/gac-logo.svg": "75cbd9ac8ae78e17557a22bc5e905e9efb30eb79c0d83c5db63ee4943ef4f663",
 "assets/vehicle/brands/gaz-logo.svg": "96d224256cb48f9e1edd36e233e835ce9a78b68a888733337e0477d5f1ad119e",
 "assets/vehicle/brands/geely-logo.svg": "12c94accf6dc02dc3d96780c447b68d6a9b7f33f775206f6497a55455a51aafa",
 "assets/vehicle/brands/genesis-logo.svg": "8e8d52dfd1d85550df4f637b87b1c9386911c6f571bc9760a6279934244c19c7",
 "assets/vehicle/brands/gmc-logo.png": "f9e18c32ece1f2974c837a1174d61b614912f2023f4e6cb66e0202df4a7e4e83",
 "assets/vehicle/brands/gwm-logo.svg": "87b8eff56f2b42496700f00403adf41e7d8139db2f6e2d3e2d74176bf7942a24",
 "assets/vehicle/brands/harley-davidson.png": "3fbccfc5b61d9d10eca5068d5bf70921afde76f05620315bad1d502025ebac94",
 "assets/vehicle/brands/haval-logo.svg": "b570db82611880fdde53c0b15be8d85e020da8617e27f1a8c86faff509613d8e",
 "assets/vehicle/brands/honda-logo.svg": "24f87fd8bf54dd9525340b2ec735ad5417fd2787abab538d567608bedb2a537e",
 "assets/vehicle/brands/hongqi-logo.svg": "d71ed0476511b86b076bc5fbd3408433fbe3d39921f36e8ceb39037f8ef46fad",
 "assets/vehicle/brands/hummer-logo.svg": "fd5eff58aa57f82c813a518f11cf0e9c1110600bd89bd4f963d1151d70519a2d",
 "assets/vehicle/brands/hyundai-logo.svg": "a5da4c0375eb9a03875c5258e955e5b9a4cdcd7b7fad620ada471eff8f0f758e",
 "assets/vehicle/brands/icar-logo.svg": "f530501ed1c0225abf3e09d2d5ba563693b9774d98a7c8c7404486a6c5356ee1",
 "assets/vehicle/brands/indian-motorcycle.png": "1958abd924f4fa2cd2a29eca84087193d76c332e951f7fa07bb4393270fa9dd0",
 "assets/vehicle/brands/infiniti-logo.svg": "dde0441e56c80f69972109409ee4cf40a9cc0007b35c252318872cf880b624fa",
 "assets/vehicle/brands/isuzu-logo.svg": "67140058dfbb66b2224e37a117659dd9b9a143fe0e812670687cff158a90fa93",
 "assets/vehicle/brands/jac-logo.svg": "ad8492da3b9131e78c135ae5f918c45765f5260fc43563af703aa94445d98de5",
 "assets/vehicle/brands/jaecoo-logo.svg": "edd5029346aeb1f699c9f86ddc1402e63faba797d1f7610d1107123e0cd62365",
 "assets/vehicle/brands/jaguar-logo.svg": "5c13bd0a29250954e0a07d35760e1bdaf6f8522a766f38cde270f57b17ac300d",
 "assets/vehicle/brands/jeep-logo.svg": "c94d49833d8f03d799b246d661380c33362faacaaad68691301e837ad942dc45",
 "assets/vehicle/brands/jetour-logo.svg": "eabd1a1e885553e8db17bc6e78340e5fa1918ddc1814e6f4de6d9f2470c4d9b5",
 "assets/vehicle/brands/kawasaki.png": "386fe1ca5122e0c5536a3223ae5acdc280af9972c15104ddafc867e88f24c0c8",
 "assets/vehicle/brands/kia-logo.svg": "2117b4092f24549328505028a54ed9b8ca95a160834ed16069aac3ad0a39065d",
 "assets/vehicle/brands/lada-logo.svg": "cb28532da3efbbc08790303235d2e28c9949875ff7f8cca5479b22922aafc6d0",
 "assets/vehicle/brands/lamborghini-logo.svg": "e52a6819916b48cb7931b1dd41b356c42fba8472290e5394ee99c6bb588e43f3",
 "assets/vehicle/brands/land-rover-logo.svg": "84ab01ac40493bc5bbcf6796e9fab757c8cac438f67605a1485bf129c5de128c",
 "assets/vehicle/brands/leapmotor-logo.png": "2cae4e5fbe444fb4db5004cbf8732436737b0b4005ad5f85ccefadc1d77468c4",
 "assets/vehicle/brands/lexus-logo.svg": "365e58960be00486135f0d848273a913c366613938e926bd61a701ce4faddb0b",
 "assets/vehicle/brands/li-auto-logo.svg": "b5ef959bc88251c819d3a1592a5a8c9c8fc9f869b7328d21daf53c3b345b766b",
 "assets/vehicle/brands/lincoln-logo.svg": "3d849dba3715836a5fc9a9aa2a579b2cb499a23f3b27e1dc84ad04b26e912aa6",
 "assets/vehicle/brands/lotus-logo.svg": "b87732b96913f141487191b1be257970623537ad9c00d021be9537793823e5cf",
 "assets/vehicle/brands/lucid-logo.svg": "ebb85ba526d8c90c8c044c78ec12d6a2bd8a101f87811c3a4527ece157988fd3",
 "assets/vehicle/brands/lynk-and-co-logo.svg": "be988471033e6b627c58efcc4c60801473121f96ab79500dc0e434f05dffdee8",
 "assets/vehicle/brands/maserati-logo.svg": "0b263a49075b5007fb9065677c0f877effb719c610daa358f1c554752989ae33",
 "assets/vehicle/brands/mazda-logo.svg": "097c79bff478dcbebb17e0b23c957997829ae8376830054162c81e1f33a029f5",
 "assets/vehicle/brands/mercedes-benz-logo.svg": "24912128b7f9b461abb0a20da3429ddea36d11256e490067772a284450827b90",
 "assets/vehicle/brands/mercury-logo.png": "cf52f8f497d7c95993c7d8c7f163b262c00cd95384f4853f388343a625dd08df",
 "assets/vehicle/brands/mg-logo.svg": "333a3f3decabbad8dad6637010f664ffd992f6a82f1cecb641efc88cff381bd7",
 "assets/vehicle/brands/mini-logo.svg": "099c069d0491dcd51fc8bd6feaac26af61b1efe4e8d73f42f0e7e0cf21533b68",
 "assets/vehicle/brands/mitsubishi-logo.svg": "fe854795b344c5e2c74648d3f2f0d4b1ebe09b9330820fe49ded27e6870ae970",
 "assets/vehicle/brands/mv-agusta.png": "f669bd0c14be5deea655a8851da7c5a5e3f0b6133573207371f3bd7e3bdac9c6",
 "assets/vehicle/brands/nio-logo.svg": "5f6fe52da7ebd0fd44b4465bf89ca821a5b3d116e09fe9a98a5c65fd1dc6fe1a",
 "assets/vehicle/brands/nissan-logo.svg": "0f572d61f6660d3f9908ce9e5254622d933e0ed7990ddf84bfcffda089cb8163",
 "assets/vehicle/brands/opel-logo.svg": "294cdeba24877cf2de5174fa02f955413f56e175a8c2be0d61ddf87dc62bfef2",
 "assets/vehicle/brands/peugeot-logo.svg": "6f321d0b0c167bb616342971e0db82fb50e33b2e99e9fd07f8700f2ccfa532dc",
 "assets/vehicle/brands/polaris-logo.png": "b42d7757d11f952173201689f8c9fd39acc76166598c9ec0437d5cdd96604da7",
 "assets/vehicle/brands/polestar-logo.png": "6c6de26a464483096d4214d96a5198eb94bf453118c085de987c66cfed406b69",
 "assets/vehicle/brands/pontiac-logo.png": "918c4f7ebab849f3662481d120a63cfddcf91baba032c71c38a6f9439de30953",
 "assets/vehicle/brands/porsche-logo.svg": "33711d46f201668455814182f01f8961fd8f7c7ddd74a053c2ad1c22bae2e9b7",
 "assets/vehicle/brands/ravon-logo.svg": "1453dfce71554558e2e03aea2d117d2093f5559978be496f99d108fc0844d46c",
 "assets/vehicle/brands/renault-logo.svg": "61ec247f977a5c1a6167dd6c794daae4804b73a1298b6bd5d797e099dc174207",
 "assets/vehicle/brands/rivian-logo.svg": "f02d4d3bbcc0afef4b8ab1aa46237ba09c09a45db4f45fb25a8e451e276dacfa",
 "assets/vehicle/brands/rolls-royce-logo.svg": "c19991123ed39797f07845261c5e539d3ad9d8f388f5ffbd0d7d76bf0a488e78",
 "assets/vehicle/brands/rover-logo.png": "5a7d522121715aadec4452658d88c84e14396f7443cda0ac2cfbbd6ecefa0d09",
 "assets/vehicle/brands/saab-logo.png": "9186c4338c711c43bb50027f64726c52c5a593c4034cacd586bccec7996f1eb1",
 "assets/vehicle/brands/saturn-logo.png": "332996ad5fb3805e5ef69f9e9e5905019abf84f2f53173f33a7c57990c03d451",
 "assets/vehicle/brands/seat-logo.svg": "1d148c244cb479c89a9a30f4480a6b2019f32a89327153fdc2076cf9b01c0bf2",
 "assets/vehicle/brands/skoda-logo.svg": "ebb59b84fe4a5fd69c6672ecb281b5e0eeba918fdb21e446eec038322742fdc6",
 "assets/vehicle/brands/smart-logo.png": "87fcdbf2825d7c31c9cbc2ebcf90b07a56f813832b42597569465d044cfcaf54",
 "assets/vehicle/brands/ssangyong-logo.png": "a177de49afd0707ca1b0ccfddc69ab36272f5e6e777cf2f6664b9beb05dcf588",
 "assets/vehicle/brands/subaru-logo.svg": "56786a7c3fb96b59d0e5cccb9eaa72fda039da4edf5abb52c408866508685274",
 "assets/vehicle/brands/suzuki-logo.svg": "4ef079e6f73300b7ff35d4b6e9a67d0cad46bb5fdc49cdf35889bb1472e9f5be",
 "assets/vehicle/brands/tesla-logo.svg": "25f3965ffd5ee72ff2c9ddf95175711d469dfcdbff895fe20463e1c6a50aecca",
 "assets/vehicle/brands/toyota-logo.svg": "f2766a58ee9095a6a101797ccfc39333935463a1ba06f2eae1a15386b26808aa",
 "assets/vehicle/brands/triumph.png": "3c9cf6d38cd84a3e0faa43d6c7b7e5c0c4833370c15e14abe2ab9349907e1fbb",
 "assets/vehicle/brands/uaz-logo.svg": "a835518e545892ba01b3ce711ca8b047785c8e0a8531c65c80c9315a82e8fc38",
 "assets/vehicle/brands/vehicle-can-am.svg": "418494f8e990f00912c0db0280e3653da9468216eb3abb99af8a43063d0be81c",
 "assets/vehicle/brands/vehicle-iveco.svg": "c914e1e2ac5f4c9ac6f550af0e30232713fe3997c699c69181602c5cfd50fa11",
 "assets/vehicle/brands/vehicle-man.svg": "121bc826b7c6d19f0813f2e19bcbb694ea7980b958069be975d7d56c7430d159",
 "assets/vehicle/brands/vespa.svg": "30a70de0c8dcc15e9b5320eb48de5f992b29e60b8f37987b66e4f23c31fce1da",
 "assets/vehicle/brands/volkswagen-logo.svg": "870b1e89ead551c13bb6747602d0fb62ac4666f878e1eb037d5eb4b7871849f3",
 "assets/vehicle/brands/volvo-logo.svg": "c7f91fe2525d2e52aa56c3d7581f219e26bc215c972e07a036e85e18545066f2",
 "assets/vehicle/brands/xiaomi-logo.svg": "35ed09461b4581515321fabcf17044c3e02ee22c9f3e0579dd706aacdbae487b",
 "assets/vehicle/brands/xpeng-logo.svg": "789ef11cad5b6461e7270b27bc2628e6019b5a7992cea8787a5948944748f059",
 "assets/vehicle/brands/yamaha.png": "3997d88ad63d0c6c2f963d9c0d263cf9dda612e93296c97c5c945a65e171fec4",
 "assets/vehicle/brands/zaz-logo.png": "fd2f1aea25594d708f553dfc44cfa6edd2221bb1b570d7369aaeb0234973fd43",
 "assets/vehicle/brands/zeekr-logo.svg": "7252e40bf2728fb850f1a3ebb7d505395cbf754d71d78b2c19f3a8838daff1cd",
 "assets/vehicle/brands/bmw-alpina-logo.svg": "7741e2726db784a4f88a5bdc372bc2cce354282030b45a72f549373e5a4b2702",
 "assets/vehicle/brands/mercedes-maybach-logo.png": "6622c49858fbf3d813dc4262d281a7cd3be7619500c05ada9938e648dce45888",
};
Object.assign(files,v416LogoFiles);
exports.reviewed=files;
exports.v416ExactAssetExclusions=Object.freeze([
 ...Object.keys(v416LogoFiles).map(file=>':(exclude)'+file),
 ':(exclude)assets/marketplace/listing-fullscreen.css',
 ':(exclude)assets/vehicle/selector.js'
]);
exports.v417ExactAssetExclusions=Object.freeze([
 ':(exclude)supabase/migrations/20261205150000_v420_vehicle_maintenance_reminders.sql',
 ':(exclude)supabase/migrations/20261205160000_v420_maintenance_completion_push_order.sql',
 ':(exclude).github/workflows/v417-homepage-visual.yml',
 ':(exclude).github/workflows/v418-first-paint.yml',
 ':(exclude).github/workflows/v419-category-panel.yml',
 ':(exclude)assets/austa-home/v417-companies.webp',
 ':(exclude)assets/austa-home/v417-diagnostics.webp',
 ':(exclude)assets/austa-home/v417-reservations.webp',
 ':(exclude)assets/austa-home/v417-stations.webp',
 ':(exclude)assets/homepage/app-store-v417.jpg',
 ':(exclude)assets/homepage/google-play-v417.jpg',
 ':(exclude)assets/homepage/google-play-v419.webp',
 ':(exclude)assets/homepage/premium-homepage.css',
 ':(exclude)assets/homepage/premium-homepage.js'
]);
exports.v4224ExactScopeExclusions=Object.freeze([
 ':(exclude)supabase/migrations/20261207120000_v4224_service_work_report.sql',
 ':(exclude)supabase/migrations/20261207160000_v4225_service_order_history.sql',
 ':(exclude)supabase/migrations/20261208120000_charging_reservation_push_notifications.sql',
 ':(exclude)supabase/migrations/20261208130000_gmail_auth_policy.sql',
 ':(exclude)backend/a-usta56/tools/v4225-live-e2e.mjs',
 ':(exclude)tools/windows/A-USTA-V4225-Local-APK.ps1',
 ':(exclude)tests/db/v4225-service-order-history.test.cjs',
 ':(exclude)tests/db/v4225-isolated-capacity.test.cjs',
 ':(exclude)tests/helpers/v4224-service-flow-baseline.cjs',
 ':(exclude)tests/helpers/p2f1-baseline.cjs',
 ':(exclude)tests/helpers/homepage-baseline.cjs',
 ':(exclude)tests/category-detail-presentation.test.cjs',
 ':(exclude)tests/marketplace-has-video.test.cjs',
 ':(exclude)tests/personal-account.test.cjs'
]);
exports.v4245ExactScopeExclusions=Object.freeze([
 ':(exclude)backend/a-usta56/src/notifications/whatsapp-business.ts',
 ':(exclude)backend/a-usta56/tests/whatsapp-business.test.ts'
]);
const v4246Files=Object.freeze({
 '.github/workflows/frontend-click-first-paint.yml':'54f95c259e211f5aa15e6e8b4f25b477df107c7bcaf1870fede63478e02d1473',
 '.github/workflows/main.yml':'64d76647870bc522b08eab30db45af486852d8c5240986715ba483d3e27fcd78',
 'assets/account/personal-account.js':'095b3a4e2da4657f8f6966a803947e80550e6f941c6e25c7f9fca46b414405d6',
 'assets/account/web-auth.js':'807f9e7bf7d7ff26ceaa8959bec1ffc49e63af3f7a849e40ecf5b86133a27bf5',
 'assets/account/whatsapp-support-admin.js':'be15d88c49d220809761c8b2e05dd47b753bb1d67501c5ed28961c72eee8de7c',
 'backend/a-usta56/.env.example':'e3276a55607be05845459071a8dd2f2b533467076be857e46dc33c810f278119',
 'backend/a-usta56/package.json':'1c16f02cd03ff87c5f86071f7b4cc205f8f072fc78f2cc697b9edb8d5dba6e46',
 'backend/a-usta56/src/config/server.ts':'5f002a080111787b40457b13b3c762298caa6c17c3c620f2450c2bab100d4832',
 'backend/a-usta56/src/routes/whatsapp-support.ts':'88e4a3399024e5098d7fad12aa6748df3a7295176d45c3aadbf37be21c0a873c',
 'backend/a-usta56/tests/whatsapp-support.test.ts':'71feb0334fa16bd51bfe6a769e279e201c9e3820403f64aa0a02a977c46de4a2',
 'info/index.html':'fbcebbcf5389016f7c7f42ea7a057ad3a9c465ba192ef7b2691c729fb60f42bc',
 'info/privacy.html':'c25ec631d202aa00560ebed0ad1774ea42a87b2c45f158af904c02e66d21bb0b',
 'info/terms.html':'220f0179ce9f93981748fb14cffbb273a595eb83b9e64b90097529bcc3cd8766',
 'mobile/src/components/AccountScreens.tsx':'a3d08cd42458c72570d2c9da90f20137b39456ca504fed12462f2788f0b198b0',
 'mobile/src/components/ChargingScreen.tsx':'1210ce35f19f6639ebf3f71265f206c8b5922203f6259936e41b6b3964d2ce33',
 'mobile/src/components/MarketplaceScreens.tsx':'bd0477701d5fd9c804615bf9bb49f22657e6b7c461e8f694cc49d69474ea77dc',
 'mobile/src/components/ServiceScreens.tsx':'303d320dce75bcbec73418568c4ad4d18f497748b5f79528db5efd3527e457ee',
 'mobile/tests/mobile-account.test.cjs':'6a0634b368161a7c98a81acfac7ae693862c31a494c84e42e024614b90f9baf7',
 'supabase/functions/_shared/whatsapp-webhook.mjs':'59797740488430e16c1af498684ae894a86964a6b484630ec79424ac0bf36d7b',
 'supabase/functions/whatsapp-webhook/index.ts':'ad06ec75d0b7d96abc7e2cca5feb2025863096909dfd290dddd5b8f7a2a462f9',
 'supabase/migrations/20261210100000_v4246_whatsapp_support_inbox.sql':'22c19a47b2b339c88cac72e3841543ec1a6595b3756b192ce9c7b24afe89ca16',
 'supabase/migrations/20261210110000_v4246_legal_draft_review_reconsent.sql':'996cbfb58650c7a50905c5cedfaf40df82ac2829a1dd8743152e45d4c4bf7cbc',
 'tests/db/v4246-legal-draft-reconsent.test.cjs':'7c0c1246834d8f3352fe14595ebaba6fe0df875851b75f26bb13109e30d0b3c0',
 'tests/db/v4246-whatsapp-support-inbox.test.cjs':'5b85a8b01a913fc58892f76086ad0da338558783fbdcf13a0005a869877d1857',
 'tests/v4246-legal-pages.browser.test.cjs':'e016793ef9dc1ed7b64be00615e22881f825071014245ccc92e9fa2c1d3249a9',
 'tests/whatsapp-webhook.test.cjs':'2ab3642888197265287b32a30a8af86a44a8631c1fe38349d63f37590f561d62',
 'docs/V4246-WHATSAPP-SUPPORT-TEMPLATES.md':'9fa5ab0d15548d041d0f4450be5009446be0b16edbc71d130a18cd0d838a6f0f'
});
exports.v4246ExactScopeExclusions=Object.freeze(Object.keys(v4246Files).filter(p=>p.startsWith('assets/')||p.startsWith('backend/')||p.startsWith('supabase/')||p==='info/privacy.html'||p==='info/terms.html').map(p=>':(exclude)'+p));
exports.assertV4246Files=()=>{for(const [file,sha] of Object.entries(v4246Files))assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.24.6 reviewed file: '+file);};
exports.v4241ExactScopeExclusions=Object.freeze([
 ':(exclude)backend/a-usta56/src/services/provider-service-pricing.ts',
 ':(exclude)assets/account/provider-tariffs-admin.js',
 ':(exclude)backend/a-usta56/src/routes/provider-service-tariffs.ts',
 ':(exclude)info/index.html',
 ':(exclude)supabase/config.toml',
 ':(exclude)supabase/functions/_shared/whatsapp-webhook.mjs',
 ':(exclude)supabase/functions/whatsapp-webhook/index.ts',
 ':(exclude)supabase/migrations/20261209100000_v424_legal_document_acknowledgements.sql',
 ':(exclude)supabase/migrations/20261209110000_v424_whatsapp_delivery_status.sql',
 ':(exclude)supabase/migrations/20261209120000_v424_provider_service_tariffs.sql',
 ':(exclude)supabase/migrations/20261209140000_v4242_provider_tariff_estimates.sql',
 ':(exclude)backend/a-usta56/tests/provider-service-tariffs.test.ts',
 ':(exclude)tests/provider-tariff-order-flow.test.cjs'
]);
files["supabase/migrations/20261118100000_v36_listing_detail_metrics.sql"]="ee2be4047eabcad19afb25cd10ce900b4c199673502c828f53d4987ddcf836c3";
files["supabase/migrations/20261205150000_v420_vehicle_maintenance_reminders.sql"]="cbbc862ba6ab65d8a8c9b7090a6bfdc050586f35baf90d3fb3132da3c05b5b31";
files["supabase/migrations/20261205160000_v420_maintenance_completion_push_order.sql"]="f4262d5c6d08f93d2fab0ab1ba3af69dadb14526098b67e8cfbe10d8a697c2ed";
files["assets/account/provider-tariffs-admin.js"]="5fdde43daf468304347160f4df8da7739aa30e2e60c987fb72332947d24a04f1";
exports.isReviewedFile=p=>{if(Object.hasOwn(files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),files[p],'exact reviewed V3.4 file: '+p);return true;}if(Object.hasOwn(v4246Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4246Files[p],'exact V4.24.6 reviewed file: '+p);return true;}return false;};
exports.verify=()=>{for(const p of Object.keys(files))exports.isReviewedFile(p);exports.assertV4246Files();};

const campaignFrom=" // Existing category callers retain side-only placement; Home explicitly opts into TOP.\n if(options.placements!==undefined&&!Array.isArray(options.placements))throw new Error('Reklam yerl\u0259\u015fimi d\u00fczg\u00fcn deyil.');\n const placementSlots=options.placements===undefined?slots.filter(slot=>slot!=='marketplace_top'):[...new Set(options.placements)].filter(slot=>slots.includes(slot));\n for(const slot of placementSlots){",campaignTo=" // Category pages currently mount only side placements; keep TOP campaign support for future placement.\n for(const slot of slots.filter(slot=>slot!=='marketplace_top')){";
exports.normalizeCampaigns=text=>{if(!text.includes(campaignFrom))return text;assert.equal(text.split(campaignFrom).length,2,"exact reviewed placement opt-in");return text.replace(campaignFrom,()=>campaignTo);};
