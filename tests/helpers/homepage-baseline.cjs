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
// V4.28: reverse only the seven reviewed public-read route names in their exact functions.

function normalizeV429ListingChanges(html){
 const edits=[["    data=window.AUSTA_V153.validateListingInput(type,data,Boolean(currentEdit || type==='dealer' && window.AUSTA_LISTING_MEDIA?.isDealerEdit()));\n    data=window.AUSTA_LISTING_ATTRIBUTES?.prepare(type,data)||data;", "    data=window.AUSTA_V153.validateListingInput(type,data,Boolean(currentEdit || type==='dealer' && window.AUSTA_LISTING_MEDIA?.isDealerEdit()));"], ["    Object.assign(values,window.AUSTA_LISTING_ATTRIBUTES?.hydrate(type,item)||{});\n\n    /* =====================================================\n       APPLY VALUES\n       ===================================================== */", "    /* =====================================================\n       APPLY VALUES\n       ===================================================== */"], ["${isVehicle ? 'Təsvir' : ''}", "${isVehicle ? 'Təsvir' : 'Əlavə məlumat'}"], ["<script src=\"assets/marketplace/listing-attributes.js\"></script>\n<script src=\"assets/marketplace/listing-detail-v36.js\"></script>", "<script src=\"assets/marketplace/listing-detail-v36.js\"></script>"], ["function renderFields(){\n    window.AUSTA_LISTING_ATTRIBUTES?.install();", "function renderFields(){"], ["    let values=window.AUSTA_V153.validateListingInput('dealer',readCurrentFields(true),true);\n    values=window.AUSTA_LISTING_ATTRIBUTES?.prepare('dealer',values)||values;", "    const values=window.AUSTA_V153.validateListingInput('dealer',readCurrentFields(true),true);"], ["    let values = window.AUSTA_V153.validateListingInput('dealer',createValues || readCurrentFields(),false);\n    values=window.AUSTA_LISTING_ATTRIBUTES?.prepare('dealer',values)||values;", "    const values = window.AUSTA_V153.validateListingInput('dealer',createValues || readCurrentFields(),false);"], ["async function editDealer(item){\n\n    if(!item?.id){\n\n        throw new Error(\n            'Avtosalon elanı tapılmadı.'\n        );\n\n    }\n\n\n\n\n\n    if(\n        !window.AUSTA_V153C?.open\n    ){\n\n        throw new Error(\n            'Elan forması tapılmadı.'\n        );\n\n    }\n\n\n    window.AUSTA_V153C.open(\n        DEALER_TYPE\n    );\n\n\n    dealerEditItem=item;\n    const mediaRoot=document.getElementById('austaV153CFields'),mediaEpoch=mediaFormEpoch;\n    setTimeout(()=>{\n        if(mediaEpoch!==mediaFormEpoch || document.getElementById('austaV153CFields')!==mediaRoot || mediaRoot?.isConnected===false || dealerEditItem!==item)return;\n\n        const values={\n\n            dealer_name:\n                item.dealer_name,\n\n            order_type:\n                item.details?.order_type === 'order' || item.details?.order_type === 'Sifarişlə'\n                    ? 'order'\n                    : 'sale',\n\n            contact_name:\n                item.contact_name,\n\n            phone:\n                item.phone,\n\n            message_contact:\n                item.message_contact,\n\n            region:\n                item.region,\n\n            district:\n                item.district,\n\n            address:\n                item.address,\n\n            working_hours:\n                item.working_hours,\n\n            brands:\n                item.brands,\n\n            vehicle_condition:\n                item.vehicle_condition,\n\n            credit_available:\n                item.credit_available\n                    ? 'Bəli'\n                    : 'Xeyr',\n\n            leasing_available:\n                item.leasing_available\n                    ? 'Bəli'\n                    : 'Xeyr',\n\n            barter_available:\n                item.barter_available\n                    ? 'Bəli'\n                    : 'Xeyr',\n\n            delivery_available:\n                item.delivery_available\n                    ? 'Bəli'\n                    : 'Xeyr',\n\n            about:\n                item.about\n        };\n\n\n        Object.assign(values,window.AUSTA_LISTING_ATTRIBUTES?.hydrate('dealer',item)||{});\n\n        document\n            .querySelectorAll(\n                '[data-v153c-key]'\n            )\n            .forEach(element=>{\n\n                const key=\n                    element.dataset.v153cKey;\n\n                if(\n                    Object.prototype\n                        .hasOwnProperty\n                        .call(values,key)\n                ){\n\n                    if(key==='vehicle_condition' && element.tagName==='SELECT'){\n                        element.querySelectorAll('option[data-dealer-legacy-condition]').forEach(option=>option.remove());\n                        const stored=values[key];\n                        if(typeof stored==='string' && stored.length &&\n                            !Array.from(element.options).some(option=>option.value===stored)){\n                            const option=document.createElement('option');\n                            option.value=stored;\n                            option.textContent=stored+' (mövcud dəyər)';\n                            option.dataset.dealerLegacyCondition='true';\n                            element.appendChild(option);\n                        }\n                    }\n\n                    element.value=\n                        values[key] ?? '';\n\n                }\n\n            });\n\n\n        void window.AUSTA_SELLER_INTENT?.mount(\n            document.getElementById('austaV153CFields'),'dealer',item);\n        window.AUSTA_LISTING_EQUIPMENT_V36?.restore(document.getElementById('austaV153CFields'),item.details?.equipment);\n        window.AUSTA_MEDIA_MANAGER?.mount(document.getElementById('austaV153CFields'),'dealer',item.id);\n        const button=\n            document.getElementById(\n                'austaV153CSave'\n            );\n\n\n        if(button){\n\n            button.textContent=\n                '✓ Dəyişiklikləri yadda saxla';\n\n        }\n\n    },50);\n\n}\n\n  /* =========================================================\n   V156-G DEALER EDIT PUBLIC API\n   ========================================================= */\n\n", "async function editDealer(item){\n\n    if(!item?.id){\n\n        throw new Error(\n            'Avtosalon elanı tapılmadı.'\n        );\n\n    }\n\n\n\n\n\n    if(\n        !window.AUSTA_V153C?.open\n    ){\n\n        throw new Error(\n            'Elan forması tapılmadı.'\n        );\n\n    }\n\n\n    window.AUSTA_V153C.open(\n        DEALER_TYPE\n    );\n\n\n    dealerEditItem=item;\n    const mediaRoot=document.getElementById('austaV153CFields'),mediaEpoch=mediaFormEpoch;\n    setTimeout(()=>{\n        if(mediaEpoch!==mediaFormEpoch || document.getElementById('austaV153CFields')!==mediaRoot || mediaRoot?.isConnected===false || dealerEditItem!==item)return;\n\n        const values={\n\n            dealer_name:\n                item.dealer_name,\n\n            order_type:\n                item.details?.order_type === 'order' || item.details?.order_type === 'Sifarişlə'\n                    ? 'order'\n                    : 'sale',\n\n            contact_name:\n                item.contact_name,\n\n            phone:\n                item.phone,\n\n            message_contact:\n                item.message_contact,\n\n            region:\n                item.region,\n\n            district:\n                item.district,\n\n            address:\n                item.address,\n\n            working_hours:\n                item.working_hours,\n\n            brands:\n                item.brands,\n\n            vehicle_condition:\n                item.vehicle_condition,\n\n            credit_available:\n                item.credit_available\n                    ? 'Bəli'\n                    : 'Xeyr',\n\n            leasing_available:\n                item.leasing_available\n                    ? 'Bəli'\n                    : 'Xeyr',\n\n            barter_available:\n                item.barter_available\n                    ? 'Bəli'\n                    : 'Xeyr',\n\n            delivery_available:\n                item.delivery_available\n                    ? 'Bəli'\n                    : 'Xeyr',\n\n            about:\n                item.about\n        };\n\n\n        document\n            .querySelectorAll(\n                '[data-v153c-key]'\n            )\n            .forEach(element=>{\n\n                const key=\n                    element.dataset.v153cKey;\n\n                if(\n                    Object.prototype\n                        .hasOwnProperty\n                        .call(values,key)\n                ){\n\n                    if(key==='vehicle_condition' && element.tagName==='SELECT'){\n                        element.querySelectorAll('option[data-dealer-legacy-condition]').forEach(option=>option.remove());\n                        const stored=values[key];\n                        if(typeof stored==='string' && stored.length &&\n                            !Array.from(element.options).some(option=>option.value===stored)){\n                            const option=document.createElement('option');\n                            option.value=stored;\n                            option.textContent=stored+' (mövcud dəyər)';\n                            option.dataset.dealerLegacyCondition='true';\n                            element.appendChild(option);\n                        }\n                    }\n\n                    element.value=\n                        values[key] ?? '';\n\n                }\n\n            });\n\n\n        void window.AUSTA_SELLER_INTENT?.mount(\n            document.getElementById('austaV153CFields'),'dealer',item);\n        window.AUSTA_LISTING_EQUIPMENT_V36?.restore(document.getElementById('austaV153CFields'),item.details?.equipment);\n        window.AUSTA_MEDIA_MANAGER?.mount(document.getElementById('austaV153CFields'),'dealer',item.id);\n        const button=\n            document.getElementById(\n                'austaV153CSave'\n            );\n\n\n        if(button){\n\n            button.textContent=\n                '✓ Dəyişiklikləri yadda saxla';\n\n        }\n\n    },50);\n\n}\n\n  /* =========================================================\n   V156-G DEALER EDIT PUBLIC API\n   ========================================================= */\n\n"]];
 for(const [current,previous]of edits){if(!html.includes(current))continue;assert.equal(html.split(current).length,2,'exact approved listing presentation delta');html=html.replace(current,()=>previous);}
 return html;
}
function normalizeV428PublicReads(html){
 html=normalizeV429ListingChanges(html);
 const blocks=[
  ['async function loadSupabaseV137Items(){','loadSupabaseV137Items();',[[".from(\"austa_public_vehicle_listings\")",".from(\"vehicle_listings\")",1]]],
  ['async function fetchListings(){','await fetchListings();',[[".from('austa_public_vehicle_listings')",".from('vehicle_listings')",1]]],
  ['async function fetchCategory(','async function findListingById(',[
    [".from(\"austa_public_vehicle_listings\")",".from(\"vehicle_listings\")",2],
    [".from(\"austa_public_marketplace_listings\")",".from(\"marketplace_listings\")",1],
    [".from(\"austa_public_service_provider_listings\")",".from(\"public_service_provider_listings\")",2]]]
 ];
 for(const [start,end,routes] of blocks){const a=html.indexOf(start),b=html.indexOf(end,a+start.length);if(a<0||b<0)continue;let block=html.slice(a,b);
  for(const [current,previous,n] of routes){const count=block.split(current).length-1;assert(count===0||count===n,'exact V4.28 public-read routing');if(count)block=block.split(current).join(previous);}
  html=html.slice(0,a)+block+html.slice(b);
 }
 return html;
}
// V4.35: reverse only the exact reviewed performance/first-paint edits, never suppress unrelated mutations.
function normalizeV435Index(html){
 const trackingDeltas=["        ${[\"accepted\",\"in_progress\"].includes(assignmentStatus) && assignmentStatus === orderStatus && [\"mechanic_service\",\"tow_service\",\"cargo_service\"].includes(order.service_category) ? `<button type=\"button\" class=\"austa-provider-action\" data-austa-track-order=\"${escapeHtml(order.id)}\">Canlı sifariş xəritəsi</button>` : \"\"}\n","        ${[\"accepted\",\"in_progress\"].includes(status) && [\"mechanic_service\",\"tow_service\",\"cargo_service\"].includes(order.service_category) ? `<button type=\"button\" class=\"austa-provider-action\" data-austa-track-order=\"${escapeHtml(order.id)}\">Canlı sifariş xəritəsi</button>` : \"\"}\n\n","<link rel=\"stylesheet\" href=\"assets/service/live-tracking.css\">\n<script src=\"assets/service/live-tracking.js\" defer></script>\n"];
 for(const delta of trackingDeltas){const count=html.split(delta).length-1;assert(count<=1,'exact V4.36 tracking delta');if(count)html=html.replace(delta,'');}
 const edits=[["    // Sign all authorized paths in one storage request, not one request per photo.\n    const bucket=sb.storage.from(config.bucket);\n    let resolved;\n    if(media.length&&typeof bucket.createSignedUrls==='function'){\n      const paths=[...new Set(media.map(row=>row.storage_path))];\n      const {data:signed,error:signedError}=await bucket.createSignedUrls(paths,3600);\n      if(signedError)throw signedError;\n      const urls=new Map((signed||[]).filter(row=>!row.error&&row.path&&row.signedUrl).map(row=>[row.path,row.signedUrl]));\n      resolved=media.map(row=>{const signed_url=urls.get(row.storage_path);if(!signed_url)item._austaMediaError=true;return signed_url?{...row,signed_url}:null;});\n    }else resolved=await Promise.all(media.map(async row=>{\n      try{\n        const {data:signed,error:signedError}=await bucket.createSignedUrl(row.storage_path,3600);\n        if(signedError || !signed?.signedUrl)throw signedError || new Error('Media URL alınmadı');\n        return {...row,signed_url:signed.signedUrl};\n      }catch(error){item._austaMediaError=true;console.warn('A-USTA listing media URL:',item.id,error);return null;}\n    }));","    const resolved=await Promise.all(media.map(async row=>{\n      try{\n        const {data:signed,error:signedError}=await sb.storage.from(config.bucket).createSignedUrl(row.storage_path,3600);\n        if(signedError || !signed?.signedUrl)throw signedError || new Error('Media URL alınmadı');\n        return {...row,signed_url:signed.signedUrl};\n      }catch(error){item._austaMediaError=true;console.warn('A-USTA listing media URL:',item.id,error);return null;}\n    }));"],["    const paths=[...new Set(byListing.values())];\n    const bucket=supabase.storage.from(mediaBucket);\n    const urls=new Map(),missing=[];\n    for(const raw of paths){\n        const path=String(raw||\"\").trim();\n        if(!path)continue;\n        if(/^(?:https?:\\/\\/|blob:|data:)/i.test(path)){urls.set(raw,path);continue;}\n        const cached=mediaUrlCache.get(mediaBucket+\":\"+path);\n        if(cached?.expires>Date.now())urls.set(raw,cached.url);\n        else missing.push(path);\n    }\n    if(missing.length&&typeof bucket.createSignedUrls===\"function\"){\n        const {data,error}=await bucket.createSignedUrls(missing,3600);\n        if(!error)for(const row of data||[]){\n            if(!row.path||row.error||!row.signedUrl)continue;\n            urls.set(row.path,row.signedUrl);\n            mediaUrlCache.set(mediaBucket+\":\"+row.path,{url:row.signedUrl,expires:Date.now()+3500*1000});\n        }\n    }else if(missing.length){\n        await Promise.all(missing.map(async path=>urls.set(path,await signedImageUrl(supabase,path,mediaBucket))));\n    }\n    for(const item of listings){const path=byListing.get(item.id);item._austaV151Image=urls.get(path)||urls.get(String(path||\"\").trim())||\"\";}","    await Promise.all(listings.map(async item => {\n        const path = byListing.get(item.id);\n        item._austaV151Image = path ? await signedImageUrl(supabase, path, mediaBucket) : \"\";\n    }));"],["    if(new URL(location.href).searchParams.get(\"austa_detail\")===\"1\"&&new URL(location.href).searchParams.has(\"listing\"))return;\n    if(homeLoading || !homeHasMore || !supabase || !home || home.style.display === \"none\") return;","    if(homeLoading || !homeHasMore || !supabase || !home || home.style.display === \"none\") return;"],["        // Paint the public card information immediately; storage signing does not gate the first render.\n        for(const item of eligible)item._austaV435MediaPending=true;\n        appendHomeItems(eligible);\n        void window.AUSTA_SELLER_IDENTITY?.hydrate(eligible);\n        await Promise.allSettled([attachImages(supabase,eligible.filter(item=>item._austaHomeType!==\"dealer\")),attachImages(supabase,eligible.filter(item=>item._austaHomeType===\"dealer\"),\"dealer\")]);\n        if(generation!==homeGeneration)return;\n        for(const item of eligible){\n            const node=homeItems.get(item._austaHomeType+\":\"+item.id)?.node;\n            const placeholder=node?.querySelector(\".austa-card-no-image\");\n            if(!placeholder)continue;\n            delete item._austaV435MediaPending;\n            placeholder.textContent=\"Şəkil mövcud deyil\";\n            if(!item._austaV151Image)continue;\n            const image=document.createElement(\"img\");\n            image.alt=node.querySelector(\".austa-card-title\")?.textContent||\"Elan\";\n            image.loading=\"lazy\";image.decoding=\"async\";\n            image.onerror=()=>{image.hidden=true;placeholder.hidden=false;};\n            placeholder.hidden=true;placeholder.before(image);image.src=item._austaV151Image;\n        }","        void window.AUSTA_SELLER_IDENTITY?.hydrate(eligible);\n        await Promise.all([attachImages(supabase,eligible.filter(item=>item._austaHomeType!==\"dealer\")),attachImages(supabase,eligible.filter(item=>item._austaHomeType===\"dealer\"),\"dealer\")]);\n        if(generation!==homeGeneration)return;\n        appendHomeItems(eligible);"],["<link rel=\"stylesheet\" href=\"assets/marketplace/listing-detail-v36.css\">\n<script id=\"austa-v435-detail-first-paint\">(()=>{const p=new URLSearchParams(location.search);if(p.get('austa_detail')==='1'&&p.get('listing'))document.documentElement.classList.add('austa-detail-pending');})();</script>","<link rel=\"stylesheet\" href=\"assets/marketplace/listing-detail-v36.css\">"]];
 for(const [current,previous] of edits){const count=html.split(current).length-1;assert(count<=1,'exact V4.35 performance delta');if(count)html=html.replace(current,()=>previous);}
 return html;
}
function normalizeV421Html(html){
 html=normalizeV435Index(html);
 html=normalizeV428PublicReads(html);
 // V4.25: reverse only the exact reviewed legacy video local-like/comment removal.
 for(const [current,previous] of [["  function syncCard(card){\n    const id=String(card.dataset.listingId);\n    [\"save\"].forEach(action=>{\n      const button=card.querySelector('[data-v164-action=\"'+action+'\"]');\n      if(!button)return;\n      const active=socialIds(action).includes(id);\n      button.classList.toggle(\"is-active\",active);\n      button.setAttribute(\"aria-pressed\",String(active));\n      const count=button.querySelector('.austa-v164-count');\n      if(count)count.textContent=active?\"1\":\"0\";\n    });\n  }\n", "  function syncCard(card){\n    const id=String(card.dataset.listingId);\n    [\"like\",\"save\"].forEach(action=>{\n      const button=card.querySelector('[data-v164-action=\"'+action+'\"]');\n      if(!button)return;\n      const active=socialIds(action).includes(id);\n      button.classList.toggle(\"is-active\",active);\n      button.setAttribute(\"aria-pressed\",String(active));\n      const count=button.querySelector('.austa-v164-count');\n      if(count)count.textContent=active?\"1\":\"0\";\n    });\n  }\n"], ["        const action=button.dataset.v164Action,id=String(card.dataset.listingId);\n        if(action==='save'){\n          const values=socialIds(action);\n          writeSocial(socialKeys[action],values.includes(id)?values.filter(value=>value!==id):[...values,id]);syncAll();\n        }\n", "        const action=button.dataset.v164Action,id=String(card.dataset.listingId);\n        if(action==='like' || action==='save'){\n          const values=socialIds(action);\n          writeSocial(socialKeys[action],values.includes(id)?values.filter(value=>value!==id):[...values,id]);syncAll();\n        }else if(action==='comment')openComments(card);\n"]]){const count=html.split(current).length-1;assert(count<=1,"unique V4.25 video behavior change");if(count)html=html.replace(current,previous);}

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
// Only the six exact V4.53 payment UI hunks may be reversed; other mutations remain visible.
const v453PaymentUiHunks=[["    g.appendChild(l);\n  });\n\n  // TEST card choice is independent of the protected category questions.\n  const paymentChoice=document.createElement('select');\n  if(window.AUSTA_ENVIRONMENT?.mode?.()==='test'){\n    const label=document.createElement('label');label.textContent='Ödəniş üsulu (TEST)';\n    paymentChoice.innerHTML='<option value=\"cash\">Nağd</option><option value=\"card\">Bank kartı (TEST)</option>';\n    label.appendChild(paymentChoice);g.appendChild(label);\n  }\n\n  const close = () => o.remove();\n\n  c.querySelector(\n","    g.appendChild(l);\n  });\n\n  const close = () => o.remove();\n\n  c.querySelector(\n"],["              service_category:\n                serviceCategory,\n\n              payment_method:\n                paymentChoice.value==='card'?'card':'cash',\n\n              service_description:\n                serviceDescription,\n\n","              service_category:\n                serviceCategory,\n\n              service_description:\n                serviceDescription,\n\n"],["      e.accept='image/*,video/*';\n    }\n  }\n}e.name='q'+i;l.appendChild(e);g.appendChild(l)});\nif(name==='Usta çağır'&&window.AUSTA_ENVIRONMENT?.mode?.()==='test'){\n const label=document.createElement('label');label.className='austa-v55-field';label.textContent='Ödəniş üsulu (TEST)';\n const select=document.createElement('select');select.name='austaPaymentMethod';select.innerHTML='<option value=\"cash\">Nağd</option><option value=\"card\">Bank kartı (TEST)</option>';\n label.appendChild(select);g.appendChild(label);\n}\nconst close=()=>o.remove();o.querySelector('[data-x]').onclick=close;o.querySelector('[data-close]').onclick=close;let submitting=false;let creationAttempted=false;const submitButton=o.querySelector('button[type=\"submit\"]');\no.querySelector('form').onsubmit=async e=>{\n  e.preventDefault();\n  if(submitting || creationAttempted)return;\n","      e.accept='image/*,video/*';\n    }\n  }\n}e.name='q'+i;l.appendChild(e);g.appendChild(l)});const close=()=>o.remove();o.querySelector('[data-x]').onclick=close;o.querySelector('[data-close]').onclick=close;let submitting=false;let creationAttempted=false;const submitButton=o.querySelector('button[type=\"submit\"]');\no.querySelector('form').onsubmit=async e=>{\n  e.preventDefault();\n  if(submitting || creationAttempted)return;\n"],["    service_category:\n      'mechanic_service',\n\n    payment_method:\n      window.AUSTA_ENVIRONMENT?.mode?.()==='test' && fd.get('austaPaymentMethod')==='card'?'card':'cash',\n\n    service_description:\n      order.service,\n\n","    service_category:\n      'mechanic_service',\n\n    service_description:\n      order.service,\n\n"],["              finalPrice\n            )} AZN\n          </div>\n          ${window.AUSTA_ENVIRONMENT?.mode?.()==='test' && order.status==='completed' && order.payment_method==='card' && Number(finalPrice)>0 ? `<button type=\"button\" class=\"austa-provider-action primary\" data-austa-customer-price-action=\"bank-test\" data-order-id=\"${escapeHtml(order.id)}\">Kapital Bank TEST ödənişi</button>` : ''}\n\n        </div>\n      `;\n","              finalPrice\n            )} AZN\n          </div>\n\n        </div>\n      `;\n"],["\n      try {\n\n       if (action === \"bank-test\") {\n          await window.AUSTA_ENVIRONMENT.kapitalTestPaySubject(window.AUSTA_SUPABASE,'service',orderId);\n          button.disabled=false;\n          return;\n        } else if (\n          action === \"approve\"\n        ) {\n\n","\n      try {\n\n       if (\n          action === \"approve\"\n        ) {\n\n"]];
const normalizeV453PaymentUi=source=>{for(const [current,prior] of v453PaymentUiHunks){const n=source.split(current).length-1;assert(n<=1,"one exact V4.53 payment UI hunk");if(n)source=source.replace(current,()=>prior);}return source;};
exports.normalizeV453PaymentUi=normalizeV453PaymentUi;
exports.normalizeV461Runtime=html=>{
 html=normalizeV455Index(html);
 html=normalizeV453PaymentUi(html);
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
 if(html.includes(singleProjection)){
  const singleCount=html.split(singleProjection).length-1;
  if(singleCount===1){
   const detailTag='<script id="austa-v146-home-real-feed-js">',detailStart=html.indexOf(detailTag),detailEnd=html.indexOf('</script>',detailStart)+9;
   assert(detailStart>=0&&detailEnd>detailStart+8&&html.split(detailTag).length===2,'exact legacy V4.6 home detail script for single projection');
   const detailProjectionCount=html.slice(detailStart,detailEnd).split(singleProjection).length-1;
   assert(detailProjectionCount===0||detailProjectionCount===1,'exact legacy V4.6 detail projection boundary');
   const videoTag='<script id="austa-v159-real-home-videos">',videoStart=html.indexOf(videoTag),videoEnd=html.indexOf('</script>',videoStart)+9;
   let videoProjectionCount=0;
   if(videoStart>=0){
    assert(videoEnd>videoStart+8&&html.split(videoTag).length===2,'exact legacy V4.6 video script boundary');
    videoProjectionCount=html.slice(videoStart,videoEnd).split(singleProjection).length-1;
    assert(videoProjectionCount===0||videoProjectionCount===1,'exact legacy V4.6 video projection boundary');
    const baseline=require('node:child_process').execFileSync('git',['show','831ca693bf99819d148df44de6f1157986a4e610:index.html'],{cwd:root,encoding:'utf8',maxBuffer:1e7});
    const baseStart=baseline.indexOf(videoTag),baseEnd=baseline.indexOf('</script>',baseStart)+9;
    assert(baseStart>=0&&baseEnd>baseStart+8,'pinned PR #342 video script baseline');
    assert.equal(html.slice(videoStart,videoEnd),baseline.slice(baseStart,baseEnd),'V4.6 video projection is allowed only in the exact PR #342 module');
   }
   assert.equal(detailProjectionCount+videoProjectionCount,1,'the sole V4.6 projection remains in one reviewed legacy detail or video callsite');
  }else{
   assert.equal(singleCount,2,'exact two V4.6 Vehicle detail click column allowlists');
  }
  html=html.replaceAll(singleProjection,".select('*')");
}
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
  const oldDetailKeys="// P1.1B: only existing category/form keys may patch details. No deep merge.\nconst LISTING_DETAIL_KEYS = Object.freeze({\n    parts: ['name','part_name','oem','compatibility','stock'],\n    accessories: ['name','accessory_name','stock'],\n    moto: ['name','moto_type','mileage'],\n    special: ['name','special_type','work_hours','sale_rent'],\n    bus: ['name','capacity','sale_rent'],\n    water: ['name','water_type','engine'],\n    caravan: ['name','caravan_type','beds','sale_rent'],\n    trailer: ['name','trailer_type','load_capacity'],\n    plate: ['name','plate_number','plate_series','document_status'],\n    service: ['owner_name','brands','price_policy'],\n    usta: [],\n    dealer: ['contact_name','message_contact','working_hours','brands','vehicle_condition',\n        'credit_available','leasing_available','barter_available','delivery_available']\n});\n";
  const keysStart='// P1.1B: only existing category/form keys may patch details.';
  if(html.includes(keysStart)){const begin=html.indexOf(keysStart),finish=html.indexOf('function detailControls(type)',begin);assert(begin>=0&&finish>begin,'exact V3.6 equipment data allowlist boundary');const active=html.slice(begin,finish);if(active.includes("cars: ['equipment']")){html=html.slice(0,begin)+oldDetailKeys+html.slice(finish);}}
  const equipmentStart='\nfunction equipmentValues(item){',equipmentEnd='\n\nfunction maskedPhone(phone)';
  if(html.includes(equipmentStart)){assert.equal(html.split(equipmentStart).length,2,'exact V3.6 equipment detail helpers');assert.equal(html.split(equipmentEnd).length,2,'exact V3.6 equipment insertion point');html=html.slice(0,html.indexOf(equipmentStart))+html.slice(html.indexOf(equipmentEnd));}
  const validateEquipmentExport='\n    validateEquipment,';
  if(html.includes(validateEquipmentExport)){assert.equal(html.split(validateEquipmentExport).length,2,'exact V3.6 equipment API export boundary');html=html.replace(validateEquipmentExport,'');}
  const vehicleUpdateDetails='\n            details: {},\n';
  if(html.includes(vehicleUpdateDetails)){assert.equal(html.split(vehicleUpdateDetails).length,2,'exact V3.6 vehicle edit payload boundary');html=html.replace(vehicleUpdateDetails,'');}
  const vehicleCreateDetails='\n        details: vehicleOnlyDetails(type,input),\n';
  if(html.includes(vehicleCreateDetails)){assert.equal(html.split(vehicleCreateDetails).length,2,'exact V3.6 vehicle create payload boundary');html=html.replace(vehicleCreateDetails,'');}
  const vehicleDetailTable="        usta:'service_provider_listings',cars:'vehicle_listings',rent:'vehicle_listings'};";
  if(html.includes(vehicleDetailTable)){assert.equal(html.split(vehicleDetailTable).length,2,'exact V3.6 vehicle details owner table boundary');html=html.replace(vehicleDetailTable,"        usta:'service_provider_listings'};");}
  const equipmentValidation=".filter(([key,value]) => controls.has(key) && value !== undefined).map(([key,value])=>[key,key==='equipment'?validateEquipment(type,value):value]);";
  if(html.includes(equipmentValidation)){assert.equal(html.split(equipmentValidation).length,2,'exact V3.6 equipment value validation boundary');html=html.replace(equipmentValidation,".filter(([key,value]) => controls.has(key) && value !== undefined);");}
  const validation="    if(result.details && typeof result.details==='object' && !Array.isArray(result.details) && Object.prototype.hasOwnProperty.call(result.details,'equipment')){\n        result.details={...result.details,equipment:validateEquipment(type,result.details.equipment)};\n    }\n";
  if(html.includes(validation)){assert.equal(html.split(validation).length,2,'exact V3.6 equipment validation boundary');html=html.replace(validation,'');}
  const locationPoint='\n  const phone=\n    phoneOf(item);';
  if(!html.includes('const detailLocation=isVehicle ? vehicleExtraLocation(item)')){assert.equal(html.split(locationPoint).length,2,'exact V3.6 metadata location calculation boundary');html=html.replace(locationPoint,"\n  const detailLocation=isVehicle ? vehicleExtraLocation(item) : ['parts','accessories','special','moto','plate','bus','water','caravan','trailer'].includes(category)?vehicleText(item.address):[item.region,item.district,item.address].map(vehicleText).filter(Boolean).filter((value,index,all)=>all.indexOf(value)===index).join(', ');\n"+locationPoint);}
  const back='          ← Geri\n        </button>\n\n      </header>';
  if(html.includes(back)){assert.equal(html.split(back).length,2,'exact V3.6 public ID removal boundary');html=html.replace(back,"          ← Geri\n        </button>\n\n        ${!isVehicle ? `<div class=\"austa-final-id\">\n          Elan № ${escapeHtml(item.id)}\n        </div>` : ''}\n\n      </header>");}
  const equipment='          ${equipmentSection(item)}\n\n          ${similarHtml(item)}';
  if(html.includes(equipment)){assert.equal(html.split(equipment).length,2,'exact V3.6 detail section boundary');html=html.replace(equipment,"          ${detailLocation?`<section class=\"austa-final-info-section\"><h3 class=\"austa-final-section-title\">YERLƏŞMƏ</h3><p>${escapeHtml(detailLocation)}</p></section>`:''}\n          ${detailInformation(item)}\n          ${similarHtml(item)}");}
  const added=[];
  added.push(["\n    window.AUSTA_LISTING_EQUIPMENT_V36?.mount(container,type);\n",'form mount',1,'\n']);
  added.push(["\n    if(window.AUSTA_LISTING_EQUIPMENT_V36?.categories.includes(type)){\n        details.equipment=JSON.stringify(window.AUSTA_LISTING_EQUIPMENT_V36.selected(document.getElementById('austaV153CFields')));\n        values.equipment=details.equipment;\n    }",'form read']);
  added.push(["\n    window.AUSTA_LISTING_EQUIPMENT_V36?.restore(document.getElementById('austaV153CFields'),details.equipment);\n",'form restore']);
  added.push([",\n\n            rental_type:data.rental_type,\n\n            details:data.details",'rental details routing',1,",\n\n            rental_type:data.rental_type"]);
  added.push(["\n        window.AUSTA_LISTING_EQUIPMENT_V36?.restore(document.getElementById('austaV153CFields'),item.details?.equipment);",'dealer edit restore']);
  added.push([",\n\n        equipment: window.AUSTA_V153.validateEquipment('dealer',values.equipment || '[]')",'dealer equipment persistence',2]);
  for(const [addition,label,count=1,replacement=''] of added){if(html.includes(addition)){assert.equal(html.split(addition).length,count+1,'exact V3.6 '+label+' boundary');html=html.split(addition).join(replacement);}}
  return html;
}
exports.reverseV36Equipment=reverseV36Equipment;
function reverseV37(html){
  const edits=[
    ['service_provider_listings:item.details?.service_category || item.provider_type','service_provider_listings:item.provider_type','provider subtype projection'],
    ["    usta:'🧑‍🔧 Usta profili',\n    leasing:'Lizinq şirkətləri',insurance:'Avtomobil sığorta şirkətləri',sober_driver:'Ayıq sürücü şirkətləri'","    usta:'🧑‍🔧 Usta profili'",'detail category labels'],
    ['        "dealer",\n        "leasing",\n        "insurance",\n        "sober_driver"','        "dealer"','primary market category routes'],
    ['const SERVICE_COMPANY_TYPES=new Set(["leasing","insurance","sober_driver"]);\nconst PROVIDER_TYPES=new Set(["service","usta",...SERVICE_COMPANY_TYPES]);\nconst providerTypeForCategory=type=>SERVICE_COMPANY_TYPES.has(type)?"service":type;','const PROVIDER_TYPES = new Set([\n    "service",\n    "usta"\n]);','service provider eligibility mapping'],
    ['    usta: "Usta profilləri",\n    leasing: "Lizinq şirkətləri",\n    insurance: "Avtomobil sığorta şirkətləri",\n    sober_driver: "Ayıq sürücü şirkətləri"','    usta: "Usta profilləri"','V154 category labels'],
    ['    if(raw==="leasing"||raw.includes("lizinq"))return "leasing";\n    if(raw==="insurance"||raw.includes("avtomobil sigorta")||raw.includes("avto sigorta"))return "insurance";\n    if(raw==="sober_driver"||raw.includes("ayiq surucu"))return "sober_driver";\n','','V153 category aliases'],
    ['    if (type === "service" || SERVICE_COMPANY_TYPES.has(type)) {\n        return str(input.name) || str(input.service_name) || CATEGORY_NAMES[type];\n    }','    if (type === "service") {\n\n        return (\n            str(input.name) ||\n            str(input.service_name)\n        );\n    }','V153 company title handling'],
    ["if(supplied(result,'provider_type')&&result.provider_type!==providerTypeForCategory(type))throw new Error('Xidmət təminatçısının növü düzgün deyil.');","if(supplied(result,'provider_type') && result.provider_type !== type)throw new Error('Xidmət təminatçısının növü düzgün deyil.');",'provider type validation'],
    ["        if(SERVICE_COMPANY_TYPES.has(type)){\n            if(!editing){textRequired(['phone'],'Telefon');textRequired(['company_name','name','title'],'Şirkətin adı');}\n            for(const key of ['minimum_down_payment','minimum_financing','maximum_financing','minimum_order_price','rate','rate_value','rate_per_km','rate_per_hour','night_rate','waiting_fee','minimum_term','maximum_term','contract_months']){\n                if(supplied(result,key)&&!listingBlank(result[key]))result[key]=listingNumber(result[key],key,{min:0,max:100000000});\n            }\n            if(supplied(result,'interest_type')&&!listingBlank(result.interest_type)&&!['annual','monthly'].includes(result.interest_type))throw new Error('Faiz dövrünü seçin.');\n        }else if(!editing){",'        // CREATE follows the required form contract. Sparse API edits retain the\n        // existing nullable-column clear semantics; full edit forms still validate required fields.\n        if(!editing){','service company validation block'],
    ['provider_type: providerTypeForCategory(type)','provider_type: type','provider persistence subtype mapping'],
    ['if (!SERVICE_COMPANY_TYPES.has(type)&&!Object.prototype.hasOwnProperty.call(LISTING_DETAIL_KEYS,type)) return new Map();','if (!Object.prototype.hasOwnProperty.call(LISTING_DETAIL_KEYS, type)) return new Map();','category detail control guard'],
    ["const controlType=SERVICE_COMPANY_TYPES.has(type)?'service':type;\n    const controls=new Map(LISTING_DETAIL_KEYS[controlType].map(key =>",'const controls = new Map(LISTING_DETAIL_KEYS[type].map(key =>','category detail control mapping'],
    ["    if(SERVICE_COMPANY_TYPES.has(type))entries.push(['service_category',type]);\n",'', 'V3.7 subtype details persistence'],
    ["const tables = {dealer:'auto_dealer_listings',service:'service_provider_listings',usta:'service_provider_listings',leasing:'service_provider_listings',insurance:'service_provider_listings',sober_driver:'service_provider_listings',cars:'vehicle_listings',rent:'vehicle_listings'};","const tables = {dealer:'auto_dealer_listings', service:'service_provider_listings',\n        usta:'service_provider_listings'};",'service detail owner table routing'],
    ['provider_type:\n                providerTypeForCategory(type),','provider_type:\n                type,','update provider type mapping'],
    ['if(current.data.provider_type===providerTypeForCategory(type))delete row.provider_type;','if(current.data.provider_type===type)delete row.provider_type;','owner edit category authorization'],
    ['} else if(SERVICE_COMPANY_TYPES.has(type)){\n        query=sb().from("public_service_provider_listings").select("*",{count:"exact"}).eq("status","active").eq("provider_type","service").contains("details",{service_category:type});\n    } else {\n        query=sb().from("public_service_provider_listings").select("*",{count:"exact"}).eq("status","active").eq("provider_type",type);\n    }','} else {\n\n        query = sb()\n            .from(\n                "service_provider_listings"\n            )\n            .select("*", {\n                count: "exact"\n            })\n            .eq("status", "active")\n            .eq(\n                "provider_type",\n                type\n            );\n    }','V153 service listing query subtype mapping'],
    ['                if(fieldType===\'checklist\')return `<fieldset class="austa-v153c-field austa-v37-checklist"><legend>${esc(label)}</legend><div>${options.map(option=>`<label><input type="checkbox" data-v37-choice="${esc(key)}" value="${esc(Array.isArray(option)?option[0]:option)}"><span>${esc(Array.isArray(option)?option[1]:option)}</span></label>`).join(\'\')}</div><input type="hidden" data-v153c-key="${esc(key)}" data-v153c-label="${esc(label)}" value="[]"></fieldset>`;\n','', 'V3.7 checklist control renderer'],
    ['details[window.AUSTA_SERVICE_COMPANY_V37?.isType(type)?key:label]=value;','details[label]=value;','V153 provider form detail keys'],
    ['    if(window.AUSTA_SERVICE_COMPANY_V37?.isType(type))document.querySelectorAll(\'#austaV153CFields [data-v37-choice]\').forEach(input=>{const group=input.dataset.v37Choice,hidden=document.querySelector(\'#austaV153CFields [data-v153c-key="\'+group+\'"]\');if(hidden){hidden.value=JSON.stringify([...document.querySelectorAll(\'#austaV153CFields [data-v37-choice="\'+group+\'\']:checked\')].map(node=>node.value));details[group]=hidden.value;values[group]=hidden.value;}});\n','','V153 checklist value synchronization'],
    ["    if(window.AUSTA_SERVICE_COMPANY_V37?.isType(type))document.querySelectorAll('#austaV153CFields [data-v37-choice]').forEach(input=>{const group=input.dataset.v37Choice,hidden=document.querySelector('#austaV153CFields [data-v153c-key=\"'+group+'\"]');if(hidden){hidden.value=JSON.stringify([...document.querySelectorAll('#austaV153CFields [data-v37-choice=\"'+group+'\"]:checked')].map(node=>node.value));details[group]=hidden.value;values[group]=hidden.value;}});\n",'', 'V153 checklist value synchronization'],
    ["        usta:['phone','name','specialty'],\n        leasing:['phone','company_name','city','service_area'],\n        insurance:['phone','company_name','city','service_area'],\n        sober_driver:['phone','company_name','city','service_area']","        usta:[\n            'phone',\n            'name',\n            'specialty'\n        ]",'V153 service provider required fields'],
    ["    if(window.AUSTA_SERVICE_COMPANY_V37?.isType(type))return {provider_type:'service',phone:data.phone,name:data.company_name,title:data.company_name,specialty:type,services:CATEGORY_NAMES[type],working_hours:data.working_hours||'',region:location.region,district:location.district,address:location.address,about:data.description||'',details:{...data.details,service_category:type}};\n",'', 'V153 service-company profile adapter'],
    ["/* ---------------- PROVIDERS ---------------- */\n\n\n    if(type==='service'){","/* ---------------- PROVIDERS ---------------- */\n\n    if(type==='service'){",'V153 provider adapter spacing'],
    ['type=item.details?.service_category || item.provider_type;','type=\n        item.provider_type;','V153 provider edit subtype hydration'],
    ["const PROVIDER_TYPES =\n    new Set([\n        'service',\n        'usta',\n        'leasing',\n        'insurance',\n        'sober_driver'\n    ]);","const PROVIDER_TYPES =\n    new Set([\n        'service',\n        'usta'\n    ]);",'V153 edit provider categories'],
    ['service:"Avtoservislər",usta:"Usta profilləri",dealer:"Avtosalonlar",\n        leasing:"Lizinq şirkətləri",insurance:"Avtomobil sığorta şirkətləri",sober_driver:"Ayıq sürücü şirkətləri"','service:\n            "Avtoservislər",\n\n        usta:\n            "Usta profilləri",\n\n        dealer:\n            "Avtosalonlar"','V154 listing edit category labels'],
    ['}else if(["leasing","insurance","sober_driver"].includes(type)){\n            query=supabase.from("public_service_provider_listings").select("*").eq("status","active").eq("provider_type","service").contains("details",{service_category:type});\n        }else if(\n            type === "service" ||\n            type === "usta"\n        ){','}else if(\n            type === "service" ||\n            type === "usta"\n        ){','V154 provider query subtype branch'],
    ['}else if(["leasing","insurance","sober_driver"].includes(type)){\n            query=supabase.from("service_provider_listings").select("*").eq("status","active").eq("provider_type","service").contains("details",{service_category:type});\n        }else if(\n            type === "service" ||\n            type === "usta"\n        ){','}else if(\n            type === "service" ||\n            type === "usta"\n        ){','V154 normalized provider query subtype branch'],
    ['} else if(SERVICE_COMPANY_TYPES.has(type)){\n        query=sb().from("public_service_provider_listings").select("*",{count:"exact"}).eq("status","active").eq("provider_type","service").contains("details",{service_category:type});\n    } else {\n        query=sb().from("public_service_provider_listings").select("*",{count:"exact"}).eq("status","active").eq("provider_type",type);\n    }','} else {\n\n        query = sb()\n            .from(\n                "service_provider_listings"\n            )\n            .select("*", {\n                count: "exact"\n            })\n            .eq("status", "active")\n            .eq(\n                "provider_type",\n                type\n            );\n    }','V3.7 public provider search query'],
    ['} else if(SERVICE_COMPANY_TYPES.has(type)){\n        query=sb().from("service_provider_listings").select("*",{count:"exact"}).eq("status","active").eq("provider_type","service").contains("details",{service_category:type});\n    } else {\n        query=sb().from("service_provider_listings").select("*",{count:"exact"}).eq("status","active").eq("provider_type",type);\n    }','} else {\n\n        query = sb()\n            .from(\n                "service_provider_listings"\n            )\n            .select("*", {\n                count: "exact"\n            })\n            .eq("status", "active")\n            .eq(\n                "provider_type",\n                type\n            );\n    }','V3.7 normalized provider search query'],
  ];
  for(const [from,to,label] of edits){if(html.includes(from)){assert.equal(html.split(from).length,2,'exact V3.7 '+label);html=html.replace(from,to);}}
  return html;
}
exports.reverseV37=reverseV37;

function reverseV39Discovery(html){
 const exact=(from,to,label)=>{if(!html.includes(from))return;assert.equal(html.split(from).length,2,'exact V3.9 '+label);html=html.replace(from,()=>to);};
 exact('        const categoryKey =\n            category.dataset.austaV107Category;\n\n        if(\n            categoryKey &&\n            !["cars", "rent"].includes(categoryKey)\n        ){\n            return;\n        }\n\n','', 'category key routing guard');
 exact('    },\n\n    {\n        key:"leasing",\n        icon:"💳",\n        title:"Lizinq şirkətləri"\n    },\n\n    {\n        key:"insurance",\n        icon:"🛡️",\n        title:"Sığorta şirkətləri"\n    },\n\n    {\n        key:"sober_driver",\n        icon:"🚘",\n        title:"Ayıq sürücü"\n    }\n\n];','    }\n\n];','category panel entries');
 for(const [key,file] of [['leasing','lizinq-sirketleri.webp'],['insurance','sigorta-sirketleri.webp'],['sober_driver','ayiq-surucu.webp']]){
  exact('#austaV107ListingCategories [data-austa-v107-category="'+key+'"]{\n    background-image:url("assets/austa-home/'+file+'") !important;\n}\n\n','','category image '+key);
 }
 const currentStart=html.indexOf('function ensureDealerOption(){'),currentEnd=html.indexOf('\n\n\n/* =========================================================\n   BOOL',currentStart);
 assert(currentStart>=0&&currentEnd>currentStart,'exact V3.9 dealer option function boundary');
 const current=html.slice(currentStart,currentEnd);
 const base=require('node:child_process').execFileSync('git',['show','449c37e9cece02cdf35de49eb806f90434ea3bd2:index.html'],{cwd:root,encoding:'utf8',maxBuffer:1e7});
 const baseStart=base.indexOf('function ensureDealerOption(){'),baseEnd=base.indexOf('\n\n\n/* =========================================================\n   BOOL',baseStart);
 assert(baseStart>=0&&baseEnd>baseStart,'pinned base dealer option function boundary');
 exact(current,base.slice(baseStart,baseEnd),'duplicate dealer option cleanup');
 return html;
}

function reverseCarCareKiosk(html){
 const protectedClickException="if(b.matches('.austa-carcarekiosk-link'))return;";
 if(html.includes(protectedClickException)){assert.equal(html.split(protectedClickException).length,2,'one CarCareKiosk routing exemption');html=html.replace(protectedClickException,'');}
 const styleOpen='<style id="austa-carcarekiosk-link-style">',styleClose='</style>';
 const styleCount=(html.match(/<style id="austa-carcarekiosk-link-style">/g)||[]).length;
 const hasLink=html.includes('class="austa-carcarekiosk-link"');
 if(styleCount===0&&!hasLink)return html;
 assert.equal(styleCount,1,'one CarCareKiosk link style block');
 const styleStart=html.indexOf(styleOpen),styleEnd=html.indexOf(styleClose,styleStart)+styleClose.length;
 assert(styleEnd>=styleClose.length,'closed CarCareKiosk link style block');
 const style=html.slice(styleStart,styleEnd);
 assert(style.includes('.austa-carcarekiosk-link{')&&style.includes('#176244'),'reviewed CarCareKiosk link styles');
 const removeStart=styleStart>0&&html[styleStart-1]==='\n'?styleStart-1:styleStart;
 const removeEnd=styleEnd;
 html=html.slice(0,removeStart)+html.slice(removeEnd);
 const links=html.match(/<a class="austa-carcarekiosk-link"[\s\S]*?<\/a>/g)||[];
 assert.equal(links.length,1,'exactly one CarCareKiosk external link');
 const link=links[0];
 for(const expected of ['href="https://www.carcarekiosk.com/"','target="_blank"','rel="noopener noreferrer"','Avtomobilinizdəki problemləri axtarın','Avtomobilinizə aid təmir videolarını və təlimatları CarCareKiosk saytında araşdırın.'])assert(link.includes(expected),'reviewed CarCareKiosk link contract: '+expected);
 assert.equal(html.split(link).length,2,'unique CarCareKiosk link placement');
 const wrapper='<div class="austa-carcarekiosk-link-wrap">'+link+'</div>';
 const placement='\n'+wrapper+'\n';
 assert.equal(html.split(placement).length,2,'unique visible CarCareKiosk service placement');
 return html.replace(placement,'\n');
}
function reverseV39DealerCompletion(html){
 const marker="['sale', 'Adi satış'],\n                    ['order', 'Sifarişlə']";
 if(!html.includes(marker))return html;
 const base=require('node:child_process').execFileSync('git',['show','449c37e9cece02cdf35de49eb806f90434ea3bd2:index.html'],{cwd:root,encoding:'utf8',maxBuffer:1e7});
 const restore=(start,end,label,after='')=>{
  const a=html.indexOf(start,after?html.indexOf(after):0),b=html.indexOf(end,a);
  const ba=base.indexOf(start,after?base.indexOf(after):0),bb=base.indexOf(end,ba);
  assert(a>=0&&b>a&&ba>=0&&bb>ba,'exact V3.9 '+label+' boundary');
  html=html.slice(0,a)+base.slice(ba,bb)+html.slice(b);
 };
 restore('const categories = [','function openCategory(key)','homepage category order');
 restore('const finalCategories = [','function findExistingImage(','final homepage categories');
 const legacyDealerOffset='let homeDealerOffset = 0;\n';
 if(html.includes(legacyDealerOffset))html=html.replace(legacyDealerOffset,'');
 else assert(html.includes('const cursor=stream.cursor;')&&html.includes('p_after_bucket:cursor?.sort_bucket')&&html.includes('page.stream.cursor=page.last;'),'dealer premium uses shared per-stream cursor pagination');
 restore('async function signedImageUrl(','/* =========================================================\n   FIRST IMAGE FOR LISTINGS','dealer signed media bucket');
 restore('async function attachImages(','/* =========================================================\n   CARD','dealer home media mapping');
 const cardStart=html.indexOf('function cardHtml(item){',html.indexOf('function homePromotionType('));
 const cardEnd=html.indexOf('function appendHomeItems(',cardStart);
 const baseCardStart=base.indexOf('function cardHtml(item){',base.indexOf('function homePromotionType('));
 const baseCardEnd=base.indexOf('function appendHomeItems(',baseCardStart);
 assert(cardStart>=0&&cardEnd>cardStart&&baseCardStart>=0&&baseCardEnd>baseCardStart,'exact V3.9 home card boundary');
 html=html.slice(0,cardStart)+base.slice(baseCardStart,baseCardEnd)+html.slice(cardEnd);
 restore('async function loadNextHomeBatch(){','function checkHomeScroll(){','active Premium Dealer source');
 const click='if(card.dataset.austaV151ListingType === "dealer" && typeof window.AUSTA_OPEN_FULL_LISTING === "function"){\n                void window.AUSTA_OPEN_FULL_LISTING(id,"auto_dealer","dealer");\n            }else{\n                openRealListing(id);\n            }';
 assert.equal(html.split(click).length,2,'one V3.9 homepage Dealer detail route');
 html=html.replace(click,'openRealListing(\n                id\n            );');
 restore('function installDealerCategory(){','let dealerEditItem=','order type form field');
 restore('async function editDealer(item){','window.AUSTA_EDIT_DEALER_V156','stored order type hydration');
 restore('async function updateDealer(item,sellerIntent){','function ensureDealerOption(){','order type edit persistence');
 restore('async function saveDealer(publishAttempt,sellerIntent,createValues){','/* =========================================================\n   MEDIA CONFIG','order type create persistence');
 const allow='dealer: [\'order_type\',\'contact_name\',\'message_contact\',\'working_hours\',\'brands\',\'vehicle_condition\',';
 if(html.includes(allow)){
  const baseAllow='dealer: [\'contact_name\',\'message_contact\',\'working_hours\',\'brands\',\'vehicle_condition\',';
  assert.equal(html.split(allow).length,2,'one V3.9 dealer JSON allowlist');
  html=html.replace(allow,baseAllow);
 }
 const condition='!item?.id || (item._austaHomeType !== "dealer" && item.listing_type !== "sale") || item.status !== "active" ||';
 const compactCondition='if(!item?.id || (item._austaHomeType!=="dealer" && item.listing_type!=="sale") || item.status!=="active")continue;';
 const spacedCount=html.split(condition).length-1,compactCount=html.split(compactCondition).length-1;
 assert.equal(spacedCount+compactCount,1,'one exact V3.9 homepage Premium Dealer eligibility condition');
 if(spacedCount){
  html=html.replace(condition,'!item?.id || item.listing_type !== "sale" || item.status !== "active" ||');
 }else{
  html=html.replace(compactCondition,'if(!item?.id || item.listing_type!=="sale" || item.status!=="active")continue;');
 }
 assert(html.includes('homeDealerOffset')===false,'all V3.9 dealer pagination references normalized');
 return html;
}

function reverseV48CreateClickBinding(html){
 const match=html.match(/<script id="austa-v48-master">[\s\S]*?<\/script>/);
 if(!match)return html;
 const current=match[0];
 if(current.includes('function bindUstaCreate(){'))return html;
 const currentReady='document.addEventListener("DOMContentLoaded",()=>{addUstaListingType();renderUstaListings();setTimeout(addUstaListingType,500);setTimeout(renderUstaListings,900)});';
 const historicalReady='document.addEventListener("DOMContentLoaded",()=>{addUstaListingType();bindUstaCreate();renderUstaListings();setTimeout(addUstaListingType,500);setTimeout(renderUstaListings,900)});';
 assert.equal(current.split(currentReady).length,2,'exact V48 ready hook after removing legacy click association');
 const binding='function bindUstaCreate(){\n  document.addEventListener("click",e=>{\n    const t=norm(e.target.textContent||"");\n    if(t.includes("usta profili elani")||t.includes("usta elani")){e.preventDefault();e.stopImmediatePropagation();openUstaListing()}\n  },true);\n}\n';
 return html.replace(current,current.replace(currentReady,binding+historicalReady));
}
exports.reverseV48CreateClickBinding=reverseV48CreateClickBinding;
function normalizeV48EscapedMarkupSeparators(html){
 const pairs=[
  ['\\n\\n<script id="austa-v18-market-logistics-patch">','\n\n<script id="austa-v18-market-logistics-patch">','exact V4.8 legacy separator before V18 script'],
  ['</script>\\n<script src="assets/marketplace/listing-detail-v36.js"></script>\\n<script src="assets/marketplace/seller-messaging.js"></script>','</script>\n<script src="assets/marketplace/listing-detail-v36.js"></script>\n<script src="assets/marketplace/seller-messaging.js"></script>','exact V4.8 marketplace script separators']
 ];
 for(const [legacy,clean,label] of pairs){const legacyCount=html.split(legacy).length-1,cleanCount=html.split(clean).length-1;assert(legacyCount+cleanCount<=1,label+' must be unique when present');if(cleanCount)html=html.replace(clean,legacy);}
 return html;
}
exports.normalizeV48EscapedMarkupSeparators=normalizeV48EscapedMarkupSeparators;
const normalizeLegacyHtml=html=>{html=normalizeV48EscapedMarkupSeparators(html);html=exports.normalizeV461Runtime(html);html=normalizeV414OwnerAwareListingProjections(html);const chargingCss='<link rel="stylesheet" href="assets/charging/charging.css">\n',chargingJs='<script src="assets/charging/charging.js" defer></script>\n';if(html.includes(chargingCss)){assert.equal(html.split(chargingCss).length,2,'one V4.4.1 charging stylesheet import');const head=html.indexOf('</head>');assert(html.indexOf(chargingCss)<head,'charging stylesheet stays in document head');html=html.replace(chargingCss,'');}if(html.includes(chargingJs)){assert.equal(html.split(chargingJs).length,2,'one V4.4.1 charging script import');assert(html.indexOf(chargingJs)>html.indexOf('</head>'),'charging script stays after document head');html=html.replace(chargingJs,'');}html=require('./v4322-feed-contract.cjs').normalizeHistoricalV154(html);html=require('./account-polish-baseline.cjs').normalizeToV4315(html);const earlyCss='<!-- V3.9 first-paint styles: versioned and loaded before the page body. The ordered tail imports below remain to preserve the existing cascade. -->';if(html.includes(earlyCss)){assert.equal(html.split(earlyCss).length,2,'one first-paint stylesheet block');const start=html.indexOf(earlyCss),end=html.indexOf('</head>',start);assert(end>start,'first-paint styles stay in document head');html=html.slice(0,start)+html.slice(end);}html=normalizeV416ListingStyles(html);html=html.replaceAll('?v=20261120-1','');html=reverseV48CreateClickBinding(html);html=reverseCarCareKiosk(html);html=reverseV39Discovery(html);html=reverseV39DealerCompletion(html);html=reverseV37(html);html=reverseV36Equipment(html);const v37DetailStart="\n  if(['leasing','insurance','sober_driver'].includes(categoryOf(item))){",v37DetailEnd="\n  if(['cars','rent'].includes(categoryOf(item))){";if(html.includes(v37DetailStart)){assert.equal(html.split(v37DetailStart).length,2,'one V3.7 service detail branch');assert.equal(html.split(v37DetailEnd).length,2,'V3.7 detail branch insertion point');html=html.slice(0,html.indexOf(v37DetailStart))+html.slice(html.indexOf(v37DetailEnd));}const v37css='<link rel="stylesheet" href="assets/marketplace/service-company-v37.css">',v37js='<script src="assets/marketplace/service-company-v37.js"></script>';if(html.includes(v37css)){assert.equal(html.split(v37css).length,2,'one V3.7 stylesheet import');html=html.replace(v37css+'\n','');}if(html.includes(v37js)){assert.equal(html.split(v37js).length,2,'one V3.7 script import');html=html.replace(v37js+'\n','');}const equipmentStart='\nfunction equipmentValues(item){',equipmentEnd='\n\nfunction maskedPhone(phone)';if(html.includes(equipmentStart)){assert.equal(html.split(equipmentStart).length,2,'exact V3.6 equipment detail helpers');assert.equal(html.split(equipmentEnd).length,2,'exact V3.6 equipment insertion point');html=html.slice(0,html.indexOf(equipmentStart))+html.slice(html.indexOf(equipmentEnd));}const v38css='<link rel="stylesheet" href="assets/marketplace/listing-detail-v38.css">',v38js='<script src="assets/marketplace/seller-messaging.js"></script>';if(html.includes(v38css)){assert.equal(html.split(v38css).length,2,"exact V3.8 stylesheet import");const line="\n"+v38css+"\n";assert.equal(html.split(line).length,2,"exact V3.8 stylesheet placement");html=html.replace(line,"\n");}if(html.includes(v38js)){assert.equal(html.split(v38js).length,2,"exact V3.8 seller-messaging script import");const escaped="\\n";if(html.split(v38js+escaped).length===2)html=html.replace(v38js+escaped,"");else{assert.equal(html.split(v38js+"\n").length,2,"exact V3.8 script placement");html=html.replace(v38js+"\n","");}}const v36css='<link rel="stylesheet" href="assets/marketplace/listing-detail-v36.css">',v36js='<script src="assets/marketplace/listing-detail-v36.js"></script>';if(html.includes(v36css)){assert.equal(html.split(v36css).length,2,"exact V3.6 listing-detail stylesheet import");const line="\n"+v36css+"\n";assert.equal(html.split(line).length,2,"exact V3.6 stylesheet placement");html=html.replace(line,"\n");}if(html.includes(v36js)){assert.equal(html.split(v36js).length,2,"exact V3.6 listing-detail script import");const escaped="\\n";if(html.split(v36js+escaped).length===2)html=html.replace(v36js+escaped,"");else{assert.equal(html.split(v36js+"\n").length,2,"exact V3.6 script placement");html=html.replace(v36js+"\n","");}}if(html.includes('\"public_service_provider_listings\"')){assert.equal(html.split('\"public_service_provider_listings\"').length,2,'exact provider detail privacy projection boundary after V3.7 normalization');html=html.replaceAll('\"public_service_provider_listings\"','\"service_provider_listings\"');}if(html.includes("<!-- V3.5.5 opt-in automotive map")){assert(html.endsWith(v355suffix),"final suffix: exact V3.5.5 suffix");assert.equal(html.split(v355suffix).length,2);html=html.slice(0,-v355suffix.length);}if(html.includes("<!-- V3.5.4 listing presentation")){assert(html.endsWith(v354suffix),"final suffix: exact final V3.5.4 suffix");assert.equal(html.split(v354suffix).length,2);html=html.slice(0,-v354suffix.length);}if(html.includes("<!-- V3.5.3 service")){assert(html.endsWith(v353suffix),"final suffix: exact V3.5.3 suffix");assert.equal(html.split(v353suffix).length,2);html=exports.withoutServiceCatalog(html.slice(0,-v353suffix.length));}if(html.includes("<!-- V3.5.2 header/search")){assert(html.endsWith(v352suffix),"final suffix: exact V3.5.2 suffix");assert.equal(html.split(v352suffix).length,2);html=html.slice(0,-v352suffix.length);}if(html.includes('<!-- V3.5.1 header')){assert(html.endsWith(v351suffix),'final suffix: exact V3.5.1 suffix');assert.equal(html.split(v351suffix).length,2);html=html.slice(0,-v351suffix.length);}if(html.includes('<!-- V3.5 compact Home')){assert(html.endsWith(v35suffix),'final suffix: exact V3.5 suffix');assert.equal(html.split(v35suffix).length,2);html=html.slice(0,-v35suffix.length);}if(!html.includes('<!-- V3.4 Home presentation;'))return html;assert.equal(html.split(suffix).length,2,'exact unique V3.4 bootstrap');assert(html.endsWith(suffix),'V3.4 bootstrap is final suffix');assert.equal(html.split(footer).length,2,'exact unique V3.4 fallback footer');return html.slice(0,-suffix.length).replace(footer,()=>oldFooter);};
function normalizeV419ImmediateHomeInit(html){
 html=normalizeV421Html(html);
 const open='<script id="austa-v107-final-home-js">',start=html.indexOf(open);if(start<0)return html;
 const end=html.indexOf('</script>',start+open.length);assert(end>start,'closed V107 home script for V4.19 baseline normalization');
 const script=html.slice(start,end);
 const immediate='\n\n    initV107Home();\n\n';
 const historical='\n\n    if(\n        document.readyState ===\n        "loading"\n    ){\n\n        document.addEventListener(\n            "DOMContentLoaded",\n            initV107Home,\n            {\n                once:true\n            }\n        );\n\n    }else{\n\n        initV107Home();\n    }\n\n';
 const immediateCount=script.split(immediate).length-1,historicalCount=script.split(historical).length-1;
 assert(immediateCount+historicalCount<=1,'at most one exact V4.19 V107 initialization block');
 if(immediateCount)html=html.slice(0,start)+script.replace(immediate,historical)+html.slice(end);
 return html;
}
exports.normalizeV419ImmediateHomeInit=normalizeV419ImmediateHomeInit;
function normalizeV418FirstPaint(html){
 html=html.replaceAll('assets/homepage/header-search-polish.css?v=20261207-1','assets/homepage/header-search-polish.css?v=20261120-1');
 const theme='<html lang="az" data-v35-home="true">';if(!html.includes(theme))return html;assert.equal(html.split(theme).length-1,1,'one exact V4.18 theme bootstrap');html=html.replace(theme,'<html lang="az">');
 const css='<link rel="stylesheet" href="assets/homepage/v48-homepage.css?v=20261205-1">\n';const cssCount=html.split(css).length-1;assert(cssCount<=1,'at most one exact V4.18 critical stylesheet');if(cssCount)html=html.replace(css,'');
 const scripts=['assets/homepage/mobile-links.js','assets/homepage/company-contact.js','assets/homepage/homepage.js','assets/homepage/premium-homepage.js','assets/homepage/header-ads.js','assets/homepage/header-search-polish.js','assets/homepage/service-experience.js','assets/marketplace/listing-experience.js'].map(src=>`<script defer blocking="render" src="${src}"></script>\n`);
 const restoredScripts=new Set();
 for(const script of scripts){const count=html.split(script).length-1;assert(count<=1,'at most one exact V4.18 render-blocking script: '+script);if(count){html=html.replace(script,'');restoredScripts.add(script.match(/src="([^"]+)"/)[1]);}}
 const legacyScript=src=>restoredScripts.has(src)?`<script src="${src}"></script>\n`:'';
 const atTail=(href,tags)=>{const marker=`<link rel="stylesheet" href="${href}">\n`,index=html.lastIndexOf(marker);assert(index>=0,'exact V4.18 legacy tail slot: '+href);const end=index+marker.length;html=html.slice(0,end)+tags+html.slice(end);};
 atTail('assets/homepage/homepage.css?v=20261120-1',['assets/homepage/mobile-links.js','assets/homepage/company-contact.js','assets/homepage/homepage.js'].map(legacyScript).join(''));
 atTail('assets/homepage/premium-homepage.css?v=20261120-1',legacyScript('assets/homepage/premium-homepage.js'));
 atTail('assets/homepage/header-ads.css?v=20261120-1',legacyScript('assets/homepage/header-ads.js'));
 atTail('assets/homepage/header-search-polish.css?v=20261120-1',legacyScript('assets/homepage/header-search-polish.js'));
 atTail('assets/homepage/service-experience.css?v=20261120-1',legacyScript('assets/homepage/service-experience.js'));
 atTail('assets/marketplace/listing-experience.css?v=20261120-1',legacyScript('assets/marketplace/listing-experience.js'));
 const prepare='\n\n    window.AUSTA_LISTING_EXPERIENCE?.prepare(overlay);\n\n';const prepareCount=html.split(prepare).length-1;assert(prepareCount<=1,'at most one exact V4.18 pre-attach preparation');if(prepareCount)html=html.replace(prepare,'\n\n');
 const currentLegacyAddListing="if(top&&!document.getElementById('austaHeaderAddListing')&&!document.getElementById('v32HeaderAddListing')){";const historicalLegacyAddListing="if(top&&!document.getElementById('v32HeaderAddListing')){";const guardCount=html.split(currentLegacyAddListing).length-1;assert(guardCount<=1,'at most one exact V4.18 legacy listing fallback guard');if(guardCount)html=html.replace(currentLegacyAddListing,historicalLegacyAddListing);
 return html;
}
function normalizeV423ListingAttemptIds(html){
 const marker='        id: publishAttempt.listingId,\n',dealer='        id:\n            publishAttempt.listingId,\n';const count=html.split(marker).length-1,dealerCount=html.split(dealer).length-1;
 assert((count===0&&dealerCount===0)||(count===3&&dealerCount===1),'only the four listing source INSERT payloads may carry the V4.23 attempt ID');
 return count||dealerCount?html.replaceAll(marker,'').replace(dealer,''):html;
}
function normalizeV4228MediaHelpCopy(html){
 const current='Bir dəfəyə bir neçə şəkil seçin; hər seçim əvvəlkilərə əlavə olunur.',historical='Bir neçə real şəkil əlavə edə bilərsiniz.';
 assert(html.split(current).length+html.split(historical).length<=3,'single V4.22.8 listing-media help sentence');
 return html.replace(current,historical);
}
const normalizeV452PaymentCheckout=source=>{const reviewed="        if(window.AUSTA_ENVIRONMENT?.mode?.()==='test'){await window.AUSTA_ENVIRONMENT.kapitalTestCheckout(client,'promotion',row.intent_id,null,Number(row.amount_minor));return;}\n";const count=source.split(reviewed).length-1;assert(count===0||count===1,"single reviewed V4.52 TEST checkout");return count?source.replace(reviewed,""):source;};
const v455IndexHunks=[["\n        saveCompleted=true;\n        if(previewApproval)window.AUSTA_LISTING_PREVIEW.success(previewApproval,result);\n        if(!editing){\n            const listing=result?.listing||result?.data||result;\n            const source=['cars','rent'].includes(type)?'vehicle':type==='dealer'?'auto_dealer':['service','usta','leasing','insurance','sober_driver'].includes(type)?'service_provider':'marketplace';\n            if(listing?.id&&window.AUSTA_LISTING_DETAIL?.url){\n                const detailUrl=new URL(window.AUSTA_LISTING_DETAIL.url(String(listing.id),source));\n                detailUrl.searchParams.set('austa_detail','1');\n                location.assign(detailUrl.href);\n                return;\n            }\n        }\n        status.style.color='#15803d';\n\n       status.textContent=\n", "\n        saveCompleted=true;\n        if(previewApproval)window.AUSTA_LISTING_PREVIEW.success(previewApproval,result);\n        status.style.color='#15803d';\n\n       status.textContent=\n"], ["      window.prompt('Elan linkini kopyala:',url.href);\n    }catch(error){console.error('[A-USTA V164] Share:',error);}\n  }\n  function openRealListing(id,source='vehicle'){\n    const url=new URL(window.AUSTA_LISTING_DETAIL.url(id,source));\n    url.searchParams.set('austa_detail','1');\n    window.open(url.href,'_blank','noopener');\n  }\n  const homeVideoItems=new WeakMap();\n  let viewerReturnFocus=null;\n", "      window.prompt('Elan linkini kopyala:',url.href);\n    }catch(error){console.error('[A-USTA V164] Share:',error);}\n  }\n  async function openRealListing(id){\n    return window.AUSTA_LISTING_DETAIL.open(id,'vehicle');\n    const open=window.AUSTA_OPEN_FULL_LISTING || window.AUSTA_OPEN_LISTING;\n    if(typeof open==='function'){\n      try{\n        // Match the existing real viewer -> full listing handoff.\n        const sb=window.AUSTA_SUPABASE;\n        if(sb){\n          const {data:listing,error}=await sb.from('vehicle_listings').select('id,owner_id,listing_type,status,brand,model,year,mileage,body_type,fuel_type,transmission,engine,color,price,daily_price,currency,deposit,region,district,address,description,phone,has_video,created_at,updated_at,published_at,expires_at,promotion_type,promotion_started_at,promotion_until,last_boosted_at,engine_volume,horsepower,drivetrain,vehicle_condition,seats,damage_condition,market,barter_available,credit_available,seller_profile_id,vin_public,rental_type,contact_name,details').eq('id',id).single();\n          if(error || !listing){console.error('[A-USTA V159] Listing not found:',error);return;}\n          window.AUSTA_CURRENT_SUPABASE_LISTING=listing;\n        }\n        await open(id);\n      }catch(error){console.error('[A-USTA V159] Listing:',error);}\n    }\n  }\n  const homeVideoItems=new WeakMap();\n  let viewerReturnFocus=null;\n"], ["      }\n      if(event.target.closest('.austa-v159-viewer-mute')){viewerMuted=!video.muted;videos.forEach(v=>{v.muted=viewerMuted;});try{localStorage.setItem('austa:video:muted:v1',String(viewerMuted));}catch{}return;}\n      if(event.target.closest('.austa-v159-play-toggle')){if(video.paused)playActive(activeIndex);else video.pause();return;}\n      if(event.target.closest('.austa-v159-detail')){const id=card.dataset.listingId,item=homeVideoItems.get(sources[activeIndex]);closeRealVideoViewer();openRealListing(id,item?.type==='dealer'?'auto_dealer':'vehicle');}\n    });\n    root.addEventListener('keydown',event=>{\n      event.stopPropagation();\n", "      }\n      if(event.target.closest('.austa-v159-viewer-mute')){viewerMuted=!video.muted;videos.forEach(v=>{v.muted=viewerMuted;});try{localStorage.setItem('austa:video:muted:v1',String(viewerMuted));}catch{}return;}\n      if(event.target.closest('.austa-v159-play-toggle')){if(video.paused)playActive(activeIndex);else video.pause();return;}\n      if(event.target.closest('.austa-v159-detail')){const id=card.dataset.listingId,item=homeVideoItems.get(sources[activeIndex]);closeRealVideoViewer();if(item?.type==='dealer')window.AUSTA_LISTING_DETAIL?.open(id,'auto_dealer');else openRealListing(id);}\n    });\n    root.addEventListener('keydown',event=>{\n      event.stopPropagation();\n"]];
const v456VideoHunk=["      '<strong>'+escapeHtml(price)+'</strong>'+\n      '<span class=\"austa-v159-meta\">'+escapeHtml([item.city,item.year,item.mileage!=null?Number(item.mileage).toLocaleString(\"az-AZ\")+' km':''].filter(Boolean).join(' · '))+'</span>';\n", "      '<span class=\"austa-v159-meta\">'+escapeHtml([item.city,item.year,item.mileage!=null?Number(item.mileage).toLocaleString(\"az-AZ\")+' km':''].filter(Boolean).join(' · '))+'</span>'+\n      '<strong>'+escapeHtml(price)+'</strong>';\n"];
const normalizeV455Index=source=>{const [videoCurrent,videoPrior]=v456VideoHunk;assert(source.split(videoCurrent).length<=2,'one exact V4.56 video order hunk');source=source.replace(videoCurrent,()=>videoPrior);for(const [current,prior] of v455IndexHunks){const n=source.split(current).length-1;assert(n<=1,"one exact V4.55 listing hunk");if(n)source=source.replace(current,()=>prior);}return source;};
exports.normalizeV455Index=normalizeV455Index;
exports.normalizeV4252IndexDelta=source=>{
 source=normalizeV455Index(source);
 source=normalizeV453PaymentUi(source);
 source=normalizeV452PaymentCheckout(source);
 // Normalize only the reviewed V4.50 protected routing script, keeping any
 // unrelated mutation visible to the historical segment checks.
 const v450Protected=source.match(/<script id="austa-v55-protected-service-forms">[\s\S]*?<\/script>/)?.[0];
 if(v450Protected&&digest(v450Protected)==='59f472bbbad6ae4c2e223baf067f56da81e57d2550adff2939ac58cd8bc31eda'){
  const guard="if(b.closest('#austaV153COverlay'))return;";
  assert.equal(v450Protected.split(guard).length,2,'one exact V4.50 listing routing guard');
  source=source.replace(v450Protected,v450Protected.replace(guard,''));
 }
 source=normalizeV435Index(source);
 source=normalizeV428PublicReads(source);
 const pattern=/<script id="austa-v159-real-home-videos">([\s\S]*?)<\/script>/,current=source.match(pattern);
 const baseline=require('node:child_process').execFileSync('git',['show','831ca693bf99819d148df44de6f1157986a4e610:index.html'],{cwd:root,encoding:'utf8',maxBuffer:1e7});
 const approved=baseline.match(pattern);assert(approved,'PR #342 home video controller baseline remains available');
 if(current&&digest(current[1])==='547eb2109f05c4a906d8b89c1fabe8879bc7fd28c4f1b73eb44aca3fdc3df8be')source=source.replace(current[0],approved[0]);
 const obsoleteCss=baseline.match(/#austaV164CommentBackdrop\{[\s\S]*?#austaV159RealViewer #austaV164CommentForm button\{[\s\S]*?\}\n/);
 assert(obsoleteCss&&digest(obsoleteCss[0])==='f4b592b6bb01abd0567999c0e654b834588b5a88d032cdfa43db81f66e6ca324','PR #342 obsolete local-comment CSS boundary remains exact');
 const occurrences=source.split(obsoleteCss[0]).length-1;assert(occurrences<=1,'one exact obsolete local-comment CSS block');
 return occurrences?source.replace(obsoleteCss[0],''):source;
};
exports.normalizeV4252HomeGrouping=(normalized,main)=>{
 // The approved V4.25.2 home grouping function survives seller normalization.
 // Pin the exact function, then compare every other script byte-for-byte.
 const homeAppendPattern=/function appendHomeItems\(items\)\{[\s\S]*?\n\}/;
 const currentHomeAppend=normalized.match(homeAppendPattern),historicalHomeAppend=main.match(homeAppendPattern);
 assert.ok(currentHomeAppend&&historicalHomeAppend,'historical and reviewed home grouping functions');
 assert.equal(require('node:crypto').createHash('sha256').update(currentHomeAppend[0]).digest('hex'),'287c00379055d0c56b909a5e3612f26673f8d981125c2aefd55dc717c6f816b2','exact seller-normalized V4.25.2 home grouping');
 normalized=normalized.replace(currentHomeAppend[0],historicalHomeAppend[0]);
 const homeRefreshPattern=/let homeRefreshedAt=Date\.now\(\);\n[\s\S]*?(?=window\.addEventListener\("pagehide",)/;
 const currentHomeRefresh=normalized.match(homeRefreshPattern);
 assert.ok(currentHomeRefresh,'reviewed V4.25.2 home refresh');
 assert.equal(require('node:crypto').createHash('sha256').update(currentHomeRefresh[0]).digest('hex'),'03635e89b052d7333da97475c833e8f2615d052709b8e510effc2e9ebbb3c2f9','exact V4.25.2 home refresh');
 normalized=normalized.replace(currentHomeRefresh[0],'');
 return normalized;
};
exports.normalizeV4254IndexDelta=source=>{
 source=normalizeV452PaymentCheckout(source);
 source=normalizeV435Index(source);
 const v4258VersionedAssets=[
  ['assets/homepage/v48-homepage.css?v=20261211-v4258','assets/homepage/v48-homepage.css?v=20261205-1'],
  ['assets/homepage/homepage.js?v=20261211-v4258','assets/homepage/homepage.js'],
  ['assets/marketplace/card-data.js?v=20261211-v4258','assets/marketplace/card-data.js'],
  ['assets/marketplace/listing-cards.js?v=20261211-v4258','assets/marketplace/listing-cards.js'],
  ['assets/marketplace/listing-cards.css?v=20261211-v4258','assets/marketplace/listing-cards.css']
 ];
 for(const [from,to] of v4258VersionedAssets){const count=source.split(from).length-1;assert(count===0||count===1,'exact V4.25.8 versioned asset');if(count)source=source.replace(from,to);}
 const v4258Edits=[["let homeFilters = {};\n", ""], ["            const pageFilters=category===\"cars\"?{...homeFilters}:{};\n            const min=pageFilters.price_min,max=pageFilters.price_max;\n            delete pageFilters.price_min;delete pageFilters.price_max;\n", ""], ["p_page_size:HOME_BATCH_SIZE,p_search:null,p_filters:pageFilters,p_price_field:\"price\",p_price_bounds:min!=null||max!=null?{AZN:{...(min!=null?{min:Number(min)}:{}),...(max!=null?{max:Number(max)}:{})}}:{},p_promotions_only:false", "p_page_size:HOME_BATCH_SIZE,p_search:null,p_filters:{},p_price_field:\"price\",p_price_bounds:{},p_promotions_only:false"], ["for(const [category,stream] of homeStreams){stream.cursor=null;stream.more=category===\"cars\"||!Object.keys(homeFilters).length;}", "for(const stream of homeStreams.values()){stream.cursor=null;stream.more=true;}"], ["    setHomeFilters(filters){\n        homeFilters=window.AUSTA_CATEGORY_FILTERS.normalize(\"cars\",filters);\n        refreshHomeFeed();\n    },\n", ""]];
 for(const [from,to] of v4258Edits){const count=source.split(from).length-1;assert(count===0||count===1,"exact V4.25.8 Home filter delta");if(count)source=source.replace(from,to);}

 const normalizedVideoLayout=/^([ \t]*)g\.style\.setProperty\('flex-wrap','nowrap','important'\);\n[ \t]*g\.style\.setProperty\('overflow-x','auto','important'\);\n[ \t]*g\.style\.setProperty\('overflow-y','hidden','important'\);/gm;
 const videoLayouts=[...source.matchAll(normalizedVideoLayout)];
 assert(videoLayouts.length===0||videoLayouts.length===3,'exact three V4.25.4 late video layout handlers');
 if(videoLayouts.length)source=source.replace(normalizedVideoLayout,(_all,indent)=>indent+"g.style.setProperty('flex-wrap','wrap','important');");
  const current=`    const home = ensureHome();
    // The Home feed loader intentionally skips hidden marketplace sections. Establish the
    // default Home state before its first query so a prior category state cannot gate it.
    home.style.display = "";
    window.AUSTA_V169D?.mount();`;
 const previous=`    ensureHome();
    window.AUSTA_V169D?.mount();`;
 const n=source.split(current).length-1;assert(n===0||n===1,'exact V4.25.4 initial Home visibility');if(n)source=source.replace(current,previous);
 const helper=`function startHomeFeedWhenAvailable(){
    const home=document.getElementById("austaV151Marketplace");
    const categoryPage=document.getElementById("austaV151CategoryPage");
    if(!home||!window.AUSTA_SUPABASE||categoryPage?.classList.contains("open")||document.body.classList.contains("austa-account-page"))return false;
    home.style.display="";
    updateSectionVisibility();
    observeHomePremium();
    if(!homeLoading&&!homeItems.size&&homeHasMore)void loadNextHomeBatch();
    return true;
}
`;const hn=source.split(helper).length-1;assert(hn===0||hn===1,'exact V4.25.4 feed restart helper');if(hn)source=source.replace(helper,'');
 const edits=[
  [`        if(Number.isFinite(a.item._feedBucket)&&Number.isFinite(b.item._feedBucket)){
            return a.item._feedBucket-b.item._feedBucket || dateValue(b.item._feedAt)-dateValue(a.item._feedAt) || String(a.item._feedSource).localeCompare(String(b.item._feedSource)) || String(b.item.id).localeCompare(String(a.item.id));
        }
        const difference = b.rank - a.rank || b.time - a.time;`,`        const difference = b.rank - a.rank || b.time - a.time;`,'server bucket sort normalization'],
  [`        home.style.display =\n            "";\n        startHomeFeedWhenAvailable();\n\n        home.scrollIntoView({`,`        home.style.display =\n            "";\n\n        home.scrollIntoView({`,'category-return restart'],
  [`    updateSectionVisibility();\n    observeHomePremium();\n    startHomeFeedWhenAvailable();\n\n\n    console.log(`,`    observeHomePremium();\n    loadNextHomeBatch();\n\n\n    console.log(`,'boot feed start'],
  [`window.addEventListener("pageshow", event => {\n    if(event.persisted){startHomeFeedWhenAvailable();checkHomeScroll();}\n});`,`window.addEventListener("pageshow", event => {\n    if(event.persisted){observeHomePremium();checkHomeScroll();}\n});`,'pageshow restart']
 ];for(const [a,b,label]of edits){const c=source.split(a).length-1;assert(c===0||c===1,'exact V4.25.4 '+label);if(c)source=source.replace(a,b);}const baselineIndex=require('node:child_process').execFileSync('git',['show','a292302518f01330941c70ede644173190feff1d:index.html'],{cwd:root,encoding:'utf8',maxBuffer:8e6});
 const blocks=[
  ['<script id="austa-v159-real-home-videos">','</script>','real shared video viewer'],
  ['<style id="austa-v163-real-video-size-lock">','</style>','one-row video style']
 ];
 for(const [open,close,label] of blocks){
  const currentStart=source.indexOf(open),currentEnd=source.indexOf(close,currentStart)+close.length;
  const baselineStart=baselineIndex.indexOf(open),baselineEnd=baselineIndex.indexOf(close,baselineStart)+close.length;
  assert(currentStart>=0&&currentEnd>currentStart&&baselineStart>=0&&baselineEnd>baselineStart,'exact V4.25.4 video baseline block: '+label);
  const current=source.slice(currentStart,currentEnd),baseline=baselineIndex.slice(baselineStart,baselineEnd);
  assert.equal(source.split(current).length,2,'single reviewed V4.25.4 block: '+label);
  source=source.slice(0,currentStart)+baseline+source.slice(currentEnd);
 }
 return source;
};
exports.normalize=html=>exports.normalizeV4251IndexDelta(normalizeLegacyHtml(normalizeV423ListingAttemptIds(normalizeV4228MediaHelpCopy(normalizeV419ImmediateHomeInit(normalizeV418FirstPaint(require('./v4224-service-flow-baseline.cjs').normalizeCurrentServiceUi(exports.normalizeV4252IndexDelta(exports.normalizeV4254IndexDelta(html)))))))));
const files={
 "backend/a-usta56/src/routes/provider-service-tariffs.ts": "2f0c25a1c89d29935578eb9f0f42e1259d96204e6b3f465b7387eb972a322291",
 "backend/a-usta56/tests/provider-service-tariffs.test.ts": "3526515868beca7de98a541b9f46552159f499de3806e8d253a0139946fe6fcb",

 "assets/homepage/v48-homepage.js": "5579a3e97b0ddccafa94a5ccd8c51a68dd71055995696dcdae31b3737d47a522",
 "assets/homepage/v48-homepage.css": "83740b562d58b3970d43a64c7294cc30285dbcd8b0ebbcd92108fe1767d69b2d",
 "assets/runtime/environment.js": "44c719cdf9cab0a7a328d4149e025dad1abcc0a2dd55dc47700684368fcd53f4",
 "assets/marketplace/listing-publish.js": "5dfb33122d9cecf942c02a8fecf11bb15d4553f2914ec661a9052e2c43363b1a",
 ".github/workflows/v356-cloudflare-test.yml": "77cbcefae544d721b6da36e341f21896052c74531c69fe8ac941b395b81325c5",
 "tools/geoapify/cloudflare/.gitignore": "2f21d2245886c2ee7c64b5b515976d29bad0baed47b5fb9e23ff8779179a4393",
 "tools/geoapify/cloudflare/README.md": "3befe6f44a8023a8ca1a4fb7fdd7c5ad1f03f0c1b5a14b354d710d1c87a4dc64",
 "tools/geoapify/cloudflare/build.py": "da718022b30c6f2001c6790581a75a32b7e22a474d9da21f8816002cb67efb55",
 "tools/geoapify/cloudflare/live-qa.cjs": "3765f8de500b4f5bc53c0a6e55a805c9cbc16e2e3557d9bb8cd3f430c0327751",
 "tools/geoapify/cloudflare/package-lock.json": "5f7e7394010ba4d91de44f5f07d0e571e02812bfc266773d1565ffc21ce67681",
 "tools/geoapify/cloudflare/package.json": "87806f4ff58f064988e93a4192a385b40a414144d16bcc8752685b4ad3368cf9",
 "tools/geoapify/cloudflare/policy.mjs": "9ea15cfd7c5ae600c835308caf45147b09bf6fbdc5d5eddbcbf6c030d477ef5a",
 "tools/geoapify/cloudflare/test/policy.test.mjs": "b0897362d8e59d748ed7b1129d43342617ca1394b75a7fd7f5eb668a00da0093",
 "tools/geoapify/cloudflare/test/runtime.test.mjs": "b776434a1634407e2cc174bf71f9edab914e0975b561e2190f95ccef8b167ff4",
 "tools/geoapify/cloudflare/test-providers.js": "83641ae7c08f87711839b720a87285edac67b363edf68e3a70f6dc55763dd1f9",
 "tools/geoapify/cloudflare/test/hosted-provider-rollback.sql": "87a26bfeddbeefef53496f0868c38294ab38c7365d80fcca799d73d002af6a81",
 "tools/geoapify/cloudflare/PAGES-RELEASE.md": "c54b1bf15269327450c2025038d9d90d95d5542ef461997e7f65d5a6118db76d",
 "tools/geoapify/cloudflare/worker.mjs": "b9c816fb0d4657241af057461afc7c32b624eb511a2d85ed7f54606611126ea0",

 "tools/geoapify/proxy/requirements-test-host.txt": "61faa20900c365a53e5bc060644b5c1b9a278a1058a5615ef11ea752648c2c0a",
 "tools/geoapify/proxy/prepare_preview.py": "a0362214e2883a6b6e791c76b5dc1cf3b01d61a84f2a46f6178d05a6fe60ab78",
 "tools/geoapify/proxy/gunicorn_config.py": "b1d2c6fa12d7d80562906b3b2845e38c75c977a90a88151b31d01010e6fde42e",
 "tools/geoapify/proxy/wsgi.py": "5dbd1e9d14bec1547db4ae7b999e086cdbcc1eb607d6e309133b661c896ca274",
 "tools/geoapify/proxy/test-config.example.json": "5d17fb5da3f61d1561f59d9d8b8967863450cbac6596ad22bf9db1b3eff2444d",
 "tools/geoapify/proxy/TEST-HOST.md": "4378b278ad76950046f6179e77bca7f6bce5c5c37283c5de8f7cb2f98782cb28",
 "tools/geoapify/proxy/BOUNDARY.md": "6d031adbe6c544e9c251e9fe0189b2d26534f4d170d9396a62019d1525dbb2b2",
 "tools/geoapify/proxy/aze-adm0.geojson": "8578487282384781be5bf87fb4d4fe0635c1323a2bec08cd331f67f8122266fc",
 "tools/geoapify/proxy/test_app.py": "334ff8e80d8814359b6dfee6b08324f17904ba5d149a3314b1030cb2d0c03cfc",
 "tools/geoapify/proxy/sessions.py": "9483792dc420e7a45b7de120165fc564117d206289716ff882e0f717f0a95aa3",
 "tools/geoapify/proxy/__init__.py": "cda1b46582b300b220b48ce656e27192badd257705b0c3999497279db5c772de",
 "tools/geoapify/proxy/core.py": "6c113c7c47b4ec9292907dd539657089aad48cdaa683a4dfb2324cb2c5732f75",
 "tools/geoapify/proxy/app.py": "b77cf7186662f805b1227650546210201561066e6b39bae58d13e2a365a0118f",
 "tools/geoapify/proxy/README.md": "a45376ddf3fe58a6bfbba068728fbc33bfa259d0e27c4282c161a033d8dc5d9c",
 "tools/geoapify/live.cjs": "010e5c7371950ad2833fe3fc376324dee974a1947aa75fa47bdd400ad8c7a541",
 "tools/geoapify/preview.cjs": "777d113a18b2062f06e9756f4e5a4188cda3e73c038b0de5e248e7a7a368774b",
 "assets/map/runtime-config.example.json": "90712b980f316c47221df67ab69172cdcad97c6cea05813211da9694c78753d6",
 "tools/build-map-runtime-config.cjs": "bf8fb6e2d5a25b377ecccee47acf4eedb083d5193eeb5f6b83f9ad383f1867e0",
 "tests/hosted/check_environment.py": "fbc390ab9878ddede023bf17aeb9b0758cf0bfb0132c6cff36998fb2dec944c1",
 "tests/hosted/run_cas.py": "38eebec02934622928cf968711adb2be4d99dc9f5c215a42483dbf54024d242a",
 ".github/workflows/v355-hosted-cas.yml": "73c6e3db27701f445aae8f41a2c991b38eb0b46f79b2a35b784384e31378cab4",
 ".github/workflows/v355-security.yml": "130e581506372ac50ed4fb4787bca3c7d92a3bf37dce1e7cdfcfd08d0b6e8966",
 "supabase/migrations/20261117090000_v355_map_publication_cas.sql": "560222a53a0840a82b98f7ca4327d37e08f00757a784bcbbf9bbbd58f1c3320d",
 "supabase/migrations/20261114132329_v355_provider_location_privacy.sql": "6819d31972685dd601cb8ada708748c75b99896c458ee543bd766a0e7dd4982a",
 "assets/marketplace/listing-detail.js": "a329cdcfa19624aff73b5cfda181586f57068f0a273a2a1485777c110278c551",
 "supabase/migrations/20261114072012_v355_public_provider_discovery.sql": "e654873b2ede0f4c393eda28a9e178fc26dcec7afbb8e3cfba9682eb593ebfd7",
 "assets/vendor/leaflet-1.9.4/leaflet.js": "4f1ac3296897403e0a84881c974dbdf36d9a8488f0ef4b5626a952b1b6190d80",
 "assets/vendor/leaflet-1.9.4/leaflet.css": "4362440f28a49a41de5b1f52f98a5d503f50ac19ffef89de3bc21178c5c6633a",
 "assets/vendor/leaflet-1.9.4/README.md": "1b9db23e599d52adcb72245fef3e942e1abe6443c3ecf8f141546278c101f14c",
 "assets/vendor/leaflet-1.9.4/LICENSE": "bbc959aaef7488b38942e7f05cfd1244351f8bce54261951ea17dd7cf60f894b",
 "assets/map/publication.js": "275f252764e1e7b9538252be0eac7bb7935b0962b9b758da49ad1613982c537e",
 "assets/map/map.js": "6f0941970c8758720ac5eb8688482594257aedc15d15d511d53f1261586a0553",
 "assets/map/map.css": "cc9d5ca39488fbf619881b36b27cad4ea5292df4a5d9d758a209edcfc8c3ab35",
 "assets/map/data.js": "273ef6a47cf544d99ec8567b06d61f40e2854a864424071b679ffb1f4b1d3d0e",
 "assets/map/config.js": "09f8c9393a4222bffb59df07bfe54aa0135b8358353d6c6e97c77ad5238d8d91",
  // V4.14 listing presentation changes are pinned byte-for-byte; these are not wildcard scope exemptions.
  // V4.14.4 local TEST runner files are pinned; exact paths are allowed only at these reviewed hashes.
  "backend/a-usta56/tools/v414-listing-e2e.ps1": "60158e073021941755af941b1e7e2a107efa9fa58715cd9afeef7b35071fce5a",
  "backend/a-usta56/tools/v414-listing-e2e.mjs": "4d30abd211ded300032c75e76cd7d2b8bf0489d2eb83223bae41f81784c18a41",
  "tests/v414-listing-e2e-runner.test.cjs": "c8f1375e9304eb0e5bc01a9a9dc12761d5aea3dd10104063786aa00ee3793a6e",
  "assets/marketplace/listing-experience.css": "017b7e9476ca065ff0df18c209bea4994fef72e7924d40cc0efca10e3f8de17d",
  "assets/marketplace/listing-experience.js": "0704d029f71fe70f058dd6ebd16f03dd057d81fdeb37579cd4a8ad0568ee803e",
  "assets/marketplace/listing-preview.js": "1ec374b4948d08259051ce6e89e98c185257ed205bd5c69a19df705511f3fd72",
  "assets/marketplace/media-manager.js": "ce19d854d351e20421a18703f02124f17a83e6d93e0da56c6eb8dc2764bb61cd",
  "assets/homepage/service-experience.css": "4a697881b864fa54ac0238df69a8f258b2a8392ed2298e0aa258de6b29e82be4",
  "assets/homepage/service-experience.js": "56f2acd569a377539b08c1d6d6114200f53ab271fddf3f630b014a9f4afd74ac",
 "assets/homepage/header-search-polish.js": "8a589af5a34b1fc19ab92069b7b180fbdc143ab577232d7988a765c95d4f2b56",
  "assets/homepage/austa-usa-order.gif": "d1283362d9ce843768163f3fb96383205d132af7e40723e02fc8524abaa6e25a",
  "assets/homepage/austa-usa-order-wide.gif": "cc3192578f539dbb499dd1850d2fda6184dbf6918fc3d583dd83e3c685b9e19a",
  "assets/homepage/austa-usa-order-slow.webp": "45837f66ffcdc417e9d41049a46b13ae2298168413431070b3182297932278a8",
  "assets/homepage/austa-usa-order-poster.webp": "f62d608700ea12d103bf695b310fa1fb6580fee864c468d12d5906b4378d9aff",
  "assets/homepage/austa-usa-order-wide.webp": "be0b79fac1ef8328bf3312efbe75d506e3e39d8dd2c0a004f38e51b15beb4fb3",
  "assets/homepage/austa-usa-order-wide-poster.webp": "0dad595741e16701cb09aa25e8bbee898095941d91ac22e0ae413cc34f12a1aa",
 "assets/homepage/header-search-polish.css": "c75ca8f379b1e614537dff39bfc1a737c40354279d55790a18a2f6d635a25ecd",
  "assets/homepage/header-ads.css": "76e1663ec9a5cd49968f2468298e26fa7b353df2b306d484fee711b0df8cef45",
  "assets/homepage/austa-top-static-banner.webp": "7cc48cb6ae8dc30787b104fe4dfe8c742de6ac962f8a296568da995f25a3479e",
  "assets/homepage/austa-usa-order-source.mp4": "dc5476455e4eee8f821f71d1a008645187d009f238a49a36b792a7da873faea7",
  "assets/homepage/austa-usa-order-wide.mp4": "7fb742a440cc7b5be5a89ee775896ba895629f555087c02fbcb7693ce02fc69c",
  "assets/homepage/header-ads.js": "c72ea5df7b43c143459bf6893e75eebd87a4935ac304db78c98866b07251fde3",
  "assets/marketplace/category-campaigns.js": "48e9c3ebc6d67f4be494bfe0c49c417e38d33b76428898ff9ae770c9faea5df3",

  "assets/homepage/premium-homepage.css": "6a8e412fe9b83ef1e365e1c6b0577becf37b6b026aa26aefdeceb97ea403716e",
  "assets/homepage/premium-homepage.js": "cc60a5e16470d4e74a9b1b0be217123ca5f0c481ed65c87733e3a5b866aaefa4",

  "assets/homepage/company-contact.js": "5a052ff00b5af1a54c133e0a84382a3506b7690856f431eabea378fc916a1939",
  "assets/homepage/homepage.css": "9ff68bee734b2fb769d176f944e252119d2c2893684c5629cb7f7e4358eba4fd",
  "assets/homepage/homepage.js": "e21116ee0375536064986ba91e6acb895f632749b5096a6f950dc857d5fb4598",
 "assets/vehicle/brand-catalog.js": "7e4893a349f8a2a050545989407c0c98fd8acb7e721005e3f6deb61689e527e3",
  "assets/homepage/mobile-links.js": "7cc65b44b999d06f70825a914e81e24d0d14d326eedc57b558a5e09abe485af6",
  "assets/homepage/mobile-preview.webp": "65ddacf11241fcfe0ed32cf21e1872e3b15cbd32a4ca3fe8b1246220d476c231",
  "assets/homepage/website-qr.png": "35cd532af33dfccaad80fa7fcf5374e7df6db50c0a0604b16c698b5bc270124f",
  "assets/marketplace/listing-detail-v36.css": "2690e9a3b23ac9362835acd427461fc893bbf28a63f56ea3efef01e5537f167e",
 "assets/marketplace/listing-detail-v36.js": "37e4a9608bc33a9c687abff1dfb7ee677807849f9e8e000afabff73285543613",
 "assets/marketplace/listing-cards.css": "ce106aefa191aba303f764ec003bd85c5e56baf296ae9c6fb49a25615540294b",
 // V3.7 category integration is exact-file reviewed and separately exercised by tests/v37-service-company-listings.test.cjs.
 "assets/marketplace/card-data.js": "50ea1ab2b99fb978a670404374a862ba1d9c72e53183e8dc4f9eade18cfc0c88",
 "assets/marketplace/category-filters.js": "ae5229a21404954c0306622c4f7565a8c5c4411904b68d25c1b7de3ea7576d29",
 "assets/marketplace/listing-cards.js": "b88f8bc75442708c17f5996c835b643960ee9d515fe8b0a2d80599596ffeec6f",
 "assets/marketplace/listing-detail.js": "a329cdcfa19624aff73b5cfda181586f57068f0a273a2a1485777c110278c551",
 "assets/marketplace/listing-lifecycle.js": "7970239312f607c8e4686101f6d491d162c0b1ffd901b711e86df03cd511e138",
 "assets/marketplace/seller-intent.js": "043f8ef855069f7e70fbe57da992f24728c3b6c842ca9c1cd24d92856147a7c9",
 "assets/marketplace/seller-page.js": "54a2c4eac176ff96dc8a89eda2ffccb289f0eedcb6110d0c02d53fb326b4b20a",
 "assets/vehicle/vin.js": "84bc7d7e214fd8ae776c1680ca5bcac0209839375d2b622b6a577c7312c3f242",
 "assets/vehicle/brand-catalog.css": "d6aabad7e6cd865afd348bd9d34396ab00bff2cbf70b1f74f7bcfaf31eb7e4a1",
 "assets/marketplace/service-company-v37.css": "9564c7ae0d889cf7d2d99e3324d888f64400ebd94c4e9516932c6df58aeeecf0",
 "assets/marketplace/service-company-v37.js": "f2f6efffa58d3fc59f9e78c40bf0762ee621dfbbf898eccd242bcbd57297a4a6",
 // V3.8 reviewed assets: hashes are pinned and revalidated on every legacy protected-asset gate.
 "assets/marketplace/listing-detail-v38.css": "09b61981992d09d14ffdf3a925a5049b74d1c1530efcc909d6a8fc4411846dfc",
 "assets/marketplace/seller-messaging.js": "f67e5c71b49a164842a31fd85bb211e962e3d4a235eff8cf2ca12b80919f75f7",
 "assets/account/my-vehicles.js": "90b0e2ea04ad2c602dc804d0a9e18fd19b93eaf8c29e22b8c794a2a3c0483864",
 "assets/account/web-auth.js": "807f9e7bf7d7ff26ceaa8959bec1ffc49e63af3f7a849e40ecf5b86133a27bf5",
 "assets/account/account-page-v415.css": "d8bc5359219fb9b0d2db09581664417fe320c6b57d63ed959e049942b2bfc64f",
  "assets/marketplace/listing-fullscreen.css": "6f7ba6b6f70de97b48e0a46d65f125298789fb4049d77fe00c54c7325d5c0411",
 "assets/vehicle/selector.js": "ae0abca3e23abb1d3db29d0b48d4e20c78a42a8f31709387312ca1764f2027fe",
 "assets/austa-home/lizinq-sirketleri.webp": "a90babc595339b3aa850fa56efedbae01c0313d5416f82063ed58ad161e3692c",
 "assets/austa-home/sigorta-sirketleri.webp": "3d1f3e45ba2dbd2db960bd22e6751563ee4dae572f3748208084990820b21c44",
 "assets/austa-home/ayiq-surucu.webp": "c92664ba7a51469d8c7571d3b0396aa46e956f458ef748ad020f24e79eebac66",
 "assets/austa-home/v417-companies.webp": "7bb49845d2f7d8913289ab413be353819aaaa7f9ff5a296bb0d9fb5683af3a0b",
 "assets/austa-home/v417-diagnostics.webp": "5b62b6ecb38214b6070f654c3ab19ac322c7aeba98aaec276a18a3097750d86d",
 "assets/austa-home/v417-reservations.webp": "accb8c17850bd8e76d4b6fd8124931d6f9a758e0d5c834e46eeeffe1f05fed13",
 "assets/austa-home/v417-stations.webp": "3f33956416dabb30263c0aac7c0cbf0a084cad5ea7acd483795d70cd6db96b98",
 "assets/homepage/app-store-v417.jpg": "c0b789a6e98027a51ef13bd5f76b0416f0510cf37a8309141747e63ed81f9bc8",
 "assets/homepage/google-play-v417.jpg": "d38e2224fb519380492b7c1966ec797f449b133a20fc9f3c7975de8304b68b1e",
 // V4.4.1 charging module: exact reviewed paths and byte fingerprints; not a wildcard scope exemption.
 "assets/charging/charging.css": "534fb910973e23264dbfa2b561e7d0edd507bc7d3d57dedcab471c7939145b95",
 "assets/charging/charging.js": "ba18524cdae6802beddc4e9fedc6e716c0577a7f5c3449c5b473674ea5318265",
 "backend/a-usta56/src/payments/charging-subscription-provider.ts": "ff37cad5cb2c342d7ef6cb33562df3839b2a72ffc867dd988444ee13695e668b",
 "backend/a-usta56/tests/charging-subscription-provider.test.ts": "681965c7fef30f10c2d61eaae15006cb83fc92946a40a3d41759c6868f3676d0",
 "supabase/migrations/20261129103000_v441_ev_charging_subscriptions.sql": "c27dc8a9c543caa1ff951bda9fba07269c81c855335e7d2d620a4b3153affa33",
 "supabase/migrations/20261129110000_v441_charging_admin_media_review.sql": "9b800e1768c986e0e295284eb8b35aeefc0f452d38b41f8fd7ecdf4cdef2ff1b",
 "supabase/migrations/20261129111500_v441_charging_trial_tier_enforcement.sql": "3f5ff3d71b1ff05016cb15909738c6cb56b46d145799c347490f6abfc0ec3306",
 "supabase/migrations/20261129113000_v441_charging_admin_settings_read.sql": "1d062a310bec2416c78a1cdc193727e3f4afa9e0affe10a7f38f01471d3e5c13",
 "supabase/migrations/20261129114500_v441_charging_stats_media_privacy.sql": "74e1991127eef92c0dd2efe8bff6fa488e65fd5329c9cd7042155eddeb2d4c6c",
 "supabase/migrations/20261129120000_v441_charging_rls_policy_consolidation.sql": "e0bcd7965d77ee93355636871b95386602deb141bd2937ebcbaba0d6a089549f",
 "supabase/migrations/20261129121500_v441_charging_company_profile_logo.sql": "2c37ff7e3810fdd4ac2e359aa0ed95416e8e74f10b7b8e8b44bb4d3861ccace8",
 "supabase/migrations/20261130135800_v461_vehicle_vin_public_consent.sql": "914010b67f6b78fee89d1cfc02c5952b7586688078e6a40048c060a13ec224d1",
 "supabase/migrations/20261130140414_v461_owner_private_vin_rpc.sql": "6ce3959b32b35e51394363fa65ecf4fd8169091ffafaef7b1383ec02c095760a",
 "supabase/migrations/20261202120000_v49_dealer_order_type_filter.sql": "d65f4102f89ee34841a1f72545fe7d3a0c8091357c07a228e8bd50359aa4b2e5",
 "supabase/migrations/20261203113154_v410_charging_station_management.sql": "ed3f96eed278bc60efba9c741083874e86823d148b9e65cbd69bd643e8698160",
 "assets/vehicle/assets.js": "b29ee54e37f5c7230037965e535922885cb4f755c860ee0b37f6915724f0037f",
 "assets/vehicle/brands/acura-logo.svg": "e4226fa8377fcf4aa9c3aca75e2f475a7db4959a1c6ccd3ec329105cfdf53d8c",
 "assets/vehicle/brands/aito-logo.svg": "a705a1191846c2cec755590f9aa507a0967cc7b08c3ebbb8ae6cf0f025f364dd",
 "assets/vehicle/brands/alfa-romeo-logo.svg": "6b5c8119431c56d6bce2bf19ac264ee6856ff8efb326514b849f6c47e0e3395a",
 "assets/vehicle/brands/audi-logo.svg": "9076b14ed426ac9cdcd29a4060e1ad2251b0193db9c092b3091eb55642f3acb5",
 "assets/vehicle/brands/baic-logo.svg": "61573d54e2131c1916c1e35c21ab0aabdef6b3a4da0742c365d23e1e7df4fc41",
 "assets/vehicle/brands/bentley-logo.svg": "bc1622d53e30cc62b6efd12cfdc04ca863e17803d9a09dd2f16773e2f5ac3111",
 "assets/vehicle/brands/bmw-logo.svg": "aafad991a0aa01e08253062560f7dfbb2c5cc18c152c006cfa512547b849aba6",
 "assets/vehicle/brands/byd-logo.svg": "532ce729e2ecf9cfeddbc020262a99391079479613799c92c30ea36da5dad9fb",
 "assets/vehicle/brands/cadillac-logo.svg": "fb049fdbe98d894bd3bbe78f5a37394e3ecf4110d7c6fe6afe2c204f12d44325",
 "assets/vehicle/brands/changan-logo.svg": "3a49a4030296420a48f6a75b7de1736e83af548b7c186990004e066bb8c98059",
 "assets/vehicle/brands/chery-logo.svg": "d016d22aa815ec6b27e68dc141907e47005f1a798d12d4b665bfa4f62f04b1f4",
 "assets/vehicle/brands/chevrolet-logo.svg": "ee81bf20a3b3cbd2bd235e5ca54786f82b6835c295f3fe26bce04a6172b100e9",
 "assets/vehicle/brands/chrysler-logo.svg": "afaa011d7cdc683d9d13519d43652549b17cf947c905841028051db79e86d6f0",
 "assets/vehicle/brands/citroen-logo.svg": "83cc9d20a175437759c02296f003c57dd238e1a9596736904440b5461b7e4a79",
 "assets/vehicle/brands/cupra-logo.svg": "27ff4f603e847c8e1594cc59489a67625bdfbecc9e1e8e64a1b23c1d0c2a3a77",
 "assets/vehicle/brands/daewoo-logo.svg": "980c50fbdd3786433c7601462b67ec9fefae33af52a87f170033cb79a1b30cb8",
 "assets/vehicle/brands/dodge-logo.svg": "627874f1e79918341bfaf4a67f05fe697c2367a0731ac37a93e8cb6888381598",
 "assets/vehicle/brands/dongfeng-logo.svg": "57ea87101be6c51a4227816306ae5d979477f1856dcaf81b7e0a5e132e6c13fb",
 "assets/vehicle/brands/faw-logo.svg": "b41b4c61d659181203ef871243bd9d4a25a966ca0f7c8272f762bee8b395349d",
 "assets/vehicle/brands/ferrari-logo.svg": "0acaebf66371d4fdd0efd798568b98679942a07a1b453753676aec59ea39a44a",
 "assets/vehicle/brands/fiat-logo.svg": "920b8e10ea4f0421155f251371bc3a1f88f4e8558e172662b623d66d76d4c4bc",
 "assets/vehicle/brands/ford-logo.svg": "fdaae6e3dfcf5955f5ce7d9e0923117dbfffb4e088b1d809df1368487106128c",
 "assets/vehicle/brands/gaz-logo.svg": "96d224256cb48f9e1edd36e233e835ce9a78b68a888733337e0477d5f1ad119e",
 "assets/vehicle/brands/geely-logo.svg": "12c94accf6dc02dc3d96780c447b68d6a9b7f33f775206f6497a55455a51aafa",
 "assets/vehicle/brands/genesis-logo.svg": "8e8d52dfd1d85550df4f637b87b1c9386911c6f571bc9760a6279934244c19c7",
 "assets/vehicle/brands/haval-logo.svg": "b570db82611880fdde53c0b15be8d85e020da8617e27f1a8c86faff509613d8e",
 "assets/vehicle/brands/honda-logo.svg": "24f87fd8bf54dd9525340b2ec735ad5417fd2787abab538d567608bedb2a537e",
 "assets/vehicle/brands/hongqi-logo.svg": "d71ed0476511b86b076bc5fbd3408433fbe3d39921f36e8ceb39037f8ef46fad",
 "assets/vehicle/brands/hyundai-logo.svg": "a5da4c0375eb9a03875c5258e955e5b9a4cdcd7b7fad620ada471eff8f0f758e",
 "assets/vehicle/brands/infiniti-logo.svg": "dde0441e56c80f69972109409ee4cf40a9cc0007b35c252318872cf880b624fa",
 "assets/vehicle/brands/isuzu-logo.svg": "67140058dfbb66b2224e37a117659dd9b9a143fe0e812670687cff158a90fa93",
 "assets/vehicle/brands/jac-logo.svg": "ad8492da3b9131e78c135ae5f918c45765f5260fc43563af703aa94445d98de5",
 "assets/vehicle/brands/jaguar-logo.svg": "5c13bd0a29250954e0a07d35760e1bdaf6f8522a766f38cde270f57b17ac300d",
 "assets/vehicle/brands/jeep-logo.svg": "c94d49833d8f03d799b246d661380c33362faacaaad68691301e837ad942dc45",
 "assets/vehicle/brands/jetour-logo.svg": "eabd1a1e885553e8db17bc6e78340e5fa1918ddc1814e6f4de6d9f2470c4d9b5",
 "assets/vehicle/brands/kia-logo.svg": "2117b4092f24549328505028a54ed9b8ca95a160834ed16069aac3ad0a39065d",
 "assets/vehicle/brands/lada-logo.svg": "cb28532da3efbbc08790303235d2e28c9949875ff7f8cca5479b22922aafc6d0",
 "assets/vehicle/brands/lamborghini-logo.svg": "e52a6819916b48cb7931b1dd41b356c42fba8472290e5394ee99c6bb588e43f3",
 "assets/vehicle/brands/land-rover-logo.svg": "84ab01ac40493bc5bbcf6796e9fab757c8cac438f67605a1485bf129c5de128c",
 "assets/vehicle/brands/lexus-logo.svg": "365e58960be00486135f0d848273a913c366613938e926bd61a701ce4faddb0b",
 "assets/vehicle/brands/lucid-logo.svg": "ebb85ba526d8c90c8c044c78ec12d6a2bd8a101f87811c3a4527ece157988fd3",
 "assets/vehicle/brands/maserati-logo.svg": "0b263a49075b5007fb9065677c0f877effb719c610daa358f1c554752989ae33",
 "assets/vehicle/brands/mazda-logo.svg": "097c79bff478dcbebb17e0b23c957997829ae8376830054162c81e1f33a029f5",
 "assets/vehicle/brands/mercedes-benz-logo.svg": "24912128b7f9b461abb0a20da3429ddea36d11256e490067772a284450827b90",
 "assets/vehicle/brands/mg-logo.svg": "333a3f3decabbad8dad6637010f664ffd992f6a82f1cecb641efc88cff381bd7",
 "assets/vehicle/brands/mini-logo.svg": "099c069d0491dcd51fc8bd6feaac26af61b1efe4e8d73f42f0e7e0cf21533b68",
 "assets/vehicle/brands/mitsubishi-logo.svg": "fe854795b344c5e2c74648d3f2f0d4b1ebe09b9330820fe49ded27e6870ae970",
 "assets/vehicle/brands/nio-logo.svg": "5f6fe52da7ebd0fd44b4465bf89ca821a5b3d116e09fe9a98a5c65fd1dc6fe1a",
 "assets/vehicle/brands/nissan-logo.svg": "0f572d61f6660d3f9908ce9e5254622d933e0ed7990ddf84bfcffda089cb8163",
 "assets/vehicle/brands/opel-logo.svg": "294cdeba24877cf2de5174fa02f955413f56e175a8c2be0d61ddf87dc62bfef2",
 "assets/vehicle/brands/peugeot-logo.svg": "6f321d0b0c167bb616342971e0db82fb50e33b2e99e9fd07f8700f2ccfa532dc",
 "assets/vehicle/brands/porsche-logo.svg": "33711d46f201668455814182f01f8961fd8f7c7ddd74a053c2ad1c22bae2e9b7",
 "assets/vehicle/brands/renault-logo.svg": "61ec247f977a5c1a6167dd6c794daae4804b73a1298b6bd5d797e099dc174207",
 "assets/vehicle/brands/rivian-logo.svg": "f02d4d3bbcc0afef4b8ab1aa46237ba09c09a45db4f45fb25a8e451e276dacfa",
 "assets/vehicle/brands/rolls-royce-logo.svg": "c19991123ed39797f07845261c5e539d3ad9d8f388f5ffbd0d7d76bf0a488e78",
 "assets/vehicle/brands/seat-logo.svg": "1d148c244cb479c89a9a30f4480a6b2019f32a89327153fdc2076cf9b01c0bf2",
 "assets/vehicle/brands/skoda-logo.svg": "ebb59b84fe4a5fd69c6672ecb281b5e0eeba918fdb21e446eec038322742fdc6",
 "assets/vehicle/brands/subaru-logo.svg": "56786a7c3fb96b59d0e5cccb9eaa72fda039da4edf5abb52c408866508685274",
 "assets/vehicle/brands/suzuki-logo.svg": "4ef079e6f73300b7ff35d4b6e9a67d0cad46bb5fdc49cdf35889bb1472e9f5be",
 "assets/vehicle/brands/tesla-logo.svg": "25f3965ffd5ee72ff2c9ddf95175711d469dfcdbff895fe20463e1c6a50aecca",
 "assets/vehicle/brands/toyota-logo.svg": "f2766a58ee9095a6a101797ccfc39333935463a1ba06f2eae1a15386b26808aa",
 "assets/vehicle/brands/uaz-logo.svg": "a835518e545892ba01b3ce711ca8b047785c8e0a8531c65c80c9315a82e8fc38",
 "assets/vehicle/brands/volkswagen-logo.svg": "870b1e89ead551c13bb6747602d0fb62ac4666f878e1eb037d5eb4b7871849f3",
 "assets/vehicle/brands/volvo-logo.svg": "c7f91fe2525d2e52aa56c3d7581f219e26bc215c972e07a036e85e18545066f2",
 "assets/vehicle/brands/xpeng-logo.svg": "789ef11cad5b6461e7270b27bc2628e6019b5a7992cea8787a5948944748f059",
 "assets/vehicle/brands/zeekr-logo.svg": "7252e40bf2728fb850f1a3ebb7d505395cbf754d71d78b2c19f3a8838daff1cd",
 "assets/vehicle/brands/bmw-alpina-logo.svg": "7741e2726db784a4f88a5bdc372bc2cce354282030b45a72f549373e5a4b2702",
 "assets/vehicle/brands/mercedes-maybach-logo.png": "6622c49858fbf3d813dc4262d281a7cd3be7619500c05ada9938e648dce45888",
 "assets/vehicle/brands/exeed-logo.svg": "c45a54f48979cb91b5d2984798326ebb1e49065bfd78ad52873cc4ace392eae2",
 "assets/vehicle/brands/gac-logo.svg": "75cbd9ac8ae78e17557a22bc5e905e9efb30eb79c0d83c5db63ee4943ef4f663",
 "assets/vehicle/brands/gwm-logo.svg": "87b8eff56f2b42496700f00403adf41e7d8139db2f6e2d3e2d74176bf7942a24",
 "assets/vehicle/brands/li-auto-logo.svg": "b5ef959bc88251c819d3a1592a5a8c9c8fc9f869b7328d21daf53c3b345b766b",
 "assets/vehicle/brands/lynk-and-co-logo.svg": "be988471033e6b627c58efcc4c60801473121f96ab79500dc0e434f05dffdee8",
 "assets/vehicle/brands/ravon-logo.svg": "1453dfce71554558e2e03aea2d117d2093f5559978be496f99d108fc0844d46c",
 "assets/vehicle/brands/SOURCES.md": "d7ca6ae4748dfe7991dffb119692eb3da078d6ec13098985107f966e7a68b28c",
};
const v416LogoFiles={
 "assets/vehicle/assets.js": "724184cb0e7d1be3fc40604a37f70ef4b077975503f1d8dbade52474ff294996",
 "assets/vehicle/brands/SOURCES.md": "d7ca6ae4748dfe7991dffb119692eb3da078d6ec13098985107f966e7a68b28c",
 "assets/vehicle/brands/arctic-cat.svg": "da913a2a9278b31c385c9b7b4cbe2dac4e8cb4a0a3cb54a01c478e456ecb9872",
 "assets/vehicle/brands/cfmoto.webp": "c6c6da8213248cae9aa4cea7765fd0eff6334d74d8e89649b94153f0e4182e4b",
 "assets/vehicle/brands/jonway.webp": "bbad764eaa135bf3486cfc4a016c5fe2b11ceb4b1c4e778d4c8ba912bb99b348",
 "assets/vehicle/brands/qjmotor.webp": "0e4866588f608a65b334a2c8fdc13afa487d8ba346750b97d91c91cc67219c88",
 "assets/vehicle/brands/royal-enfield.webp": "0fc5ead06f7d6356e972d5f51da4c10d938620a704d8c61237c2432d950e02f6",
 "assets/vehicle/brands/sym.webp": "75bf8bf41ff1efa560871ff845479396fc097ef5e2edbe45fb73b2fa66281c68",
 "assets/vehicle/brands/ural.webp": "4f79f043c26ceef737b192a11f7f9c75ab5d4772ee8f67c2b5cd544f7792b9a6",
 "assets/vehicle/brands/victory.webp": "11e208ba6fe8a877771681b01979c19900a89649d0a0dc7a7e8dd1cdb0d03f0d",
 "assets/vehicle/brands/zx-auto.webp": "1d782e0a2fddce84699ac33fae26a5b1464920d0aaecb147b48bd7f92d498fa5",
 "assets/vehicle/brands/zil.svg": "416b12dd041e315ead95649cf77d2ed32ecfe51ea4f6800cb54ce0aa100c1518",
 "assets/vehicle/brands/CAR-LOGOS-DATASET-LICENSE.txt": "52e33d401a66cd69a83a8498244bcad85db3d3e01626eb0d8851e75232617595",
 "assets/vehicle/brands/MOTORCYCLE-LOGOS-LICENSE.txt": "0d268c4501ae03d1a24ab5fc780f406489cc9362fd4de9e535c2e2b433abe911",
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
 ':(exclude)assets/austa-home/v434-nearby.webp',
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
 ':(exclude)supabase/migrations/20261213155803_v428_owner_release_policy.sql',
 ':(exclude)supabase/migrations/20261214000000_v428_vehicle_details_privacy.sql',
 ':(exclude)supabase/migrations/20261214010000_v428_public_feed_least_privilege.sql',
 ':(exclude)supabase/migrations/20261214011000_v428_public_listing_read_compat.sql',
 ':(exclude)supabase/migrations/20261214012000_v428_raw_listing_owner_read_lock.sql',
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
 'assets/account/whatsapp-support-admin.js':'baaeaaee2cae3965d0e6b92ee4444f2d7a072e128a2d429af8383af4a2d98f4b',
 'backend/a-usta56/.env.example':'e3276a55607be05845459071a8dd2f2b533467076be857e46dc33c810f278119',
 'backend/a-usta56/package.json':'1c16f02cd03ff87c5f86071f7b4cc205f8f072fc78f2cc697b9edb8d5dba6e46',
 'backend/a-usta56/src/config/server.ts':'9be7bfa1675b8ef85e9f4ca662a9c79ec05b32474fd2d69c1b6eb1b1b402ed33',
 'backend/a-usta56/src/routes/whatsapp-support.ts':'7ca5f6c004b0762c0a5963dcd051af2960504c351398444a1a5a7a3f4d3a5b52',
 'backend/a-usta56/src/routes/whatsapp-webhook-proxy.ts':'7a4ff7f010aa643935d03fdd9e9b1b7f6efd2acb28bc774edd77ecc925a50138',
 'backend/a-usta56/tests/whatsapp-webhook-proxy.test.ts':'cebe9faf1419c2422ffcb71221de90617b6e3a08008cd4fd76e19c4218102d96',
 'backend/a-usta56/tests/whatsapp-support.test.ts':'71feb0334fa16bd51bfe6a769e279e201c9e3820403f64aa0a02a977c46de4a2',
 'info/index.html':'2d113038220c2ebcc16083cf2a1398d3fdadf5b97bc8103c2074128502539156',
 'info/privacy-policy.html':'c8c9fd8b015f8528170d9a4a61bdcd73f130818c573a9d13dd9cadb259b4592a',
 'info/privacy.html':'056fffc747065cc39d127fc52341c00bd5fba9e7047efa7a0165d48eac601795',
 'info/terms.html':'220f0179ce9f93981748fb14cffbb273a595eb83b9e64b90097529bcc3cd8766',
 'mobile/src/components/AccountScreens.tsx':'a3d08cd42458c72570d2c9da90f20137b39456ca504fed12462f2788f0b198b0',
 'mobile/src/components/ChargingScreen.tsx':'1210ce35f19f6639ebf3f71265f206c8b5922203f6259936e41b6b3964d2ce33',
 'mobile/src/components/MarketplaceScreens.tsx':'bd0477701d5fd9c804615bf9bb49f22657e6b7c461e8f694cc49d69474ea77dc',
 'mobile/src/components/ServiceScreens.tsx':'303d320dce75bcbec73418568c4ad4d18f497748b5f79528db5efd3527e457ee',
 'mobile/tests/mobile-account.test.cjs':'6a0634b368161a7c98a81acfac7ae693862c31a494c84e42e024614b90f9baf7',
 'supabase/functions/_shared/whatsapp-webhook.mjs':'5f1658be9d34ae14e89bb96455d8c6573e4af9c6ecc64ca0ff409e55deea7132',
 'supabase/functions/whatsapp-webhook/index.ts':'40fa1b64b6541b32c92bd4a3b5a36d64e6440db4da15feee42ccaf86e8a177c3',
 'supabase/migrations/20261210130000_v4249_whatsapp_coexistence.sql':'8682f869e0a1b6b5e6a2021ab22a6d954f1b2b8172d867613a23dba2e50510f2',
 'supabase/migrations/20261210100000_v4246_whatsapp_support_inbox.sql':'22c19a47b2b339c88cac72e3841543ec1a6595b3756b192ce9c7b24afe89ca16',
 'supabase/migrations/20261210110000_v4246_legal_draft_review_reconsent.sql':'996cbfb58650c7a50905c5cedfaf40df82ac2829a1dd8743152e45d4c4bf7cbc',
 'tests/db/v4246-legal-draft-reconsent.test.cjs':'7c0c1246834d8f3352fe14595ebaba6fe0df875851b75f26bb13109e30d0b3c0',
 'tests/db/v4246-whatsapp-support-inbox.test.cjs':'44083841937247f9f4c06e6a880438e311ac98710d86d84ee05f86128c9d7cdb',
 'tests/v4246-legal-pages.browser.test.cjs':'e016793ef9dc1ed7b64be00615e22881f825071014245ccc92e9fa2c1d3249a9',
 'tests/whatsapp-webhook.test.cjs':'ac50c7214ad40f67a52e8836623ae9eaa8ea328a3f2921381ea231c2433976db',
 'docs/WHATSAPP-OTP-SETUP.md':'f7a8ba20b43f1afd1d7f513efb44f1616f17b0ca8ec0971c180149ca11cbce4b',
 'docs/V4249-WHATSAPP-TECHNICAL-CHECKLIST.md':'d5dbeb3bc6b125c91947ac5d94d51624923c3c6f7587551a79e6ab3baf7ec0ff',
 'docs/V4246-WHATSAPP-SUPPORT-TEMPLATES.md':'9fa5ab0d15548d041d0f4450be5009446be0b16edbc71d130a18cd0d838a6f0f'
});
const v42410Files=Object.freeze({
 'docs/V42410-META-APP-REVIEW-PLAN.md':'7f7314d6baffbc949ffc09012aaf880052bf1575a107a01c7ecf6d3d82f5aee2',
 'info/data-deletion.html':'3d6beebe6b89be5ab8f7226d14bd493b70458c9dd024bcd28b55c7a796307267',
 'supabase/functions/_shared/meta-data-deletion.mjs':'a3ab9a1ed530369999ad1022026ccfa6fbf37536966e914222958e0987d77618',
 'supabase/functions/meta-data-deletion/index.ts':'ba1d99e55589ef96e5cab7eb7307dc7761b75e946645a290b1ea1dee0e58c9bd',
 'supabase/migrations/20261210150000_v42410_meta_data_deletion_callback.sql':'63ddd49d41afde03778f1c1891fdc678f714f03ec4ebc10243954a72a6a64045',
 'tests/db/v42410-meta-data-deletion.test.cjs':'fb81731fcf2edb1930430b1b11634680b396d5eb8ee0b0b70a0ae524d7da43d8',
 'tests/meta-data-deletion.test.cjs':'7e9cb66577a09fb298ead0966c33be2a858d6a244998f3c95a3930cbdb2d6329'
});
exports.v4246ExactScopeExclusions=Object.freeze([...Object.keys(v4246Files),...Object.keys(v42410Files)].filter(p=>p.startsWith('assets/')||p.startsWith('backend/')||p.startsWith('supabase/')||p==='info/privacy.html'||p==='info/privacy-policy.html'||p==='info/terms.html'||p==='info/data-deletion.html'||p==='docs/WHATSAPP-OTP-SETUP.md'||p==='docs/V4249-WHATSAPP-TECHNICAL-CHECKLIST.md'||p==='docs/V4246-WHATSAPP-SUPPORT-TEMPLATES.md'||p==='docs/V42410-META-APP-REVIEW-PLAN.md'||p==='tests/db/v4246-legal-draft-reconsent.test.cjs'||p==='tests/db/v4246-whatsapp-support-inbox.test.cjs'||p==='tests/db/v42410-meta-data-deletion.test.cjs'||p==='tests/v4246-legal-pages.browser.test.cjs'||p==='tests/meta-data-deletion.test.cjs').map(p=>':(exclude)'+p));
exports.assertV4246Files=()=>{for(const [file,sha] of Object.entries(v4246Files)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v431ServiceRecoveryFiles,file)){assertV431ServiceRecoveryFile(file);continue;}if(Object.hasOwn(v430AuthFiles,file)){assertV430AuthFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v428ReleaseFiles,file)){assertV428ReleaseFile(file);continue;}if(Object.hasOwn(v427HeaderFiles,file))continue;if(file==='mobile/src/components/MarketplaceScreens.tsx'&&typeof v4251Files!=='undefined')continue;if(typeof v4253Files!=='undefined'&&Object.hasOwn(v4253Files,file))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.24.6 reviewed file: '+file);}if(typeof exports.assertV4251Files==='function')exports.assertV4251Files();};
exports.assertV42410Files=()=>{for(const [file,sha] of Object.entries(v42410Files))assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.24.10 reviewed file: '+file);};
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
const v425Files=Object.freeze({
 'assets/marketplace/card-data.css':'b72d38e0fe6c656a55b44adf763005c1777bc32afae91985815c16fe6a07c551',
 'assets/marketplace/category-filters.css':'51961c232da9f5aac022e11a50117c5eca31187f164074899fa14aac53306cc6'
});
const v4251Files=Object.freeze({
 'index.html':'76a55a0c08d355dea06cdda243d594bafa2c8c419c7867a3bd37bb746a474771',
 'assets/homepage/v48-homepage.js':'3aa19ad8801980c58c30311e8d2e41e8aa335afa37419c8f9e4a77974be61cae',
 'assets/marketplace/listing-cards.css':'d4f369afcb2c963e8986c060ebe6aef52cf6bf0a74a3ea3fcfb94f3345e263eb',
 'assets/marketplace/listing-detail-v36.css':'87d4fc931a7919d17b12120725421914753f52c551170e5c77df2c964b34dbd9',
 'assets/marketplace/listing-detail-v36.js':'6f0e7803b28b72f3f17fcd6e82e2f9994214937dc4e93a1318b965ecb6eb1fea',
 'mobile/tests/mobile-market-tools.test.cjs':'e8b3c5b35e634c70b8c08797425e4e71de37822b02a5b414d9084f56f48c2413',
 'mobile/tests/mobile-marketplace.test.cjs':'3484c38daa06a2dcc34989f946d8ad4cfcfeb485f2aee2330d0e1016a0ffa232',
 'mobile/tests/mobile-real-device-regressions.test.cjs':'b963dfe1194e6de671280fe0c8361eb1ebf3b8f63b3b88f0338bcb2876ff5b40',
 'mobile/src/components/MarketplaceScreens.tsx':'28a44a16633542928c846adbd27ac31534f11041ac8b2e2bdcaf15a704dc6c03',
 'supabase/migrations/20261210133249_v4251_price_history_reactivation.sql':'86a8907a4d0d89c52acd66e762c9442b813872a1aef27998e578b592988af43d',
 'tests/listing-cards-v36.test.cjs':'22791bde4658e2041a52f3db113d0fcb756cfa44ed2d8aa7e16975892cf6e396',
 'tests/listing-experience.browser.test.cjs':'3a83c91a78dfc9cfd1ffeb3246b3264c99eeb0d3e3a9217d5e5fc19cece2638d',
 'tests/listing-detail-v36.browser.test.cjs':'f9e0715d31c2b21c3aee9f5b09d8a706f195516190fada86cf3912e117b3afbc',
 'tests/category-detail-presentation.test.cjs':'75b04b69b4a49f277dd91631dedadb28dc7bc923e15d9444fd66f0c4d313c4b2',
 'tests/listing-metadata-partial.test.cjs':'b8105c81dbd3deda2601f42f066120f0fa0bf3031a1cb7368d5efd04ecf16b20',
 'tests/listing-validation.test.cjs':'14472e4eb837f7774a44877c537ea546b16b6641971b7ff679b0be405a638bfa',
 'tests/marketplace-has-video.test.cjs':'721de33c249531d76be0291d54f1474ec8d62222800ba1023ecccbf43b5bbc8a',
 'tests/personal-account.test.cjs':'496e4ab6f511c58b2aff90c32c1ffb055c983ea1d805bec14806a170ceb29fc0',
 'tests/protected-service-dispatch.test.cjs':'4ffaedf2ccf58e688a8d3219d65abce59bd32a283cdd794fac03746fdb1baa1a',
 'tests/vehicle-staging-visibility.test.cjs':'8c3694db3ad793e8efd6a59c49ca787ebf35955f73ae779f8aa6c451dbfab452',
 'tests/db/listing-price-reactivation.test.cjs':'a0246fd78e4f749252d31edacd25b0a11eb2bec4b17b3247091862875c87df4e'
 ,'tests/homepage-v34.browser.test.cjs':'1bcb74708cc7e644b166f5d8863e98a8cd08c2d46106212983e2dce3edb2006d'
});
const v4252Files=Object.freeze({
 'assets/homepage/premium-homepage.js':'43250417b3b3406a893976a4af1b2d2e1b4929c748f894e7daf346f7e34e4e9a',
 'assets/homepage/v48-homepage.css':'9c41d99924631878cb428c4d004eca1446946e25f3d923556601a6f23544cf6f',
 'assets/marketplace/card-data.js':'ed6a43aa3935bc9a0e9cc92c785cd983b723e9406e6554c812d0a8a7dee276fe',
 'assets/marketplace/category-filters.js':'5501a69c1eda5105bc0196763ff6822d3765a9e515145dd0d80c67ec2158dd37',
 'assets/marketplace/listing-cards.css':'7ae9a16ca9ee484ea01f51e9a31e6037fa97f13c35cc656a56ca34d9624714a7',
 'assets/marketplace/listing-cards.js':'60b4c1167c92935630833ff4e66a1e0cad97e9cf31642e48f226e746b539ecdb',
 'assets/marketplace/listing-detail-v36.css':'cc025509b12a2a797ef8fd8fb27b2e866830df9e68ac7a45a7038f2dee337774',
 'assets/marketplace/listing-detail-v36.js':'5b65c4c3ec49b00e69101a0055e25d391962485cafd3269b06cb0dff16609e7d',
 'assets/marketplace/listing-detail.js':'c64f2118cfd1e6cc9b385592b7efc1a069dffa373107e2fe1b871f41bcef3f4c',
 'index.html':'2eae81e139a9fc9a52c3937edbc58d03f780ce841a385ad92fb0f49d3c886292',
 'tests/listing-cards-v36.test.cjs':'22791bde4658e2041a52f3db113d0fcb756cfa44ed2d8aa7e16975892cf6e396',
 'tests/listing-experience.browser.test.cjs':'b8b1ed1b8fe618a0ec66d773cdf7df832113cd5f60c728053b423ec2947a8a1c',
 'tests/service-experience.browser.test.cjs':'0de4f3607cd9451f1358dacf0ad8fef88c25d0160a99f9808809e189e5de968f',
 'tests/homepage-v35.browser.test.cjs':'3ff2949a363cc21a326f1ca86f2f4c9ba89e3548d1beca4b23dc2bd8de4ec76b',
 'tests/homepage-v34.browser.test.cjs':'f5a904988ad866d2bc8edbaa2b186a933c778889d1167e17b749c5e6b3d15fdf',
 'tests/listing-validation.test.cjs':'6bbbcb796875ed3a82788843939a9b3c0858391af790189b9effe5d2c71324fe',
 'tests/header-ads.browser.test.cjs':'eb19a4eaf58f2abb5f2e2bbfcf86a2a1ad308a05132ef9529bbba1dfdcfeab78',
 'tests/header-search-polish.browser.test.cjs':'ac979d56083018c2e4c2a2664735758d347f673d2292483d36d87ecfb199b836',
 'tests/listing-metadata-partial.test.cjs':'3c4dfb6063675690c37d409a9ff57436ef517760afbacb786ba19a9a9185b42e',
 'tests/db/seller-eligibility.test.cjs':'63da33fb9de7386be03370ed7d58f3f40fa70f048859afdb449753d8d13071c8',
 'tests/v4252-home-regressions.test.cjs':'6c2ddcdda34d87f97b9602420431ba12d95364b723018c6d56472524b10a04a7',
 'tests/automotive-map.test.cjs':'84ba18e60eb1760aa735da05673f0c4420e256a6e1706812f4a99771a546dd05',
 'tests/category-detail-presentation.test.cjs':'7b2aa2020a14480825cbce32fab87acc87105bc3f2d01cad1f6306c07c1b5710',
 'tests/helpers/listing-initial-baseline.cjs':'09e2eb9327b4c44267fe71bffd7edd0a8205270179d94c47ad4b6694f8693dff',
 'tests/helpers/seller-integration-baseline.cjs':'90061e3a5d678e1494929b9475e29bec04f7a3ec16e30ecf30c8fb87171e31cb',
 'tests/homepage-v34.browser.test.cjs':'9be2cc357cfde1b96ed8cd5796da6882fb639096e002ec8209cce1c7a49d1eec',
 'tests/listing-card-badges.browser.test.cjs':'f27cd69589ef04ce6e51d21722b61f7a51abdc48cadda21dc5a71a93fcc85256',
 'tests/listing-validation.test.cjs':'eb82693634a53420a5d4aa7b0afa26cbb9b47f18593ffa0577fc5cf309bd4ccb',
 'tests/marketplace-has-video.test.cjs':'c17be51623886959e07aa00c5a7bf8146127e6d615871fe3c251fffa993f6a63',
 'tests/personal-account.test.cjs':'623d2cb122a892ce6f125c8983ae65870ce99db0d7a9492702a67a2865312435',
 'tests/protected-service-dispatch.test.cjs':'6c4f63243c3345793aaca6fb27b0ea376555b0891054198b71b90679f1f40b93',
 'tests/provider-location-privacy.test.cjs':'77c2a5b41de92f09d243310fec5ee61cf09a570f0a697bcc722e925daf265ea7',
 'tests/vehicle-staging-visibility.test.cjs':'94ab3a3db39e0b406991cac2e1f7257f04dc896e99e5f1b34f70fab93a9897de'
});
// Footer-only V4.25.3 presentation files are reviewed at their exact SHA-256
// values so older homepage and contact baselines remain protected.
const v4253Files=Object.freeze({
 'assets/homepage/homepage.js':'18f1d2db9ab7d4ba5b4e96ea906659b840a781450702a3a19c79826b8e1e7f7e',
 'assets/homepage/homepage.css':'71c6a2415af3fb548c30706bd8af10caa93cb811223dc828c6e63c4e3771b1b6',
 'assets/homepage/company-contact.js':'cc9911d977a930eb75917c73c18fd3a26c6eb4c4080e2698aa420959389f32d4',
 '.github/workflows/main.yml':'8db51ee2f69c34d7584bde5b2eab4ff1e39f6f3611b1f02654933717c4bcc78c',
 'tests/homepage-v34.browser.test.cjs':'db5ad8f4f808529d32aa98f6929720eae49de45e0c0115660e62fa260045eae4',
 'tests/homepage-v35.browser.test.cjs':'dc7ad5868f1ddde102d61d6f75edcde0b774eb0db89f4db1f5d93e86f912371d',
 'tests/homepage-v494-visual.browser.test.cjs':'f95b658a7d1ef97d703ea8f7a3377be63aad318af237953ecbc4a66c513bc83f',
 'tests/listing-validation.test.cjs':'39ebb6467f38af8f180ffdcbb4226754646b0f65693ef1292555097dcd201ed8',
 'tests/listing-metadata-partial.test.cjs':'93773456160fb8431a2081e311a1e55647ed8551ea6420a05fa1d1bce0a3661f',
 'tests/v48-homepage-contract.test.cjs':'d891ecb7c3d461e48fa8e42212705405c04c5ef3f79ec3ab9b5212b23bad0b17',
 'tests/v4253-footer.browser.test.cjs':'8ffb5f14a8f4204f64db36c28baae73e915386ef5620f15977e498f415d5c909',
 'tests/db/seller-eligibility.test.cjs':'1f136dbdc4bbf3cc95185a3c450f684870286e51e09d10e0b39d1f5e0ce0fea8'
});
const v4254Files=Object.freeze({
 'tests/automotive-map.test.cjs':'d9b82e3b3331f4581def9bc359a2db0fc930a423186988630cb59dc335b75770',
 'tests/homepage-v35.browser.test.cjs':'feefe1566b9e3eeb977298c3d8caf96d7f581f88c63fbb4aa6cba8e998bce2c8',
 'tests/personal-account.test.cjs':'5a602ca6fdcd343c21d881f118b5515334965e2ef28943dccfdff6a80bd99f89',
 'tests/protected-service-dispatch.test.cjs':'c4f1240d12af684397bb002e6e6b4ec098438ecbef88a569fee2b2d6779e714e',
 'tests/category-detail-presentation.test.cjs':'6e018d7576f10684c99343f821c0679bbed56defe4ac18270e3f4320e21bc81b',
 'tests/helpers/seller-integration-baseline.cjs':'008ad84ccf242be643a3bd0c1fc60dc7383aae4d2ae2d0067cd012631a35205c',
 'tests/listing-metadata-partial.test.cjs':'d8b9bf60f5c7045bc65136807630328590786e6cd584db4a394e009723ae3d99',
 'assets/homepage/homepage.js':'0bd0e1e4dadb894cdd7872c0e5382ae44643e54521040aa2d5e1f3aa161953ea',
 'assets/homepage/homepage.css':'81f0d92cf59934bae71f3371bddbca4687e4e970517c2a401ec957bcfb75d28e',
 'assets/homepage/mobile-preview.webp':'8ae942b88c5194946deb1204e9c7f5bf90f73a042c552acc8edb7a373eb02b29',
 'tests/homepage-v34.browser.test.cjs':'a3ee4bd98c168673e9f941cc1a66df1f4eff67b7c7e5c8bf1db47414b164a566',
 'tests/db/seller-eligibility.test.cjs':'2148483e3f6cbb523cea7e1259f59f6f61cc1c569a32010d006ea5c633aa12da',
 'index.html':'b27d022a1db2ce3c97c2113534cebde44c5bf5767119bb869a4fbed126f951b3',
 'assets/homepage/v48-homepage.js':'1cc5d153f55d0bebe8688e33bedd68fc481c47cfe07c541449dbd76816fe7077',
 'tests/v48-homepage-contract.test.cjs':'212471bfefb8c22be5fad3056bd89d434aec6b3aceaea0a5cb720b8109e3a52d',
 'assets/homepage/premium-homepage.js':'11df10bf3977cfbaae66f1bf3fd9df247e77a4377bd9894e27dc88650c99d1a5',
 'assets/marketplace/listing-cards.js':'3df2fa9fd489980954ef6f3e04b6629343f2e1775b146bb9865e5a3793290edc',
 'assets/marketplace/listing-cards.css':'c03871739ec4f97087227247f38539eb773153b6cbfd6d2a71dde1a17d54e8bb',
 'tests/listing-cards-v36.test.cjs':'89a5edb17973df7a38ca25d9aec3bfee2e60df09370a636bfe4bc558c44b514a',
 'assets/marketplace/card-data.js':'5417cbcefb6f66298e61a53ea7754620dfd38cb5af8373e0ef5cd1fc4cd980a1',
 'tests/marketplace-favorites.test.cjs':'26163333ab4ef00655ab2eb2ae86bd585c5e94d7da3824f74cd39698639b78d1',
 'tests/listing-experience.browser.test.cjs':'8324e52f9db58496c5a6eb1ab5dee2d33d2e1172b5c72735678aa3512f78bb98',
 'tests/marketplace-has-video.test.cjs':'a7e5be4b369d3c75a67908b61ef6bd5f5f1bac28c94cdc64ba59b9b77a011822',
 'assets/homepage/company-contact.js':'e83fa1d1af66d984a96ceff1b5a4e211c8ffc61c61e5773b0e32781fdb8a1b0c',
 'assets/homepage/service-experience.css':'0a918eeb471074a84b0dc604fd4e3c6d17df3bee7658431a87d566dd7994b694',
 'assets/homepage/v48-homepage.css':'1d866004d8a959a4999a47db4988b6f9741239949521c6bc5d26abb562b5da1d',
 'tests/service-experience.browser.test.cjs':'d6c395d3577961974853d71fef1f96f46b8c73ed1878a22f17586f4ffa5ab543',
 'tests/v4253-footer.browser.test.cjs':'a08747a3e2afedd22769be94e3b359a2414f640d89b6659d5e8bb261703811a8',
 'tests/v4255-home.browser.test.cjs':'f205f7a87f510153af4f055e891f31d2320fd8727a251abfb78f785dbfd88888'
 ,
 'assets/homepage/premium-homepage.css':'51bbc1275f848a8ea7a2cf5d97c9628491e4b938d5522d1c125173f1508d7920' ,
 'assets/marketplace/category-filters.css':'3c5e169925f22aaa30b4d30b4aa01196083a8910915939b5f0351a8bbacdc5fe' ,
 'assets/marketplace/category-filters.js':'73503afef02cb6d557ecd55197fa6027729c96677a17ed149c94febf22e1e423'});;
/* V4.26 composed V3.6 renderer assets have exact reviewed fingerprints. */
const v426Files=Object.freeze({
 'assets/marketplace/listing-detail-v36.css':'c2e377f6f0184481098f4c1b32194099c9470dc1731cb6b423bed5bcb9ad7d36',
 'assets/marketplace/listing-detail-v36.js':'ad6d3dbef8bf2ab554b0275e1c2d3d911e2040c8c864b80ff3c3c1590084b3be',
 'assets/marketplace/listing-detail.js':'a13d8fb97c40b0d4270958d5f10d6206b7b5c7c5b7eb4375731b6379250cfb89',
 'tests/helpers/listing-initial-baseline.cjs':'550b6b9c321b384abe9889c97ab8771d95d3098bac89047beb12ffe74f5b56dc',
 'tests/homepage-v34.browser.test.cjs':'4367e6de19a572b9b4c3c1a8bfbd24d6a497be65d6f6a9bc1708c015eb05e99a',
 'tests/provider-location-privacy.test.cjs':'b40abf2ee13b822bad3bf26bebbca4004d5aecfec315d4481e839ac79d32f355'
});
/* New reviewed V4.26.2 versions supersede only these exact four asset bytes. Historical pins stay unchanged. */
const v4262Files=Object.freeze({
 'assets/marketplace/listing-detail-v36.js':'fed01186661a0858947b408719e14a3f12a833789e5e2f42fbf43d971c006322',
 'assets/marketplace/listing-detail-v36.css':'6a3bb5bb7b0ce3bccbbf13224fa229f805b597de69deb2d2fda1cd792b0c565e',
 'assets/marketplace/listing-detail-v38.css':'a0dc8d51f21cc95bbb85d1353048de323530899f9e1381a836433ca977e0e7ce',
 'assets/marketplace/seller-messaging.js':'c984295d58a59abde087bb1edc545ffadf662b9d755e467e12e7d86e15d049d5'
});
/* V4.26.3 exact reviewed assets and test; earlier historical pins remain unchanged. */
const v4263Files=Object.freeze({
 'assets/marketplace/listing-detail-v36.js':'c23ac4fb802dfe33cee61d5067a1a555090eb9b17f92b12199f3f5ba2624bbee',
 'assets/marketplace/listing-detail-v36.css':'897b4f9b7f4884da284e32a9c967127492ccfdd1e606457677f9842d20821441',
 'assets/marketplace/seller-messaging.js':'b9e8cf12d20b4166444a49d90dc4dab3ad4751f5b9e177aafed61ea6452624a9',
 'tests/listing-detail-v36.browser.test.cjs':'c159e133858fb44159396604d893863848bf57a4a4deb7b746e7cbd41811ec94'
});
/* V4.26.4 exact byte fingerprints; V4.26.3 and earlier pins are retained. */
const v4264Files=Object.freeze({
 'assets/marketplace/listing-detail-v36.js':'f00b469e45076373a39efea99c67d98a6f032f725922247059535023e7f024b0',
 'assets/marketplace/listing-detail-v36.css':'756ad006c9d776bb2fa83ff3be5c9627447167064da0dd40d261a2237d5cab46'
});
/* V4.26.5 exact reviewed active WEB assets; all older fingerprints retained. */
const v4265Files=Object.freeze({
 'assets/marketplace/listing-detail-v36.js':'b3dae26242c40184f6d00904dca60b474ed91ba83f44a8f767b3e6b76feae3a1',
 'assets/marketplace/listing-detail-v36.css':'27ec2e9b04dfe93e3f8261e4608dbf044ec498a574a281029e76995d336e33ec',
 'tests/listing-detail-v36.browser.test.cjs':'0c5bf7e04af5a974057b961da4142053a546ca3f33b581c2f10df5c829542903'
});
/* V4.26.6 exact reviewed desktop listing-detail assets. Earlier pins are retained. */
const v4266Files=Object.freeze({
 'assets/marketplace/listing-detail-v36.js':'069637a19f5cab0af9750ae699959887b86a70ceea8c96398242a699d30903c4',
 'assets/marketplace/listing-detail-v36.css':'8977bef6082857bd4ae4115b837e188c54a3a126f4f880327a7f43033520b7e6',
 'assets/marketplace/seller-messaging.js':'888d56a8485a6f6d74c64966a1b434913549334917199c89d488a535c30aea16'
});
/* V4.26.7 exact reviewed listing-detail assets; historical pins remain unchanged. */
const v4267Files=Object.freeze({
 'assets/marketplace/listing-detail-v36.js':'1b46152fa012e616aa126580b6dd92e68b6471f55d555dc0d69810dc22bf83bb',
 'assets/marketplace/listing-detail-v36.css':'d189e64ea4a327c4ed27f5a388a6c96f4b45eb8e133f9c005c2a0ed3443e152e',
 'tests/listing-detail-v36.browser.test.cjs':'6f6a4b48834e61cfcb4c3166ef816d96f1d912b137cb9eb385412a835f72c36f'
});
/* V4.26.8 exact reviewed WEB action layout; historical pins retained. */
const v4268Files=Object.freeze({'assets/marketplace/listing-detail-v36.css':'e3ab5a812a572fc792013c5a8b32ea74a688ac2a4b4a7e83b70115527acdf4ff'});
/* V4.26.8 exact promotion-icon and tariff-hover revision; prior pins retained. */
const v4268PromotionFiles=Object.freeze({
 'assets/marketplace/listing-detail-v36.js':'6ba87486bad31f445d954be6713c13f08706e273a05ed09fff1d8d4d24ef7a50',
 'assets/marketplace/listing-detail-v36.css':'eb1ce41321f1025228097426128068064c06734c32c436e3a49cabaf999b9d91',
 'tests/listing-detail-v36.browser.test.cjs':'5c67960e94da2a632187b2ed012898b15d4489e1287e79828b8d557bda2a65be'
});
/* V4.26.8 top aligned contact layout, with all historical pins retained. */
const v4268ContactFiles=Object.freeze({'assets/marketplace/listing-detail-v36.css':'6b21b1edfaeee57e4da6e8054812126b4f216effbd8af24c1d1affb75eb61f10'});
/* V4.26.8 VIN divider and description spacing, previous pins retained. */
const v4268VinFiles=Object.freeze({'assets/marketplace/listing-detail-v36.css':'e1e4141726cf8bf29cf8cacdfa34ecb5528a9b93d62a5003fdb94b21dd2c6712'});
/* V4.26.8 exact accessible promotion tile contract; historical pins retained. */
/* V4.26.9 standalone promotion visibility and browser regression; retain earlier exact pins. */
/* V4.27 exact shared header/account navigation and visual contracts. */
/* Exact reviewed vanity-domain cutover files; preserve all historical pins. */
const v430AuthFiles=Object.freeze({"assets/runtime/environment.js":"2d7e508d01a808365d3c2b176dd72a9ed64399b16785c481ad65cb70a08e9e4c","tests/v461-runtime-environment.test.cjs":"b964f943db990833d632e7ec0a2e381afbc4b70afeafc4a8b941f19429413185","mobile/src/lib/supabase.ts":"f9fb0110d8d3bb69d4e4d8fb0c9924afba406f14d705b3bc879da9cbe3abac03","mobile/tests/mobile-account.test.cjs":"251eff3d600965582890f5b09134becef5047b88adfd3911afe5af1c0f2b8f7c","tests/charging-web.browser.test.cjs":"b3559a9f2da15f569050959396b42bc0df391e9ada68b15e5a90090e4983f1bd","tests/homepage-v34.browser.test.cjs":"c6aea3c9ba85a3f3a5a09c06a65703176a389eb8a69c4e6f69880ff7a4f3936b"});
const v431ServiceRecoveryFiles=Object.freeze({"tools/geoapify/cloudflare/worker.mjs":"1e5e4872370d84516ddc605ac24b9723e1a802cfb7be124ec7764a4ce2cf1d66","tests/map-runtime-config.test.cjs":"c70122e4c030a4c91fc6b29bd80b9a470f089a4dcf6f23e3f11671b2f3eaeb3b","mobile/src/components/MarketplaceScreens.tsx":"f8d943032442b6d0d773d734ce4c7c2fb9f74383abe61ca613d0ba0ac1ac26fc","mobile/src/lib/listing-public-answers.ts":"f41e9516f70544c7d0141b308c01298896ae1505a8142f6e2c219b1ab11861f3","mobile/tests/mobile-listing-public-answers.test.cjs":"cdbf5313bc6cc23979c46bc7325b1622f6651fab81eecf46f72d1310dc174ddc","assets/map/config.js":"2a1d40c436f2cbb0fb6431a09949bcfaeeb28959dacbc70835ead7739eb21672","assets/charging/charging.js":"e5c885a8fc48896298b8babfc59891fe96089f9e689029e5631c4c1eceb3106d","tests/mobile-marketplace-render.browser.test.cjs":"0546f860bfc6343bc0a6986a1865278dbd136be72e761df43c57c79400db7ff5","tests/homepage-v34.browser.test.cjs":"53690bccfd8ad15c01a5a5936b75096b501b20c0f5a4db919864b08f2bd02969"});
/* V4.32 exact mobile launch/feed/card presentation; retain previous revision fingerprints. */
const v432MobileFiles=Object.freeze({"mobile/src/app/(drawer)/(tabs)/_layout.tsx":"9b0ea49df5a05024b6bfa62349415e3c77713b7e2a5d682530858c415c82f7fd","mobile/src/app/(drawer)/_layout.tsx":"467818c95f13157e29350f1b2465e26d10cb6d54f1d6542cb9be96656b7e10b0","mobile/src/app/_layout.tsx":"53c9951059e67ccc9bdcfa1c6f2fe210323541b97eee95fa25a398fa13b2235e","mobile/src/app/index.tsx":"592a6cefbc64b57b37ed1698835dc208e11ad77ec3e56d286118e5c27e160dc8","mobile/src/components/MarketplaceScreens.tsx":"bc4265a892e97a4685c916dae4be8c601acbeb0899ac2856fe3b2ea202bb25dd","mobile/src/lib/listing-card-layout.ts":"49db0eb7e7a7b7854b5663ccd89a53774bac9bd7cccb1341d6b06a5f4a7166d0","mobile/src/lib/marketplace.ts":"baa67cc1bf5520c39c4810be5ad35d130bb74793352d9016c3d3005c14353ff1","mobile/src/lib/notification-launch.ts":"d93e77e263c8fbb6d3670c957102c521901d6f6236ca597a35ee9589b56437a7","mobile/tests/mobile-home-launch.test.cjs":"2925de1a1b6c79f495038864ef26967e5066135387bb3a2159a3cc51a29f4b7a","mobile/tests/mobile-market-tools.test.cjs":"c410fd8fbfc2908acfdf0c3b2e0550d9564abb9a2cdeef04677ff7748d5b1ed2","mobile/tests/mobile-marketplace.test.cjs":"8d722355e0c9e33c240f1480ec91040edc565c056b890f63c215f4482175da26","mobile/tests/mobile-real-device-regressions.test.cjs":"ac391a216bf48065eb7b9d0c0ae2492781fef59693f4daaeac410889306ded46","mobile/tests/mobile-v4326-stability.test.cjs":"5cc51b8302510a7c4a5b231d6ac9fc16348f9a53f2a46a53e086b50a1b38bc55","mobile/tests/mobile-v433-final-acceptance.test.cjs":"69bae2a6a93744d5c3abed3cb2ed57ce334fac1c7f6c1444ddd78297a4db0836","mobile/tests/mobile-video-engagement-v43.test.cjs":"8a0b4577bcee884f398e7ece9456aa5df58e69c4360d2f0cd7d4cc653491cc36"});
/* V4.34 WEB-only presentation and its exact regression changes. Historical pins remain immutable. */
const v434MainVisualFiles=Object.freeze({"assets/marketplace/listing-detail-v36.js":"31d816ae68a7a582edd72531d494ca85c79232d2a3816729a37353c0ad31310d","assets/marketplace/listing-detail-v36.css":"4defa7a5e8a94c794dbf73e5d393783073d72d801f81030ea277cb63d5151091","assets/homepage/premium-homepage.css":"95bf9435ebdac3d092c657f7f63000405804b5947e6647798e3a8871e600a9ad","tests/charging-web.browser.test.cjs":"df3e350a204a54741648b01f83a9a2889d79fc5b4e2cd8a4a70bdf6509478347","tests/homepage-v417-real-index.browser.test.cjs":"6538e857d9673ed17768ea511e83039342b69550eafa45ad476ca8b74bc20441","tests/service-experience.browser.test.cjs":"f882eeb9f711f2ca63c3a97b024e89b165112314c9664f322573ff4faa9872bd","tests/listing-detail-v36.browser.test.cjs":"6b1008d9f91d3d31ac0f435c3943b9bc4a24cc0cc6dd4cd81943b36e0230b412","tests/v4253-footer.browser.test.cjs":"8db13026a381b798f3c5acd4d8ae8c97184941973214da3c6d849607e53bc6f4"});
const v434OriginalVisualFiles=Object.freeze({"assets/homepage/premium-homepage.css":"8dd829d0f7da5e302dd0a821968c050051a484f6b68485e698fa6c4df2ac4b73","assets/marketplace/listing-detail-v36.css":"8632c8f94d0a608d21385826da2feb4708230923c85478dbf71e30b5b533db51","assets/marketplace/listing-detail-v36.js":"59f74653c20cfcd988ce7c58cd6bd441beaaadc954cc34d8cba1d57985ad5b65","tests/homepage-v417-real-index.browser.test.cjs":"38ee2846af24544c678b547747481be248613e39d9d1c276f9a6ccd0a1f74c4c","tests/listing-detail-v36.browser.test.cjs":"f4068459be03bd4bc075dbbdeefc574637fef569eaf7292b3854d054cd0746c9","tests/charging-web.browser.test.cjs":"2aef1613820daab90db6f2a270ecb7e98c1dc695ac44039b9fc9a3737a5b2bc7"});
/* V4.34.1: direct route loading and corrected UI cascade; keep the original V4.34 pins. */
const v4341Files=Object.freeze({"assets/homepage/premium-homepage.css":"4b0893e0f8812ceea62bf5bebf175a34b78f4f03377216a8170052b46f35aa28","assets/marketplace/listing-detail-v36.js":"e36f21572815efb45275ed2647bc777e5e9aa631b139334a19e6a15bbba7e227","assets/marketplace/listing-detail-v36.css":"bb67f473ba41f52a3b2273dc6bf18a57cfc3d7238d1bf22472c09017e3cfe307","assets/marketplace/listing-detail.js":"89ba57137ce02b93f2662cedcb105742148aae9b950a4e1f3dee338b68375956","tests/v4253-footer.browser.test.cjs":"db12414b3404774844edbbb11f714bd1c38b63781f118f06e7a3135895dce931","tests/listing-detail-v36.browser.test.cjs":"c26dcddda06be69ee4c4753898e796c33c9feb1896c35cd818f3ec9ba933d82e","assets/marketplace/listing-cards.js":"73eceb3877746758a70e5cc38176b45a26bc474cbdd7988c6a853b638962df7c","tests/listing-detail.test.cjs":"9eaef69f55a206146fa798ed0c4e718a53dcec533a27838c1af11215f4e45a6e","tests/helpers/listing-initial-baseline.cjs":"04f98ddd17e5d67f567ed6c7ac09adc8758db34d39da1e4179bcdc7cf476a9d4"});
/* V4.34.2: full-viewport gallery and single-row thumbnail window. */
const v4342Files=Object.freeze({"assets/marketplace/listing-detail-v36.js":"83b9adce5e176315ebb669d2ff5968264ba1f2a1a429a5c86bf80091219c9258","assets/marketplace/listing-detail-v36.css":"74581b240f6e2690e42336af440ed110a7f15b82e6b7ea093f4b2f3accf90e17","tests/listing-detail-v36.browser.test.cjs":"2b9d6a6ea68ecea81e3d280317187d321959d738d05c71ae778151831b427ef4","tests/listing-detail-v426.test.cjs":"7a3b4dae5201cd00a7b6148bee658eb7196d8be909ca549c00fe729ec1d88765"});
/* Merge PR #377's canonical service assets with PR #376's latest route/gallery polish. All previous exact fingerprints remain recorded. */
const v434MergeFiles=Object.freeze({"assets/homepage/premium-homepage.css":"ca272d81f016400d02f1c55e1438ad0d847c73af2e4b3cc1c947533cd78d8f0f","assets/marketplace/listing-detail-v36.css":"2c7e8ce1dd55445c094aa00e294d1dc34a7803ab010ba6706fd27fc9923d63fc","assets/marketplace/listing-detail-v36.js":"c186e6acde2733bd2517ce2d09408e2c4f5fae7a1959d00cd66b94061d6821b2","tests/homepage-v417-real-index.browser.test.cjs":"105e46b8f5252cd6142a3251fdde82c6d1ace41c1b67f9721dd6997996089f36","tests/v4253-footer.browser.test.cjs":"7cced7430b7e22e3e7b777fa622aa7689e925e6ab3ae94943b8adc34f6f3e867","tests/listing-detail-v36.browser.test.cjs":"7bd8ba58f253fb0c4fa37bb166ed4063ab08f8f56d88b7df9fc8f006d8f8ef84","assets/marketplace/listing-cards.js":"73eceb3877746758a70e5cc38176b45a26bc474cbdd7988c6a853b638962df7c","assets/marketplace/listing-detail.js":"89ba57137ce02b93f2662cedcb105742148aae9b950a4e1f3dee338b68375956","tests/helpers/listing-initial-baseline.cjs":"04f98ddd17e5d67f567ed6c7ac09adc8758db34d39da1e4179bcdc7cf476a9d4","tests/listing-detail-v426.test.cjs":"7a3b4dae5201cd00a7b6148bee658eb7196d8be909ca549c00fe729ec1d88765","tests/listing-detail.test.cjs":"9eaef69f55a206146fa798ed0c4e718a53dcec533a27838c1af11215f4e45a6e"});
const v434RegressionFiles=Object.freeze({'tests/listing-cards-v36.test.cjs':'7d80af794d8d1d58ba023cf8dd616d9a411f3c044f4c11d92103fe19baecbe26','tests/v4252-home-regressions.test.cjs':'57ca74111088d4656d1f68425ea900d1879cb84cc0a1ed2e43e054bf811f4806'});
const v435Files=Object.freeze({"index.html":"4ce569de958e37f8723b100618ea3a7cb877ec26a4c82f805b09a5cb20616f7f","assets/marketplace/listing-detail.js":"b94402793d6b9716160e5a36483222844185c7b27e245600e4a664792629de61","assets/marketplace/listing-detail-v36.js":"d32c53f29dcb0877497d2cd1be3a13d9ddb37d537ee3285325dde53be763a5d8","assets/marketplace/listing-detail-v36.css":"dd08b877189e79a5d7e111773b1df320ffdbddda488b0d9138864927465bf05b","assets/homepage/premium-homepage.css":"95bf9435ebdac3d092c657f7f63000405804b5947e6647798e3a8871e600a9ad","assets/marketplace/listing-cards.js":"2bf1d6661fd740a86fda5700b163ef4507d38d28df7b23136545ad3ce4a3a861","tests/homepage-v417-real-index.browser.test.cjs":"6538e857d9673ed17768ea511e83039342b69550eafa45ad476ca8b74bc20441","tests/v4253-footer.browser.test.cjs":"8db13026a381b798f3c5acd4d8ae8c97184941973214da3c6d849607e53bc6f4","tests/v4252-home-regressions.test.cjs":"3d158df37962ba879a932cdba7db4887fb090fb48d00aac0fc478f9c0cae473b","tests/listing-detail-v36.browser.test.cjs":"7898f00d441c44e4629eb7754495289997cbae6814160e705bd77425d0aefcd8","tests/helpers/listing-initial-baseline.cjs":"217c66e5627e6a4e0f69f04f38ab6f3742db31749c3aac22f22eb81a19fbc793"});
const v4351Files=Object.freeze({"assets/homepage/premium-homepage.css":"1075f953858aeafce912127d31c6c846a1eda6fb41577289ce4ec8dd82e99ddd","tests/homepage-v417-real-index.browser.test.cjs":"da63e5e185fde3d9b13b00036db804531b9a222f95b18542a01c4977e519b84f","tests/v4253-footer.browser.test.cjs":"1a3236e9b47b4b303fcbb6593172d4d4215b517205f865bd1ddfe6ba1ec61af3","tests/helpers/check-static.cjs":"b69caa7a18d446d6fcc57758ee368ab9725cc75f1aa5db551565491d92555e90","tests/legacy-archive.test.cjs":"6810269d16e78fa7190741dfc4cbf6f0a5340343eea71403238a7d244bc35423"});
const v4352Files=Object.freeze({"assets/homepage/premium-homepage.css":"9d4bcf17a441e1090b6b5dd23cae2a436bc1d0c23b97fa02458852785a2ec6bd","tests/homepage-v417-real-index.browser.test.cjs":"ab8fe06c0fd2c291406fdfb103ab4d811029f621825159ec211e1a044845a5ed","tests/v4253-footer.browser.test.cjs":"66c78561f0bb84d689f3ceeb02087daac56eebc55456ce91e293950dd4b2c4f4"});
const v435PrivacyFiles=Object.freeze({'tests/homepage-v34.browser.test.cjs':'586a678b755517d184afece1da3aabc1e0fc863d0c7a41934d5fa6615dedeec8','tests/homepage-v35.browser.test.cjs':'8a80373b61418a1604188be5be1e42efd2d1c72a59f4723f6112d95cc228d6b2'});
const v436TrackingFiles=Object.freeze({"index.html":"56c209e4ec2ed3d44a52683af5e7889e39158f6a6a7a1df31facb80fc6ade0d1","assets/service/live-tracking.js":"18e0f264bf431ece71b4e876e09aa201fcce4822cf6988a5e126aa5766c715ba","assets/service/live-tracking.css":"b29dab024cc1556ab0e52d8e550ad85b478076518c49a61dba2fef1185f878c1","mobile/src/components/ServiceScreens.tsx":"6e17bb7c30cc7e115830c869d717d2e39a38d0f9ac9ea1b3679271a75f3f4d62","mobile/src/components/ServiceLiveTracking.tsx":"44cadc19a322e7d7edca1ee796a1ae267417f5449747f2dcdbf44d1d265552d5","supabase/migrations/20261219100000_v436_private_service_tracking.sql":"e9201ec3ed59d6d440fe21b0e32b4e8b995631542bc5fde281a28aeba4611582","tests/db/v436-service-tracking.test.cjs":"bf5c16644aab88ebfa35c00909eae8de7dc740e52453bf2182da35a15452b879","mobile/src/components/AccountScreens.tsx":"212d6f3af7864f12f77da79bf16181176fb2d6d64b08422b52e618c994d35fa2","tests/service-live-tracking.browser.test.cjs":"dfd4f6a7d26ae0012d71e1104abf7451890f69e81ee01de34e236cff4a9a6e0f"});
const v437DocumentFiles=Object.freeze({"assets/account/personal-account.js":"d03d1a16a7c104f2dbb251ca29ace507c6d1b94aea1096852d22badfc3d5b3f4","assets/account/vehicle-documents.js":"ae4509aea0ba8940e1355223634e5260243bc4c332e54c7cc68f2b9f37b25659","mobile/src/components/AccountScreens.tsx":"358a5020ba52c3cd7397928acc3d308bacdf7e7233d69e7dbec84d529fc4e983","mobile/src/components/VehicleDocuments.tsx":"c9ba0e901f7e6a8cae358c0d393c5305eb8baa51dbe5e07592a3de2ddffd74b7","supabase/migrations/20261219110000_v437_vehicle_documents.sql":"d2968620b78d7c9b2f703379688356d790c7d240f8d256d6bfbd2ddbd9f04eaf","tests/db/v437-vehicle-documents.test.cjs":"525a57a533fee75a508994caf6cd810a4a72c4e3f4e4ed77bf97c19c2b48c35b","tests/vehicle-documents.test.cjs":"29a2278e4b381ec375d659a81a247a03fba6fa02473c8d626f8de0a77fe76411","tests/personal-account.test.cjs":"538cb707314d6c5f502d28d8b8eed71deca445bf6eef8cc7e78f7592d268edd8","tests/vehicle-documents.browser.test.cjs":"516385fd5d7765c1b51f35b018113930c76a35c0c434ff46ae1bc7de5cf834cb"});
const v438BusinessFiles=Object.freeze({"assets/marketplace/business-cabinet.js":"72135a374ab985ce102c3b6d30d01aea2a88556ed6c908d8ba1ac2f2e3dca383","assets/marketplace/business-review-admin.js":"ece7143ccb6110db35bd70a62180c0a28a0febc652b540584d0e87bafea299e3","assets/marketplace/listing-attributes.js":"8741494969d07a1e4767f9269acc44528bdee208347c71b0b062164aa5f14c76","assets/marketplace/listing-cards.css":"f03158b1399b740a62eb0436d1a35e1202ca33110697674d52354c0a0c5d20af","assets/marketplace/listing-cards.js":"41f0b612f74cd99e9bf7007e958637c036ff926ac0dd85c4b82c613f9c288405","assets/marketplace/listing-detail-v36.css":"fd4104491db945e2e7398ad6f542c440c982134c838bc96e20941c9fb1ccdaf2","assets/marketplace/listing-detail-v36.js":"b6ec215175f7b054c8fd656bbd4e51689a3d3499ef8f2e05d8ceddf442076433","assets/marketplace/seller-intent.js":"4e49982daad06bd300d36c5884a318d2054eaf7f652b9e27d2c6a41349a6786f","assets/marketplace/seller-page.js":"75883be4d34fffccca9890b42aedf52d9d9421e7b990c366f657519f97e32205","assets/marketplace/seller-verification.js":"b004a29f5386005a1b50219a2203ef7d293d28bf5730eeb970e4e2f070e00d8b","mobile/src/components/AccountScreens.tsx":"18e068d5fa57c0961f65816fb392efe1386391b9c2999d17b52d4615693c9da7","mobile/src/components/BusinessCabinet.tsx":"a2febaaeb7c9cad8637d450edebb12138330480c79567c140b9f1e995d32be90","mobile/src/components/MarketplaceScreens.tsx":"9366df415499067b887568a31f967b2c81d04aff4c9501a386f50351c43b8c78","mobile/src/lib/listing-public-answers.ts":"96dece40c1089e88af1878341d725ac1f78dbf452030ee99ab6ba3686b2035f5","mobile/src/lib/marketplace.ts":"4cec178e46888ff93811af963e773252ce0f4bf35e734021f220dd3623091882","mobile/tests/mobile-account.test.cjs":"70296abe6cb1416c7223052c8d6b1d8c671993489aa37c41ad5f50ad40b74dad","mobile/tests/mobile-marketplace.test.cjs":"aaa889a3b7dca54aad43017affc6a257a9c014b13e2117c922156b36ed80e72f","supabase/migrations/20261219120000_v438_business_cabinets.sql":"dcf8faf15e2c83a3fac122d6f54016a3854f8c40b8539e917365dad48d300ef4","supabase/migrations/20261219121000_v438_dealer_category_feed.sql":"4b9a3d120397f440db70be1c02cf8829a3d836a9eaa7e070dda2d9c9b123f092","tests/business-review-admin.test.cjs":"9f48fc52c03aafb46468c03002386baeb243c63b5cc997de67efd0ccfdcdf327","tests/db/v428-public-feed-least-privilege.test.cjs":"dbbcc237d53352168fdbce8d35aca1bb72796b499c35eda34ae64c48a865f795","tests/db/v438-business-cabinets.test.cjs":"d6f1bf93a7c4496c464ea4fa4d915d687290f22de5a0225b63e7ba990286defd","tests/helpers/personal-account-baseline.cjs":"f98ce5eb6ea9f7a31b22a86d2caa8377974daa6ee4407f78ead3d37f9eb4f671","tests/listing-card-badges.browser.test.cjs":"548a62308090d5755ea04265df3fd91491b4a0e9b548abff4d3441a1afdd9630","tests/listing-cards-v36.test.cjs":"a382c63bfb894147db0e767feb8299d8b4366f8fff83dc89f7e9e4a0621b067d","tests/personal-account.test.cjs":"5924a8f0a167f7d10fa7f9eeb11ffebca49269f1720db607e4c1f37213bf9609","tests/rent-seller-page.test.cjs":"44fa6a40fcb737dae6861f317022d0d49e828ae5799e0811e1ac0171a05f1861","tests/seller-integration.test.cjs":"16e32fe9ba6177ddd28763ba299058d58011a8b21c442ca76a22153168a3f02d","assets/account/personal-account.js":"241653c77be14e8160770b60b3bf8b41f26965d36d77f4280a10ea67f6baf84d","assets/account/provider-cabinet.js":"e5f6777fd09732219e4bcfc7733e4573af80f05fbdc7471b7fd7f61a858bb309","mobile/src/components/ProfessionalCabinet.tsx":"292f4c809bdf9972827b2f3a5fd46430009586b2ddd24824d096f8be20b7a4a2","mobile/src/components/ServiceScreens.tsx":"822a9f6dac48ad35c0beae3185d9e67ee75ecfa24c048d392980a441a15ac87c","tests/db/fixtures/pre-v438-provider-kyc.sql":"a9706d5e55a0b73e85fa4566ed385e79807a274cad44ba47e2e56f4bad4a25da","tests/provider-cabinet.browser.test.cjs":"814aded91e5e3668e81b7ace0a2df03cc4654c3a70798ac50c66d27211146e1f","tests/helpers/account-polish-baseline.cjs":"e4db028a5dd9c9d566bc817f464fa29302277a835a11d91656800a35c73105ff","tests/vehicle-history.test.cjs":"29b6b1e36f1e34610156b0fe4307deb7ee7a93fe2a55989e89574327e58ed808","mobile/tests/mobile-v436-blockers.test.cjs":"56a0b57339e7274b2da311ee56c9f7d80c770f7483fa341cdee142574b4a4c67","tests/vehicle-staging-visibility.test.cjs":"7c6f5651edc8dd246db9e75d53f459c229732f05ac263e41f60e87db1d2baf9c","backend/a-usta56/tests/listing-media.test.ts":"186f4f58514a6fa1ee3c94ecb2175cdbe97c4aedcde59ba58e4136ea4c5c72aa","tests/db/seller-eligibility.test.cjs":"0286185f1749d2b254096ceafce0cf1d50d3bb0d6568ddf044729e9029aa65fc","tests/dealer-v39.browser.test.cjs":"c1995f3336abd806d805590352805e642f847ae99ef5801ed06f1c8b1dfaa031","tests/homepage-v34.browser.test.cjs":"3a26b341bb91bb10819dfeee596289345f1ac050fb10304536a35103f8d5e846"});
const whatsappOtpFiles=Object.freeze({"assets/account/web-auth.js":"1375dc62a24043c780c86c71120d982dad0a4c3d7c7d3430e314e13041a7aa35","supabase/functions/whatsapp-send-sms/index.ts":"92cd56404a5242398ae16adf8866d7ea50b821165a75fc312ce29f5b2b170ed8","supabase/functions/_shared/whatsapp-otp.mjs":"9b7f37acaefede5a42322a07af54e046a2eb9a9d457f22ce6a887733f958f2ba","tests/service-experience.browser.test.cjs":"3848862d2b988b3b5d71ccf8e0879b34ec5280c622f6c16af9f3009a415ff071"});
exports.assertWhatsAppOtpFiles=()=>{for(const [file,sha] of Object.entries(whatsappOtpFiles)){const full=path.join(root,file);assert(fs.lstatSync(full).isFile()&&!fs.lstatSync(full).isSymbolicLink(),'WhatsApp OTP source must be a regular file');assert.equal(digest(fs.readFileSync(full)),sha,'exact WhatsApp OTP reviewed file: '+file);}};
const v438CabinetErrorFiles=Object.freeze({"assets/marketplace/business-cabinet.js":"ae50490174feddf2fca39e60e4b1ec632c2b97275ad65db0645ba9a82023faea","assets/account/provider-cabinet.js":"aa088a0663fabf109dc6c3e7fbb8bfb63c8301e8a6979adbac799d89c18a5f70","mobile/src/components/BusinessCabinet.tsx":"4b1e796938ae31ecccc45484c43f816413f758986fe97330cc03a40f74e9f2b1","mobile/src/components/ProfessionalCabinet.tsx":"8c07e83aa467fe42fe6ca09cc4b0fd5c4558523070892f1db69daec9f3c14905","mobile/src/lib/cabinet-errors.ts":"f6b55dae794c7c139f22c7eedd600a6b59d7edd41a7ef5501be819376c1717a5","tests/cabinet-error-localization.test.cjs":"28545f1325aef58c2206ea3882122eb48874adc54b36feb2b09ed42784e11188"});
const v439CabinetListingFiles=Object.freeze({"assets/account/provider-cabinet.js":"33a1191bd17dd4d5fa5e53b59058f4472b7b2b15cec37ec4f42040c0bc1bde7e","assets/marketplace/business-cabinet.js":"98ad75675a3a3e5ba853c6f1e40429020120674dafa29c35adc16d9aa983d9ab","assets/marketplace/listing-cards.css":"397d5159b518ff28a539f353e361400c10695ddd134b2e991ee92d152ac62cae","assets/marketplace/listing-cards.js":"79ce5fe93b73e4940dd0621bd5e0b7defa4b7122628faca019e33758eb1afe19","assets/marketplace/listing-experience.js":"981adc4e346eda5672491483d753d616c8fee8deaa72a17fc91434d918ebac32","assets/marketplace/service-company-v37.js":"62e19b5277b8a98e93e318627612c7692456e279de2a69a48f09c5b3e8a62ded","mobile/src/components/BusinessCabinet.tsx":"3d94ebda8d6c575c82ac8b1b2d06bff7d75f9469cc65b7c28157c99bf2f7f677","mobile/src/components/MarketplaceScreens.tsx":"e48fd162076665e3ba630bed7d48feef40c412c505381a43e882e9f33905318e","mobile/src/components/ProfessionalCabinet.tsx":"2a33c58fe3f8d5249d7337d3be5be6b02add837e2b6adfd237204ffd12910349","tests/listing-cards-v36.test.cjs":"748698e0bfa739dc95e6d5568c98b405a1e55581a7b76becc065fe2dfb9b8d4b","tests/listing-experience.browser.test.cjs":"e85ec2157d6f772aeca26f54a1b48d827f6a2a821d157911315578573d072b2d","tests/provider-cabinet.browser.test.cjs":"55d9275a5a8b544f4a2be956fc3d0d50c54ab8fbe58def0cc33c8d195ec5b8fc","tests/business-cabinet-resume.browser.test.cjs":"b2b8164678eec97461720f2a9e314d835d3bc0d240d997fdfaf21401c89528b4"});
const v440ProfessionalFiles=Object.freeze({"assets/account/personal-account.js":"cad6245c0f26e1d71b267ce588a908d2f05fee35c7124cad07fe5ea91b399d1c","assets/account/provider-cabinet.js":"853fd77a754af05addb192533914000131c8024b657d8fd6f66e5f73df6f7146","assets/marketplace/business-cabinet.js":"4ec0b6776acdc44ddf483243960d7fc4dd382af3ffef2ffb5c45df41cc5c202c","backend/a-usta56/src/routes/service-orders.ts":"06d3daef7bf04dd74ae2de9c9ba6a4af7bdbd291cbb0059d7eda609401b77690","backend/a-usta56/tests/service-orders.test.ts":"a0b3cb89346d4e396ea26cc83b69d489017d4c14e2f0b1d48c5189267497e32d","mobile/src/components/AccountScreens.tsx":"2a434198f3100e0218f6f836fc8698e02f52b25ceae4dfbbbf92543fd83f6897","mobile/src/components/BusinessCabinet.tsx":"86ed741ff4e246dd03dddf2c9dae6a62b6e1b8078ba8624149b0ae0bf6eecc27","mobile/src/components/ProfessionalCabinet.tsx":"4f429c7ca2eabba3f531d5fb67e63772ae4b2417633e5dc29f0dfbbbdb5a1995","mobile/src/components/ServiceScreens.tsx":"a482ee826522ef9f07550d98e61eb11d7d548661636f7d3cf0b30b1eddd6631e","mobile/src/lib/service-orders.ts":"c53f726db38fe68db45d5673151bc2eca89b6afc56267e15cc821c925a99260d","tests/listing-auth-gate.browser.test.cjs":"9781cb275f6fedde9b8675e72e35bc23693938a458b93810040b57b7489a768b","tests/listing-detail-v36.browser.test.cjs":"d0ee29f8d7515a4a635dc8b20f3d10740847587da9f5ac084bf18b08fde2b5e5","tests/personal-account.test.cjs":"6cd6a283c4e56e22bd73a8f7c8ee10072a6319549450a40239356417356115a5","tests/provider-cabinet.browser.test.cjs":"fd2674f838139e7b9379b742c1b449e29f44fac051790dae141c88c179434c6a","supabase/migrations/20261220143917_v440_provider_availability.sql":"b47a0cb2919ca86a9d036943247c7ca6f80300b8d3c332e1485ab3b1fc69ee56","tests/helpers/account-polish-baseline.cjs":"7573c9a8f0a8dcccc6cedb14dd07d65b103c6e53008440b716b7d860d68df16d","tests/vehicle-history.test.cjs":"6813551d44a753a2d7fb8be81ab4cdca47c13d5026bfc87cf3c8225d6b43e1ba"});
const v441BusinessDetailFiles=Object.freeze({"assets/marketplace/listing-detail-v36.js":"d38a4d38b3e456fa381505e72ce370f988fa0079e8ff84471dd0b9cddd74aeaf","mobile/src/components/MarketplaceScreens.tsx":"3099771ff24401e03f53a83650e45d3da888d3a59fd67c08c9b8d0cbe68a0ac4","tests/business-product-detail.test.cjs":"93b03efbf00532774dd50b4da0cf111418a7b32e0d769c0de246965b7cfee58f","mobile/tests/mobile-v433-final-acceptance.test.cjs":"487374f588baa5a1dbbc0e2cf9b0ce94706051cb7034aa998f98c40651c10f0a","mobile/tests/mobile-v434-audit-corrections.test.cjs":"e1511952312648b79f7fef39b1d20e04cc9de4edfd8d8780014469a1e0990caa","mobile/tests/mobile-v436-blockers.test.cjs":"57f22ee422174c9209da0f157c795ec1e614a3badbc5d91a97521410da164abc","mobile/tests/mobile-video-engagement-v43.test.cjs":"e834bc4e618db7b839a9194597e9cb4d22eb0132d00a089c2b0ff1ab342444d3"});
const v442ProfessionalOrderFiles=Object.freeze({"tests/vehicle-history.test.cjs":"8bf1f3ffbd669e8f705488a67e62aeae691974bd30084d00a4bacc8220225597","assets/account/personal-account.js":"25a78c534b9abac5900063e0bc5a2b7a9b7f53907ebf8da51ed1cac32ad9363e","assets/account/provider-cabinet.js":"536caf3e343f82aec78eee2ea0a6256c740ad663bdd4e4b018fbd0cc8469f3d6","mobile/src/components/AccountScreens.tsx":"b3fd7213c0101407e645256656f745db5fef991320ac569096f8e7881f32ac80","mobile/src/components/ProfessionalCabinet.tsx":"595efccf1e3cfe314ee9a75425e17761d6fa614720576344107d95efe13ac5ec","tests/db/v438-business-cabinets.test.cjs":"d8486d60ea27a1c770fd4eb62b8414a4c5cd05bbde77d3b6f66f64a0c699a987","tests/provider-cabinet.browser.test.cjs":"19fd74a1239d4e937005e7e1b37e0e7587d02cc91a2b118518290e47df5b22f3","supabase/migrations/20261220154009_v442_professional_registration_details.sql":"35d5387efb0974c923751d4917e47a5e1b2759c027b6bfe01815a0e494e45f7c","tests/helpers/account-polish-baseline.cjs":"921f2535ed97f46cdf253586c522e4d2c7956a6a8086cb3ce19d4ebcedd72d66","tests/account-polish.browser.test.cjs":"3192f3202027f8ce062f55802ad7f1b8310d69b12a1957396bb0e37b3aa8c984"});
const v443CabinetFiles=Object.freeze({"assets/account/provider-cabinet.js":"959e305644a8920602070d41bb3f9d58c9b431ceef530cfe753c5bf22328dc48","assets/marketplace/business-cabinet.js":"0a57dcf314cab3401a39eac4f1cfcc3d7b294c09c2c900dc7e79111be45548bd","mobile/src/components/BusinessCabinet.tsx":"0c8c4292f287419c347c3bff93dbb9ab80d0ac9f53ff9e430f5f33aece563087","mobile/src/components/ProfessionalCabinet.tsx":"40fbd0cb5a75ff12abb5fb238e91c4858d3b21524745f91dd4d3ab3337b1209a","mobile/src/lib/cabinet-errors.ts":"380b9b32fb5912810e133fcc9cb394841d6d18c114a700d69ecac79df171366f","tests/business-cabinet-resume.browser.test.cjs":"aa65329c5da80274375afb8267653c1aff7ddff3a0c63be1355f11d35e1ac757","tests/cabinet-error-localization.test.cjs":"20eeba133fe8203785765d72a90900f3326529375d26b5e35fab38d7d04acb81","tests/db/v438-business-cabinets.test.cjs":"8dab7fe7a48c96def2f2f5bb832cc80a1a4169b85210618ebe321830054b1e1a","tests/provider-cabinet.browser.test.cjs":"44127bf281f4ab84a6b92ec3fbddc92cab6d17528f7671cae3cd1bb2218f9838","supabase/migrations/20261220203000_v443_business_avatar_owner_policy.sql":"e2c9c59b6175594557b50f9b8bdea5767a6e83c3595ac080db215ecffc1d4356"});
const v444CabinetFiles=Object.freeze({"assets/account/account-page-v415.css":"dc9cb953088c8c0edfcb7dd0b524f29340cf4f016c5dec697fbac4dc060ad27c","assets/account/personal-account.js":"ca12af7ce8391091be6723dda631ab555d4ab51e4d9d503f191400305fab3976","assets/account/provider-cabinet.js":"aad5204cbf57fa387c2ebc17f0619e2433583963ad9b9800e594bca2fd0b0144","assets/marketplace/business-cabinet.js":"0061413abcc52121420fb5715524d9880f85c6615c9bace8e46eae26c34665ab","mobile/src/components/ProfessionalCabinet.tsx":"7982f4629cccf3046e777268cbd70bd259016e3838f554b803a606b4c0e2b4e6","tests/account-polish.browser.test.cjs":"ae3c5965edf7e7daa762d379d8e8ef7032d3046433eab43ffd45298c36c53e60","tests/business-cabinet-resume.browser.test.cjs":"e7126f1f2cb7cdf0685a99b686c648d602f5df19968478cc366b31488cee8fc4","tests/db/v438-business-cabinets.test.cjs":"c5589e8849be8498b15b7d43dddc414206ca3b2ebb13cdf37f9a600e53f4c9a4","tests/provider-cabinet.browser.test.cjs":"540aca3b001e2349972a850a577cec3aac1240562617c4ceef4274f148a931e7","supabase/migrations/20261221010000_v444_verified_provider_applications.sql":"de73b7afdb72c3aa076d87620ee7a45b4261bd96ad4ef3f30a250878ff2b9431","tests/helpers/account-polish-baseline.cjs":"d0cabbc66cbdd90e14a9754136c54e0259641f58b6f9182054f641a49f044d5e","tests/vehicle-history.test.cjs":"b3e4de4824ac1926326249829450599a68b6d5edf67837ea086997218978c20a"});
const v445CabinetFiles=Object.freeze({"assets/account/personal-account.js":"d8e1ef0a1e00868ccd7b725143e0c4d97048e620fdc67175ab738ed9b5c2801e","assets/account/provider-cabinet.js":"bcd2d4abd884381d00cb1dc0c902a287820cc83cdfca892d4d4e87149a9060a9","mobile/src/components/ProfessionalCabinet.tsx":"66f6f8c64ffdafedd8250e89f220c5f8c0af245ff6fb9aba4ea3d47e721a21d4","tests/provider-cabinet.browser.test.cjs":"0c6f27c454326c5f87dd4b676951dd0ad446276d375b270711bf18afdd76c902","tests/account-polish.browser.test.cjs":"bce7336fac677c28e755136da77e1d02c72504578b8ea1752ce64ec226d88942","tests/vehicle-history.test.cjs":"dbe0e67d6fea068a999a44d9393016fb9f27cb3ea712872565794af0863b12a9","tests/helpers/account-polish-baseline.cjs":"8fdab045c3f1ffa0d02286b7ceb5f83812007d2de2707c634a4c5b5b7c18c8e7"});
const v446RentalFiles=Object.freeze({"assets/account/personal-account.js":"04538b319c8defe3e3322c951dabf616b20eb5f545d65c46e6bb20a0499b077a","assets/marketplace/listing-detail-v36.js":"1e7b5559920ccfe0eda338ba022272c58ce2ff43c15cb99c644b65945f43bcce","mobile/src/components/AccountScreens.tsx":"773a07144792fe205ab7ad5cefdbaabe883f0d0eb9acd26cd85717518abe8001","mobile/src/components/MarketplaceScreens.tsx":"4eb48ff1745266fa8e98655427931c6a4dcf64597b8c28056ac1ccd67a9a0115","mobile/src/components/RentalReservations.tsx":"3cc96acdd286e20d986f625121794552542bae37ba579b1d47da21c822c03c65","tests/helpers/account-polish-baseline.cjs":"1a0209c4466d71c6a8863c5f8d3d3a195c5e1942340bcba1aa7ab58fb222b302","tests/vehicle-history.test.cjs":"2454a7fb9f80a12485413239be846944ec3dce091cee08633ea2ae53a09de90c","supabase/migrations/20261221120000_v446_rental_handover_integrity.sql":"2fce44d94025035a2f76975feb82bd0f716f39b812f1f960425dae2e1043e27f"});
const v447MarketplaceFiles=Object.freeze({"assets/homepage/header-ads.js":"c5727b447b6359fb3b5f6ed60216e93bf4fa1410986f734294951774eced2bb5","assets/homepage/header-search-polish.js":"5417a923fa66ae2f0633ce2c700a223cf78b4cae5c9a284c6f5b373e94dfbfed","assets/marketplace/business-cabinet.js":"fe561c2d9f678c77a2f706f49efe541b3c3953165e8cb3ec2355903b0febfe5a","assets/marketplace/category-filters.css":"44e81ea354f796b776cfd7e0e206ead750ad6680be70041a7b435f6dddb0adf1","assets/marketplace/category-filters.js":"f5bfb76d6f7582bcaf5757ce41cabb104cf403543de01085f6ca21effaf1dd77","assets/marketplace/listing-attributes.js":"a9d8726711bd2d41986f9eebf3094106158909a495783b290d3ba050c319c963","assets/marketplace/listing-cards.js":"7e61ed3ca087a63a9b208a0fd3aaf9c08e721dcdb034d97b60d597c4e3c2ab65","assets/marketplace/listing-detail-v36.js":"0e80fa75374f5434be4c0391b16d42d6ecf277b3489875d9328a88a98a0ff63a","assets/marketplace/seller-page.css":"4a065859f2530639d34620662c892c1030541f5c8da354475b4084dd6201241c","assets/marketplace/seller-page.js":"0512f04bb0b23cfec85fd662230a7c482b1073d0d629e96329f129b8707f1da9","mobile/src/components/BusinessCabinet.tsx":"4e338e1750054b2de15e1ac271f80012a77ee2e9fee4f73d0c3120975568c67e","mobile/src/components/MarketplaceScreens.tsx":"c63047d54d7264ff0562351f5a3417e97be9ee344137821f4bb6ea517a8763a4","mobile/src/lib/listing-form-options.ts":"45f99d466b194172eae3cc5357d303eb3f0bf8ff6753978e92adb417b6808d7c","mobile/src/lib/listing-public-answers.ts":"f5e77a61c5e84c81267358203c4e357ead42b54cddefbbdf2a7293cdaa830ee0","mobile/src/lib/marketplace.ts":"4305599570bf90c8e49da418e3f169bb75656f525130ed436c9582e74ef8654d","mobile/tests/mobile-marketplace.test.cjs":"78dc3f91e80332e61a9b5b61258f0048d4ab29c4ad3a184ce2cee9e3dc8a3cff","mobile/tests/mobile-video-engagement-v43.test.cjs":"39f247bc77fb1368790f6fa75232a6078f8c2bd52565b9b16c5b4695a4fdd1b4","supabase/migrations/20261221130000_v447_marketplace_directory.sql":"81fe053f1560ad65ac40f5c472c0d04147c94675a82fb3b511a00645f4d776b5","tests/account-polish.browser.test.cjs":"dc5b2201f118ac89e57ab3b569d95842bf03864a63b3789807c918a915dbc907","tests/db/v428-public-feed-least-privilege.test.cjs":"6d9df7fc75bf1e3d06ad398e50624f8bfc00fb90974d6bcf3d847974f0c0db45","tests/db/v4322-public-feed-cursor.test.cjs":"443201bd5e375d888ad585d4bb0b0002b9fcf8e353a1a27ba691646ca74a3082","tests/header-search-polish.browser.test.cjs":"9c23e72d5048b42039842aed73d3aeb7f6117c8b29187a8b852538bfe9ed5e7d","tests/listing-attributes.test.cjs":"544083f87aac006af734c606e7664e98c77307e1c6d45d1599ec7c61b154a153","tests/v39-service-category-discovery.browser.test.cjs":"273e46e57390689c743e37e27c17526376b77815339172ce87367a73d82cf6f7","tests/v419-category-panel.browser.test.cjs":"c3793ec3297495b4d8610362f42832d732d655299b37e51ea48f05500b098ccf","tests/homepage-v34.browser.test.cjs":"ebfc6b8715dbbe7c00566d7b87c8431d8493fcb5f80e3e45c2ce6d2efe06ed22","tests/mobile-marketplace-render.browser.test.cjs":"8ecd910ac8f847b13bc65aa7962453a3d28b3c866b0ff73a0003d0ae3233be7f","supabase/migrations/20261221140000_v447_salon_vitrine.sql":"63f52dee9539251d2173363b23fc2cff34a8dce8ef7aa5581c757a766ef4390c","tests/salon-directory.browser.test.cjs":"5b8422783438d36a07e2d03c6c0fb53da621c7857b83d4751239c7126917c65c","tests/business-cabinet-resume.browser.test.cjs":"c6925881ba1c75aff2bbb405a2bed85daf901fe4682d1cbef65b87c3d6b921da"});
const v448MarketplaceFiles=Object.freeze({"assets/homepage/header-search-polish.css":"b5d130cb682ddd0dc973a315fc047ab46e4b11b98d8f5d3047c0b0fc7243994c","assets/homepage/header-search-polish.js":"f9f9b85c4719fd89ad7996ae070ee592f23f9ad28bcc5a392b22a50aa1acd499","assets/marketplace/business-cabinet.js":"38ed7d199e37bee7ff2e81a307ebfd766a942f0008cce112bc5a014839b2bc1c","assets/marketplace/category-filters.css":"17ccd6391dd18c266b0ef865dc4d7b4948a68f8a147c4d1daeb6d97af8e29710","assets/marketplace/category-filters.js":"4a51e0fd720ecab0f8963438c70a70921e8cb1c3826234a5402a9efc4bc0ab42","assets/marketplace/listing-detail-v36.js":"6bdf7a91f5c7eafb395a1764befeb6078fb083f9c2d776e79364e110b34969ea","assets/marketplace/seller-page.css":"d67f33fa864fb24bc4bb97653b8a3a5261649897e86a2eb7da6c6bfdfacfbaad","assets/marketplace/seller-page.js":"213bdcf0b4728dd536055853a99302425458589b05d181db269a47d85733168a","mobile/src/components/BusinessCabinet.tsx":"cfa6299022268144ede20d468889a34a6877deebcd12f4f0b3558b19ab3bb411","mobile/src/components/MarketplaceScreens.tsx":"3c9f816de77a1ba8ff7900a066d5d03f59cf439ce9ce21f323c59fc9a96cb788","tests/db/v428-public-feed-least-privilege.test.cjs":"adbb2562f5a269071ac2a67902c177ab704b10c7b13ed4241e921ef890fbfc47","tests/header-search-polish.browser.test.cjs":"84e9ed80dc12e933585a08656da52cf821990a3147a48327ca8be21a71bf2115","tests/salon-directory.browser.test.cjs":"4c3e2ad556ade977210680b1587750d517be8d7696773ffea909818fc88678df","tests/v39-service-category-discovery.browser.test.cjs":"4e96d1214d65250902f882b3a9a54c0c615c82a667117412b288800d9074370d","tests/v419-category-panel.browser.test.cjs":"d2f043bf6e1c4cc13d85fba7d8d9c12ba1028c13ad9e73f9a647fff1aabff6ca","supabase/migrations/20261221150000_v448_business_vitrines.sql":"c11e24faa7910bca9ce18be4b7c39540337924d51c25bcc744b1deb6ab2afd29","tests/mobile-marketplace-render.browser.test.cjs":"b40d0fa4dbf239cabe65e1c934a9435faea3ad06d53bb0059f8054d1ae157782","backend/a-usta56/tests/listing-media.test.ts":"08fb67fb7ffddd0a708fe00240f0dc166bf9d436fb997dd2a16d93597694a796","tests/db/seller-eligibility.test.cjs":"6367512877a7202771f143a8f9f348eb403ee5e89ec8f7a2185b9c9506fbef86"});
const v449ListingFiles=Object.freeze({"assets/marketplace/listing-experience.css":"292b0e2e0551e6bb329adf490d0b6ae48e461d5aa28234045c3f6fbd54f850bc","assets/marketplace/listing-experience.js":"ffd978d5a5a5b890542dcff66e53a86df7b1678650176cc64bfb86021f22eded","assets/marketplace/listing-publish.js":"8af83f6a251093a7029004b9f35d06ce00e7122056072a5a060d5ee38563b900","assets/vehicle/selector.js":"37865353b45cba6afe5011cc45b38de3cf47dd549ca8ee91b35a9cb629d0c264","tests/listing-experience.browser.test.cjs":"ec40c51ec70f8a38c5f0d0974c8db8abe8560732205e8ba990bd41fd5c039a59","tests/listing-publish.test.cjs":"f1f5e3e77519e81390002d084a99d9735482c0197bfde50dbcbd5a1a179b7b75","tests/listing-validation.test.cjs":"d5bac040d99aa64c1d3887e1c8ac266df68c04501ed7f105bff32c938534b4b9","tests/db/seller-eligibility.test.cjs":"a31956a8462d54058d186935e3d183d6cf5b4429d3e873533aa6fc88c18fd238","mobile/src/components/MarketplaceScreens.tsx":"aaf3669759d980871fffa6ece59b9af8f3ddf013b520c8d134bb3686ca8a8e41","mobile/src/lib/listing-media-upload.ts":"5170173e836b09823077099808595a3905b01431c103f224e754f2af85880b8c","mobile/src/lib/listing-publish-error.ts":"7c1dbb171bb746917cceb1288604916cd48498300bb986d6d4b829a13e56840d","mobile/tests/listing-media-upload.test.cjs":"2875c935d8451295a596ff7de523a418af5b1e9254b4f0d4137ce7c3ea75c4cf","mobile/tests/mobile-marketplace.test.cjs":"aa708ce478bf57a1d5381ccc1f62242325f3079450fc6d54e055e588d6a7d849","tests/listing-preview.test.cjs":"0b160c5206fdb2f53e7be6d8e64b9a70ec7a1b6ecc6a452f194b3a90dffce686"});
const v450OriginalMarketplaceFiles=Object.freeze({"mobile/tests/mobile-foundation.test.cjs":"211e7efb406d84cb7e0d42d35a56806b16f1ca7604c4b8ca3269304a95a40f46","assets/account/personal-account.js":"0fd81293df846ce575b9e214887249e66c8b2cb321e278c1028316fa14ee366b","assets/marketplace/category-filters.css":"d7215a67451611d58191c6d12507068eff8a037f51ffb99dea2ab9d783572a6b","assets/marketplace/category-filters.js":"954f898afad784bc07a07babccc12be12ca92531c3261e5590593cb35a39aaae","assets/marketplace/listing-detail-v36.js":"09141a0b8c38963add9b9ce655ccd000619f620e99adf5c30420594e5d6ae0aa","index.html":"e943330a10fa4d60dba54d9178d77c6a33274fce7f402b9590b2e5ac57747724","mobile/src/components/MarketplaceScreens.tsx":"3df4e9b3c75773f5232733f9d0924387b605836ec77ebd7c64dc76f8812c978d","mobile/src/components/RentalReservations.tsx":"e85b5d4d119c5ee3068b2032d620692ca7be204959b86b730f2d286f9e2fb640","mobile/src/lib/marketplace.ts":"b5bfe96a1d4b9b777e03b8d619c659a53a761f850d8b95203c322a1769ac7ab1","tests/business-product-detail.test.cjs":"c3aea61bd12af33257d129c0df8be9538ccdedc43662fc23e77fcc237edd39b5","tests/header-search-polish.browser.test.cjs":"a270b890e49c76e614f5560eb062fc546a02983bab5f05a026b3eef20cabfe4d","tests/helpers/v4224-service-flow-baseline.cjs":"c27fd04eb343f62f4ac1d2a21b4cb5609af8ae766ba7088594a373420f621633","tests/protected-service-dispatch.test.cjs":"a58c1506d96fa005fb95b1797e18fa099f1a3ae246792980af3fc74dafa24616","tests/helpers/account-polish-baseline.cjs":"6c94e551a25de79e42fa9a9e537ae74ad104d95e02473e4ab93708e0eb8e7c9b","tests/v416-account-listing.test.cjs":"3b24775dbf131cfb730919d1058a42087eb685cea4a155a746ee99731de8abd6","tests/vehicle-history.test.cjs":"1a069db5b377cf6eb0f4562486caf7bdc056c63a761147fea5fd29cf64864a4a"});
const v451RentalPanelFiles=Object.freeze({"assets/marketplace/listing-cards.js":"9ff8bfe1e4ac74ac25a665cfe11ab3cc4ef89ce28a3f0b3363eccda90538ea4b","assets/marketplace/listing-detail-v36.js":"db2aff2a20f4ba77c7fa2fd9117f6714d14f9b0be4c1f3bc66101788d5121194","assets/marketplace/seller-page.js":"c854daef79fa6e454775b21b7c874ec20272435899c397b7826e6b3c20e6a10a","mobile/src/components/MarketplaceScreens.tsx":"5246c9a3ea9aeb709efeae60c6d65410e591c49e1e5da3d7b6a8e1774e99b04e","mobile/src/lib/marketplace.ts":"3689953cf34e5a327444ddb6305d885e5ade312857a4ea2247b466bad34cc647","mobile/tests/mobile-foundation.test.cjs":"cf09bb8dfcffa5e1918cc46c431c6fbab0733c1f7fc840d86969675c8a699ab0","mobile/tests/mobile-real-device-regressions.test.cjs":"87c61a42ee61af40389028b48b6b818c5ceaceb176a4b3a49d78635c209f5dbc","tests/business-product-detail.test.cjs":"83e388e28da64d01075073bdc21486804fec37855b9d93f73f81350f90a56eec","tests/listing-cards-v36.test.cjs":"5fcc7d3d3744351bedc217e14898b6ad34e940998778b84ea8dba46b89bf49fe","tests/rent-seller-page.test.cjs":"b577cdcb8edf4eedee7d407929d9aa0fb366b1fedd64b324b42a05d6e7b7546b","tests/salon-directory.browser.test.cjs":"3cb28558074133b991f80a0cb65388df5013998e42c12be3e0a1bb8d5ce02b37"});
const v452PaymentFiles=Object.freeze({"assets/runtime/environment.js":"1db9d4b801ddd72da4632e9006abe871000982aa942dd3ba5e6f4aedb581741a","assets/account/personal-account.js":"bdc88e061a3e4d181460984c2da3787157d5cadebb4dc8e978eedc9ffc1e03fa","assets/charging/charging.js":"527a278235bc4ecde78c1770fff90c945738edc7bda81578c0595b9a5e8ef232","index.html":"da372d2a4cd5b1a190b06d5baaffa465a2f7a42964f2671f6dd734a04634e470","mobile/src/components/AccountScreens.tsx":"480888fae5f8061ac6ee117ae9033d4fcec836eb4e1be7512e7e162d5a44dffe","mobile/src/components/MarketplaceScreens.tsx":"8eb58ed4b41f0b2f06e876177d3dcc0adbe95a3043729152629ba489efd21f48","mobile/src/components/ChargingScreen.tsx":"c76f4575096b85ec539aabcdf3a95eee6d6bf5b321edc9bae519804fda905b8e","mobile/src/lib/kapital-payments.ts":"f3fbce5790bc300b9aae2339e7442806cb7bf65a53b4078c1255c68be7a0aeed","backend/a-usta56/.env.example":"d18549a278fc9fd5b95e57243b423d8f6ba8a44942be50221e5c82e616149fdc","backend/a-usta56/package.json":"a28bf4578a7d2dbe531b23cd1f2dfbcba03595646c9ffac1b85fd28a8b7406e5","backend/a-usta56/src/config/server.ts":"96d3e8d10caed543cdf13ac3347fe61cd6a96fb234882416a32bc1315b386422","backend/a-usta56/src/payments/kapital-bank.ts":"861d143f5988cf7a5c97ee6a4937fe6f8e7345067e8f05b5a74dd3fc6eef0204","backend/a-usta56/src/routes/kapital-test-payments.ts":"ca112ff4cbab7fe6019e78c356cf5f44d7f72ceb458484b9f70089050c2617a6","backend/a-usta56/tests/kapital-bank.test.ts":"2830ea6cfc5e87dcb463aad4ac2244980d2cc0d9da2e680f2bab6e1227f265ba","supabase/migrations/20261227120000_v452_kapital_test_checkout.sql":"fef536edcf874d22e6ed224f319c30b020b57f37101e52a62e043c2352c5a073","tests/db/v452-kapital-test-checkout.test.cjs":"eaf61cf86f772b967e9e511c793adf91f71b320ff221dcec482ed67d5c0ea51b","tests/helpers/account-polish-baseline.cjs":"697d25b67a860634ac7051e6019f7c38dbae220b7f29ef3be18eb3fd9d86a9e3","tests/vehicle-history.test.cjs":"9b0e058d5300899aecfed1eb9f0fab726422c9d16f648b90145e9483c2ecca66","tests/listing-validation.test.cjs":"18cd20e7fb181150c67e11c400807df305e58212fe40bff72d02aa09d26b42e9","tests/listing-metadata-partial.test.cjs":"302e89ac6cc69fdd0fa6877d71474d15a81e70112b470dae66540d1997c95c2e","tests/db/seller-eligibility.test.cjs":"f76dd78447d2ede879d04d649344dfde8f32bed4e87b468e410f707b6317730f","tests/db/service-order-integrity.test.cjs":"f00096109eae16eeb13951c71dc8bf0d6cbcfed1b48f870ccf4f9a0e26bb2e22","tests/mobile-marketplace-render.browser.test.cjs":"c145d56c80f7fc021993f837d7c71768ce5ae45047373e63b549ecdffe8f1dd2"});
const v453PaymentFiles=Object.freeze({"assets/account/personal-account.js":"a1455af23eadac5ae6dfc8e23912047a2613926bcf8362ba9bab1f0bd0c7290b","assets/charging/charging.js":"44270260345503a60c9ad09617987937b95fa8951211dce2a158ff603c820872","assets/runtime/environment.js":"9b493aba29ed614b914bd9a42f87e0256afbb21c5c234d8d03af6462fe77cbdc","backend/a-usta56/src/routes/kapital-test-payments.ts":"eb59456616289ed87629b5c57b29e2bb69c02a769d3a968b84dafa1889e036b8","index.html":"abe603ad38153f4da2d60fd3205c50a75a71cc2b6b4bff6388444ee8be2ec1a6","mobile/src/components/AccountScreens.tsx":"062b65f3032953116763fcc3396286f2727a588d2700b1e0c4f1555fa3b37397","mobile/src/components/ChargingScreen.tsx":"9b102d736b225c4ec6b620237a96134c8a7b85c508d4777464ab8ac315db18a5","mobile/src/components/ServiceScreens.tsx":"f7749081897d6d34a71a1a97f24a8d11efcda9d3420f6e8837795133149891f4","mobile/src/lib/kapital-payments.ts":"93bc2d07ca1c5c87af4f57e86a469421ba8dde8e1abf0792fee37429f86c6a22","tests/helpers/account-polish-baseline.cjs":"f311a0aeded362268aecab928215efd2f45a9ed3b16cb7f9f157cca6e618620d","tests/v452-kapital-web-checkout.test.cjs":"9fcfbfad97d41ec144e369eb95d916291e77b3fde804a9bc2b1c82c9a8fad688","tests/vehicle-history.test.cjs":"c09157668091e5f206092f6da09c2626b14040c524d5e1e151dd6091ce2ee900","mobile/src/components/KapitalPaymentSubjects.tsx":"01dc0e96e3062b389c853ad14c47d78aaa74cc2fb7a22b74ddca298d2a040a02","supabase/migrations/20261227130000_v453_payment_coverage.sql":"fab76d564c39d5e633c8f3bdc72b111e020244fce370894dfc13f0dfbeedcaa4","tests/db/v453-payment-coverage.test.cjs":"2d1a8192bd468899627f6b447302220a3e8a804c14871c61d8d2f65208dd9941","tests/helpers/v4224-service-flow-baseline.cjs":"7cc94a176c9b5e6252c7fb438c19fb85e31115b63e5b2211cd0a697eed0e578f","backend/a-usta56/src/payments/kapital-bank.ts":"c6eaa46549d3acdcb0f6158c90b7c106b4091f1801d4149eb88218ee9559ad54","backend/a-usta56/tests/kapital-bank.test.ts":"3e36c013c814cbb10b61faf803f53b94a9aef677ca40ca851a8482c2e43e39b8"});
// V4.54: TEST-only card-token rejection diagnostics; retain every historical fingerprint.
const v454CardDiagnosticFiles=Object.freeze({"backend/a-usta56/src/payments/kapital-bank.ts":"1689c68b77986f54b101c8fc113e4bcdca7bb355e18c16900ecd9d62923b23d2","backend/a-usta56/src/routes/kapital-test-payments.ts":"cdbc5f4124fcc744fb7e37361822ee0a84f395a222d2cd607be2c272b6c5b7ef","backend/a-usta56/tests/kapital-bank.test.ts":"2617ab36d48c3bd7c08d6f9b70b1131ea059e5dc56370923da3fa8d999a7ac06"});
const v455ListingFixFiles=Object.freeze({"assets/account/account-page-v415.css": "58170bf1995c898e3fdf4cf6eba34f73b431428df8a14c9b114bfc2f5644a3ee", "assets/account/personal-account.js": "561f8129256b9ae56bf06f14a5662617bbef830b3556c868bd1c738f7503f250", "assets/homepage/v48-homepage.js": "346c80e4cfe42d3442682ba2ae73901de589b91e9da8edfb488f1b1c67abd805", "assets/marketplace/listing-attributes.js": "9ce0d2fafa6f0fd2ed8244a11208875dacce93a0e49311438b5ac8903df4b199", "assets/marketplace/listing-cards.js": "834b2d344ec89087fe2fe9fe24009426b78c0911469733ef980c2c6b101178d2", "assets/marketplace/listing-lifecycle.js": "4868e9f43a9ecfd68ef3bec1dd6c62fd3b351d80ffcaabc6dd7b84c4d2409022", "mobile/src/components/AccountScreens.tsx": "63c0c6296ec14bc50e332d269851a617d9c6a4692c1ca7986f4499c302ecac8c", "mobile/src/components/MarketplaceScreens.tsx": "de5c540db9448bf4694a00f49c542db3c61157638174200e8cc45e91953aee41", "mobile/src/lib/listing-public-answers.ts": "3af601eb0a92811326a1d187a92047e01ebdfb6769fab5995a5e818e6dc4764d", "mobile/src/lib/owned-listings.ts": "264ac478f91e753a963a3dfdd2e3dda2f8ab45a7992890bed58828f4eb7b3b68", "tests/listing-cards-v36.test.cjs": "8cfabe0268a0c2fde58895e4f5dc62f64372ae40dfc5caf549cb2b4562bb0a9d", "tests/listing-experience.browser.test.cjs": "829ae3a16270074a8db92b95c4797cef6aae8fdd85a2c5b02cd1fc607c1cc8c3", "index.html": "20dcc31294cc8d06e0750ca411b6b642f2d3b6992ae2e6962a8d5c4c77cf158b", "mobile/tests/mobile-owned-listings.test.cjs": "96ebc419262236162ed7418a66da6bac4aa444f89315df547a49b3bd54bf0ccc", "tests/listing-attributes.test.cjs": "b690c9497644cf3260eb27deab78184b810998ffbb7525d23dcf5d20f2464c5e", "tests/listing-lifecycle.test.cjs": "22d1cfd22fa76d639a31cb72acd40604e552515af025fafb4b75ebc842591b80", "tests/v48-homepage-contract.test.cjs": "0c8afb16dec685af7b880d67ba784cf0a7bfe8ee22de6e0c5d03e9fb72d43d12", "tests/helpers/seller-integration-baseline.cjs": "beaa0c504764d32fdcab01b44b82e88b51f7bad04491e7838980579a11b8cdb1", "tests/helpers/account-polish-baseline.cjs": "0491296628c700b57ef12d487b0414d463c53195033606d425c01c53ffd97334", "tests/category-detail-presentation.test.cjs": "8d4da78e39131f0ef242f3f8589caa8201ab78b2b054770532e5ff5e3f39996e", "tests/vehicle-history.test.cjs": "45c7747ddffe58cc14a28fe7908d45a347bc589788efaa4c000b73b037f4ddf7", "tests/vehicle-contact-name.test.cjs": "eeef3331f05eba0dc6a2a150e15834565bf86d391e3ca35075da61bedd9ce268", "tests/vehicle-staging-visibility.test.cjs": "d1b0901c80ed0cbe81b258f07eafc9c457d2d19ca83192bde39675d21cdfd514", "tests/marketplace-has-video.test.cjs": "77557a05fb09be79ac83affece6822923012e7932f0367b5e24a5845cfe55407", "tests/helpers/check-static.cjs": "53b9e14bc90f03abae97f8215ce080bda20ca2ca2c10f55b67a1919efdfa3549"});
const v456ListingFiles=Object.freeze({"assets/account/personal-account.js": "b75bf29b280ad85ec665940c84fa39d36036959ebbf0aa29f02fd2b0ee2cf4e6", "assets/homepage/v48-homepage.css": "8e0f155c5a5af5bb4a095dcc1a09adbb213f220742417d66246dd7ef12c19e9a", "assets/marketplace/listing-attributes.js": "b294e83c43b2f277ae0a3c0d1399a73660b7ae40d18c8aaa540f643b495f3396", "assets/marketplace/listing-cards.js": "a511b4fbe2911ff271ec1834c73a3b8f637394147f0151e57735de81887dcd65", "assets/marketplace/listing-detail-v36.css": "8c2be503081a9aed1b68491e66e3f3961e52ab92d13a35a0573f67300eee2b50", "assets/marketplace/listing-detail-v36.js": "d657f7b62f99e79c62062e67e2e051a147181d564f2c2ce4f0d886d24c2514d5", "assets/marketplace/listing-experience.js": "5ed0d5ea920aad6b030e4318091226ed27fa45fd21b79d8b1f0c761ff5d4758c", "assets/marketplace/listing-lifecycle.js": "4b72c1ec26670016c241ffaa8d0dbd7d7d48be458705c6ab6f9ecf4b32f5b467", "assets/vehicle/brand-catalog.js": "14e13df372cc804cb5fd1aab7cd5f55d291471c5a01ff63d9154ddc413b8decd", "mobile/src/components/MarketplaceScreens.tsx": "e59650d899db3b74bc95d7e26e6133536696e31effcc504fea2aaf346937fdf1", "mobile/src/components/VideoFeedScreen.tsx": "1885abe95fc02735b17bc5e33eaab6cd2cd23ef7846fa9666a1ce78a4a916766", "mobile/src/lib/listing-public-answers.ts": "09869d7262c53a4b3deab794a83f113e664a8ee067b06b30623bf3b23dd342c0", "mobile/src/lib/marketplace.ts": "92367ac0c2cf979d4cebda37e358be9082a3ea18b8f050c135f48c99722ebb10", "mobile/src/lib/owned-listings.ts": "a5577a52811bb721fc72d4a940a59684060bea41e535a04a5ad7c2d25326af0a", "mobile/tests/mobile-listing-public-answers.test.cjs": "bbd84a3577076b4207bf850e86ae4f6dcae5cb64504c93594f2ddf77ccd2971d", "mobile/tests/mobile-owned-listings.test.cjs": "38110e16db880e9c7c7e3b0ca992b421e2daf61b74d49d5b653cd47bd6a58e69", "tests/helpers/account-polish-baseline.cjs": "0e84d9d34e11a81b0861b5a2d257539451aca8f65c5f8261f361551a1807c280", "tests/listing-attributes.test.cjs": "83764ee6900197f461a377243ec89cf04fa23d9360fb29430d9e013b589ea40c", "tests/listing-cards-v36.test.cjs": "df1418511d2e2f9f556dafbc8a9af04f250f5ed7187cb1aa08a044775c160806", "tests/listing-experience.browser.test.cjs": "72547aea4ff18cafc1d8b410172c964aaf68fd2e97576461479d3cbebed157bb", "supabase/migrations/20261228180000_v456_account_avatar_brand_counts.sql": "b0e6685e2af341c6212d65183eec373185fed4c1e374e973471a2a51ea4e29cd"});
const v450MarketplaceFiles=Object.freeze({...v450OriginalMarketplaceFiles,...v451RentalPanelFiles,...v452PaymentFiles,...v453PaymentFiles,...v454CardDiagnosticFiles,...v455ListingFixFiles,...v456ListingFiles});
const v434VisualFiles=Object.freeze({...v434OriginalVisualFiles,...v4341Files,...v4342Files,...v434MainVisualFiles,...v434MergeFiles,...v434RegressionFiles,...v435Files,...v4351Files,...v4352Files,...v436TrackingFiles,...v437DocumentFiles,...v438BusinessFiles,...v438CabinetErrorFiles,...v439CabinetListingFiles,...v435PrivacyFiles,...whatsappOtpFiles,...v440ProfessionalFiles,...v441BusinessDetailFiles,...v442ProfessionalOrderFiles,...v443CabinetFiles,...v444CabinetFiles,...v445CabinetFiles,...v446RentalFiles,...v447MarketplaceFiles,...v448MarketplaceFiles,...v449ListingFiles,...v450MarketplaceFiles});
const assertV434VisualFile=(file,label='exact reviewed V4.34 visual file: ')=>{const full=path.join(root,file);assert(fs.lstatSync(full).isFile()&&!fs.lstatSync(full).isSymbolicLink(),label+file);assert.equal(digest(fs.readFileSync(full)),v434VisualFiles[file],label+file);};
/* V4.33 bounded WEB/MOBILE performance changes: historical fingerprints remain immutable. */
const v434CardImageFiles=Object.freeze({
 'assets/map/map.js':'6c5cab34f34c9e3f2bf17cdf96823406d8ea3510414b0072d7aacf2edc2105c1',
 'assets/austa-home/v434-nearby.webp':'1fd097bbd44a31c78fc4893327b73bd1fc9476ec02c37cf9283c873eeaf86f70',
 'assets/austa-home/v417-diagnostics.webp':'807c9a6ee7fadf925c08ea7d8f70e6f6531760d7e5f2c5c3e32166613829eb04',
 'tests/homepage-v494-visual.browser.test.cjs':'77580a6ac4878dc340b032e70d81f93a3278a082de75c2cca72fad08c4f48067'
});
const assertV434CardImageFile=file=>{const full=path.join(root,file);assert(fs.lstatSync(full).isFile()&&!fs.lstatSync(full).isSymbolicLink(),'exact reviewed V3.4 file (V4.34 card image): '+file);assert.equal(digest(fs.readFileSync(full)),v434CardImageFiles[file],'exact reviewed V3.4 file (V4.34 card image): '+file);};
const v433PerformanceFiles=Object.freeze({"assets/marketplace/listing-detail.js":"e001c4f1ac2ed737c8fbfacc522342d7ee7c23bdb6de8e16933d6dae0690bd97","assets/marketplace/listing-detail-v36.js":"dec3efee0193e20a832b8f8155943fc64e282d0b76abf3bbe76e3c8365350f38","assets/marketplace/listing-cards.js":"7ba15a760e24c4cb04ce28d24f0d02dcf20496aeae75449d3fe28b2eb6c0c449","mobile/src/components/MarketplaceScreens.tsx":"c3bf808b9817d86489bac1669ac040125589e7078803f620c1260d327880cdfd","mobile/src/lib/marketplace.ts":"f97cfe8dc5c12fc53567385446ca3d260a34e8a5d91d90ccefaccb84dc025e1b","mobile/tests/mobile-marketplace.test.cjs":"3a4f2dbf180060d7ca540638a92c1bafc48e69b9b23ce07e2d712dcab23f4ca4","mobile/tests/mobile-v4326-stability.test.cjs":"b61f0cece1bf4cc709828183b7fbf34620267b98b9e15393db5503e22b254c41","mobile/tests/mobile-vin-public-consent.test.cjs":"8ac7916801cb53ca3e6e366928f82f869f8ce203047e0c8a1160d9eacef006cf","mobile/tests/mobile-real-device-regressions.test.cjs":"81acda0dcf0a499d6231159d09fc2bb8f10046f5a571e63ada128340474be42a","mobile/tests/mobile-listing-card-badges.test.cjs":"6d8b73cacea1fdec08ddf9d9cba677f99297ac8cf2a42665d8b5e63ed7a91643","tests/listing-detail.test.cjs":"8b04f186586c63da48b00b529557bba012fb1de1b571de90224096b46595b239","tests/helpers/listing-initial-baseline.cjs":"1a41b88efd81e052aa00473867867caf52d7b753df41257f1786fb135335116b","tests/homepage-v34.browser.test.cjs":"bd8cc5dd69229c32fc33fa5da364e7faf011bb3d50bebe289fdf060e4e3fc3ab","tests/mobile-marketplace-render.browser.test.cjs":"1ee126800b7c67e6e2ad52d735b3d5e5adeb88d4d502537dae20fdf4659400c2","tests/db/v461-public-vin-consent.test.cjs":"0685bff0feba0f85d87b8921ac52801f14c0d4453f08f3b84d462e1a116df25e","backend/a-usta56/tests/listing-media.test.ts":"f1541429ad7fdf963932e930e0b1047c598ca9fb0beb29d3751825a1d45ae0d3","tests/db/seller-eligibility.test.cjs":"8442d6fb088cc6adaa08185b3d74fb2f1d395b62243baf794a358cc70ff6a6c8"});
const assertV433PerformanceFile=(file,label='exact reviewed V4.33 performance file: ')=>{if(Object.hasOwn(v434VisualFiles,file))return assertV434VisualFile(file,label);const full=path.join(root,file);assert(fs.lstatSync(full).isFile()&&!fs.lstatSync(full).isSymbolicLink(),label+file);assert.equal(digest(fs.readFileSync(full)),v433PerformanceFiles[file],label+file);};
const assertV432MobileFile=(file,label='exact reviewed V4.32 mobile startup file: ')=>{if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file))))))))return assertV434VisualFile(file,label);if(Object.hasOwn(v433PerformanceFiles,file))return assertV433PerformanceFile(file,label);const full=path.join(root,file);assert(fs.lstatSync(full).isFile()&&!fs.lstatSync(full).isSymbolicLink(),label+file);assert.equal(digest(fs.readFileSync(full)),v432MobileFiles[file],label+file);};
const assertV431ServiceRecoveryFile=file=>(Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))?assertV434VisualFile(file,'exact V4.38 business file: '):Object.hasOwn(v432MobileFiles,file)?assertV432MobileFile(file,'exact reviewed V4.31 service recovery file: '):Object.hasOwn(v433PerformanceFiles,file)?assertV433PerformanceFile(file):assert.equal(digest(fs.readFileSync(path.join(root,file))),v431ServiceRecoveryFiles[file],'exact reviewed V4.31 service recovery file: '+file);
const assertV430AuthFile=file=>Object.hasOwn(v434VisualFiles,file)?assertV434VisualFile(file,'exact reviewed vanity-domain auth file: '):Object.hasOwn(v431ServiceRecoveryFiles,file)?assertV431ServiceRecoveryFile(file):assert.equal(digest(fs.readFileSync(path.join(root,file))),v430AuthFiles[file],'exact reviewed vanity-domain auth file: '+file);
const v429Files=Object.freeze({"assets/marketplace/listing-attributes.js": "97b1eefc3acc35244006fb01c209bd1a8682c1007603343daf450aae8d7bf04a", "assets/marketplace/category-filters.js": "1bd7255b6214d1516ca6b4835d6043188d2e5806cdf4062ed62b812e4bc7df3a", "assets/marketplace/listing-detail-v36.js": "c16f16e5ebc9b3ec57345e497f364d2478a01e1116d7eea869dc6ecc421e0d18", "assets/marketplace/listing-cards.js": "5181023c92392e543c937f7f6fee6bf6899ba730525257ae664bd62f6e777fff", "tests/listing-attributes.test.cjs": "823f0a28f0f4a0b470fbfe300398841601c0463489801b9c13e300bec97353a5", "tests/listing-attributes.browser.test.cjs": "4094a3a9f8a073e99ca98cda9e515c9e0633b49aaec8b3abfc6eddda676a5250", "tests/listing-detail-v426.test.cjs": "34394803525e3c5ea083f06eaeb3fcfd2f56540afb09f9c04d903f0cc2659c31"});
const assertV429File=file=>Object.hasOwn(v433PerformanceFiles,file)?assertV433PerformanceFile(file):Object.hasOwn(v434VisualFiles,file)?assertV434VisualFile(file,'exact V4.29 reviewed listing presentation: '):assert.equal(digest(fs.readFileSync(path.join(root,file))),v429Files[file],"exact V4.29 reviewed listing presentation: "+file);
const v428ReleaseFiles=Object.freeze({"tests/provider-location-privacy.test.cjs":"239e5994ac0f35a89a666c4712c6718c130670324c830a075c61d25a8f859f11","tests/rent-seller-page.test.cjs":"0ab842bb4bcf97cd7a05515df3fe45a484e1955944d5ee7275f855b83a1328c6","tests/vehicle-staging-visibility.test.cjs":"59e5f69e68bcaec57face4ae2976978eb76ae04c133541855396d3f4fa062e47","index.html":"d2d50af8d05d9060a0c32ddb8827d5c26290ef713cb8b6eaeea4203f8316b46e","tests/service-experience.browser.test.cjs":"6b580d7addc94eb6e072500d32a1b9469cafab2a7e389a654cde51e945c9cc83","tests/homepage-v34.browser.test.cjs":"45b3359b949fc832cbc20a37bb381f923bc639b22db3a8baf9ec7a96e26ec6ad","assets/account/my-vehicles.js":"fcea6563c6b1c1a09dc84beeb20ac1c9cbec80087d9464dcbbf1349827b37da7","assets/account/web-auth.js":"d5146d2eb9be23b29bf96bde656e571d760ec746bc52cc9a0c2b215033badb78","assets/charging/charging.js":"f55761adc9c95ed877a5de9676fd2402a0e86207e2c1a7e62833ee50cc141fcb","backend/a-usta56/src/routes/service-orders.ts":"47a4b013bc81b7f9b6df17a47598c048e5818e151dfb31e874a5935f5db7d25f","mobile/src/components/AccountScreens.tsx":"a835712e0e324a998f68a3da25d494760a2176e18e6a71f954fef3de1dab4af3","mobile/src/components/ChargingScreen.tsx":"c14113e55060cea19d4d41f851a9c77b7db8144cfccb3a2ab6ed6a3cc67994df","mobile/src/components/MaintenanceRemindersScreen.tsx":"15371d74c0677da5bcf809263b6dd985cd8729fad621883188e1d558edb5dce6","mobile/src/components/MarketplaceScreens.tsx":"6d6d2276231be94430207007fc75b2cad11e69af4c4dcc074697a409198cda09","mobile/src/components/ServiceScreens.tsx":"f89c4afa885ec6637ac4ad137cd4e6c62779ab06909cb4854e24e98eead2fbc4","mobile/src/lib/gmail-auth.ts":"99fbe867f214a343b5ca86fc45b9d845972d6fd80e1dcb283395a1c4f12f05b4","supabase/migrations/20261213155803_v428_owner_release_policy.sql":"5a1f0c6b9cfa5283b660de5a001d1c7dbd299e83a09bbbaaba22241a28c77016","supabase/migrations/20261214000000_v428_vehicle_details_privacy.sql":"970b9073425e5f9a5e3c328f532f69cad402c3bb4a0c3ba93485d453cef47e6e","supabase/migrations/20261214010000_v428_public_feed_least_privilege.sql":"cb2becbb81ef18ad4280796ab5aa50886cb65933f607cbe820152cc1f1097b8e","supabase/migrations/20261214011000_v428_public_listing_read_compat.sql":"4a5268845f260e05d1293907de57d9f746c7cec4b8cab377c3f3523e2e88c33b","supabase/migrations/20261214012000_v428_raw_listing_owner_read_lock.sql":"49cb104fb0125f8c4118e8559e5bcc7ee9d9e4e2a5d675c5d75934208a974c7e","assets/marketplace/seller-page.js":"318073402c334b4ee47961c2c4a770ea2c8d6b9a5485208d92d22eaa98d747c0","mobile/App.tsx":"bbb95947636bfec9b0e62bf6540f6c99170793b2aaba2ddd6f2386e3c464c1fa","mobile/src/lib/marketTools.ts":"8f620e1f4b0f47db2aa576185aada0842732d3e753ddb862a1757a5544d7e272","mobile/src/components/MarketTools.tsx":"2602867d9790ba58ca16649fb4469ef4b52f0f160b7a785db612f037d4c41e0b","tests/db/v428-public-feed-least-privilege.test.cjs":"911ce7c0a5cce4b21a5c191f514d18249760897d5b218d480d1712f2cd504eb4"});
const assertV428ReleaseFile=file=>Object.hasOwn(v434VisualFiles,file)?assertV434VisualFile(file,'exact V4.28 reviewed release file (V4.34 visual polish): '):Object.hasOwn(v431ServiceRecoveryFiles,file)?assertV431ServiceRecoveryFile(file):Object.hasOwn(v430AuthFiles,file)?assertV430AuthFile(file):assert.equal(digest(fs.readFileSync(path.join(root,file))),v428ReleaseFiles[file],'exact V4.28 reviewed release file: '+file);
const v427HeaderFiles=Object.freeze({"assets/account/personal-account.js":"d7e9bee709f2a3e4aa2c3628a2c93cf51c379206442eb86a59a1d6ea6117c611","assets/account/account-page-v415.css":"4f7391f7e379dd5f4a451ed07b343d15f74a22c794c73405e23185345ab7f88c","assets/homepage/v48-homepage.css":"b6344f5507f11934529da2f45e42b3a0d6559abb0a2d937a7c4ceb678e98246a","tests/account-polish.browser.test.cjs":"9527b4a999e4955f01644c005810c26262bbf2c13864362b8f1eced726adbbee","tests/v416-account-listing.test.cjs":"4f4ded6f0210aa896eafcceae5f8695b25a45fc2fd23e84969e84a67f6905b4a","tests/v48-homepage-contract.test.cjs":"6000af3868770d540e8c01dae68714e749036457782b01170555dcc3d128bd2a"});
/* V4.27 refined A-USTA detail badges and exact visual regression; retain all historical pins. */
const v427PromotionIconFiles=Object.freeze({"assets/marketplace/listing-detail-v36.js":"04ff2caea9ef0ada2b5c8e7e46b93fb4a520beaf1856c1e46e7d31edf2f9cbb8","assets/marketplace/listing-detail-v36.css":"b991c9791311aba488dd7166e797fddddd2f5596621ae61495a7c87ca848cf67","tests/listing-detail-v36.browser.test.cjs":"d19b9818709736f3fc599fad08e50e84d31e9aa27c35501eec2e38727a05d019"});
const v4269StandalonePromotionFiles=Object.freeze({'assets/marketplace/listing-detail-v36.css':'cc49394f8a3a0cc36d04df6035ccce702e1732fff7e5368efc43051e4c5fd110','tests/listing-detail-v36.browser.test.cjs':'dcc28d4ed1bf3956149f0ac7ee6c95eed44e719fdf7b024962065dd5dd0fbd55'});
const v4268ContractFiles=Object.freeze({'assets/marketplace/listing-detail-v36.js':'d80987a478ef3c22663cdbbfdb3ee397ae4c096c8401a9dabd22a2d79b5ba2fc'});
exports.v4265ExactScopeExclusions=Object.freeze(Object.keys(v4265Files).map(p=>':(exclude)'+p));
exports.v4264ExactScopeExclusions=Object.freeze(Object.keys(v4264Files).map(p=>':(exclude)'+p));
exports.v4263ExactScopeExclusions=Object.freeze(Object.keys(v4263Files).map(p=>':(exclude)'+p));
exports.v426ExactScopeExclusions=Object.freeze([...new Set([...Object.keys(v426Files),...Object.keys(v4262Files)])].map(p=>':(exclude)'+p));
exports.v4262ExactScopeExclusions=Object.freeze(Object.keys(v4262Files).map(p=>':(exclude)'+p));
exports.v4254ExactScopeExclusions=Object.freeze(Object.keys(v4254Files).map(p=>':(exclude)'+p));
exports.v425ExactScopeExclusions=Object.freeze(Object.keys(v425Files).map(p=>':(exclude)'+p));
exports.v4251ExactScopeExclusions=Object.freeze(Object.keys(v4251Files).map(p=>':(exclude)'+p));
// The domain file is excluded from legacy runtime diffs only after exact validation.
Object.defineProperty(exports,'v4252ExactScopeExclusions',{enumerable:true,get(){
 const file=path.join(root,'CNAME');assert(fs.lstatSync(file).isFile()&&!fs.lstatSync(file).isSymbolicLink(),'CNAME must be a regular file');
 assert.equal(fs.readFileSync(file,'utf8'),'a-usta.az\n','exact approved GitHub Pages domain');
 const icon=path.join(root,'favicon.ico');assert(fs.lstatSync(icon).isFile()&&!fs.lstatSync(icon).isSymbolicLink(),'favicon must be a regular file');
 assert.equal(digest(fs.readFileSync(icon)),'54d95a836c85a38ae5f3f9214c7f5231438c2765828d9c6d7d9dafbb214e5c32','exact approved A-Usta favicon');
 for(const file of Object.keys(v430AuthFiles))assertV430AuthFile(file);
 for(const file of Object.keys(v431ServiceRecoveryFiles))assertV431ServiceRecoveryFile(file);
 // V4.33 updates the backend media source-contract test; exclude only its exact reviewed bytes.
 const listingMediaTest='backend/a-usta56/tests/listing-media.test.ts';
 assertV433PerformanceFile(listingMediaTest);
 for(const file of Object.keys(v436TrackingFiles))assertV434VisualFile(file,'exact V4.36 tracking file: ');
 for(const file of Object.keys(v437DocumentFiles))assertV434VisualFile(file,'exact V4.37 document file: ');
 for(const file of Object.keys(v438BusinessFiles))assertV434VisualFile(file,'exact V4.38 business cabinet file: ');
 for(const file of Object.keys(v438CabinetErrorFiles))assertV434VisualFile(file,'exact cabinet error localization file: ');
 exports.assertWhatsAppOtpFiles();
 for(const file of Object.keys(v442ProfessionalOrderFiles))assertV434VisualFile(file,'exact V4.42 professional order file: ');
 for(const file of Object.keys(v444CabinetFiles))assertV434VisualFile(file,'exact V4.44 verification correction file: ');
 for(const file of Object.keys(v445CabinetFiles))assertV434VisualFile(file,'exact V4.45 registration recovery file: ');
 for(const file of Object.keys(v443CabinetFiles))assertV434VisualFile(file,'exact V4.43 cabinet correction file: ');
 for(const file of Object.keys(v440ProfessionalFiles))assertV434VisualFile(file,'exact V4.40 professional registration file: ');
 for(const file of Object.keys(v441BusinessDetailFiles))assertV434VisualFile(file,'exact V4.41 business detail file: ');
 for(const file of Object.keys(v447MarketplaceFiles))assertV434VisualFile(file,'exact V4.47 marketplace file: ');
 for(const file of Object.keys(v448MarketplaceFiles))assertV434VisualFile(file,'exact V4.48 marketplace file: ');
 for(const file of Object.keys(v449ListingFiles))assertV434VisualFile(file,'exact reviewed V4.49 listing file: ');
 for(const file of Object.keys(v450MarketplaceFiles))assertV434VisualFile(file,'exact reviewed V4.50 marketplace file: ');
 for(const file of Object.keys(v446RentalFiles))assertV434VisualFile(file,'exact V4.46 rental handover file: ');
 return Object.freeze([...Object.keys(whatsappOtpFiles).filter(p=>p.startsWith('supabase/')||p.startsWith('assets/')),...Object.keys(v4252Files),...Object.keys(v429Files),...Object.keys(v430AuthFiles),...Object.keys(v431ServiceRecoveryFiles),...Object.keys(v436TrackingFiles).filter(p=>p.startsWith('assets/')||p.startsWith('supabase/')),...Object.keys(v437DocumentFiles).filter(p=>p.startsWith('assets/')||p.startsWith('supabase/')),...Object.keys(v438BusinessFiles).filter(p=>p.startsWith('assets/')||p.startsWith('supabase/')),...Object.keys(v439CabinetListingFiles).filter(p=>p.startsWith('assets/')),...Object.keys(v440ProfessionalFiles).filter(p=>p.startsWith('assets/')||p.startsWith('supabase/')||p.startsWith('backend/')),...Object.keys(v441BusinessDetailFiles).filter(p=>p.startsWith('assets/')),...Object.keys(v442ProfessionalOrderFiles).filter(p=>p.startsWith('assets/')||p.startsWith('supabase/')||p.startsWith('backend/')),...Object.keys(v443CabinetFiles),...Object.keys(v444CabinetFiles).filter(p=>p.startsWith('assets/')||p.startsWith('supabase/')),...Object.keys(v446RentalFiles).filter(p=>p.startsWith('supabase/')),...Object.keys(v447MarketplaceFiles).filter(p=>p.startsWith('assets/')||p.startsWith('supabase/')),...Object.keys(v448MarketplaceFiles).filter(p=>p.startsWith('assets/')||p.startsWith('supabase/')),...Object.keys(v449ListingFiles).filter(p=>p.startsWith('assets/')),...Object.keys(v450MarketplaceFiles).filter(p=>p.startsWith('assets/')),...Object.keys(v452PaymentFiles).filter(p=>p.startsWith('backend/')||p.startsWith('supabase/')),...Object.keys(v453PaymentFiles).filter(p=>p.startsWith('backend/')||p.startsWith('supabase/')),listingMediaTest,'CNAME','favicon.ico'].map(p=>':(exclude)'+p));
}});
exports.v4253ExactScopeExclusions=Object.freeze(Object.keys(v4253Files).map(p=>':(exclude)'+p));
exports.assertV4251Files=()=>{for(const [file,sha] of Object.entries(v4251Files)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v433PerformanceFiles,file)&&!Object.hasOwn(v432MobileFiles,file)&&!Object.hasOwn(v431ServiceRecoveryFiles,file)){assertV433PerformanceFile(file,'exact V4.25.1 reviewed file: ');continue;}if(Object.hasOwn(v431ServiceRecoveryFiles,file)){assertV431ServiceRecoveryFile(file);continue;}if(Object.hasOwn(v432MobileFiles,file)){assertV432MobileFile(file,'exact V4.25.1 reviewed file: ');continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v428ReleaseFiles,file)){assertV428ReleaseFile(file);continue;}if(Object.hasOwn(v4267Files,file)||Object.hasOwn(v4266Files,file)||Object.hasOwn(v4265Files,file)||Object.hasOwn(v4264Files,file)||((Object.hasOwn(v4252Files,file)||Object.hasOwn(v4254Files,file)||Object.hasOwn(v426Files,file)||Object.hasOwn(v4262Files,file))||Object.hasOwn(v4263Files,file)))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.25.1 reviewed file: '+file);}};
exports.assertV4252Files=()=>{for(const [file,sha] of Object.entries(v4252Files)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v434RegressionFiles,file)){assertV434VisualFile(file,'exact V4.25.2 reviewed file: ');continue;}if(Object.hasOwn(v433PerformanceFiles,file)&&!Object.hasOwn(v432MobileFiles,file)&&!Object.hasOwn(v431ServiceRecoveryFiles,file)){assertV433PerformanceFile(file,'exact V4.25.2 reviewed file: ');continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v428ReleaseFiles,file)){assertV428ReleaseFile(file);continue;}if(Object.hasOwn(v427HeaderFiles,file))continue;if(Object.hasOwn(v4267Files,file)||Object.hasOwn(v4266Files,file)||Object.hasOwn(v4265Files,file)||Object.hasOwn(v4264Files,file)||((typeof v4253Files!=='undefined'&&Object.hasOwn(v4253Files,file)||typeof v4254Files!=='undefined'&&Object.hasOwn(v4254Files,file)||typeof v426Files!=='undefined'&&Object.hasOwn(v426Files,file)||Object.hasOwn(v4262Files,file))||Object.hasOwn(v4263Files,file)))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.25.2 reviewed file: '+file);}};
exports.assertV4253Files=()=>{for(const [file,sha] of Object.entries(v4253Files)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v434CardImageFiles,file)){assertV434CardImageFile(file);continue;}if(Object.hasOwn(v434VisualFiles,file)){assertV434VisualFile(file,'exact V4.25.3 reviewed footer file: ');continue;}if(Object.hasOwn(v433PerformanceFiles,file)&&!Object.hasOwn(v432MobileFiles,file)&&!Object.hasOwn(v431ServiceRecoveryFiles,file)){assertV433PerformanceFile(file,'exact V4.25.3 reviewed file: ');continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v427HeaderFiles,file))continue;if(Object.hasOwn(v4267Files,file)||Object.hasOwn(v4266Files,file)||Object.hasOwn(v4265Files,file)||Object.hasOwn(v4264Files,file)||((Object.hasOwn(v4254Files,file)||Object.hasOwn(v4262Files,file))||Object.hasOwn(v4263Files,file)))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.25.3 reviewed footer file: '+file);}};
exports.assertV4254Files=()=>{for(const [file,sha] of Object.entries(v4254Files)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v434VisualFiles,file)){assertV434VisualFile(file,'exact V4.25.4 reviewed file: ');continue;}if(Object.hasOwn(v433PerformanceFiles,file)&&!Object.hasOwn(v432MobileFiles,file)&&!Object.hasOwn(v431ServiceRecoveryFiles,file)){assertV433PerformanceFile(file,'exact V4.25.4 reviewed file: ');continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v428ReleaseFiles,file)){assertV428ReleaseFile(file);continue;}if(Object.hasOwn(v427HeaderFiles,file))continue;if(Object.hasOwn(v4267Files,file)||Object.hasOwn(v4266Files,file)||Object.hasOwn(v4265Files,file)||Object.hasOwn(v4264Files,file)||((Object.hasOwn(v426Files,file)||Object.hasOwn(v4262Files,file))||Object.hasOwn(v4263Files,file)))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.25.4 reviewed file: '+file);}};
exports.normalizeV4251IndexDelta=source=>{
 const edits=[
  ["parts:[['part_name','Hissənin adı'],['part_category','Hissə kateqoriyası'],['oem','OEM / kod'],['compatibility','Uyğunluq'],['stock','Stok vəziyyəti']],","parts:[['part_name','Hissənin adı'],['oem','OEM / kod'],['compatibility','Uyğunluq'],['stock','Stok vəziyyəti']],"],
  ["accessories:[['accessory_name','Aksessuarın adı'],['accessory_type','Aksessuar növü'],['stock','Stok vəziyyəti']],","accessories:[['accessory_name','Aksessuarın adı'],['stock','Stok vəziyyəti']],"],
  ["water:[['water_type','Su nəqliyyatı növü'],['vessel_type','Qayıq / gəmi növü'],['length','Uzunluq'],['engine','Mühərrik']],","water:[['water_type','Su nəqliyyatı növü'],['engine','Mühərrik']],"],
  [`  const text=value=>{\n    if(typeof value==='boolean')return value?'Bəli':'Xeyr';\n    if(Array.isArray(value))return value.map(text).filter(Boolean).join(', ');\n    const scalar=vehicleText(value);\n    if(/^(?:\\{\\s*\\}|\\[\\s*\\])$/.test(scalar))return '';\n    const labels={sale:'Satış',rent:'İcarə',order:'Sifarişlə',new:'Yeni',used:'İşlənmiş',yes:'Bəli',no:'Xeyr',true:'Bəli',false:'Xeyr',available:'Mövcuddur',unavailable:'Mövcud deyil'};\n    return labels[scalar.toLocaleLowerCase('en-US')]||scalar;\n  };`,
   `  const text=value=>{\n    const scalar=vehicleText(value);\n    return /^(?:\\{\\s*\\}|\\[\\s*\\])$/.test(scalar) ? '' : scalar;\n  };`],
  [`.eq("has_video",true)\n        .gt("expires_at",new Date().toISOString())\n        .order(`,`.eq("has_video",true)\n        .order(`],
  [`        const listingMedia=(mediaRows||[]).filter(row=>String(row.listing_id)===String(listing.id));\n        const media=listingMedia[0];`,
   `        const media =\n          (mediaRows || []).find(\n            row=>\n              String(row.listing_id)===\n              String(listing.id)\n          );`],
  [`          video:signed.signedUrl,\n          mediaCreatedAt:(()=>{const latest=listingMedia.reduce((value,row)=>Math.max(value,Date.parse(row.created_at||'')||0),0);return latest?new Date(latest).toISOString():listing.created_at;})()`,
   `          video:signed.signedUrl`],
  [`      prepared.sort((a,b)=>(Date.parse(b.mediaCreatedAt)||0)-(Date.parse(a.mediaCreatedAt)||0)||String(a.listingId).localeCompare(String(b.listingId)));\n      prepared.splice(12);\n`,``],
  [`        card.dataset.v48Source="vehicle";\n        card.dataset.v48CreatedAt=item.mediaCreatedAt;\n`,``]
 ];
 for(const [from,to] of edits){const count=source.split(from).length-1;assert(count===0||count===1,'exact V4.25.1 reviewed index delta boundary');if(count)source=source.replace(from,to);}
 return source;
};
exports.assertV425Files=()=>{for(const [file,sha] of Object.entries(v425Files)){if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v4267Files,file)||Object.hasOwn(v4266Files,file)||Object.hasOwn(v4265Files,file)||Object.hasOwn(v4264Files,file)||((Object.hasOwn(v4254Files,file)||Object.hasOwn(v4262Files,file))||Object.hasOwn(v4263Files,file)))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.25 reviewed CSS: '+file);}};
exports.isReviewedFile=p=>{if(Object.hasOwn(v450MarketplaceFiles,p)||Object.hasOwn(v449ListingFiles,p)){assertV434VisualFile(p);return true;}if(Object.hasOwn(v434CardImageFiles,p)){assertV434CardImageFile(p);return true;}if(Object.hasOwn(v434VisualFiles,p)){assertV434VisualFile(p,Object.hasOwn(v427PromotionIconFiles,p)?'exact V4.26 reviewed detail asset (V4.34 visual polish): ':Object.hasOwn(v4254Files,p)?'exact V4.25.4 reviewed file: ':Object.hasOwn(v430AuthFiles,p)?'exact reviewed vanity-domain auth file: ':Object.hasOwn(v433PerformanceFiles,p)?'exact reviewed V4.33 performance file: ':Object.hasOwn(v4253Files,p)?'exact V4.25.3 reviewed footer file: ':Object.hasOwn(v429Files,p)?'exact V4.29 reviewed listing presentation: ':Object.hasOwn(v434RegressionFiles,p)&&Object.hasOwn(v4252Files,p)?'exact V4.25.2 reviewed file: ':Object.hasOwn(v428ReleaseFiles,p)?'exact V4.28 reviewed release file: ':undefined);return true;}if(Object.hasOwn(v431ServiceRecoveryFiles,p)){assertV431ServiceRecoveryFile(p);return true;}if(Object.hasOwn(v432MobileFiles,p)){assertV432MobileFile(p,Object.hasOwn(v4251Files,p)?'exact V4.25.1 reviewed file: ':undefined);return true;}if(Object.hasOwn(v433PerformanceFiles,p)){assertV433PerformanceFile(p);return true;}if(Object.hasOwn(v430AuthFiles,p)){assertV430AuthFile(p);return true;}if(Object.hasOwn(v429Files,p)){assertV429File(p);return true;}if(Object.hasOwn(v428ReleaseFiles,p)){assertV428ReleaseFile(p);return true;}if(Object.hasOwn(v427PromotionIconFiles,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v427PromotionIconFiles[p],'exact V4.26 reviewed detail asset (V4.27 refined promotion badge): '+p);return true;}if(Object.hasOwn(v427HeaderFiles,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v427HeaderFiles[p],'exact V4.26 reviewed detail asset (V4.27 shared header): '+p);return true;}if(Object.hasOwn(v4269StandalonePromotionFiles,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4269StandalonePromotionFiles[p],'exact V4.26 reviewed detail asset (V4.26.9 standalone promotion): '+p);return true;}if(Object.hasOwn(v4268ContractFiles,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4268ContractFiles[p],'exact V4.26 reviewed detail asset (V4.26.8 promotion contract): '+p);return true;}if(Object.hasOwn(v4268VinFiles,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4268VinFiles[p],'exact V4.26 reviewed detail asset (V4.26.8 VIN revision): '+p);return true;}if(Object.hasOwn(v4268ContactFiles,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4268ContactFiles[p],'exact V4.26 reviewed detail asset (V4.26.8 contact revision): '+p);return true;}if(Object.hasOwn(v4268PromotionFiles,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4268PromotionFiles[p],'exact V4.26 reviewed detail asset (V4.26.8 promotion revision): '+p);return true;}if(Object.hasOwn(v4268Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4268Files[p],'exact V4.26 reviewed detail asset (V4.26.8 action revision): '+p);return true;}if(Object.hasOwn(v4267Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4267Files[p],'exact V4.26 reviewed detail asset (V4.26.7 revision): '+p);return true;}if(Object.hasOwn(v4266Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4266Files[p],'exact V4.26 reviewed detail asset (V4.26.6 revision): '+p);return true;}if(Object.hasOwn(v4265Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4265Files[p],'exact V4.26 reviewed detail asset (V4.26.5 revision): '+p);return true;}if(Object.hasOwn(v4264Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4264Files[p],'exact V4.26 reviewed detail asset (V4.26.4 revision): '+p);return true;}if(Object.hasOwn(v4263Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4263Files[p],'exact V4.26 reviewed detail asset (V4.26.3 revision): '+p);return true;}if(Object.hasOwn(v4262Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4262Files[p],'exact V4.26 reviewed detail asset (V4.26.2 revision): '+p);return true;}if(Object.hasOwn(v426Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v426Files[p],'exact V4.26 reviewed detail asset: '+p);return true;}if(Object.hasOwn(v4254Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4254Files[p],'exact V4.25.4 reviewed file: '+p);return true;}if(Object.hasOwn(v4253Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4253Files[p],'exact V4.25.3 reviewed footer file: '+p);return true;}if(Object.hasOwn(v4252Files,p)&&!Object.hasOwn(v426Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4252Files[p],'exact V4.25.2 reviewed file: '+p);return true;}if(Object.hasOwn(v4251Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v4251Files[p],'exact V4.25.1 reviewed file: '+p);return true;}if(Object.hasOwn(files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),files[p],'exact reviewed V3.4 file: '+p);return true;}if(Object.hasOwn(v4246Files,p)){if(p==='mobile/src/components/MarketplaceScreens.tsx')return exports.isReviewedFile(p);assert.equal(digest(fs.readFileSync(path.join(root,p))),v4246Files[p],'exact V4.24.6 reviewed file: '+p);return true;}if(Object.hasOwn(v42410Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v42410Files[p],'exact V4.24.10 reviewed file: '+p);return true;}if(Object.hasOwn(v425Files,p)){assert.equal(digest(fs.readFileSync(path.join(root,p))),v425Files[p],'exact V4.25 reviewed CSS: '+p);return true;}return false;};
exports.assertV426Files=()=>{for(const [file,sha] of Object.entries(v426Files)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v433PerformanceFiles,file)){assertV433PerformanceFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v428ReleaseFiles,file)){assertV428ReleaseFile(file);continue;}if(Object.hasOwn(v427HeaderFiles,file))continue;if(Object.hasOwn(v4267Files,file)||Object.hasOwn(v4266Files,file)||Object.hasOwn(v4265Files,file)||Object.hasOwn(v4264Files,file)||((Object.hasOwn(v4262Files,file))||Object.hasOwn(v4263Files,file)))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset: '+file);}};
exports.assertV4262Files=()=>{for(const [file,sha] of Object.entries(v4262Files)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v427HeaderFiles,file))continue;if(Object.hasOwn(v4267Files,file)||Object.hasOwn(v4266Files,file)||Object.hasOwn(v4265Files,file)||Object.hasOwn(v4264Files,file)||(Object.hasOwn(v4263Files,file)))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset (V4.26.2 revision): '+file);}};
exports.assertV4264Files=()=>{for(const [file,sha] of Object.entries(v4264Files)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v427HeaderFiles,file))continue;if(Object.hasOwn(v4267Files,file)||Object.hasOwn(v4266Files,file)||Object.hasOwn(v4265Files,file))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset (V4.26.4 revision): '+file);}};
exports.assertV4263Files=()=>{for(const [file,sha] of Object.entries(v4263Files)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v427HeaderFiles,file))continue;if(Object.hasOwn(v4267Files,file)||Object.hasOwn(v4266Files,file)||Object.hasOwn(v4265Files,file)||Object.hasOwn(v4264Files,file))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset (V4.26.3 revision): '+file);}};
exports.assertV4267Files=()=>{for(const [file,sha] of Object.entries(v4267Files)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v427HeaderFiles,file))continue;if(Object.hasOwn(v4268PromotionFiles,file)||Object.hasOwn(v4268Files,file))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset (V4.26.7 revision): '+file);}for(const [file,sha] of Object.entries(v4268Files)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v4268PromotionFiles,file))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset (V4.26.8 action revision): '+file);}for(const [file,sha] of Object.entries(v4268PromotionFiles)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v4269StandalonePromotionFiles,file)||Object.hasOwn(v4268ContractFiles,file)||Object.hasOwn(v4268ContactFiles,file))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset (V4.26.8 promotion revision): '+file);}for(const [file,sha] of Object.entries(v4268ContactFiles)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v4268VinFiles,file))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset (V4.26.8 contact revision): '+file);}for(const [file,sha] of Object.entries(v4268VinFiles)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v4269StandalonePromotionFiles,file))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset (V4.26.8 VIN revision): '+file);}for(const [file,sha] of Object.entries(v4269StandalonePromotionFiles)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v427PromotionIconFiles,file))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset (V4.26.9 standalone promotion): '+file);}for(const [file,sha] of Object.entries(v4268ContractFiles)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v427PromotionIconFiles,file))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset (V4.26.8 promotion contract): '+file);}for(const [file,sha] of Object.entries(v427PromotionIconFiles))if(Object.hasOwn(v434VisualFiles,file))assertV434VisualFile(file,'exact V4.26 reviewed detail asset (V4.34 visual polish): ');else if(Object.hasOwn(v429Files,file))assertV429File(file);else assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset (V4.27 refined promotion badge): '+file);};
exports.assertV4266Files=()=>{for(const [file,sha] of Object.entries(v4266Files)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v427HeaderFiles,file))continue;if(Object.hasOwn(v4267Files,file))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset (V4.26.6 revision): '+file);}exports.assertV4267Files();};
exports.assertV4265Files=()=>{for(const [file,sha] of Object.entries(v4265Files)){if((Object.hasOwn(v438BusinessFiles,file)||Object.hasOwn(v439CabinetListingFiles,file)||Object.hasOwn(v440ProfessionalFiles,file)||Object.hasOwn(v441BusinessDetailFiles,file)||Object.hasOwn(v442ProfessionalOrderFiles,file)||Object.hasOwn(v443CabinetFiles,file)||Object.hasOwn(v444CabinetFiles,file)||(Object.hasOwn(v445CabinetFiles,file)||(Object.hasOwn(v446RentalFiles,file)||(Object.hasOwn(v447MarketplaceFiles,file)||(Object.hasOwn(v448MarketplaceFiles,file)||(Object.hasOwn(v449ListingFiles,file)||Object.hasOwn(v450MarketplaceFiles,file)))))))){assertV434VisualFile(file);continue;}if(Object.hasOwn(v429Files,file)){assertV429File(file);continue;}if(Object.hasOwn(v427HeaderFiles,file))continue;if(Object.hasOwn(v4267Files,file)||Object.hasOwn(v4266Files,file))continue;assert.equal(digest(fs.readFileSync(path.join(root,file))),sha,'exact V4.26 reviewed detail asset (V4.26.5 revision): '+file);}exports.assertV4266Files();};
exports.assertV432MobileFiles=()=>{for(const p of Object.keys(v432MobileFiles))exports.isReviewedFile(p);};
exports.assertV433PerformanceFiles=()=>{for(const p of Object.keys(v433PerformanceFiles))exports.isReviewedFile(p);};
exports.verify=()=>{exports.assertWhatsAppOtpFiles();for(const p of Object.keys(v434CardImageFiles))assertV434CardImageFile(p);for(const p of Object.keys(v434VisualFiles))exports.isReviewedFile(p);exports.assertV433PerformanceFiles();exports.assertV432MobileFiles();for(const p of Object.keys(v431ServiceRecoveryFiles))assertV431ServiceRecoveryFile(p);for(const p of Object.keys(v430AuthFiles))assertV430AuthFile(p);for(const p of Object.keys(v429Files))assertV429File(p);for(const p of Object.keys(v428ReleaseFiles))assertV428ReleaseFile(p);for(const p of Object.keys(v427HeaderFiles))exports.isReviewedFile(p);for(const p of Object.keys(files))exports.isReviewedFile(p);exports.assertV4246Files();exports.assertV42410Files();exports.assertV425Files();exports.assertV4251Files();exports.assertV4252Files();exports.assertV4253Files();exports.assertV4254Files();exports.assertV426Files();exports.assertV4262Files();exports.assertV4263Files();exports.assertV4264Files();exports.assertV4265Files();};

const campaignFrom=" // Existing category callers retain side-only placement; Home explicitly opts into TOP.\n if(options.placements!==undefined&&!Array.isArray(options.placements))throw new Error('Reklam yerl\u0259\u015fimi d\u00fczg\u00fcn deyil.');\n const placementSlots=options.placements===undefined?slots.filter(slot=>slot!=='marketplace_top'):[...new Set(options.placements)].filter(slot=>slots.includes(slot));\n for(const slot of placementSlots){",campaignTo=" // Category pages currently mount only side placements; keep TOP campaign support for future placement.\n for(const slot of slots.filter(slot=>slot!=='marketplace_top')){";
exports.normalizeCampaigns=text=>{if(!text.includes(campaignFrom))return text;assert.equal(text.split(campaignFrom).length,2,"exact reviewed placement opt-in");return text.replace(campaignFrom,()=>campaignTo);};
