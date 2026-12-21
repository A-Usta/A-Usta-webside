const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const source=fs.readFileSync(path.resolve(__dirname,'../assets/marketplace/business-cabinet.js'),'utf8');
test('business cabinet resumes an owned pending application, recovers a duplicate race and remains open if one listing source fails',async()=>{
 const browser=await chromium.launch({args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}});
  await p.setContent('<!doctype html><main id="host"></main>');
  await p.evaluate(()=>{
   const owner='11111111-1111-4111-8111-111111111111';
   const make=(sector,name)=>({id:sector,sector,display_name:name,business_type:'dealer',status:'pending',verification_status:'pending',application_status:'submitted',application_id:sector,public_consent:false});
   const rows=[make('dealer','Synthetic dealer')],calls=[];
   window.fixture={calls,fail:true};
   window.AUSTA_SUPABASE={auth:{getUser:async()=>({data:{user:{id:owner}}})},rpc:async(name,args)=>{
    calls.push(name);
    if(name==='austa_get_my_business_cabinets')return {data:rows.slice()};
    if(name==='austa_create_business_cabinet'){
     if(args.p_sector==='rent'){rows.push(make('rent','Synthetic rent'));return {error:{code:'23505',message:'An open application already exists for this sector'}};}
     throw Error('Unexpected creation');
    }
    throw Error('Unexpected RPC');
   },from(table){const q={select(){return q;},eq(){return q;},order(column){if(!['updated_at','id'].includes(column))throw Error('Wrong ordering column');return q;},limit(){return Promise.resolve(table==='marketplace_listings'&&fixture.fail?{error:{code:'42501'}}:{data:[],count:0});},maybeSingle(){return Promise.resolve({data:null});}};return q;}};
   window.AUSTA_SELLER_VERIFICATION={open:()=>calls.push('verify')};
  });
  await p.addScriptTag({content:source});await p.evaluate(()=>AUSTA_BUSINESS_CABINET.mount(document.getElementById('host'),'11111111-1111-4111-8111-111111111111'));
  const create=p.locator('[data-bc-create]');
  await create.locator('[name=sector]').selectOption('dealer');await create.locator('[name=name]').fill('Duplicate name');await create.getByRole('button').click();
  await p.getByRole('heading',{name:'Synthetic dealer'}).waitFor();
  assert.equal(await p.getByRole('button',{name:'Banneri yüklə və ictimai paylaş'}).count(),1);
  await p.getByText('Bəzi elanlar yüklənmədi. Kabinet açıqdır; yenidən yoxlayın.').waitFor();
  assert.equal(await p.locator('[data-bc=create-listing]').count(),0);
  assert.equal(await p.getByText('Elan yoxdur',{exact:true}).count(),0);
  await p.evaluate(()=>fixture.fail=false);await p.getByRole('button',{name:'Elanları yenilə'}).click();await p.getByText('Elan yoxdur',{exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>fixture.calls.filter(x=>x==='austa_create_business_cabinet').length),0);
  await p.getByRole('button',{name:'Təsdiq müraciəti və sənədlər'}).click();await p.waitForFunction(()=>fixture.calls.includes('verify'));
  await p.getByRole('button',{name:'← Bizneslərim'}).click();
  await create.locator('[name=sector]').selectOption('rent');await create.locator('[name=name]').fill('Another brand');await create.getByRole('button').click();
  await p.getByRole('heading',{name:'Synthetic rent'}).waitFor();
  assert.equal(await p.evaluate(()=>fixture.calls.filter(x=>x==='austa_create_business_cabinet').length),1);
  assert.equal(await p.locator('[data-bc=create-listing]').count(),0);
 }finally{await browser.close();}
});

test('account route does not hide the real seller verification dialog',async()=>{
 const browser=await chromium.launch({args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try {const page=await browser.newPage();
 await page.setContent('<body class="austa-account-page"><main id="austaAccountModal" class="open"></main><section id="austaSellerVerification" role="dialog"><button>Yüklə</button></section></body>');
 await page.addStyleTag({content:fs.readFileSync(path.resolve(__dirname,'../assets/account/account-page-v415.css'),'utf8')});
 assert.equal(await page.locator('#austaSellerVerification').isVisible(),true);
 await page.getByRole('button',{name:'Yüklə'}).click();
 }finally{await browser.close();}
});
