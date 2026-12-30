const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const migration=fs.readFileSync(path.join(root,'supabase/migrations/20261130135800_v461_vehicle_vin_public_consent.sql'),'utf8');
const ownerMigration=fs.readFileSync(path.join(root,'supabase/migrations/20261130140414_v461_owner_private_vin_rpc.sql'),'utf8');
const mobile=fs.readFileSync(path.join(root,'mobile/src/components/MarketplaceScreens.tsx'),'utf8');
const ownerSelect=fs.readFileSync(path.join(root,'mobile/src/lib/marketplace.ts'),'utf8');
const marketplace=ownerSelect;
const webVin=fs.readFileSync(path.join(root,'assets/vehicle/vin.js'),'utf8');
const webDetail=fs.readFileSync(path.join(root,'assets/marketplace/listing-detail.js'),'utf8');
const vm=require('node:vm');

test('partial listing updates omit an undefined VIN and never enable sharing implicitly',()=>{
  const window={};
  vm.runInNewContext(webVin,{window,document:{addEventListener(){}},navigator:{}});
  const payload=window.AUSTA_VEHICLE_VIN.payload;
  assert.deepEqual({...payload('cars',{})},{});
  assert.deepEqual({...payload('cars',{vin:undefined,vin_public:undefined})},{});
  assert.deepEqual({...payload('cars',{vin:'1HGCM82633A004352'})},{vin:'1HGCM82633A004352',vin_public:false});
  assert.deepEqual({...payload('cars',{vin:'',vin_public:true})},{vin:null,vin_public:false});
  assert.deepEqual({...payload('rent',{vin:'1HGCM82633A004352',vin_public:true})},{});
});

test('existing VINs remain private by default and explicit consent is owner writable only',()=>{
  assert.match(migration,/ADD COLUMN IF NOT EXISTS vin_public boolean NOT NULL DEFAULT false/);
  assert.match(migration,/GRANT INSERT \(vin_public\), UPDATE \(vin_public\) ON public\.vehicle_listings TO authenticated/);
  assert.match(migration,/REVOKE SELECT \(vin\) ON public\.vehicle_listings FROM anon/);
  assert.doesNotMatch(migration,/GRANT\s+(?:SELECT|INSERT|UPDATE)\s+ON\s+public\.vehicle_listings\s+TO\s+(?:anon|authenticated)/i);
  assert.match(migration,/CHECK \(NOT vin_public OR \(listing_type='sale' AND vin IS NOT NULL/);
  assert.match(ownerSelect,/vin_public,rental_type/);
  assert.doesNotMatch(ownerSelect,/seller_profile_id,vin,vin_public/);
  assert.match(ownerMigration,/REVOKE SELECT \(vin\) ON public\.vehicle_listings FROM authenticated/);
  assert.match(ownerMigration,/austa_get_owned_vehicle_listing_vin\(p_listing_id uuid\)[\s\S]*SECURITY DEFINER[\s\S]*SET search_path=''/);
  assert.match(ownerMigration,/l\.owner_id=\(SELECT auth\.uid\(\)\)/);
  assert.match(ownerMigration,/GRANT EXECUTE ON FUNCTION public\.austa_get_owned_vehicle_listing_vin\(uuid\) TO authenticated/);
  assert.match(marketplace,/austa_get_owned_vehicle_listing_vin/);
  assert.match(webDetail,/austa_get_owned_vehicle_listing_vin/);
  assert.match(webDetail,/if\(data&&c\.source==='vehicle'\)\{[\s\S]*?austa_get_owned_vehicle_listing_vin/);
  assert.match(webVin,/<a href="https:\/\/www\.google\.com\/search\?q=\$\{encodeURIComponent\(vin\)\}" target="_blank" rel="noopener noreferrer" aria-label="VIN üzrə Google-da axtar"/);
  assert.match(marketplace,/if\(auth\.user&&\(!listing\|\|listing\.owner_id===auth\.user\.id\)\)\{[\s\S]*?\.eq\('owner_id',auth\.user\.id\)\.maybeSingle\(\);[\s\S]*?if\(owned\.data\?\.owner_id===auth\.user\.id\)\{[\s\S]*?if\(category\.source==='vehicle'\)\{\s*const vin=await readOwnedVehicleVin\(client,id\);\s*listing\.vin=vin;/);
  assert.match(marketplace,/onVerifiedActor\?\.\(auth\.user\?\.id\|\|''\)/);
  assert.match(mobile,/getListing\(sb,category,String\(id\),preview=>[\s\S]*?verifiedId=>\{actorId=verifiedId;\}\)/);
  assert.doesNotMatch(mobile,/readOwnedVehicleVin\(sb,found\.id\)/,'the already verified owner-only VIN is not re-fetched by the screen');
  assert.match(webDetail,/const ownerColumns=\{vehicle: 'id,owner_id,listing_type,status[^']*vin_public,rental_type/);
  assert.doesNotMatch(webDetail,/vehicle: '[^']*\bvin,/);
  assert.match(mobile,/VIN kodunu elanda paylaş/);
  assert.match(mobile,/vin_public:category\.key==='cars'/);
});

test('public definer helper returns only a consented active sale VIN; feed DTO stays explicit',()=>{
  assert.match(migration,/CREATE OR REPLACE FUNCTION public\.austa_public_consented_vehicle_vin\(p_listing_id uuid\)[\s\S]*?SECURITY DEFINER[\s\S]*?SET search_path=''/);
  for(const condition of ["l.status='active'","l.expires_at>statement_timestamp()","l.listing_type='sale'","l.vin_public IS TRUE","l.vin ~ '"]) assert.ok(migration.includes(condition),condition);
  assert.match(migration,/REVOKE ALL ON FUNCTION public\.austa_public_consented_vehicle_vin\(uuid\) FROM PUBLIC/);
  assert.match(migration,/GRANT EXECUTE ON FUNCTION public\.austa_public_consented_vehicle_vin\(uuid\) TO anon, authenticated/);
  assert.match(migration,/WITH \(security_barrier=true, security_invoker=true\)/);
  assert.match(migration,/public\.austa_public_consented_vehicle_vin\(l\.id\)/);
  assert.match(ownerMigration,/REVOKE ALL ON FUNCTION public\.austa_get_owned_vehicle_listing_vin\(uuid\) FROM PUBLIC, anon/);
  assert.doesNotMatch(migration,/DISABLE ROW LEVEL SECURITY|DROP POLICY|TRUNCATE|DELETE\s+FROM/i);
  assert.match(webVin,/Google Images/);
  assert.match(webVin,/vin_public:Boolean\(vin&&input\.vin_public===true\)/);
});
