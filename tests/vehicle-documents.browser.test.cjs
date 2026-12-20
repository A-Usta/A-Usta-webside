const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright'),root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('document cabinet: metadata-only, private image/PDF, separate vehicles and logout',async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.route('https://docs.test/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width"><main id="host"></main>'}));
  await page.goto('https://docs.test');
  await page.addStyleTag({content:read('assets/account/my-vehicles.css')});
  await page.evaluate(()=>{
   const U='11111111-1111-4111-8111-111111111111',v1='22222222-2222-4222-8222-222222222222',v2='33333333-3333-4333-8333-333333333333';
   const db={vehicles:[{id:v1,make:'Toyota',model:'Corolla',year:2020,user_id:U,is_active:true},{id:v2,make:'Ford',model:'Focus',year:2018,user_id:U,is_active:true}],vehicle_document_records:[],vehicle_document_attachments:[]};
   const objects=new Map();let user={id:U};const listeners=new Set();
   window.fixture={db,objects,logout(){user=null;for(const fn of listeners)fn('SIGNED_OUT',null);}};
   window.AUSTA_ACCOUNT_FEEDBACK={confirm:async()=>true};
   window.AUSTA_SUPABASE={
    auth:{getUser:async()=>({data:{user}}),onAuthStateChange:fn=>{listeners.add(fn);return {data:{subscription:{unsubscribe(){listeners.delete(fn);}}}};}},
    from(table){let op='read',payload,filters=[],range;const call=()=>{if(!user)return {error:{message:'No session'}};let rows=db[table].filter(r=>filters.every(([key,value])=>r[key]===value));if(op==='insert'){const r={...payload,id:crypto.randomUUID(),created_at:new Date().toISOString()};if(table==='vehicle_document_attachments'){const doc=db.vehicle_document_records.find(d=>d.id===r.record_id);r.vehicle_id=doc.vehicle_id;r.owner_id=U;r.bucket_id='vehicle-document-evidence';r.state='pending';r.storage_path=[U,r.vehicle_id,r.record_id,r.id+(r.mime_type==='application/pdf'?'.pdf':'.jpg')].join('/');}db[table].push(r);rows=[r];}if(op==='update')rows.forEach(r=>Object.assign(r,payload));if(op==='delete')db[table]=db[table].filter(r=>!rows.includes(r));return {data:range?rows.slice(range[0],range[1]+1):rows};};const q={select(){return q;},eq(k,v){filters.push([k,v]);return q;},order(){return q;},limit(){return q;},range(a,b){range=[a,b];return q;},insert(v){op='insert';payload=v;return q;},update(v){op='update';payload=v;return q;},delete(){op='delete';return q;},single:async()=>{const r=call();return r.error?r:{data:r.data[0]};},then(resolve,reject){return Promise.resolve(call()).then(resolve,reject);}};return q;},
    storage:{from(bucket){if(bucket!=='vehicle-document-evidence')throw Error('Wrong bucket');return {upload:async(path,file)=>{objects.set(path,file);return {data:{path}};},remove:async(paths)=>{paths.forEach(p=>objects.delete(p));return {data:[]};},download:async(path)=>({data:objects.get(path)})};}}
   };
  });
  for(const name of ['maintenance-reminders','vehicle-data','vehicle-documents'])await page.addScriptTag({content:read('assets/account/'+name+'.js')});
  await page.evaluate(()=>window.AUSTA_VEHICLE_DOCUMENTS.mount(document.getElementById('host')));
  await page.getByRole('button',{name:'＋ Sənəd əlavə et'}).click();
  await page.locator('[name=category]').selectOption('registration');
  await page.getByRole('button',{name:'Saxla',exact:true}).click();
  await page.getByText('Sənəd saxlanıldı.').waitFor();
  assert.equal(await page.locator('[data-doc-file]').isEnabled(),true);
  await page.locator('[data-doc-file]').setInputFiles({name:'synthetic.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7\n%%EOF')});
  await page.getByText('synthetic.pdf',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'PDF endir'}).isVisible(),true);
  await page.locator('[data-doc-file]').setInputFiles({name:'synthetic.jpg',mimeType:'image/jpeg',buffer:Buffer.from([255,216,255,0])});
  await page.getByText('synthetic.jpg',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Şəkli aç'}).isVisible(),true);
  await page.getByRole('button',{name:'← Sənədlər'}).click();
  await page.getByRole('button',{name:'Redaktə et'}).click();
  await page.locator('[name=title]').fill('Şəxsi texniki pasport');
  await page.getByRole('button',{name:'Saxla',exact:true}).click();
  await page.getByRole('heading',{name:'Şəxsi texniki pasport'}).waitFor();
  await page.locator('[data-doc-vehicle]').selectOption({label:'Ford · Focus · 2018'});
  await page.getByText('Bu avtomobil üçün sənəd əlavə edilməyib.').waitFor();
  await page.locator('[data-doc-vehicle]').selectOption({label:'Toyota · Corolla · 2020'});
  await page.getByText('Şəxsi texniki pasport',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>fixture.objects.size),2);
  await page.evaluate(()=>fixture.logout());
  await page.getByRole('button',{name:'Yenidən yoxla'}).waitFor();
  assert.equal(await page.getByText('Şəxsi texniki pasport',{exact:true}).count(),0);
 }finally{await browser.close();}
});
