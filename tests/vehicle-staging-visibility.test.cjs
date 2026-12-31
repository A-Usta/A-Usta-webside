const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const rows=['draft','active','sold','rented','archived'].map(status=>({id:status,status,owner_id:'owner',listing_type:'sale',seller_profile_id:'seller',has_video:true,expires_at:'2027-01-01T00:00:00.000Z',promotion_type:'premium',promotion_started_at:'2026-01-01',promotion_until:'2027-01-01'}));
function client(data,ops=[]){return {from(table){
 const q={filters:[],select(){return this},eq(k,v){this.filters.push([k,v]);return this},in(k,v){this.filters.push([k,v]);return this},ilike(k,v){this.filters.push([k,v]);return this},not(k,op,v){this.filters.push([k,{not:v}]);return this},lte(k,v){this.filters.push([k,{lte:v}]);return this},gt(k,v){this.filters.push([k,{gt:v}]);return this},order(){return this},range(){return this},limit(n){this.pageLimit=n;return this},maybeSingle(){this.one=true;return this},single(){this.one=true;return this},
 then(ok,bad){ops.push({table,filters:this.filters,limit:this.pageLimit});const selected=data.filter(row=>this.filters.every(([k,v])=>Array.isArray(v)?v.includes(row[k]):v&&typeof v==='object'?('not' in v?row[k]!==v.not:'lte' in v?row[k]<=v.lte:row[k]>v.gt):row[k]===v));return Promise.resolve({data:this.one?selected[0]||null:this.pageLimit===undefined?selected:selected.slice(0,this.pageLimit),error:null}).then(ok,bad)}};return q;
}};}
// Execute the production query chains against mixed-status rows, not a copied predicate.
for(const [name,fn] of [['Home','fetchListings'],['legacy video feed','loadSupabaseV137Items'],['Home sale cards','loadNextHomeBatch']]){
 test(name==='Home sale cards'?'Home sale cards use guarded detail controller':`${name}: real Vehicle query excludes draft`,async()=>{
  let start=html.indexOf('function '+fn+'(');
  assert.ok(start>=0,'production function exists: '+fn);
  if(name==='Home sale cards'){
   const controllerEnd=html.indexOf('</script>',start);assert.ok(controllerEnd>start);
   const routeStart=html.indexOf('async function openRealListing(\n    listingId\n){',start);
   assert.ok(routeStart>start&&routeStart<controllerEnd,'Home sale click handler exists in the home controller');
   assert.match(html.slice(routeStart,routeStart+200),/return window\.AUSTA_LISTING_DETAIL\.open\(listingId,'vehicle'\);/,'Home sale click uses the guarded canonical listing detail');
   assert.match(html.slice(routeStart,controllerEnd),/else\{\s*openRealListing\(id\);\s*\}/,'Home sale card dispatches to its own guarded handler');
   const detail=require('./helpers/listing-detail-fixture.cjs').fixture();
   assert.equal(await detail.open('vehicle',{id:'draft',status:'draft',listing_type:'sale'}),false);
   assert.equal(detail.state.ops.length,1,'draft is rejected before private media access');
   return;
  }
  const end=html.indexOf('\n}',start);assert.ok(end>start,'bounded function: '+fn);const rest=html.slice(start,end),match=rest.match(/(?:supabase|sb)\s*\.from\(['"]austa_public_vehicle_listings['"]\)[\s\S]*?;/);assert.doesNotMatch(rest,/\.from\(['"]vehicle_listings['"]\)/,'public route may not read raw listings');
  assert.ok(match,'Vehicle query chain: '+fn);
  const ops=[],sb=client(rows,ops),c=vm.createContext({sb,supabase:sb,offset:0,PAGE_SIZE:20,requestTime:'2026-11-01',homeOffset:0,HOME_BATCH_SIZE:20});
  const result=await vm.runInContext('(async()=>await '+match[0].slice(0,-1)+')()',c);
  const resultRows=Array.isArray(result.data)?result.data:[result.data].filter(Boolean);assert.deepEqual(resultRows.map(row=>row.id),['active']);
  assert.equal(ops[0].table,'austa_public_vehicle_listings');assert.ok(ops[0].filters.some(([k,v])=>k==='status'&&v==='active'));
 });
}
test('public seller actual query excludes draft and preserves explicit seller/sale scope',async()=>{
 const source=fs.readFileSync(path.join(root,'assets/marketplace/seller-page.js'),'utf8');
 const query=source.slice(source.indexOf('let query=sb.from'),source.indexOf('if(typeof query.abortSignal'));
 const feed=rows.map(row=>({...row,category:'cars','payload->>seller_profile_id':row.seller_profile_id,payload:{seller_profile_id:row.seller_profile_id}}));
 feed.push({...feed[1],id:'another-seller','payload->>seller_profile_id':'another'}, {...feed[1],id:'rent-category',category:'rent'});
 const ops=[],sb=client(feed,ops),c=vm.createContext({sb,fields:'*',state:{id:'seller',listingType:'sale',cursor:null},BATCH_SIZE:40});
 const result=await vm.runInContext('(async()=>{'+query+'return (await query).data;})()',c);
 assert.deepEqual(result.map(row=>row.id),['active']);
 assert.equal(ops[0].table,'austa_public_listing_feed');assert.equal(ops[0].limit,41);assert.deepEqual(ops[0].filters,[['payload->>seller_profile_id','seller'],['status','active'],['category','cars']]);
});
for(const listing_type of ['sale','rent'])for(const mode of ['direct','cached']){
 test(`${listing_type} ${mode} public detail refuses draft before rendering/media`,async()=>{
  const f=require('./helpers/listing-detail-fixture.cjs').fixture();
  if(mode==='cached')f.window.AUSTA_MY_REAL_LISTINGS=[{id:'draft',status:'active',owner_id:'owner',listing_type}];
  assert.equal(await f.open('vehicle',{id:'draft',status:'draft',listing_type}),false);
  assert.equal(f.state.ops.length,1,'no private media query');
  assert.equal(await f.open('vehicle',{id:'draft',status:'active',listing_type}),true);
 });
}

test('current home video feed uses public active-listing eligibility for private media',()=>{
 const start=html.indexOf('async function loadRealHomeVideos('),end=html.indexOf('\n  function escapeHtml(value)',start),source=html.slice(start,end);
 assert(start>=0&&end>start,'real home video loader exists');
 assert.match(source,/from\('listing_media'\)\.select\('id,listing_id,storage_path,poster_path,media_type,sort_order,created_at'\)\.eq\('media_type','video'\)/);
 assert.match(source,/from\('austa_public_listing_feed'\)\.select\('\*'\)\.eq\('source','vehicle'\)\.in\('id',ids\)/,'only listings in the public active feed authorize video display');
 assert.match(source,/storage\.from\('listing-media'\)\.createSignedUrls/,'private video storage remains signed');
 assert.doesNotMatch(source,/\.eq\(['\"]has_video['\"]/,'legacy has_video flag cannot hide valid media');
});
