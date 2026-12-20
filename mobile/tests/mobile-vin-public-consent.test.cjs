const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const migration=fs.readFileSync(path.join(root,'../supabase/migrations/20261130135800_v461_vehicle_vin_public_consent.sql'),'utf8');
const ownerMigration=fs.readFileSync(path.join(root,'../supabase/migrations/20261130140414_v461_owner_private_vin_rpc.sql'),'utf8');
const marketplace=fs.readFileSync(path.join(root,'src/lib/marketplace.ts'),'utf8');
const screens=fs.readFileSync(path.join(root,'src/components/MarketplaceScreens.tsx'),'utf8');
test('VIN consent is opt-in, owner-scoped and public DTO filters active sale VIN only',()=>{
 assert.match(migration,/ADD COLUMN IF NOT EXISTS vin_public boolean NOT NULL DEFAULT false/);
 assert.match(migration,/GRANT INSERT \(vin_public\), UPDATE \(vin_public\) ON public\.vehicle_listings TO authenticated/);
 assert.doesNotMatch(migration,/GRANT\s+(?:SELECT|INSERT|UPDATE)\s+ON\s+public\.vehicle_listings\s+TO\s+(?:anon|authenticated)/i);
 assert.match(migration,/l\.status='active' AND l\.expires_at>statement_timestamp\(\)/);
 assert.match(migration,/'vin',public\.austa_public_consented_vehicle_vin\(l\.id\)/);
 assert.match(migration,/AND l\.status='active'[\s\S]*AND l\.expires_at>statement_timestamp\(\)[\s\S]*AND l\.listing_type='sale'[\s\S]*AND l\.vin_public IS TRUE/);
 assert.match(migration,/ADD CONSTRAINT vehicle_listings_public_vin_requires_sale/);
 assert.match(marketplace,/vin_public,rental_type/);
 assert.doesNotMatch(marketplace,/seller_profile_id,vin,vin_public/);
 assert.match(marketplace,/austa_get_owned_vehicle_listing_vin/);
 assert.match(ownerMigration,/l\.owner_id=\(SELECT auth\.uid\(\)\)/);
 assert.match(screens,/vin_public:category\.key==='cars'/);
 assert.match(screens,/VIN tarixçəsini yoxla/);
 assert.match(marketplace,/if\(auth\.user&&\(!listing\|\|listing\.owner_id===auth\.user\.id\)\)\{[\s\S]*?\.eq\('owner_id',auth\.user\.id\)[\s\S]*?const vin=await readOwnedVehicleVin\(client,id\);[\s\S]*?listing\.vin=vin/);
 assert.match(screens,/getListing\(sb,category,String\(id\),preview=>[\s\S]*?verifiedId=>\{actorId=verifiedId;\}\)/);
 assert.doesNotMatch(screens,/readOwnedVehicleVin\(sb,found\.id\)/,'the verified owner VIN must not be fetched twice');
 assert.match(screens,/accessibilityRole="link" accessibilityLabel="VIN üzrə Google-da axtar"[\s\S]*?Linking\.openURL\(urls\.web\)/);
});
test('public DTO remains a fixed allowlist and does not expose unconsented VIN',()=>{
 assert.match(migration,/jsonb_strip_nulls\(jsonb_build_object\([\s\S]*?'vin',public\.austa_public_consented_vehicle_vin\(l\.id\)/);
 assert.match(screens,/values\.vin_public==='true'/);
 assert.match(screens,/owner_id/);
});

const vm=require('node:vm');
const ts=require('typescript');
const currencyModule={exports:{}};
const currencyJs=ts.transpile(fs.readFileSync(path.join(root,'src/lib/currency.ts'),'utf8'),{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022});
vm.runInNewContext(`(function(exports,module){${currencyJs}\n})(module.exports,module)`,{module:currencyModule});
const marketplaceModule={exports:{}};
const marketplaceJs=ts.transpile(marketplace,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022});
vm.runInNewContext(`(function(exports,module,require){${marketplaceJs}\n})(module.exports,module,require)`,{module:marketplaceModule,require:name=>name==='./currency'?currencyModule.exports:require(name)});
const {CATEGORIES,getListing}=marketplaceModule.exports;
function detailClient({userId=null,publicRow=null,ownerRow=null,privateVin=null}={}){
 const tables=[],ownerScopes=[];
 const builder=(resolve)=>{const filters={};const q={select(){return q;},eq(key,value){filters[key]=value;return q;},order(){return q;},maybeSingle(){return Promise.resolve(resolve(filters));},then(resolveNext,reject){return Promise.resolve(resolve(filters)).then(resolveNext,reject);}};return q;};
 const client={
  tables,ownerScopes,
  auth:{getUser:async()=>userId?{data:{user:{id:userId}},error:null}:{data:{user:null},error:Object.assign(new Error('Auth session missing!'),{name:'AuthSessionMissingError'})}},
  from(table){tables.push(table);if(table==='austa_public_listing_feed')return builder(filters=>({data:publicRow&&publicRow.id===filters.id&&publicRow.source===filters.source&&publicRow.category===filters.category?publicRow:null,error:null}));if(table==='listing_media'||table==='marketplace_listing_media'||table==='service_provider_media'||table==='auto_dealer_media')return builder(()=>({data:[],error:null}));return builder(filters=>{ownerScopes.push({table,...filters});return {data:ownerRow&&filters.id===ownerRow.id&&filters.owner_id===userId?ownerRow:null,error:null};});},
  rpc:async(name)=>name==='austa_get_owned_vehicle_listing_vin'?{data:privateVin,error:null}:{data:null,error:null}
 };
 return client;
}
function feedRow(category,status='active'){const id='listing-'+category.key;return {id,source:category.source,category:category.key,status,owner_id:'owner-1',payload:{owner_id:'owner-1',title:'TEST public listing',listing_type:category.key==='cars'?'sale':undefined,vin_public:false},published_at:'2026-11-30T00:00:00Z',expires_at:'2027-11-30T00:00:00Z'};}
function ownerRow(category,status='active'){return {...feedRow(category,status),vin_public:false};}

test('public detail query supports anonymous, owner, and non-owner for all 17 categories',async()=>{
 assert.equal(CATEGORIES.length,17);
 for(const category of CATEGORIES){
  const publicItem=feedRow(category);
  const guest=detailClient({publicRow:publicItem});
  const guestDetail=await getListing(guest,category,publicItem.id);
  assert.equal(guestDetail?.id,publicItem.id,category.key+' guest public detail');
  assert.equal(guestDetail?.status,'active',category.key+' guest active status');
  assert.ok(guest.tables.includes(category.mediaTable),category.key+' public media relation loaded');
  assert.ok(!guest.ownerScopes.length,category.key+' guest cannot query owner projection');

  const owner=detailClient({userId:'owner-1',publicRow:publicItem,ownerRow:ownerRow(category),privateVin:category.key==='cars'?'1HGCM82633A004352':null});
  const ownerDetail=await getListing(owner,category,publicItem.id);
  assert.equal(ownerDetail?.id,publicItem.id,category.key+' owner public detail');
  assert.equal(owner.ownerScopes.length,1,category.key+' owner fallback is scoped');
  assert.equal(owner.ownerScopes[0].owner_id,'owner-1',category.key+' owner_id filter');
  if(category.key==='cars')assert.equal(ownerDetail.vin,'1HGCM82633A004352','owner receives private VIN only via owner RPC');

  const nonOwner=detailClient({userId:'other-user',publicRow:publicItem});
  const nonOwnerDetail=await getListing(nonOwner,category,publicItem.id);
  assert.equal(nonOwnerDetail?.id,publicItem.id,category.key+' non-owner can read public detail');
  assert.ok(!nonOwner.ownerScopes.length,category.key+' non-owner receives no owner projection');
 }
});
test('owner can read own protected draft detail; anon and cross-user remain denied',async()=>{
 for(const category of CATEGORIES){
  const draft=feedRow(category,'draft');
  const owner=detailClient({userId:'owner-1',publicRow:null,ownerRow:ownerRow(category,'draft')});
  assert.equal((await getListing(owner,category,draft.id))?.status,'draft',category.key+' owner draft');
  assert.equal(owner.ownerScopes[0]?.owner_id,'owner-1',category.key+' owner draft scope');
  const guest=detailClient({publicRow:null});
  assert.equal(await getListing(guest,category,draft.id),null,category.key+' guest draft denied');
  const nonOwner=detailClient({userId:'other-user',publicRow:null,ownerRow:ownerRow(category,'draft')});
  assert.equal(await getListing(nonOwner,category,draft.id),null,category.key+' cross-user draft denied');
  assert.equal(nonOwner.ownerScopes[0]?.owner_id,'other-user',category.key+' non-owner DB query remains owner-scoped');
 }
});

test('active public detail renders before a slow auth lookup; private owner data remains gated',async()=>{
 const category=CATEGORIES.find(row=>row.key==='cars'),publicRow=feedRow(category);
 const client=detailClient({publicRow});
 let finishAuth;client.auth.getUser=()=>new Promise(resolve=>{finishAuth=resolve;});
 let preview,finished=false,actor;
 const result=getListing(client,category,publicRow.id,row=>{preview=row;},id=>{actor=id;}).then(row=>{finished=true;return row;});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(preview?.id,publicRow.id);assert.equal(preview.status,'active');assert.equal(finished,false);
 assert.equal(client.ownerScopes.length,0);assert.equal(preview.vin,undefined);
 assert.ok(client.tables.includes(category.mediaTable),'authorized public media query starts before slow auth completes');
 assert.equal(actor,undefined,'actor is not verified yet');
 finishAuth({data:{user:null},error:null});
 assert.equal((await result).id,publicRow.id);assert.equal(actor,'');
 assert.equal(client.tables.filter(table=>table===category.mediaTable).length,1,'media read is not repeated');
});
