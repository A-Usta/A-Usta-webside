const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
test('Salon directory searches on server, reveals contact without leaving, opens separate banner profile',async()=>{
 const browser=await chromium.launch({args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844}});
  await p.setContent('<!doctype html><main></main>');await p.addStyleTag({content:fs.readFileSync(path.resolve(__dirname,'../assets/marketplace/seller-page.css'),'utf8')});
  await p.evaluate(()=>{
   window.calls=[];const row={id:'salon',display_name:'Alpha Motors',official_status:'approved',listing_count:26,public_phone:'+994500000000',description:'Public company'};
   window.AUSTA_SUPABASE={rpc:async(name,args)=>{calls.push([name,args]);return {data:name==='austa_public_salon_directory_v2'?[row]:name==='austa_get_public_business_cabinet'?[{id:'salon',sector:'dealer',description:'Public company'}]:[]};},auth:{onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}};}},from(table){const q={select(){return q;},eq(){return q;},order(){return q;},limit(){return q;},maybeSingle:async()=>({data:{storage_path:'salon/banner.jpg'}}),then(resolve,reject){return Promise.resolve({data:[],count:26}).then(resolve,reject);}};return q;},storage:{from:bucket=>({createSignedUrl:async()=>({data:{signedUrl:'data:image/png;base64,iVBORw0KGgo='}})})}};
   window.AUSTA_SELLER_IDENTITY={resolveFresh:async id=>({id,display_name:row.display_name,status:'active',verification_status:'verified'}),isOfficial:()=>true};window.AUSTA_LISTING_CARDS={render:()=>''};window.AUSTA_V151_MARKETPLACE={hydrateVehicleCardMedia:async()=>{},vehicleCardHtml:()=>''};
  });
  await p.addScriptTag({content:fs.readFileSync(path.resolve(__dirname,'../assets/marketplace/seller-page.js'),'utf8')});
  await p.evaluate(()=>AUSTA_SELLER_PAGE.openDirectory());
  await p.getByText('26 aktiv elan',{exact:false}).waitFor();await p.getByLabel('Salonun adı').fill('Alpha');await p.getByLabel('Avtomobil markası').fill('BMW');await p.getByLabel('Yalnız rəsmi').check();await p.getByRole('button',{name:'Axtar'}).click();
  await p.waitForFunction(()=>calls.some(([name,args])=>name==='austa_public_salon_directory_v2'&&args.p_brand==='BMW'));
  assert.deepEqual(await p.evaluate(()=>calls.filter(([name])=>name==='austa_public_salon_directory_v2').at(-1)[1]),{p_after_id:null,p_page_size:24,p_name:'Alpha',p_brand:'BMW',p_official_only:true});
  await p.getByRole('button',{name:'Nömrəni göstər'}).click();await p.getByRole('button',{name:'+994500000000'}).waitFor();assert.equal(await p.locator('#austaSellerPage').count(),0);
  await p.getByRole('button',{name:/Alpha Motors/}).click();await p.locator('[data-v447-hero] img[alt="Avtosalonun banneri"]').waitFor();
  assert.equal(await p.locator('[data-v447-hero] [data-next]').isHidden(),true);
 }finally{await browser.close();}
});

test('V4.48 service, leasing and insurance directories scope public results and open their own profiles',async()=>{
 const browser=await chromium.launch({args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:900}});
  await p.setContent('<!doctype html><main></main>');
  await p.addStyleTag({content:fs.readFileSync(path.resolve(__dirname,'../assets/marketplace/seller-page.css'),'utf8')});
  await p.evaluate(()=>{
   window.calls=[];let sector='';
   window.AUSTA_SUPABASE={rpc:async(name,args)=>{calls.push([name,args]);if(name==='austa_public_business_directory_v448'){sector=args.p_sector;return {data:[{id:sector,display_name:'Synthetic '+sector,listing_count:0,official_status:'none'}]};}return {data:name==='austa_get_public_business_cabinet'?[{id:sector,sector}]:[]};},auth:{onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}};}},from(table){const q={select(){return q;},eq(){return q;},order(){return q;},limit(){return q;},maybeSingle:async()=>({data:{storage_path:sector+'/banner.jpg'}}),then(resolve,reject){return Promise.resolve({data:[],count:0}).then(resolve,reject);}};return q;},storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:'data:image/png;base64,iVBORw0KGgo='}})})}};
   window.AUSTA_SELLER_IDENTITY={resolveFresh:async id=>({id,display_name:'Synthetic '+id,status:'active',verification_status:'verified'}),isOfficial:()=>false};window.AUSTA_LISTING_CARDS={render:()=>''};window.AUSTA_V151_MARKETPLACE={hydrateVehicleCardMedia:async()=>{},vehicleCardHtml:()=>''};
  });
  await p.addScriptTag({content:fs.readFileSync(path.resolve(__dirname,'../assets/marketplace/seller-page.js'),'utf8')});
  for(const sector of ['service','leasing','insurance']){
   await p.evaluate(s=>AUSTA_SELLER_PAGE.openDirectory(s),sector);
   assert.equal(await p.getByLabel('Avtomobil markası').isVisible(),false);
   await p.getByRole('button',{name:new RegExp('Synthetic '+sector)}).click();
   await p.locator('[data-v447-hero] img[alt="Biznesin banneri"]').waitFor();
   assert.equal(await p.locator('#austaSellerPageTitle').textContent(),'Synthetic '+sector);
   await p.evaluate(()=>AUSTA_SELLER_PAGE.close());
  }
  assert.deepEqual(await p.evaluate(()=>calls.filter(([name])=>name==='austa_public_business_directory_v448').map(([,args])=>args.p_sector)),['service','leasing','insurance']);
 }finally{await browser.close();}
});
