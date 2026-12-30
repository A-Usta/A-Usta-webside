'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

test('V4.8 footer exposes only truthful App Store/Google Play placeholders and no legacy notice',()=>{
 const config=read('assets/homepage/mobile-links.js');
 const home=read('assets/homepage/homepage.js');
 const contact=read('assets/homepage/company-contact.js');
 assert.match(config,/name:'App Store'/);assert.match(config,/name:'Google Play'/);assert.doesNotMatch(config,/AppGallery/);
 assert.match(config,/published:false,url:''/);assert.doesNotMatch(home,/Planlaşdırılır|hələ yayımlanmayıb/);
 assert.doesNotMatch(contact,/aktivləşdirmə gözləyir/);assert.match(contact,/links\.append\(wa,email\)/);assert.doesNotMatch(contact,/Gmail-də yaz/);assert.match(contact,/https:\/\/mail\.google\.com\/mail\/\?view=cm&fs=1&to='\+encodeURIComponent\(config.company.email\)/);assert.match(contact,/email.rel='noopener noreferrer'/);
});

test('V4.8 social destinations stay centralized and reject non-official profiles',()=>{
 const config=read('assets/homepage/mobile-links.js');const home=read('assets/homepage/homepage.js');
 assert.match(config,/instagram:'https:\/\/www\.instagram\.com\/austahelper\.111\//);assert.match(config,/tiktok:'https:\/\/www\.tiktok\.com\/@austahelper/);for(const key of ['facebook','telegram'])assert.match(config,new RegExp(key+":''"));
 assert.match(home,/hosts=\{instagram:\['instagram\.com','www\.instagram\.com'\],facebook:\['facebook\.com','www\.facebook\.com'\],tiktok:\['tiktok\.com','www\.tiktok\.com'\],telegram:\['t\.me','telegram\.me'\]\}/);assert.match(home,/for\(const name of \['instagram','facebook','tiktok','telegram'\]\)/);assert.match(home,/valid\?'a':'span'/);assert.match(home,/v48-social-icon/);assert.match(home,/<div class="v48-copy-heading"><h2 id="v34MobileTitle">Hər şey bir tətbiqdə/);
 assert.match(home,/url\.protocol==='https:'/);assert.match(home,/url\.pathname!=='\/'/);assert.match(home,/node\.target='_blank';node\.rel='noopener noreferrer'/);
});

test('V4.8 visual palette keeps white surfaces, red marketplace accents and the full-bleed legal bar',()=>{
 const css=read('assets/homepage/v48-homepage.css');
 assert.match(css,/--austa-v48-red:#ff0000/);assert.match(css,/--austa-v48-green:#176244/);assert.match(css,/#home\{--v35-width:1520px!important\}/);
 assert.match(css,/#austaV351TopAd\{margin-block:0!important/);assert.match(css,/#home #austaHomeSearch \.v34-search-actions button\[type=submit\].*background:var\(--austa-v48-green,#176244\)/);
 assert.match(css,/#home #serviceGrid \.service-card \.service-icon\{color:var\(--austa-v48-red\)!important;background:#fff1f1!important/);assert.match(css,/#home #austaV107ListingCategories \.austa-v107-category:hover \.austa-v107-category-icon/);assert.match(read('assets/homepage/service-experience.css'),/stroke='%23ff0000'/);assert.match(read('assets/account/personal-account.css'),/button\[data-page="admin-kyc"\].active\{background:#fff1f1!important;color:#FF0000!important\}/);
 assert.match(css,/html,body,#home,#austaSectorShowcases,#austaProfessionalFooter,#austaV169DBrandCatalog\{background:#fff!important/);assert.match(css,/#home #austaHomeSearch\{background-image:none!important/);assert.match(css,/#home \.v34-search-grid\{grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);assert.match(css,/#austaProfessionalFooter \.v34-footer-bottom::before[\s\S]*?background:#ff0000/);assert.match(css,/#austaProfessionalFooter \.v34-footer-bottom\{display:grid!important;grid-template-columns:minmax\(180px,1fr\) minmax\(0,2fr\) minmax\(180px,1fr\)/);assert.match(css,/#austaProfessionalFooter \.v34-footer-disclaimer\{text-align:center\}/);assert.match(css,/@media\(max-width:650px\)[\s\S]*?\.v34-footer-disclaimer\{grid-column:1\/-1/);assert.match(css,/@media\(max-width:420px\)/);assert.doesNotMatch(css,/body\s*\{[^}]*background\s*:\s*red/i);
 assert.match(css,/#austa-runtime-env\[data-runtime-environment="production"\]\{display:none!important\}/);assert.match(css,/#austa-charging-dialog\[hidden\],#austaHomeSearch \.v352-advanced\[hidden\]\{display:none!important\}/);
});

test('V4.9 keeps vehicle filters and exposes dealer order type only through the approved shared feed migration',()=>{
 const home=read('assets/homepage/homepage.js'),search=read('assets/homepage/header-search-polish.js');
 for(const name of ['vehicle_condition','region','price_min','price_max','body_type','credit_available','barter_available','year_min','year_max'])assert.match(home,new RegExp('name="'+name+'"'));
 assert.match(search,/const fields=\[\['district','Rayon'\]/);assert.match(read('assets/marketplace/category-filters.js'),/dealer:\{title:'Avtosalon elanları'[\s\S]*?choice\('order_type','Satış növü',\[\['sale','Satışdadır'\],\['order','Sifarişlə'\]\],'details->>order_type'\)/);
 assert.match(read('supabase/migrations/20261128140000_v4322_public_feed_cursor.sql'),/WHEN 'dealer' THEN CASE p_key WHEN 'dealer_name'/);
 const migration=read('supabase/migrations/20261202120000_v49_dealer_order_type_filter.sql');assert.match(migration,/WHEN 'order_type' THEN 'details\.order_type'/);assert.match(migration,/REVOKE ALL ON FUNCTION public\.austa_feed_filter_path\(text,text\) FROM PUBLIC/);assert.match(migration,/GRANT EXECUTE ON FUNCTION public\.austa_feed_filter_path\(text,text\) TO anon,authenticated/);assert.doesNotMatch(migration,/SECURITY DEFINER/i);
});

test('V4.8 WEB video actions call shared RLS-protected Supabase engagement RPCs',()=>{
 const web=read('assets/homepage/v48-homepage.js');const mobile=read('mobile/src/lib/marketplace.ts');
 for(const name of ['austa_get_video_engagement','austa_record_video_view','austa_toggle_video_like','austa_list_video_comments','austa_add_video_comment']){assert.match(web,new RegExp(name));assert.match(mobile,new RegExp(name));}
 assert.match(web,/p_source:card\.dataset\.v48Source\|\|'vehicle'/);assert.match(web,/auto_dealer_media/);assert.match(web,/auto-dealer-media/);assert.match(web,/austa_public_listing_feed/);assert.match(web,/eq\('source','auto_dealer'\)/);assert.match(web,/AUSTA_LISTING_DETAIL\.url\(card\.dataset\.listingId,'auto_dealer'\)/);assert.match(mobile,/source:'auto_dealer'/);assert.match(web,/rpc\('view',args\(card\)\)/);assert.match(web,/stopImmediatePropagation\(\)/);assert.match(web,/AUSTA_REAL_HOME_VIDEOS_V159\?\.register\(card/);assert.match(web,/while\(true\)/);
 assert.match(web,/v48CreatedAt/);assert.match(web,/function sortHomeCards\(/);assert.match(web,/rows\.sort\(/);assert.doesNotMatch(web,/count>=12|added<wanted|found\.size<12|slice\(0,wanted/);assert.match(mobile,/sortHomeVideos\(result\.flat\(\)\)/);assert.match(mobile,/media\.created_at/);
 assert.doesNotMatch(web,/localStorage\.setItem\(['"]austa-v164-(liked|video-comments)/);assert.doesNotMatch(web,/austa:v48:video-visitor|p_visitor_id:visitor/,'view identity stays server-derived');assert.match(web,/setInterval\(refreshVisible,8000\)/);assert.match(web,/visibilitychange/);assert.doesNotMatch(web,/auth\.getUser\(\).*?!auth\?\.user\)return/s,'anonymous playback reaches the shared view RPC; the database derives its rate-limited identity.');
});

test('V4.8 charging UI remains backed by shared TEST-ready data and never invents charging/payment success',()=>{
 const charging=read('assets/charging/charging.js');const css=read('assets/homepage/v48-homepage.css');
 assert.match(charging,/charging_public_stations/);assert.match(charging,/create_charging_reservation/);assert.match(charging,/Ödəniş provayderi qoşulmadığı üçün abunə aktivləşdirilməyib/);
 assert.match(css,/#serviceGrid \[data-austa-charging-open\] \.service-icon\{color:var\(--austa-v48-red\)/);
 const chargingCss=read('assets/charging/charging.css');assert.match(chargingCss,/ac-plan\[aria-pressed=\"true\"\]\{border:2px solid #176244;background:#eaf2ed\}/);assert.match(chargingCss,/ac-price\{color:#ff0000/);assert.match(chargingCss,/button\.ac-primary\{background:#ff0000;color:#fff;border-color:#ff0000/);assert.match(chargingCss,/\.ac-ok\{color:#176244/);assert.doesNotMatch(chargingCss,/ac-plan\[aria-pressed=\"true\"\]\{[^}]*#ff0000|ac-plan\[aria-pressed=\"true\"\]\{[^}]*#fff1f0/);
});

test('V4.9 dealer order filter validates choices and applies the shared public DTO field',()=>{
 const context={window:{AUSTA_VEHICLE_TECHNICAL:{fields:[]}}};vm.runInNewContext(read('assets/marketplace/category-filters.js'),context);
 const filters=context.window.AUSTA_CATEGORY_FILTERS.normalize('dealer',{order_type:'order'});assert.deepEqual(JSON.parse(JSON.stringify(filters)),{order_type:'order'});
 assert.throws(()=>context.window.AUSTA_CATEGORY_FILTERS.normalize('dealer',{order_type:'other'}),/düzgün seçim/);
 const calls=[],query={ilike:(...args)=>(calls.push(args),query),eq:(...args)=>(calls.push(args),query)};context.window.AUSTA_CATEGORY_FILTERS.applyQuery(query,'dealer',filters);
 assert.deepEqual(JSON.parse(JSON.stringify(calls)),[['details->>order_type','order']]);
 const polish=read('assets/homepage/header-search-polish.js');assert.match(polish,/quickGrid\.after\(actions,details\)/);
});

test('V4.25.5 videos share one non-scrollable row, one real viewer, public metadata and server engagement',()=>{const index=read('index.html');const web=read('assets/homepage/v48-homepage.js');assert.match(index,/flex-wrap: nowrap !important/);assert.match(web,/['"]overflow-x['"]:'clip'/);assert.match(web,/card\.inert=clipped/);assert.match(web,/new ResizeObserver\(fit\)/);assert.equal(index.split("g.style.setProperty('flex-wrap','wrap','important')").length,1,'no late script can re-wrap the one-row video feed');assert.equal(index.split("g.style.setProperty('flex-wrap','nowrap','important')").length-1,3,'all three legacy layout handlers retain a single row');assert.equal(index.split("g.style.setProperty('overflow-x','auto','important')").length-1,3,'three legacy layout writers are superseded by the scoped preview fitter');assert.match(index,/sellerProfileId:listing\.seller_profile_id/);assert.match(index,/function createViewerActions\(item\)/);assert.match(index,/data-v164-action="profile"/);assert.match(web,/rpc\('view',args\(card\)\)/);assert.match(index,/item\?\.type==='dealer'\?'auto_dealer':'vehicle'/s);assert.match(web,/window\.AUSTA_REAL_HOME_VIDEOS_V159\?\.register\(card/);assert.doesNotMatch(web,/count>=12|added<wanted|found\.size<12|slice\(0,wanted/);assert.match(web,/\!openButton\)return/);});

test('V4.25.4 Home marketplace feed starts from the default homepage without a category click',()=>{
 const index=read('index.html');
 assert.match(index,/function startHomeFeedWhenAvailable\(\)[\s\S]*?home\.style\.display=""[\s\S]*?loadNextHomeBatch\(\)/);
 assert.match(index,/const home = ensureHome\(\);[\s\S]*?home\.style\.display = "";[\s\S]*?startHomeFeedWhenAvailable\(\);/);
 assert.match(index,/if\(event\.persisted\)\{startHomeFeedWhenAvailable\(\);checkHomeScroll\(\);\}/);
 assert.match(index,/function openCategory\([\s\S]*?loadCategoryPage\(/);
});

test('V4.27 shared red category strip and matching green action buttons',()=>{
 const home=read('assets/homepage/v48-homepage.css'),account=read('assets/account/account-page-v415.css');
 assert.match(home,/body:not\(\.austa-account-page\) #austaMainHeader\[data-v351\],body:not\(\.austa-account-page\) #austaMainHeader\[data-v351\] \.v351-main-row\{background:#ff0000!important\}/);
 assert.match(account,/#austaHeaderAddListing\{[^}]*background:var\(--austa-v48-green,#176244\)!important[^}]*border-radius:6px!important/);
 assert.match(account,/\.v351-main-row\{background:#ff0000!important;color:#fff!important\}/);
 assert.match(account,/\.pa-v415-category-nav\{[^}]*flex-wrap:wrap;overflow:visible/);
});

test('V4.25.4 Home premium feed title is the sole premium heading',()=>{const source=read('assets/homepage/premium-homepage.js');assert.match(source,/h\.textContent='PREMİUM ELANLAR'/);assert.doesNotMatch(source,/h\.textContent='PREMİUM';/);});

test('V4.25.8 viewer routes Like and Comment directly from the active card and accepts server-confirmed replies',()=>{
 const index=read('index.html'),web=read('assets/homepage/v48-homepage.js'),css=read('assets/homepage/v48-homepage.css');
 assert.match(index,/else if\(action==='like'\|\|action==='comment'\)\{[\s\S]*?adapter\.handleAction\(card,button\)/);
 assert.match(web,/async function handleAction\(card,actionButton\)/);
 assert.match(web,/typeof data!=='boolean'\)throw new Error/);
 assert.match(web,/if\(!saved\?\.comment_id\)throw new Error/);
 assert.match(css,/@keyframes v48-comment-slide-up\{from\{transform:translateY\(100%\)\}to\{transform:translateY\(0\)\}\}/);
 assert.match(css,/\.v48-comments-backdrop \.v48-comment-list\{flex:1;min-height:0;overflow:auto/);
 assert.match(css,/\.v48-comments-backdrop header,\.v48-comments-backdrop form\{flex-shrink:0\}/);
 assert.match(web,/const scrollTop=list.scrollTop/);
 assert.match(web,/row\.is_mine\?'Siz':'İstifadəçi'/);
});

test('V4.55 compact video preview and new listing detail window',()=>{const web=read('assets/homepage/v48-homepage.js'),index=read('index.html');assert.match(web,/Math\.ceil\(\(width\+gap\)\/\(215\+gap\)\)/);assert.match(index,/function openRealListing\(id,source='vehicle'\)[\s\S]{0,220}window\.open\(url\.href,'_blank','noopener'\)/);assert.match(index,/location\.assign\(detailUrl\.href\)/);});

test('V4.61 legacy click routing never swallows the actual listing submission',()=>{
 const source=read('index.html'),code=source.match(/function plusClick\(e\)\{[^\n]+\}/)[0];
 let opened=0,prevented=0,stopped=0;
 const run=vm.runInNewContext(code+';plusClick',{N:s=>s.toLowerCase().replaceAll('ə','e').replaceAll('ş','s'),window:{AUSTA_V53:{openListing(){opened++;}}}});
 const event=inside=>({target:{closest:()=>({textContent:'Elan yerləşdir',closest:()=>inside?{}:null})},preventDefault(){prevented++;},stopImmediatePropagation(){stopped++;}});
 run(event(true));assert.deepEqual([opened,prevented,stopped],[0,0,0],'form save propagates to its actual submit handler');
 run(event(false));assert.deepEqual([opened,prevented,stopped],[1,1,1],'legacy entry still works');
 assert.match(source,/austaHeaderHelp"\)\?\.addEventListener\("click",function\(event\)\{[\s\S]*?window.open\(href,"_blank","noopener,noreferrer"\)/);
});
