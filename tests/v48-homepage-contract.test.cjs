'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

test('V4.8 footer exposes only truthful App Store/Google Play placeholders and no legacy notice',()=>{
 const config=read('assets/homepage/mobile-links.js');
 const home=read('assets/homepage/homepage.js');
 const contact=read('assets/homepage/company-contact.js');
 assert.match(config,/name:'App Store'/);assert.match(config,/name:'Google Play'/);assert.doesNotMatch(config,/AppGallery/);
 assert.match(config,/published:false,url:''/);assert.doesNotMatch(home,/Planlaşdırılır|hələ yayımlanmayıb/);
 assert.doesNotMatch(contact,/aktivləşdirmə gözləyir/);assert.match(contact,/links\.append\(wa,email\)/);
});

test('V4.8 social destinations stay centralized and reject non-official profiles',()=>{
 const config=read('assets/homepage/mobile-links.js');const home=read('assets/homepage/homepage.js');
 for(const key of ['instagram','facebook','tiktok','telegram'])assert.match(config,new RegExp(key+":''"));
 assert.match(home,/hosts=\{instagram:\['instagram\.com'\],facebook:\['facebook\.com'\],tiktok:\['tiktok\.com'\],telegram:\['t\.me','telegram\.me'\]\}/);assert.match(home,/for\(const name of \['instagram','facebook','tiktok','telegram'\]\)/);assert.match(home,/valid\?'a':'span'/);assert.match(home,/v48-social-icon/);assert.match(home,/<div class="v48-copy-heading"><h2 id="v34MobileTitle">Hər şey bir tətbiqdə!/);
 assert.match(home,/url\.protocol==='https:'/);assert.match(home,/url\.pathname!=='\/'/);
});

test('V4.8 visual palette and premium width are Home-scoped',()=>{
 const css=read('assets/homepage/v48-homepage.css');
 assert.match(css,/--austa-v48-red:#ff0000/);assert.match(css,/--austa-v48-green:#176244/);assert.match(css,/#home\{--v35-width:1520px!important\}/);
 assert.match(css,/#austaV351TopAd\{margin-block:0!important/);assert.match(css,/#home \.v34-search button\[type=submit\].*background:var\(--austa-v48-red\)/);
 assert.match(css,/#home #serviceGrid \.service-card \.service-icon\{color:var\(--austa-v48-red\)!important;background:#fff1f1!important/);assert.match(css,/#home #austaV107ListingCategories \.austa-v107-category:hover \.austa-v107-category-icon/);assert.match(read('assets/homepage/service-experience.css'),/stroke='%23ff0000'/);assert.match(read('assets/account/personal-account.css'),/button\[data-page="admin-kyc"\].active\{background:#fff1f1!important;color:#FF0000!important\}/);
 assert.match(css,/background-color:#f2f5f3!important;background-image:linear-gradient/);assert.match(css,/@media\(max-width:420px\)/);assert.doesNotMatch(css,/body\s*\{[^}]*background\s*:\s*red/i);
});

test('V4.8 WEB video actions call shared RLS-protected Supabase engagement RPCs',()=>{
 const web=read('assets/homepage/v48-homepage.js');const mobile=read('mobile/src/lib/marketplace.ts');
 for(const name of ['austa_get_video_engagement','austa_record_video_view','austa_toggle_video_like','austa_list_video_comments','austa_add_video_comment']){assert.match(web,new RegExp(name));assert.match(mobile,new RegExp(name));}
 assert.match(web,/p_source:card\.dataset\.v48Source\|\|'vehicle'/);assert.match(web,/auto_dealer_media/);assert.match(web,/auto-dealer-media/);assert.match(web,/austa_public_listing_feed/);assert.match(web,/eq\('source','auto_dealer'\)/);assert.match(web,/AUSTA_LISTING_DETAIL\.open\(card\.dataset\.listingId,'dealer'\)/);assert.match(mobile,/source:'auto_dealer'/);assert.match(web,/p_visitor_id:visitor/);assert.match(web,/stopImmediatePropagation\(\)/);
 assert.doesNotMatch(web,/localStorage\.setItem\(['"]austa-v164-(liked|video-comments)/);assert.match(web,/setInterval\(refreshVisible,60000\)/);assert.match(web,/visibilitychange/);assert.match(web,/client\.auth\.getUser\(\).*?!auth\?\.user\)return/s,'Guest playback avoids the authenticated-only view RPC.');
});

test('V4.8 charging UI remains backed by shared TEST-ready data and never invents charging/payment success',()=>{
 const charging=read('assets/charging/charging.js');const css=read('assets/homepage/v48-homepage.css');
 assert.match(charging,/charging_public_stations/);assert.match(charging,/create_charging_reservation/);assert.match(charging,/Ödəniş provayderi qoşulmadığı üçün abunə aktivləşdirilməyib/);
 assert.match(css,/#serviceGrid \[data-austa-charging-open\] \.service-icon\{color:var\(--austa-v48-red\)/);
 const chargingCss=read('assets/charging/charging.css');assert.match(chargingCss,/ac-plan\[aria-pressed=\"true\"\]\{border:2px solid #ff0000;background:#fff1f0\}/);assert.match(chargingCss,/ac-price\{color:#ff0000/);assert.match(chargingCss,/button\.ac-primary\{background:#ff0000;color:#fff;border-color:#ff0000/);assert.match(chargingCss,/\.ac-ok\{color:#176244/);assert.doesNotMatch(chargingCss,/aria-pressed=\"true\"\]\{[^}]*#176244|ac-price\{color:#176244|button\.ac-primary\{[^}]*#d92d20/);
});
