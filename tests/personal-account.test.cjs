const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'assets/account/personal-account.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
function fixture(){
 const name={},email={},entry={},avatar={dataset:{},replaceChildren(){},append(){}};
 const elements={'[data-pa-name]':name,'[data-pa-email]':email,'[data-pa-avatar]':avatar};
 const document={getElementById:id=>id==='austaAccountModal'?({querySelector:s=>elements[s],querySelectorAll:()=>[entry]}):null,querySelector:()=>null,createElement:()=>({})};
 const window={AUSTA_MY_VEHICLES:{shell:()=>'<div data-my-vehicles></div>',mount(){}}},timers=[];const context={window,document,URL,setTimeout:fn=>timers.push(fn)};
 vm.runInNewContext(source,context);return {window,document,timers,name,email,entry,api:window.AUSTA_PERSONAL_ACCOUNT};
}
test('role normalization handles server roles and rejects unknown/prototype keys',()=>{
 const {api}=fixture();for(const [input,expected] of Object.entries({customer:'customer',provider:'provider',mechanic:'mechanic',shop:'mechanic',tow:'mechanic',cargo:'mechanic',store:'store',partner:'partner',admin:'admin',unknown:'customer',__proto__:'customer',constructor:'customer',toString:'customer'}))assert.equal(api.normalizeRole(input),expected);
 assert.equal(api.normalizeRole('__proto__'),'customer');assert.equal(api.normalizeRole(null),'customer');
});
test('Account dashboard keeps four primary tabs and all existing modules in the compact Other menu',()=>{
 const {api}=fixture();const expected=['orders','vehicles','reminders','documents','charging-reservations','rental-reservations','favorites','messages','ratings','registration','kyc','business','wallet','notifications','whatsapp-admin','security','app-settings'];
 assert.deepEqual([...api.items].map(([id])=>id),expected);
 assert.match(source,/const accountCategories=\[\['cars','Avtomobillər'\],[\s\S]*?\['sober_driver','Ayıq sürücü'\]\]/);assert.match(source,/accountCategoryNav\.append\(button\)/);assert.match(source,/window\.AUSTA_V151_MARKETPLACE\?\.openCategory\?\.\(key\)/);assert.match(source,/previousHelpLabel/);
 assert.match(source,/if\(window\.AUSTA_SELLER_MESSAGING\?\.mountInbox\)window\.AUSTA_SELLER_MESSAGING\.mountInbox\(host\)/);const messageHandler=source.split('function bindMessages(root){')[1].split('\nfunction notificationsPage')[0];assert.doesNotMatch(messageHandler,/openInboxDialog/);
 assert.doesNotMatch(api.dashboard(),/pa-dashboard-grid|example@mail|DEMO|BMW/);
 const navigation=api.sidebar();for(const label of ['Şəxsi kabinet','Elanlarım','Profilim','Kartlarım','Digər bölmələr','Usta çağır, evakuator, yükdaşıma və digər xidmətlər','Sığorta və sənədlər','Elektrik şarj rezervasiyaları','İcarə rezervasiyaları','Usta qeydiyyatı və kabineti','Biznes profili və satıcı təsdiqi'])assert(navigation.includes(label),label);
 assert.match(navigation,/data-page=\"home\"[^>]*aria-current=\"page\"/);assert.match(navigation,/data-page=\"cards\"/);assert.match(navigation,/data-page=\"cards\"><svg[\s\S]*?<span>Kartlarım<\/span>/);
 assert.match(source,/function cardsPage\(\)/);assert.match(source,/saved_payment_tokens'\)\.select\('id,provider,brand,last4,exp_month,exp_year,created_at'\)/);assert.doesNotMatch(source,/select\(['\"]\*['\"]\).*saved_payment_tokens/);
 assert.match(source,/from\('charging_reservations'\)\.select\('id,customer_id,station_id,starts_at,ends_at,status,customer_note,created_at'\)/);assert.match(source,/manage_charging_reservation/);assert.match(source,/window\.AUSTA_RENTAL_ACCOUNT=Object\.freeze\(\{page,bind\}\)/);assert.match(source,/austa_rental_create_booking/);assert.match(source,/austa_rental_get_or_create_inspection/);assert.match(source,/austa_rental_register_evidence/);assert.match(source,/austa_rental_signoff/);assert.match(source,/rental-evidence/);
});
test('V4.15 full-page Account route preserves history, and cards stay separate from wallet',()=>{
 assert.match(source,/const ACCOUNT_HASH='#account'/);assert.match(source,/if\(document\.querySelector\('dialog\[open\]'\)\)return/);assert.match(source,/addEventListener\('popstate'/);assert.match(source,/if\(location\.hash===ACCOUNT_HASH\)setTimeout\(\(\)=>open\(false\),180\)/);
 assert.match(source,/closest\?\.\('#austaV39Nav \[data-page="home"\]'\).*setTimeout\(enhanceDashboard,0\)/);
 assert.match(source,/data-page="cards"[^>]*>[\s\S]*?<span>Kartlarım<\/span>/);assert.match(source,/wallet:walletPage,cards:cardsPage/);
 assert.match(source,/austa_get_my_wallet_statement/);assert.match(source,/amount_delta_minor/);assert.match(source,/saved_payment_tokens'\)\.select\('id,provider,brand,last4,exp_month,exp_year,created_at'\)\.eq\('owner_id',auth\.data\.user\.id\)/);
 assert.doesNotMatch(source,/saved_payment_tokens[^\n]{0,180}(?:card_number|cvv|provider_token)/i);
});
test('V4.15 footer social/store links use approved destinations and brand mouse states stay still',()=>{
 const homepage=fs.readFileSync(path.join(root,'assets/homepage/homepage.js'),'utf8'),homeCss=fs.readFileSync(path.join(root,'assets/homepage/v48-homepage.css'),'utf8'),brandCss=fs.readFileSync(path.join(root,'assets/vehicle/brand-catalog.css'),'utf8');
 for(const name of ['instagram','facebook','tiktok','telegram'])assert.match(homepage,new RegExp(name+':'));
 assert.match(homepage,/item\.published===true&&item\.artworkApproved===true&&safe/);assert.match(homepage,/Tətbiq hələ mağazada yayımlanmayıb/);assert.match(homepage,/config\.website/);
 assert.match(homeCss,/\.v48-social-links a:hover[\s\S]*?color:#35383e!important/);assert.match(homeCss,/\.austa-v169d-brand:hover,#austaV169DBrandCatalog \.austa-v169d-brand:active\{background:transparent!important;color:#242424!important/);
 assert.match(brandCss,/\.austa-v169d-brand:hover,#austaV169DBrandCatalog \.austa-v169d-brand:active\{background:transparent!important;color:#242424!important/);assert.match(brandCss,/\.austa-v169d-brand:focus-visible\{outline:2px solid/);
 assert.match(homepage,/v34-phone/);assert.match(homepage,/website-qr\.png/);assert.match(homepage,/v494-company-contact/);
});
test('V4.15 screenshot workflow pins the account/footer artifact to the responsive test output',()=>{
 const workflow=fs.readFileSync(path.join(root,'.github/workflows/frontend-click-first-paint.yml'),'utf8');
 assert.equal(createHash('sha256').update(workflow).digest('hex'),'54f95c259e211f5aa15e6e8b4f25b477df107c7bcaf1870fede63478e02d1473');
 assert.match(workflow,/AUSTA_V415_SCREENSHOTS: \$\{\{ runner\.temp \}\}\/austa-v415-account-footer/);
 assert.match(workflow,/name: v416-account-listing-responsive[\s\S]*?path: \$\{\{ runner\.temp \}\}\/austa-v415-account-footer\/\*\.png/);
});
test('vehicle page delegates to the authenticated garage module',()=>{assert.match(fixture().api.vehicles(),/data-my-vehicles/);});
test('Account server writes are owner scoped and never write vehicle records here',()=>{
 assert.match(source,/from\('profiles'\)\.update\(\{full_name:value\}\)\.eq\('id',user\.id\)/);
 assert.match(source,/from\('listing_favorites'\)\.select\('listing_source,listing_id'\)\.eq\('user_id',auth\.data\.user\.id\)/);
 assert.match(source,/from\('vehicles'\)\.select\('id,make,model,year,mileage'\)\.eq\('user_id',auth\.data\.user\.id\)/);
 assert.doesNotMatch(source,/from\(['"]vehicles['"]\)\.(?:insert|update|upsert|delete)\(/);
 assert.doesNotMatch(source,/storage\.from\(['"](?:vehicle-service-evidence|seller-profile-avatars)['"]\)\.(?:upload|remove)\(/);
});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('auth header reads only its profile and falls back safely',async()=>{
 const f=fixture();let selected;
 f.window.AUSTA_SUPABASE={auth:{getUser:async()=>({data:{user:{id:'a',email:'a@test.invalid'}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from:table=>{assert.equal(table,'profiles');return {select:fields=>{selected=fields;return {eq:(key,id)=>{assert.equal(key,'id');assert.equal(id,'a');return {maybeSingle:async()=>({data:{full_name:'A user',avatar_url:'javascript:alert(1)'}})};}};}};},rpc:async()=>({data:0})};
 f.api.bindAuth();await tick();assert.equal(selected,'full_name,avatar_url,role,is_active');assert.equal(f.name.textContent,'A user');assert.equal(f.email.textContent,'a@test.invalid');assert.equal(f.entry.hidden,true);
});
test('slow profile response from account A cannot overwrite account B',async()=>{
 const f=fixture();let listener,resolveA,current={id:'a',email:'a@test.invalid'};
 f.window.AUSTA_SUPABASE={auth:{getUser:async()=>({data:{user:current}}),onAuthStateChange:fn=>(listener=fn,{data:{subscription:{unsubscribe(){}}}})},rpc:async()=>({data:0}),from:()=>({select:()=>({eq:(_key,id)=>({maybeSingle:()=>id==='a'?new Promise(resolve=>resolveA=resolve):Promise.resolve({data:{full_name:'B user'}})})})})};
 f.api.bindAuth();await tick();current={id:'b',email:'b@test.invalid'};listener('SIGNED_IN',{user:current});assert.equal(f.name.textContent,'İstifadəçi');f.timers.splice(0).forEach(fn=>fn());await tick();assert.equal(f.name.textContent,'B user');resolveA({data:{full_name:'A user'}});await tick();assert.equal(f.name.textContent,'B user');assert.equal(f.email.textContent,'b@test.invalid');
});
test('logout clears identity immediately before pending work completes',async()=>{
 const f=fixture();let listener;
 f.window.AUSTA_SUPABASE={auth:{getUser:async()=>({data:{user:null}}),onAuthStateChange:fn=>(listener=fn,{data:{subscription:{unsubscribe(){}}}})}};f.api.bindAuth();await tick();listener('SIGNED_OUT',null);assert.equal(f.email.textContent,'Daxil olmamısınız');assert.equal(f.entry.hidden,false);
});
test('all CSS selectors are scoped to Account or its generated account dialogs',()=>{
 const css=fs.readFileSync(path.join(root,'assets/account/personal-account.css'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
 for(const match of css.matchAll(/([^{}]+)\{/g)){const selector=match[1].trim();if(selector.startsWith('@media'))continue;for(const part of selector.split(','))assert.match(part.trim(),/^(?:#austaAccountModal\b|#austa-v39-auth-modal\[data-account-auth\]|\.pa-auth-dialog\b|\.pa-confirm-dialog\b)/);}
});
test('index outside approved V39 controller and new asset references is byte-identical to approved baseline',()=>{
 const normalize=source=>require('./helpers/vehicle-history-baseline.cjs').normalize(require('./helpers/homepage-baseline.cjs').normalizeV4251IndexDelta(require('./helpers/homepage-baseline.cjs').normalizeV4252IndexDelta(require('./helpers/v4224-service-flow-baseline.cjs').normalizeCurrentServiceUi(require('./helpers/homepage-baseline.cjs').normalizeV4252IndexDelta(source))))).replace(/<script id="austa-v39-account-js">[\s\S]*?<\/script>/,'ACCOUNT_CONTROLLER').replace('<script src="assets/account/personal-account.js"></script>\n','').replace('<link rel="stylesheet" href="assets/account/personal-account.css">\n','').trim();
 const baseline=normalize(require('node:child_process').execFileSync('git',['show','831ca693bf99819d148df44de6f1157986a4e610:index.html'],{cwd:root,encoding:'utf8',maxBuffer:1e7}));
 const body=require('./helpers/homepage-baseline.cjs').normalizeV4252HomeGrouping(normalize(html),baseline);
 assert.equal(createHash('sha256').update(body).digest('hex'),'b9341b9f18c9aba9064921eb274eb804adad08d81cea77c26faa69116ad1646c');
});
test('Seller Verification only changes Account mount target and exposes mount lifecycle',()=>{
 const seller=fs.readFileSync(path.join(root,'assets/marketplace/seller-verification.js'),'utf8');
 assert.match(seller,/querySelector\('#austaV39Main \[data-pa-business-host\]'\)/);
 const before=seller.replace("const main=document.querySelector('#austaV39Main [data-pa-business-host]');if(!main)return;","const main=document.getElementById('austaV39Main');if(!main)return;").replace('Object.freeze({open,close,refresh,mountAccount})','Object.freeze({open,close,refresh})');
 assert.equal(createHash('sha256').update(before).digest('hex'),'fd3334381befbfe068400969ebe16c3ad1fee4faa607b20e75f8205a8fe59109');
});
test('historical compatibility rejects unknown Account edits and preserves unrelated mutations',()=>{
 const normalize=require('./helpers/personal-account-baseline.cjs').normalize;
 assert.throws(()=>normalize(html.replace("modal.dataset.personalAccount='v33d2'","modal.dataset.personalAccount='changed'")),/exact (?:reviewed V33D3|V33D2)/);
 const changed=html.replace('Bütün avtomobil xidmətləri bir platformada','UNRELATED MUTATION');
 assert.match(normalize(changed),/UNRELATED MUTATION/);
 const seller=fs.readFileSync(path.join(root,'assets/marketplace/seller-verification.js'),'utf8');
 assert.throws(()=>require('./helpers/personal-account-baseline.cjs').assertSellerMount(seller.replace('MAX_FILE=10485760','MAX_FILE=999999')),/Seller module outside/);
});
test('mobile menu exposes labels, collapses after navigation and resets on rebuilt sidebar',()=>{
 let expanded=false,clicked,focused=0;
 function button(){return {dataset:{},attrs:{'aria-expanded':'false'},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v},focus(){focused++}}}
 let toggle=button();const nav={dataset:{},classList:{remove(){expanded=false},toggle(_key,value){expanded=value}},querySelector:()=>toggle,addEventListener:(_type,fn)=>clicked=fn};
 const window={matchMedia:()=>({matches:true})},document={getElementById:id=>id==='austaV39Nav'?nav:null,querySelector:()=>null};vm.runInNewContext(source,{window,document,URL,setTimeout(){}});
 const api=window.AUSTA_PERSONAL_ACCOUNT;api.bindAuth();toggle.onclick();assert.equal(expanded,true);assert.equal(toggle.attrs['aria-expanded'],'true');clicked({target:{closest:()=>({})}});assert.equal(expanded,false);assert.equal(focused,1);assert.equal(toggle.attrs['aria-expanded'],'false');
 toggle.onclick();toggle=button();api.bindAuth();assert.equal(expanded,false);assert.equal(toggle.attrs['aria-expanded'],'false');
});

test('signed-out auth entry begins hidden and the dashboard stays compact',()=>{
 const d=fixture().api.dashboard();assert.match(d,/data-pa-auth-entry hidden/);assert.match(d,/Hesabınıza daxil olun/);assert.match(d,/data-pa-auth-mode="register"/);assert.equal([...d.matchAll(/data-action="login"/g)].length,2);assert.doesNotMatch(d,/pa-dashboard-grid|dashboard-card/);
});
test('auth resolution and account-switch loading never flash signed-out entry',async()=>{
 const f=fixture();let resolve,listener;
 f.window.AUSTA_SUPABASE={auth:{getUser:()=>new Promise(r=>resolve=r),onAuthStateChange:fn=>(listener=fn,{data:{subscription:{unsubscribe(){}}}})}};
 f.api.bindAuth();assert.equal(f.entry.hidden,true);resolve({data:{user:null}});await tick();assert.equal(f.entry.hidden,false);listener('SIGNED_IN',{user:{id:'b'}});assert.equal(f.entry.hidden,true);
});
test('reviewed polish normalization rejects unknown controller, CSS and JS mutations',()=>{
 const helper=require('./helpers/account-polish-baseline.cjs');assert.throws(()=>helper.normalize(html.replace("authModal.dataset.mode=mode;","authModal.dataset.mode='other';")),/exact reviewed V33D3/);
 for(const name of ['personal-account.js','personal-account.css'])assert.throws(()=>helper.normalizeAsset(name,fs.readFileSync(path.join(root,'assets/account',name),'utf8')+'\n/* unknown */'),/exact V33D3/);
});
