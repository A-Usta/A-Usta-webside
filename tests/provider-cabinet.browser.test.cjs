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
   const id='11111111-1111-4111-8111-111111111111';let user={id},row=null,service=null,profile={id,role:'customer',is_active:true,full_name:'Synthetic applicant',phone:'+994500000001',region:'Bakı'},calls=[],stored=[],listeners=new Set();
   window.fixture={calls,stored,setRole(role,active=true){profile.role=role;profile.is_active=active;},approve(){profile.role=row.requested_role;row.kyc_status='approved';},reject(){row.kyc_status='rejected';row.rejection_reason='Şəkli yeniləyin';},logout(){user=null;listeners.forEach(fn=>fn('SIGNED_OUT',null));}};
   window.AUSTA_V39_SYNC_ROLE=r=>calls.push(['role',r]);window.AUSTA_PROVIDER_SERVICE={syncLocation:async()=>{calls.push(['GPS']);return true;}};
   document.querySelector('[data-page=orders]').onclick=()=>calls.push(['orders']);
   window.AUSTA_SUPABASE={auth:{getUser:async()=>({data:{user}}),onAuthStateChange:fn=>{listeners.add(fn);return {data:{subscription:{unsubscribe:()=>listeners.delete(fn)}}};}},from(table){const q={select(){return q;},eq(k,v){if(k==='service_type'){if(v!=='tow')throw Error('Wrong service type');}else if(v!==id)throw Error('Owner mismatch');return q;},maybeSingle:async()=>({data:table==='profiles'?profile:table==='provider_services'?service:row}),upsert:async(v)=>{if(table!=='provider_services'||v.provider_id!==id||v.service_type!=='tow'||v.is_active!==true)throw Error('Wrong activation');service={is_active:true};calls.push(['service',v.service_type]);return {data:service};},update(v){if(table!=='provider_services'||v.is_active!==false)throw Error('Wrong deactivation');service={is_active:false};return q;}};return q;},storage:{from(bucket){assertBucket(bucket);return {upload:async(p,file,opts)=>{stored.push({path:p,mime:opts.contentType,upsert:opts.upsert});return {data:{path:p}};}};}},rpc:async(name,p)=>{calls.push([name,p]);row={requested_role:p.p_role,kyc_status:'pending',auto_check_status:'passed',id_document_path:p.p_document_path,experience:p.p_experience,sector:p.p_sector,region:p.p_region,address:p.p_address};return {data:{status:'passed'}};}};
   function assertBucket(bucket){if(bucket!=='austa-kyc')throw Error('Wrong bucket');}
  });
  await page.addScriptTag({content:read('assets/account/provider-cabinet.js')});
  await page.evaluate(()=>window.AUSTA_PROVIDER_CABINET.mount(document.getElementById('host'),window.AUSTA_SUPABASE));
  const select=page.locator('select[name=role]');
  await select.waitFor();
  for(const role of ['admin','shop']){
   await page.evaluate(role=>fixture.setRole(role),role);await page.getByRole('button',{name:'Statusu yenilə'}).click();
   await page.getByRole('button',{name:'Hesabı dəyişmək üçün profilə keç'}).waitFor();
   assert.equal(await select.count(),0);assert.equal(await page.evaluate(()=>fixture.calls.length),0);
  }
  await page.evaluate(()=>fixture.setRole('customer',false));await page.getByRole('button',{name:'Statusu yenilə'}).click();
  await page.getByText('Hesab aktiv deyil. Qeydiyyat üçün dəstəyə müraciət edin.').waitFor();assert.equal(await select.count(),0);
  await page.evaluate(()=>fixture.setRole('customer'));await page.getByRole('button',{name:'Statusu yenilə'}).click();await select.waitFor();
  assert.deepEqual(await select.locator('option').evaluateAll(ns=>ns.map(n=>n.value)),['','mechanic','tow','cargo']);await select.selectOption('tow');
  await page.getByText('Evakuator növü və imkanları',{exact:true}).waitFor();
  await page.locator('[name=fin]').fill('S123456');await page.locator('[name=experience]').fill('5 il');await page.locator('[name=sector]').fill('Platforma');await page.locator('[name=address]').fill('Synthetic address');
  await page.locator('[name=document]').setInputFiles({name:'test.jpg',mimeType:'image/jpeg',buffer:Buffer.from([0,1,2])});
  await page.getByRole('button',{name:'Müraciəti göndər'}).click();
  await page.getByText('Şəkil faylının məzmunu uyğun deyil.').waitFor();
  assert.equal(await page.evaluate(()=>fixture.stored.length),0);
  await page.locator('[name=document]').setInputFiles({name:'test.jpg',mimeType:'image/jpeg',buffer:Buffer.from([255,216,255,0])});
  await page.getByRole('button',{name:'Müraciəti göndər'}).click();
  await page.getByText('Texniki yoxlama keçib. Yekun təsdiq gözlənilir.').waitFor();
  assert.equal(await page.getByRole('button',{name:'Gələn sifarişlər'}).count(),0);
  const capture=await page.evaluate(()=>({calls:fixture.calls,stored:fixture.stored}));assert.equal(capture.calls[0][0],'austa_submit_my_service_provider');assert.equal(capture.calls[0][1].p_role,'tow');assert.equal(capture.stored[0].upsert,false);assert.match(capture.stored[0].path,/^11111111-1111-4111-8111-111111111111\/[0-9a-f-]{36}\.jpg$/);
  await page.evaluate(()=>fixture.reject());await page.getByRole('button',{name:'Statusu yenilə'}).click();
  await page.getByText('İmtina səbəbi: Şəkli yeniləyin').waitFor();assert.equal(await page.getByRole('button',{name:'Müraciəti göndər'}).isVisible(),true);
  await page.evaluate(()=>fixture.approve());await page.getByRole('button',{name:'Statusu yenilə'}).click();
  await page.getByRole('button',{name:'Xidmətə hazır ol · lokasiyanı paylaş'}).click();await page.getByText('Xidmət aktivləşdirildi. Yaxın sifarişlər üçün lokasiya aktual olmalıdır.').waitFor();assert.deepEqual(await page.evaluate(()=>fixture.calls.slice(-2)),[['GPS'],['service','tow']]);assert.equal(await page.getByRole('button',{name:'Gələn sifarişlər'}).count(),0);assert.equal(await page.getByRole('button',{name:'Balans və qazanc'}).count(),0);assert.equal(await page.getByRole('button',{name:'Bildirişlər'}).count(),0);await page.getByRole('button',{name:'Yeni təklifləri dayandır'}).click();await page.getByText('Yeni sifariş təklifləri dayandırıldı.').waitFor();
  await page.evaluate(()=>fixture.logout());await page.getByText('Hesab dəyişdi. Bölməni yenidən açın.').waitFor();assert.equal(await page.getByRole('button',{name:'Gələn sifarişlər'}).count(),0);
 }finally{await browser.close();}
});
test('WEB and MOBILE account routes use the same guarded registration RPC and existing provider flow',()=>{
 const account=read('assets/account/personal-account.js'),mobile=read('mobile/src/components/AccountScreens.tsx'),cabinet=read('mobile/src/components/ProfessionalCabinet.tsx'),service=read('mobile/src/components/ServiceScreens.tsx');
 assert.match(account,/Peşəkar qeydiyyat · Usta, evakuator, yükdaşıma/);assert.match(account,/bindProviderCabinet/);assert.match(mobile,/page==='professional'.*ProfessionalCabinet/);assert.match(mobile,/params:\{key:providerKey,provider:'1'\}/);assert.doesNotMatch(cabinet,/onOrders=|label="Gələn sifarişlər"/);assert.match(service,/useState\(params.provider==='1'\)/);assert.match(cabinet,/austa_submit_my_service_provider/);assert.match(cabinet,/storage.from\('austa-kyc'\)/);assert.doesNotMatch(cabinet,/localStorage|SecureStore|\.update\(\{role/);
});
