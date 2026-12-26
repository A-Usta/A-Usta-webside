const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const account=fs.readFileSync(path.join(root,'assets/account/personal-account.js'),'utf8');
const accountCss=fs.readFileSync(path.join(root,'assets/account/account-page-v415.css'),'utf8');
const selector=fs.readFileSync(path.join(root,'assets/vehicle/selector.js'),'utf8');
const catalogContext={window:{}};
vm.createContext(catalogContext);
for(const file of ['assets/vehicle/catalog.js','assets/vehicle/assets.js'])
  vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),catalogContext);

test('V4.16 routes every new-listing entry to the canonical real listing form',()=>{
  const script=html.match(/<script id="austa-v39-account-js">([\s\S]*?)<\/script>/)?.[1]||'';
  const create=script.match(/function newListing\(\)\{([\s\S]*?)\n \}/)?.[1]||'';
  assert.match(create,/if\(window\.AUSTA_V153C\?\.open\)\{window\.AUSTA_V153C\.open\(\)/);
  assert.doesNotMatch(create,/localStorage|austa-user-listings|Date\.now\(\)/);
  assert.match(accountCss,/#austaV153COverlay\{[^}]*position:fixed!important;inset:0!important/s);
  assert.match(accountCss,/#austaV153CModal\{[^}]*width:100%!important;[^}]*height:100%!important/s);
  assert.match(accountCss,/#austaV153CModal \.austa-v153c-body\{[^}]*overflow-y:auto!important/s);
  assert.match(html,/id="austaV153CClose"[\s\S]{0,100}aria-label="Bağla"/);
  assert.match(html,/Object\.entries\(CATEGORIES\)/,'the existing category-driven controller remains the form source');
  assert.equal((html.match(/assets\/marketplace\/listing-fullscreen\.css\?v=20261205-1/g)||[]).length,2,'global CSS applies on Home and remains ordered after the page-tail controller styles');
});

test('V4.16 Account route keeps the full page and footer while hiding homepage content',()=>{
  assert.match(accountCss,/body\.austa-account-page #austaAccountModal~:not\(#austaProfessionalFooter\):not\(#austaMobilePromotion\)/);
  assert.match(accountCss,/body\.austa-account-page #austaAccountModal \.austa-v39-back\{display:none!important\}/);
  assert.match(account,/const ACCOUNT_HASH='#account'/);
  assert.match(account,/history\.pushState\(\{austaAccountRoute:true\}/);
  assert.match(account,/window\.addEventListener\('popstate'/);
  assert.match(account,/if\(location\.hash===ACCOUNT_HASH\)setTimeout\(\(\)=>open\(false\),180\)/);
  assert.match(account,/closeButton&&document\.body\.classList\.contains\('austa-account-page'\).*close\(\)/s);
  assert.match(accountCss,/\.pa-v415-summary \.pa-v415-card\{background:#d9efdd\}/);
  assert.match(accountCss,/\.pa-v415-category-nav button\{[^}]*background:#ff0000;color:#fff/s);
  assert.match(accountCss,/\.pa-v415-category-nav button:hover[^}]*background:#d90000;color:#fff;text-decoration:none/s);assert.match(accountCss,/\.v351-category-nav\{display:flex!important;overflow:visible!important\}/);
  assert.match(accountCss,/\.pa-primary-navigation button\[aria-current=page\][^}]*color:#303238!important;border-bottom:0!important;text-decoration:none!important/s);
  assert.match(accountCss,/\.pa-brand-logo\{filter:none/);
});

test('V4.16 card UI is visibly prepared but accepts and stores no card credentials',()=>{
  const cards=account.slice(account.indexOf('async function bindCards'),account.indexOf('function favoritesPage'));
  assert.match(cards,/name="Kart əlavə et"|Kart əlavə et/);
  assert.match(cards,/type="text" autocomplete="off" disabled/g);
  assert.match(cards,/type="submit" disabled/);
  assert.match(cards,/preventDefault\(\)/);
  assert.match(cards,/saved_payment_tokens'\)\.select\('id,provider,brand,last4,exp_month,exp_year,created_at'\)/);
  assert.doesNotMatch(cards,/select\(['"]\*['"]\)|card_number|cardNumber|provider_token|\.from\([^)]*\)\.(?:insert|upsert|update)\(/i);
  assert.doesNotMatch(account,/Kart əlavə etmə provayderi hazırda qoşulmayıb|Kart nömrəsi və CVV-ni A-USTA-ya daxil etməyin|Kart məlumatları təhlükəsiz API vasitəsilə əlçatan deyil/);
});

test('V4.16 Sifarişlərim uses real customer/provider order panels and links existing reservations',()=>{
  const orders=html.match(/function ordersPage\(role\)\s*\{([\s\S]*?)\n\}/)?.[1]||'';
  const bind=html.match(/if \(page === 'orders'\) \{([\s\S]*?)\n\}\n\n    \$\$\('\[data-role-switch\]'/)?.[1]||'';
  assert.match(orders,/id="austaV39RealOrdersHost"/);
  assert.match(orders,/data-page-open="charging-reservations"/);
  assert.match(orders,/data-page-open="rental-reservations"/);
  assert.match(bind,/austaRealProviderOrders/);
  assert.match(bind,/austaRealCustomerOrders/);
  assert.match(bind,/AUSTA_PROVIDER_SERVICE[\s\S]*?refresh/);
  assert.match(bind,/AUSTA_CUSTOMER_SERVICE[\s\S]*?refresh/);
  assert.doesNotMatch(orders,/Usta çağır forması|austaV153C|requestSubmit/);
});

test('V4.16 audits the complete selector catalog and resolves every mapped asset from app root',()=>{
  const {brands}=catalogContext.window.AUSTA_VEHICLE_CATALOG;
  const assets=catalogContext.window.AUSTA_VEHICLE_ASSETS.brands;
  assert.equal(brands.length,213);
  assert.equal(Object.keys(assets).length,148,'verified local original emblems');
  for(const brand of ["Arctic Cat","CFMOTO","Jonway","QJMotor","Royal Enfield","SYM","Ural","Victory","ZX Auto","ZIL"]) assert.ok(assets[brand],`exact catalog logo mapping: ${brand}`);
  const missing=brands.filter(name=>!assets[name]);
  assert.equal(missing.length,65,'unavailable original sources remain explicit; no emblem is fabricated');
  for(const[name,src]of Object.entries(assets)){
    assert.ok(brands.includes(name),`manifest brand belongs to actual catalog: ${name}`);
    assert.ok(fs.existsSync(path.join(root,src)),`manifest asset exists: ${name}`);
  }
  assert.match(selector,/const assetRoot=selectorScript\?new URL\('\.\.\/\.\.\/',selectorScript\):new URL\('\.\/',document\.baseURI\|\|location\.href\)/);
  assert.match(selector,/img\.src=new URL\(path,assetRoot\)\.href/);
  assert.match(accountCss,/\.austa-v169d-brand:hover,[\s\S]*?transition:none!important/);
});

test('V4.21 account uses verified KYC status and retains actual customer/provider panel nodes',()=>{
 assert.match(account,/from\('provider_profiles'\)\.select\('kyc_status,auto_check_status,updated_at,rejection_reason'\)\.eq\('user_id',actor.id\)/);
 assert.match(account,/AUSTA_RESTORE_ORDER_PANELS/);
 assert.match(html,/data-order-view="customer"/);
 assert.match(html,/data-order-view="provider"/);
 assert.match(html,/host\.replaceChildren\(panel\)/);
 assert.match(html,/AUSTA_PROVIDER_SERVICE:window\.AUSTA_CUSTOMER_SERVICE/);
});

test('Account page does not hide native top-layer dialogs behind its sibling visibility rule',()=>{
  const rule=accountCss.match(/body\.austa-account-page #austaAccountModal~[^{}]+\{display:none!important\}/)?.[0];
  assert.ok(rule);
  assert.match(rule,/:not\(dialog\)/);
  assert.match(rule,/:not\(#austaProfessionalFooter\):not\(#austaMobilePromotion\)/);
});

for(const [id,loader] of [['austa-real-customer-service-orders','loadOrders'],['austa-real-provider-service-flow','loadAssignments']]){
  test(loader+' read timeout aborts the request and permits a new read',async()=>{
    const script=html.match(new RegExp('<script id="'+id+'">([\\s\\S]*?)</script>'))[1];
    const code=script.slice(script.indexOf('  let orderReadGeneration = 0;'),script.indexOf('  async function '+loader+'()'));
    let timer,queued,signal;
    const c={AbortController,setTimeout:fn=>(timer=fn,1),clearTimeout:()=>{},apiRequest:(_path,options)=>{signal=options.signal;assert.equal(options.method,'GET');return new Promise(resolve=>queued=resolve);}};
    vm.createContext(c);vm.runInContext(code+';globalThis.readOrders=readOrders;',c);
    const first=c.readOrders('/read');const firstSignal=signal;
    const failed=assert.rejects(first,/Sifarişlər vaxtında yüklənmədi/);
    timer();await failed;assert.equal(firstSignal.aborted,true);
    const second=c.readOrders('/read');queued({orders:[]});assert.deepEqual(await second,{orders:[]});assert.equal(signal.aborted,false);
    assert.match(script,/if \(generation !== orderReadGeneration\) return;/);
  });
}

test('Account navigation cannot be captured by old service text routing',()=>{
  const source=html.match(/<script id="austa-v55-protected-service-forms">([\s\S]*?)<\/script>/)[1];
  const handler=source.match(/function protectedClick\(e\)\{[^\n]+\}/)[0];
  let routed=0,prevented=0;const c={route:()=>{routed++;return 'Usta çağır';},N:s=>s,openProtected:()=>{}};
  vm.createContext(c);vm.runInContext(handler+';globalThis.handle=protectedClick;',c);
  let container='#austaAccountModal';
  const b={closest:selector=>selector===container?b:null,matches:()=>false,textContent:'Sifarişlərim · Usta çağır, evakuator'};
  const click=()=>c.handle({target:{closest:()=>b},preventDefault:()=>prevented++,stopImmediatePropagation:()=>{}});
  click();
  assert.equal(routed,0);assert.equal(prevented,0);
  container='#austaV153COverlay';b.textContent='Usta çağır';click();
  assert.equal(routed,0);assert.equal(prevented,0);
  container=null;click();
  assert.equal(routed,1);assert.equal(prevented,1);
  container='#austaAccountModal';click();
  assert.equal(routed,2);assert.equal(prevented,2);
  const serviceGuard="if(el.closest('#austaAccountModal')&&(el.matches('[data-page=\"orders\"],[data-order-view]')||/sifarişlərim|sifarislerim/i.test(el.innerText||el.textContent||'')))return;";
  for(const id of ['austa-v26-final-fix','austa-v31-final-repair'])assert.equal(html.match(new RegExp('<script id="'+id+'">([\\s\\S]*?)</script>'))[1].split(serviceGuard).length,2,'exact account order-only route guard: '+id);
});
