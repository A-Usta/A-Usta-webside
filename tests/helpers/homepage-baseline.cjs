Warning: truncated output (original token count: 24678)
Total output lines: 712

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
exports.normalizeV461Runtime=html=>{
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
  ["const API_BASE =\n    "+api,'const API_BASE =\n    "https://a-usta-…18678 tokens truncated…3c7601462b67ec9fefae33af52a87f170033cb79a1b30cb8",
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
 ':(exclude).github/workflows/v417-homepage-visual.yml',
 ':(exclude)assets/austa-home/v417-companies.webp',
 ':(exclude)assets/austa-home/v417-diagnostics.webp',
 ':(exclude)assets/austa-home/v417-reservations.webp',
 ':(exclude)assets/austa-home/v417-stations.webp',
 ':(exclude)assets/homepage/app-store-v417.jpg',
 ':(exclude)assets/homepage/google-play-v417.jpg',
 ':(exclude)assets/homepage/premium-homepage.css',
 ':(exclude)assets/homepage/premium-homepage.js'
]);
files["supabase/migrations/20261118100000_v36_listing_detail_metrics.sql"]="ee2be4047eabcad19afb25cd10ce900b4c199673502c828f53d4987ddcf836c3";
exports.isReviewedFile=p=>{if(!Object.hasOwn(files,p))return false;assert.equal(digest(fs.readFileSync(path.join(root,p))),files[p],'exact reviewed V3.4 file: '+p);return true;};
exports.verify=()=>{for(const p of Object.keys(files))exports.isReviewedFile(p);};

const campaignFrom=" // Existing category callers retain side-only placement; Home explicitly opts into TOP.\n if(options.placements!==undefined&&!Array.isArray(options.placements))throw new Error('Reklam yerl\u0259\u015fimi d\u00fczg\u00fcn deyil.');\n const placementSlots=options.placements===undefined?slots.filter(slot=>slot!=='marketplace_top'):[...new Set(options.placements)].filter(slot=>slots.includes(slot));\n for(const slot of placementSlots){",campaignTo=" // Category pages currently mount only side placements; keep TOP campaign support for future placement.\n for(const slot of slots.filter(slot=>slot!=='marketplace_top')){";
exports.normalizeCampaigns=text=>{if(!text.includes(campaignFrom))return text;assert.equal(text.split(campaignFrom).length,2,"exact reviewed placement opt-in");return text.replace(campaignFrom,()=>campaignTo);};
