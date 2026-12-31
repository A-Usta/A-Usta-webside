'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'assets/marketplace/seller-page.js'),'utf8');

test('Rent a Car seller profile lists only its active rent vehicles without changing vehicle lifecycle',async t=>{
 let browser;
 try{browser=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage']});}
 catch(error){t.skip('Chromium əlçatan deyil: '+error.message.split('\\n')[0]);return;}
 try{
  const page=await browser.newPage();
  await page.setContent('<!doctype html><html lang="az"><body></body></html>');
  await page.evaluate(()=>{
   window.queryLog=[];window.hydratedVehicleIds=[];window.signedPaths=[];
   const rows=[
    {id:'r1',listing_type:'rent',status:'active',seller_profile_id:'seller',brand:'BMW',model:'X5'},
    {id:'s1',listing_type:'sale',status:'active',seller_profile_id:'seller',brand:'Audi',model:'A4'},
    {id:'r2',listing_type:'rent',status:'draft',seller_profile_id:'seller',brand:'Kia',model:'Rio'},
    {id:'r3',listing_type:'rent',status:'active',seller_profile_id:'other',brand:'Ford',model:'Focus'}
   ];
   window.AUSTA_SUPABASE={
    async rpc(name,args){if(name==='austa_get_public_business_cabinet')return {data:[{id:args.p_seller_profile_id,sector:'rent',working_hours:'09:00–18:00',address:'Bakı'}],error:null};if(name==='austa_get_public_seller_avatar')return {data:[{avatar_path:'seller/logo.jpg'}],error:null};return {data:[],error:null};},
    storage:{from(bucket){return {async createSignedUrl(path){window.signedPaths.push([bucket,path]);return {data:{signedUrl:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'},error:null};}};}},
    auth:{onAuthStateChange(){return {data:{subscription:{unsubscribe(){}}}};}},
    from(table){const filters=[];const query={
     select(){return query;},eq(key,value){filters.push([key,value]);return query;},
     order(){return query;},limit(){return query;},
     maybeSingle(){window.queryLog.push({table,filters:[...filters]});return Promise.resolve({data:{storage_path:'seller/banner.jpg'},error:null});},
     then(resolve,reject){window.queryLog.push({table,filters:[...filters]});const data=rows.map(row=>({id:row.id,source:'vehicle',category:row.listing_type==='rent'?'rent':'cars',status:row.status,payload:row})).filter(row=>filters.every(([key,value])=>(key==='payload->>seller_profile_id'?row.payload.seller_profile_id:row[key])===value));return Promise.resolve({data,count:data.filter(row=>row.status==='active').length,error:null}).then(resolve,reject);}
    };return query;}
   };
   window.AUSTA_SELLER_IDENTITY={
    async resolveFresh(id){return id==='seller'?{id,display_name:'A-USTA Rent',business_type:'dealer',status:'active',verification_status:'verified'}:null;},
    isOfficial(){return false;}
   };
   window.AUSTA_LISTING_CARDS={render(type,item){return '<article data-listing-id="'+item.id+'" data-listing-type="'+item.listing_type+'">'+item.brand+' '+item.model+'</article>';}};
   window.AUSTA_V151_MARKETPLACE={
    async hydrateVehicleCardMedia(rows){window.hydratedVehicleIds.push(...rows.map(row=>row.id));},
    vehicleCardHtml(item){return '<article data-listing-id="'+item.id+'" data-listing-type="'+item.listing_type+'">'+item.brand+' '+item.model+'</article>';}
   };
  });
  await page.addScriptTag({content:source});
  await page.evaluate(()=>window.AUSTA_SELLER_PAGE.open('seller','rent'));
  await page.waitForSelector('[data-listing-id="r1"]');
  assert.equal(await page.locator('#austaSellerPageTitle').textContent(),'A-USTA Rent');
  assert.match(await page.locator('.austa-seller-page-meta').textContent(),/Rent a Car/);
  assert.deepEqual(await page.locator('[data-listing-id]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.listingId,n.dataset.listingType])),[['r1','rent']]);
  const query=await page.evaluate(()=>queryLog.find(q=>q.table==='austa_public_listing_feed'));
  assert.equal(query.table,'austa_public_listing_feed','public seller directory must not read raw listings');
  assert.deepEqual(query.filters,[['payload->>seller_profile_id','seller'],['status','active'],['category','rent']]);
  assert.deepEqual(await page.evaluate(()=>window.hydratedVehicleIds),['r1'],'only eligible rent vehicles may receive hydrated media');
  await page.locator('[data-bc-avatar]').waitFor();
  assert.equal(await page.locator('[data-v447-hero] img').getAttribute('alt'),'Biznesin banneri');
  assert.match(await page.locator('#austaSellerPage').textContent(),/09:00–18:00/);
  assert.match(await page.locator('#austaSellerPage').textContent(),/Bakı/);
  assert.deepEqual((await page.evaluate(()=>signedPaths)).sort(),[['seller-profile-avatars','seller/logo.jpg'],['seller-profile-banners','seller/banner.jpg']]);
  assert.deepEqual(await page.evaluate(()=>queryLog.find(q=>q.table==='seller_profile_public_banners').filters),[['seller_profile_id','seller'],['public_consent',true]]);
  assert.equal(await page.locator('[data-seller-more]').isHidden(),true);
 }finally{await browser.close();}
});
