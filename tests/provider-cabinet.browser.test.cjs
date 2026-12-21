const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
test('professional cabinet: explicit service type, secure upload, pending and approved states, rejection and logout',async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.route('https://provider.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width"><nav id="austaV39Nav"><button data-page="orders">Orders</button></nav><main id="host"></main>'}));
  await page.goto('https://provider.test');
  await page.evaluate(()=>{
   const id='11111111-1111-4111-8111-111111111111';let user={id},row=null,application=null,service=null,gpsFails=false,statusFails=false,profile={id,role:'customer',is_active:true,full_name:'Synthetic applicant',phone:'+994500000001',region:'Bakı'},calls=[],stored=[],listeners=new Set();
   window.fixture={calls,stored,setGpsFailure(value){gpsFails=value;},setStatusFailure(value){statusFails=value;},setRole(role,active=true){profile.role=role;profile.is_active=active;},approve(){profile.role=application.requested_role;row={requested_role:profile.role,kyc_status:'approved',id_document_path:'synthetic'};application.status='approved';},reject(){application.status='rejected';application.reason='Şəkli yeniləyin';},logout(){user=null;listeners.forEach(fn=>fn('SIGNED_OUT',null));}};
   Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:success=>success({coords:{latitude:40,longitude:49}})}});window.AUSTA_V39_SYNC_ROLE=r=>calls.push(['role',r]);window.AUSTA_PROVIDER_SERVICE={syncLocation:async()=>{calls.push(['GPS']);if(gpsFails)throw Error('Synthetic private technical failure');return true;}};
   document.querySelector('[data-page=orders]').onclick=()=>calls.push(['orders']);
   window.AUSTA_SUPABASE={auth:{getUser:async()=>({data:{user}}),onAuthStateChange:fn=>{listeners.add(fn);return {data:{subscription:{unsubscribe:()=>listeners.delete(fn)}}};}},from(table){const q={select(){return q;},eq(k,v){if(k==='service_type'){if(v!=='tow')throw Error('Wrong service type');}else if(v!==id)throw Error('Owner mismatch');return q;},maybeSingle:async()=>({data:table==='profiles'?profile:table==='provider_services'?service:row}),upsert:async(v)=>{if(table!=='provider_services'||v.provider_id!==id||v.service_type!=='tow'||v.is_active!==true)throw Error('Wrong activation');service={is_active:true};calls.push(['service',v.service_type]);return {data:service};},update(v){if(table!=='provider_services'||v.is_active!==false)throw Error('Wrong deactivation');service={is_active:false};return q;}};return q;},storage:{from(bucket){assertBucket(bucket);return {upload:async(p,file,opts)=>{stored.push({path:p,mime:opts.contentType,upsert:opts.upsert});return {data:{path:p}};}};}},rpc:async(name,p)=>{if(name==='austa_get_my_provider_application_v3')return statusFails?{error:{code:'PGRST202',message:'private technical detail'}}:{data:application};calls.push([name,p]);application={id:'synthetic',requested_role:p.p_role,status:'pending'};return {data:application};}};
   function assertBucket(bucket){if(bucket!=='austa-kyc')throw Error('Wrong bucket');}
  });
  await page.addScriptTag({content:read('assets/account/provider-cabinet.js')});
  await page.evaluate(()=>window.AUSTA_PROVIDER_CABINET.mount(document.getElementById('host'),window.AUSTA_SUPABASE));
  const select=page.locator('select[name=role]');
  await page.getByRole('button',{name:'Usta kimi qeydiyyatdan keç'}).waitFor();
  // Reproduce a deployed UI whose required RPC is not yet available.
  await page.evaluate(()=>fixture.setStatusFailure(true));await page.getByRole('button',{name:'Statusu yenilə'}).click();
  await page.getByRole('button',{name:'Yenidən yoxla'}).waitFor();
  assert.equal(await page.locator('[data-provider-choice]:disabled').count(),3);
  assert.equal(await select.count(),0);assert.equal(await page.getByText('private technical detail').count(),0);
  assert.equal(await page.evaluate(()=>fixture.stored.length),0);
  await page.evaluate(()=>fixture.setStatusFailure(false));await page.getByRole('button',{name:'Yenidən yoxla'}).click();
  await select.waitFor({state:'attached'});
  assert.equal(await page.locator('[data-provider-choice]:disabled').count(),0);

  for(const role of ['admin','shop']){
   await page.evaluate(role=>fixture.setRole(role),role);await page.getByRole('button',{name:'Statusu yenilə'}).click();
   await page.getByRole('button',{name:'Hesabı dəyişmək üçün profilə keç'}).waitFor();
   assert.equal(await select.count(),0);assert.equal(await page.locator('[data-provider-choice]:disabled').count(),3);assert.equal(await page.evaluate(()=>fixture.calls.length),0);
  }
  await page.evaluate(()=>fixture.setRole('customer',false));await page.getByRole('button',{name:'Statusu yenilə'}).click();
  await page.getByText('Hesab aktiv deyil. Qeydiyyat üçün dəstəyə müraciət edin.').waitFor();assert.equal(await select.count(),0);
  await page.evaluate(()=>fixture.setRole('customer'));await page.getByRole('button',{name:'Statusu yenilə'}).click();await page.getByRole('button',{name:'Usta kimi qeydiyyatdan keç'}).waitFor();
  assert.equal(await page.locator('[data-provider-choice]').count(),3);
  for(const title of ['Avtomobil təmiri xidmətləri','Evakuasiya xidmətləri','Yükdaşıma xidmətləri'])assert.equal(await page.getByText(title,{exact:true}).isVisible(),true);
  assert.equal(await page.locator('[name=fin]').isVisible(),false);
  await page.getByRole('button',{name:'Usta kimi qeydiyyatdan keç'}).click();assert.equal(await select.inputValue(),'mechanic');assert.equal(await page.locator('[name=vehicle_make]').isVisible(),false);
  await page.getByRole('button',{name:'Yükdaşıma üzrə qeydiyyatdan keç'}).click();assert.equal(await select.inputValue(),'cargo');assert.equal(await page.locator('[name=vehicle_make]').isVisible(),true);
  await page.getByRole('button',{name:'Evakuator kimi qeydiyyatdan keç'}).click();assert.equal(await select.inputValue(),'tow');
  await page.getByText('Evakuator növü və imkanları',{exact:true}).waitFor();
  await page.locator('[name=fin]').fill('S123456');await page.locator('[name=experience]').fill('5 il');await page.locator('[name=sector]').fill('Platforma');await page.locator('[name=address]').fill('Synthetic address');await page.locator('[name=about]').fill('Synthetic experience');await page.locator('[name=vehicle_make]').fill('Fixture');await page.locator('[name=vehicle_model]').fill('Test');await page.locator('[name=vehicle_plate]').fill('00XX000');await page.locator('[name=vehicle_year]').fill('2020');await page.getByRole('button',{name:'Cari lokasiyanı qeyd et'}).click();await page.getByText('Lokasiya qeyd edildi.').waitFor();
  for(const key of ['vehicle_document','vehicle_photo'])await page.locator('[name='+key+']').setInputFiles({name:key+'.jpg',mimeType:'image/jpeg',buffer:Buffer.from([255,216,255,0])});
  await page.locator('[name=document]').setInputFiles({name:'test.jpg',mimeType:'image/jpeg',buffer:Buffer.from([0,1,2])});
  await page.getByRole('button',{name:'Müraciəti göndər'}).click();
  await page.getByText('Şəkil faylının məzmunu uyğun deyil.').waitFor();
  assert.equal(await page.evaluate(()=>fixture.stored.length),0);
  await page.locator('[name=document]').setInputFiles({name:'test.jpg',mimeType:'image/jpeg',buffer:Buffer.from([255,216,255,0])});
  await page.getByRole('button',{name:'Müraciəti göndər'}).click();
  await page.getByText('Rəsmi yoxlama gözlənilir').waitFor();
  assert.equal(await page.getByRole('button',{name:'Gələn sifarişlər'}).count(),0);
  const capture=await page.evaluate(()=>({calls:fixture.calls,stored:fixture.stored}));assert.equal(capture.calls[0][0],'austa_submit_my_service_provider_v3');assert.equal(capture.calls[0][1].p_role,'tow');assert.equal(capture.stored[0].upsert,false);assert.match(capture.stored[0].path,/^11111111-1111-4111-8111-111111111111\/[0-9a-f-]{36}\.jpg$/);
  await page.evaluate(()=>fixture.reject());await page.getByRole('button',{name:'Statusu yenilə'}).click();
  await page.getByRole('button',{name:'Evakuator kimi qeydiyyatdan keç'}).click();await page.getByText('İmtina səbəbi: Şəkli yeniləyin').waitFor();assert.equal(await page.getByRole('button',{name:'Müraciəti göndər'}).isVisible(),true);
  await page.evaluate(()=>fixture.approve());await page.getByRole('button',{name:'Statusu yenilə'}).click();
  await page.getByRole('button',{name:'Evakuator kimi qeydiyyatdan keç'}).click();await page.getByRole('button',{name:'Sifarişlərimə keç'}).waitFor();assert.equal(await page.locator('[data-provider-choice]:disabled').count(),0);await page.getByRole('button',{name:'Yükdaşıma üzrə qeydiyyatdan keç'}).click();assert.equal(await page.locator('[name=vehicle_document]').isVisible(),true);await page.getByText('Yeni xidmət təsdiqləndikdən sonra əvvəlki xidmət rolunuz əvəz ediləcək.').waitFor();assert.equal(await page.getByRole('button',{name:'Online ol'}).count(),0);
  await page.evaluate(async()=>{const host=document.createElement('div');host.id='ordersHost';document.body.append(host);await window.AUSTA_PROVIDER_CABINET.mountAvailability(host,window.AUSTA_SUPABASE);});
  await page.evaluate(()=>fixture.setGpsFailure(true));await page.getByRole('button',{name:'Online ol'}).click();await page.getByText('Status dəyişmədi. GPS və internet icazəsini yoxlayın.').waitFor();assert.equal(await page.evaluate(()=>fixture.calls.some(c=>c[0]==='service')),false);
  await page.evaluate(()=>fixture.setGpsFailure(false));await page.getByRole('button',{name:'Online ol'}).click();await page.getByText('Online · yaxın sifarişlər qəbul edilir').waitFor();assert.deepEqual(await page.evaluate(()=>fixture.calls.slice(-2)),[['GPS'],['service','tow']]);await page.getByRole('button',{name:'Offline ol'}).click();await page.getByText('Offline · yeni təkliflər dayandırılıb').waitFor();
  await page.evaluate(()=>fixture.logout());await page.getByText('Hesab dəyişdi. Bölməni yenidən açın.').waitFor();assert.equal(await page.getByRole('button',{name:'Gələn sifarişlər'}).count(),0);
 }finally{await browser.close();}
});
test('WEB and MOBILE account routes use the same guarded registration RPC and existing provider flow',()=>{
 const account=read('assets/account/personal-account.js'),mobile=read('mobile/src/components/AccountScreens.tsx'),cabinet=read('mobile/src/components/ProfessionalCabinet.tsx'),service=read('mobile/src/components/ServiceScreens.tsx');
 assert.match(account,/Peşəkar qeydiyyat · Usta, evakuator, yükdaşıma/);assert.match(account,/bindProviderCabinet/);assert.match(mobile,/page==='professional'.*ProfessionalCabinet/);assert.match(mobile,/params:\{key:providerKey,provider:'1'\}/);assert.doesNotMatch(cabinet,/onOrders=|label="Gələn sifarişlər"/);assert.match(service,/useState\(params.provider==='1'\)/);assert.match(cabinet,/austa_submit_my_service_provider/);assert.match(cabinet,/storage.from\('austa-kyc'\)/);assert.doesNotMatch(cabinet,/localStorage|SecureStore|\.update\(\{role/);
});
test('V4.42 approved providers control availability in orders, not registration',async()=>{
 const vm=require('node:vm'),tick=()=>new Promise(setImmediate);
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attributes={};this.isConnected=true;this.textContent='';}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  setAttribute(key,value){this.attributes[key]=value;}
  find(predicate){if(predicate(this))return this;for(const child of this.children){const match=child.find(predicate);if(match)return match;}return null;}
  querySelector(selector){assert.equal(selector,'[data-provider-message]');return this.find(el=>Object.hasOwn(el.dataset,'providerMessage'));}
 }
 for(const [role,type] of [['mechanic','mechanic_mobile'],['tow','tow'],['cargo','cargo']]){
  const id='11111111-1111-4111-8111-111111111111',host=new Element('main');let service=null,gpsFails=true,activations=0;
  const profile={id,role,is_active:true},row={requested_role:role,kyc_status:'approved',id_document_path:id+'/synthetic.jpg'};
  const window={AUSTA_PROVIDER_SERVICE:{syncLocation:async()=>{if(gpsFails)throw Error('private technical detail');return true;}}};
  const client={auth:{getUser:async()=>({data:{user:{id}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from(table){const q={select(){return q;},eq(k,v){assert.equal(v,k==='service_type'?type:id);return q;},maybeSingle:async()=>({data:table==='profiles'?profile:table==='provider_profiles'?row:service}),upsert:async(v)=>{assert.equal(table,'provider_services');assert.equal(v.provider_id,id);assert.equal(v.service_type,type);assert.equal(v.is_active,true);activations++;service={is_active:true};return {};},update(v){assert.equal(v.is_active,false);service={is_active:false};return q;}};return q;}};
  vm.runInNewContext(read('assets/account/provider-cabinet.js'),{window,document:{createElement:tag=>new Element(tag)},setInterval:()=>1,clearInterval:()=>{}});
  const orders=new Element('main');await window.AUSTA_PROVIDER_CABINET.mountAvailability(orders,client);
  const click=async(text)=>{const b=orders.find(el=>el.tag==='button'&&el.textContent===text);assert.ok(b,text);await b.onclick();await tick();};
  await click('Online ol');assert.equal(activations,0);assert.ok(orders.find(el=>/Status dəyişmədi/.test(el.textContent)));assert.equal(orders.find(el=>/private technical detail/.test(el.textContent)),null);
  gpsFails=false;await click('Online ol');assert.equal(activations,1);assert.ok(orders.find(el=>el.textContent==='Online · yaxın sifarişlər qəbul edilir'));
  await click('Offline ol');assert.equal(service.is_active,false);assert.ok(orders.find(el=>el.textContent==='Offline · yeni təkliflər dayandırılıb'));

 }
});

test('V4.42 separates registration from availability and preserves personal orders on provider load failure',()=>{
 const web=read('assets/account/personal-account.js'),mobile=read('mobile/src/components/AccountScreens.tsx'),registration=read('mobile/src/components/ProfessionalCabinet.tsx');
 assert.match(web,/data-order-view="customer"/);assert.match(web,/mountAvailability/);assert.match(web,/protectLegacyProviderLocation/);
 assert.match(mobile,/ProfessionalAvailability.*visible=\{page==='orders'\}/);assert.match(mobile,/loadProviderAssignments\(sb\)\.catch/);assert.match(mobile,/Şəxsi xidmət sifarişlərim/);
 assert.match(registration,/if\(!initialized\|\|!status.current/);assert.match(registration,/AppState.currentState!=='active'/);assert.match(registration,/austa_submit_my_service_provider_v3/);for(const title of ['Usta kimi qeydiyyatdan keç','Evakuator kimi qeydiyyatdan keç','Yükdaşıma üzrə qeydiyyatdan keç'])assert.ok(registration.includes(title));
});
