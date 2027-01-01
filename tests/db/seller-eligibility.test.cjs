const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const {randomUUID,createHash}=require('node:crypto');
let PGlite;
// Pure source mutation children exercise the exact same runtime assertions
// without allocating a second PostgreSQL WASM VM. SQL mutation children still
// bootstrap the full database and execute the original SQL contracts.
const staticMutationChild=process.env.P2A_CHILD==='1'&&process.env.P2A_STATIC_CHILD==='1';
const root=path.resolve(__dirname,'../..');
const fixture=fs.readFileSync(path.join(__dirname,'fixtures/pre-p12a-contract.sql'),'utf8');
const migrationPath=path.join(root,'supabase/migrations/20261101000000_p12a_seller_eligibility_guard.sql');
const reviewedMigration=fs.readFileSync(migrationPath,'utf8');
let migration=reviewedMigration;
if(process.env.P12A_MUTATION==='status')migration=migration.replaceAll("      AND sp.status = 'active'\n",'');
else if(process.env.P12A_MUTATION==='verification')migration=migration.replaceAll("\n      AND sp.verification_status = 'verified'",'');
else if(process.env.P12A_MUTATION)throw Error('Unknown mutation');
const owner='11111111-1111-4111-8111-111111111111',foreign='22222222-2222-4222-8222-222222222222',admin='33333333-3333-4333-8333-333333333333';
const groups=[
 {label:'Vehicle Cars',table:'vehicle_listings',business:'dealer',listing:'sale'},
 {label:'Vehicle Rent',table:'vehicle_listings',business:'dealer',listing:'rent'},
 {label:'Marketplace',table:'marketplace_listings',business:'store'},
 {label:'Service',table:'service_provider_listings',business:'service',provider:'service'},
 {label:'Usta',table:'service_provider_listings',business:'usta',provider:'usta'},
 {label:'Auto Dealer',table:'auto_dealer_listings',business:'dealer'}
];
const guarded=['austa_validate_auto_dealer_seller_profile','austa_validate_marketplace_seller_profile','austa_validate_service_seller_profile','austa_validate_vehicle_seller_profile'];
let db,beforeCatalog,afterCatalog,baselinePermission,legacy;
async function catalog(connection=db){
 return {functions:(await connection.query("SELECT p.oid::text,p.proname,p.prosrc,p.prosecdef,p.proowner::text,p.proacl::text,p.proconfig FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' ORDER BY p.proname")).rows,
 triggers:(await connection.query("SELECT oid::text,tgname,tgfoid::text,pg_get_triggerdef(oid,true) AS definition,tgenabled FROM pg_trigger WHERE NOT tgisinternal ORDER BY tgname")).rows,
 constraints:(await connection.query("SELECT conname,convalidated,pg_get_constraintdef(oid,true) AS definition FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY conname")).rows,
 policies:(await connection.query('SELECT * FROM pg_policies ORDER BY tablename,policyname')).rows,
 grants:(await connection.query("SELECT * FROM information_schema.column_privileges WHERE table_schema='public' ORDER BY table_name,column_name,grantee,privilege_type")).rows};
}
async function seller(group,status='active',verification='verified',sellerOwner=owner,business=group.business){
 const id=randomUUID();await db.query('INSERT INTO public.seller_profiles(id,owner_id,business_type,status,verification_status,display_name,country_code) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,sellerOwner,business,status,verification,'Synthetic business','AZ']);return id;
}
async function insert(group,sellerId,sellerOwner=owner,extra={}){
 const row={id:randomUUID(),owner_id:sellerOwner,seller_profile_id:sellerId,status:group.table==='vehicle_listings'?'draft':'inactive',...(group.provider?{provider_type:group.provider}:{}),...(group.listing?{listing_type:group.listing}:{}),...extra};
 const keys=Object.keys(row);return (await db.query(`INSERT INTO public.${group.table}(${keys.join(',')}) VALUES(${keys.map((_,i)=>'$'+(i+1)).join(',')}) RETURNING *`,keys.map(k=>row[k]))).rows[0];
}
async function user(id=owner,role='authenticated'){await db.exec('SET ROLE '+role);await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[id]);}
async function reset(){await db.exec('RESET ROLE');await db.exec("SELECT set_config('request.jwt.claim.sub','',false)");}
async function rejected(operation,code){
 await db.exec('SAVEPOINT rejected_operation');let caught;
 try{await operation();}catch(error){caught=error;}
 await db.exec('ROLLBACK TO SAVEPOINT rejected_operation; RELEASE SAVEPOINT rejected_operation');
 assert.ok(caught,'operation unexpectedly accepted');if(code)assert.equal(caught.code,code);return caught;
}
async function scenario(operation){await db.exec('BEGIN');try{await operation();}finally{await db.exec('ROLLBACK');await reset();}}
before(async()=>{
 if(staticMutationChild)return;
 ({PGlite}=require(process.env.P12A_PGLITE_MODULE||'@electric-sql/pglite'));
 db=new PGlite();await db.exec(fixture);
 // The supplied invoker guard cannot read the deliberately restricted owner column.
 await db.exec('BEGIN');const id=await seller(groups[0]);await user();
 try{await insert(groups[0],id);}catch(e){baselinePermission=e.code;}
 await db.exec('ROLLBACK');await reset();
 // Seed pre-existing ineligible associations using the original supplied guards.
 legacy=[];for(const group of groups){const id=await seller(group,'pending','unverified');const row=await insert(group,id);legacy.push({group,seller:id,id:row.id});}
 beforeCatalog=await catalog();await db.exec(migration);afterCatalog=await catalog();
});
after(async()=>{await db?.close();});

test('documented invoker/private-column dependency reproduced before migration',()=>assert.equal(baselinePermission,'42501'));
for(const group of groups){
 test(`${group.label}: eligible owned correct type active+verified (Official none) accepted`,()=>scenario(async()=>{
  const id=await seller(group);await user();const row=await insert(group,id);assert.equal(row.seller_profile_id,id);assert.equal(row.status,group.table==='vehicle_listings'?'draft':'inactive');
 }));
 test(`${group.label}: NULL seller association accepted`,()=>scenario(async()=>{await user();const row=await insert(group,null);assert.equal(row.seller_profile_id,null);}));
 test(`${group.label}: foreign seller owner rejected`,()=>scenario(async()=>{const id=await seller(group,'active','verified',foreign);await user();await rejected(()=>insert(group,id),'P0001');}));
 test(`${group.label}: fabricated owner cannot make definer read a foreign seller`,()=>scenario(async()=>{
  const id=await seller(group,'active','verified',foreign);await user();const e=await rejected(()=>insert(group,id,foreign),'P0001');assert.match(e.message,/məxsus deyil/);
 }));
 test(`${group.label}: nonexistent UUID rejected`,()=>scenario(async()=>{await user();await rejected(()=>insert(group,randomUUID()),'P0001');}));
 for(const business of ['dealer','store','service','usta'].filter(x=>x!==group.business))test(`${group.label}: incompatible ${business} rejected`,()=>scenario(async()=>{
  const id=await seller(group,'active','verified',owner,business);await user();await rejected(()=>insert(group,id),'P0001');
 }));
 for(const [status,verification] of [['pending','verified'],['pending','unverified'],['active','unverified'],['active','pending'],['active','rejected'],['active','revoked'],['suspended','verified'],['suspended','revoked'],['pending','pending']]){
  for(const operation of ['INSERT','UPDATE'])test(`${group.label}: ineligible ${status}/${verification} ${operation} rejected`,()=>scenario(async()=>{
   const id=await seller(group,status,verification);let row;
   if(operation==='UPDATE'){await user();row=await insert(group,null);}else await user();
   await rejected(()=>operation==='INSERT'?insert(group,id):db.query(`UPDATE public.${group.table} SET seller_profile_id=$1 WHERE id=$2`,[id,row.id]),'P0001');
   const count=(await db.query(`SELECT count(*)::int AS n FROM public.${group.table} WHERE seller_profile_id=$1`,[id])).rows[0].n;assert.equal(count,0);
  }));
 }
 test(`${group.label}: losing eligibility retains association; explicit revalidation rejects`,()=>scenario(async()=>{
  const id=await seller(group);await user();const row=await insert(group,id);await reset();await db.query("UPDATE public.seller_profiles SET status='suspended',verification_status='revoked' WHERE id=$1",[id]);
  assert.equal((await db.query(`SELECT seller_profile_id FROM public.${group.table} WHERE id=$1`,[row.id])).rows[0].seller_profile_id,id);
  await user();await rejected(()=>db.query(`UPDATE public.${group.table} SET seller_profile_id=seller_profile_id WHERE id=$1`,[row.id]),'P0001');
  await rejected(()=>db.query(`UPDATE public.${group.table} SET owner_id=owner_id WHERE id=$1`,[row.id]),'P0001');
  await db.query(`UPDATE public.${group.table} SET note='unrelated edit' WHERE id=$1`,[row.id]);
  await db.query(`UPDATE public.${group.table} SET status='active' WHERE id=$1`,[row.id]);
  assert.equal((await db.query(`SELECT seller_profile_id FROM public.${group.table} WHERE id=$1`,[row.id])).rows[0].seller_profile_id,id);
  await db.query(`UPDATE public.${group.table} SET seller_profile_id=NULL WHERE id=$1`,[row.id]);
  assert.equal((await db.query(`SELECT seller_profile_id FROM public.${group.table} WHERE id=$1`,[row.id])).rows[0].seller_profile_id,null);
 }));
 test(`${group.label}: eligible association can switch to a different eligible owned profile`,()=>scenario(async()=>{
  const a=await seller(group),b=await seller(group);await user();const row=await insert(group,a);await db.query(`UPDATE public.${group.table} SET seller_profile_id=$1 WHERE id=$2`,[b,row.id]);
  assert.equal((await db.query(`SELECT seller_profile_id FROM public.${group.table} WHERE id=$1`,[row.id])).rows[0].seller_profile_id,b);
 }));
 test(`${group.label}: existing promotion INSERT and UPDATE guards still enforce standard`,()=>scenario(async()=>{
  const id=await seller(group);await user();const row=await insert(group,id,owner,{promotion_type:'premium',promotion_started_at:'2026-01-01',promotion_until:'2027-01-01',last_boosted_at:'2026-01-01'});
  assert.equal(row.promotion_type,'standard');for(const key of ['promotion_started_at','promotion_until','last_boosted_at'])assert.equal(row[key],null);
  for(const [key,value] of [['promotion_type','premium'],['promotion_started_at','2026-01-01'],['promotion_until','2027-01-01'],['last_boosted_at','2026-01-01']])await rejected(()=>db.query(`UPDATE public.${group.table} SET ${key}=$1 WHERE id=$2`,[value,row.id]),'P0001');
 }));
}
test('Service provider_type change rechecks existing business compatibility',()=>scenario(async()=>{
 const service=groups.find(g=>g.label==='Service'),id=await seller(service);await user();const row=await insert(service,id);
 await rejected(()=>db.query("UPDATE public.service_provider_listings SET provider_type='usta' WHERE id=$1",[row.id]),'P0001');
 await reset();const usta=await seller(groups.find(g=>g.label==='Usta'));await user();await db.query("UPDATE public.service_provider_listings SET provider_type='usta',seller_profile_id=$1 WHERE id=$2",[usta,row.id]);
}));
test('existing ineligible rows remain unchanged after migration, no backfill/detachment',async()=>{
 for(const row of legacy)assert.equal((await db.query(`SELECT seller_profile_id FROM public.${row.group.table} WHERE id=$1`,[row.id])).rows[0].seller_profile_id,row.seller);
});
test('function OIDs/owners/ACLs preserved; only four audited functions changed',()=>{
 assert.equal(afterCatalog.functions.length,beforeCatalog.functions.length);
 for(const old of beforeCatalog.functions){const current=afterCatalog.functions.find(x=>x.proname===old.proname);assert.equal(current.oid,old.oid);assert.equal(current.proowner,old.proowner);assert.equal(current.proacl,old.proacl);
  if(guarded.includes(old.proname)){assert.equal(current.prosecdef,true);assert.deepEqual(current.proconfig,['search_path=""']);}else assert.deepEqual(current,old);
 }
});
test('all trigger names/bindings/event columns, FK RESTRICT rules, RLS and grants preserved',()=>{
 for(const key of ['triggers','constraints','policies','grants'])assert.deepEqual(afterCatalog[key],beforeCatalog[key]);
 const fks=afterCatalog.constraints.filter(c=>c.conname.endsWith('_seller_owner_fkey'));assert.equal(fks.length,4);for(const c of fks){assert.ok(c.convalidated);assert.match(c.definition,/FOREIGN KEY \(seller_profile_id, owner_id\).*REFERENCES seller_profiles\(id, owner_id\) ON DELETE RESTRICT/);}
});
for(const role of ['authenticated','anon'])test(`${role}: private seller columns and select(*) remain unavailable`,()=>scenario(async()=>{
 const id=await seller(groups[0]);await user(owner,role);
 for(const column of ['owner_id','verified_by','official_reviewed_by','*'])await rejected(()=>db.query(`SELECT ${column} FROM public.seller_profiles WHERE id=$1`,[id]),'42501');
 const row=(await db.query('SELECT id,business_type,status,verification_status,official_status FROM public.seller_profiles WHERE id=$1',[id])).rows[0];assert.equal(row.id,id);assert.ok(!Object.hasOwn(row,'owner_id'));
}));
test('trigger function cannot be invoked as a normal public data-returning RPC',()=>scenario(async()=>{await user();await rejected(()=>db.query('SELECT public.austa_validate_vehicle_seller_profile()'));}));
test('untrusted search_path/temp names cannot replace the authoritative seller lookup',()=>scenario(async()=>{
 const id=await seller(groups[0],'active','unverified');await user();await db.exec('CREATE TEMP TABLE seller_profiles(id uuid,owner_id uuid,business_type text,status text,verification_status text)');
 await db.query("INSERT INTO pg_temp.seller_profiles VALUES($1,$2,'dealer','active','verified')",[id,owner]);await db.exec('SET search_path=pg_temp,public');await rejected(()=>insert(groups[0],id),'P0001');
}));
test('unchanged admin approve/revoke lifecycle works with the eligibility guard',()=>scenario(async()=>{
 await db.query("INSERT INTO public.profiles VALUES($1,'admin',true)",[admin]);const id=await seller(groups[0],'pending','pending');
 await db.query("INSERT INTO public.seller_verification_applications(id,seller_profile_id,owner_id,status,submitted_at)VALUES($1,$2,$3,'submitted',now())",[randomUUID(),id,owner]);
 await user(admin);await db.query("SELECT public.admin_review_seller_profile($1,'approve')",[id]);await user(owner);const listing=await insert(groups[0],id);
 await user(admin);await db.query("SELECT public.admin_review_seller_profile($1,'revoke')",[id]);await reset();
 const state=(await db.query('SELECT status,verification_status FROM public.seller_profiles WHERE id=$1',[id])).rows[0];assert.deepEqual(state,{status:'suspended',verification_status:'revoked'});
 assert.equal((await db.query('SELECT seller_profile_id FROM public.vehicle_listings WHERE id=$1',[listing.id])).rows[0].seller_profile_id,id);
 await user(owner);await rejected(()=>db.query('UPDATE public.vehicle_listings SET seller_profile_id=seller_profile_id WHERE id=$1',[listing.id]),'P0001');
}));
test('migration reapplies idempotently without changing catalog/rows',async()=>{
 const before=await catalog();await db.exec(migration);assert.deepEqual(await catalog(),before);
});
for(const drift of ['missing-trigger','wrong-update-columns','unprivileged-function-owner','function-body-drift'])test(`migration preflight fails atomically on ${drift}`,async()=>{
 const isolated=new PGlite();try{
  await isolated.exec(fixture);
  if(drift==='missing-trigger')await isolated.exec('DROP TRIGGER austa_vehicle_seller_profile_guard ON public.vehicle_listings');
  if(drift==='wrong-update-columns')await isolated.exec('DROP TRIGGER austa_service_seller_profile_guard ON public.service_provider_listings; CREATE TRIGGER austa_service_seller_profile_guard BEFORE INSERT OR UPDATE OF seller_profile_id,owner_id ON public.service_provider_listings FOR EACH ROW EXECUTE FUNCTION public.austa_validate_service_seller_profile()');
  if(drift==='unprivileged-function-owner')await isolated.exec('CREATE ROLE unsuitable_owner; ALTER FUNCTION public.austa_validate_vehicle_seller_profile() OWNER TO unsuitable_owner');
  if(drift==='function-body-drift'){const original=fixture.match(/CREATE OR REPLACE FUNCTION public\.austa_validate_vehicle_seller_profile\(\)[\s\S]*?\$function\$;/)[0];await isolated.exec(original.replace('    SELECT sp.business_type','    PERFORM 1;\n    SELECT sp.business_type'));}
  const before=await catalog(isolated);await assert.rejects(isolated.exec(migration),/P1.2A preflight/);await isolated.exec('ROLLBACK');assert.deepEqual(await catalog(isolated),before);
 }finally{await isolated.close();}
});
test('migration is functions-only; reviewed SQL, managed fields and protected runtime remain intact',()=>{
 assertP2D1Configuration();
 const definitions=[...reviewedMigration.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\(/g)].map(m=>m[1]).sort();assert.deepEqual(definitions,[...guarded].sort());
 assert.ok(!/\b(?:DROP\s+(?:TRIGGER|FUNCTION|TABLE)|ALTER\s+(?:TABLE|POLICY)|GRANT\b|REVOKE\b|CREATE\s+TRIGGER)/i.test(reviewedMigration.replace(/--[^\n]*/g,'')));
 const base='3a4d0f0138ff8b6d30341dfa0ab3dd007a349a9c';
 assert.equal(reviewedMigration,cp.execFileSync('git',['show',base+':supabase/migrations/20261101000000_p12a_seller_eligibility_guard.sql'],{cwd:root,encoding:'utf8'}));
 // The reviewed P1.6 backend test/mock update is not production implementation.
 // Keep unrelated backend paths protected; the exact P2.D.1 config files
 // excluded below are independently fingerprinted, never directory-exempted.
 // P2.C: reviewed exact production paths and dedicated tests remain byte-pinned.
 // V4.24.5 adapter and V4.24.6 support paths are excluded only by exact name and full-content SHA.
 require('../helpers/server-key-baseline.cjs').assertConfig();
 const cardBaseline=require('../helpers/homepage-baseline.cjs');assert(cardBaseline.isReviewedFile('assets/marketplace/listing-cards.css'));assert(cardBaseline.isReviewedFile('assets/marketplace/listing-cards.js'));
 const protectedPaths=['backend',':(exclude)backend/a-usta56/tools/v453-final-e2e.ps1',':(exclude)backend/a-usta56/tools/v4222-test-runner.ps1',':(exclude)backend/a-usta56/tools/v4224-functional-e2e.mjs',':(exclude)backend/a-usta56/tools/v4224-load-test.sql',':(exclude)backend/a-usta56/tools/v414-listing-e2e.mjs',':(exclude)backend/a-usta56/tools/v414-listing-e2e.ps1',':(exclude)backend/a-usta56/src/config/privileged-fetch.ts',':(exclude)backend/a-usta56/tests/privileged-fetch.test.ts',':(exclude)backend/a-usta56/src/config/supabase.ts',':(exclude)backend/a-usta56/src/authority/worker.ts',':(exclude)backend/a-usta56/tests/durable-uploads.test.ts',':(exclude)backend/a-usta56/src/authority/reconcile-uploads.ts',':(exclude)backend/a-usta56/src/authority/upload-reservations.ts',':(exclude)backend/a-usta56/src/authority/durable-quotas.ts',':(exclude)backend/a-usta56/src/config/server.ts',':(exclude)backend/a-usta56/src/routes/provider-service-tariffs.ts',':(exclude)backend/a-usta56/src/services/provider-service-pricing.ts',':(exclude)backend/a-usta56/.env.example',':(exclude)backend/a-usta56/src/config/cors.ts',':(exclude)backend/a-usta56/src/config/env.ts',':(exclude)backend/a-usta56/tests/cors.test.ts',':(exclude)backend/a-usta56/src/diagnostics/foundation.ts',':(exclude)backend/a-usta56/src/diagnostics/admission.ts',':(exclude)backend/a-usta56/src/routes/listing-media.ts',':(exclude)backend/a-usta56/package.json',':(exclude)backend/a-usta56/package-lock.json',':(exclude)backend/a-usta56/tools/test-auth-bootstrap.mjs',':(exclude)backend/a-usta56/tools/test-auth-bootstrap.test.mjs',':(exclude)backend/a-usta56/src/notifications/push-worker.ts',':(exclude)backend/a-usta56/src/notifications/worker.ts',':(exclude)backend/a-usta56/src/notifications/worker-gate.ts',':(exclude)supabase/migrations/20261201100000_v474_notification_outbox_realtime.sql',':(exclude)backend/a-usta56/.gitignore',':(exclude)backend/a-usta56/src/routes/service-orders.ts',':(exclude)backend/a-usta56/src/validation/service-orders.ts',':(exclude)backend/a-usta56/tests/service-orders.test.ts',':(exclude)backend/a-usta56/tests/provider-service-tariffs.test.ts',':(exclude)backend/a-usta56/src/payments/provider.ts',':(exclude)backend/a-usta56/tests/payment-provider.test.ts',':(exclude)backend/a-usta56/tests/listing-media.test.ts',':(exclude)backend/a-usta56/src/routes/google-places.ts',':(exclude)backend/a-usta56/tests/google-places.test.ts',':(exclude)backend/a-usta56/src/payments/charging-subscription-provider.ts',':(exclude)backend/a-usta56/tests/charging-subscription-provider.test.ts','assets/marketplace/seller-verification.js','assets/marketplace/seller-identity.js',':(exclude)assets/marketplace/seller-page.js',':(exclude)assets/marketplace/category-filters.js','assets/marketplace/seller-page.js','assets/marketplace/category-filters.js',...require('../helpers/homepage-baseline.cjs').v4245ExactScopeExclusions,...require('../helpers/homepage-baseline.cjs').v4246ExactScopeExclusions,...require('../helpers/homepage-baseline.cjs').v4251ExactScopeExclusions,...require('../helpers/homepage-baseline.cjs').v4252ExactScopeExclusions,...require('../helpers/homepage-baseline.cjs').v4253ExactScopeExclusions,...require('../helpers/homepage-baseline.cjs').v4254ExactScopeExclusions];
 require('../helpers/homepage-baseline.cjs').assertV4246Files();
 require('../helpers/homepage-baseline.cjs').assertV42410Files();
 assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'backend/a-usta56/src/routes/whatsapp-support.ts'))).digest('hex'),'7ca5f6c004b0762c0a5963dcd051af2960504c351398444a1a5a7a3f4d3a5b52','exact V4.24.6 WhatsApp customer-support route');
 assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'backend/a-usta56/tests/whatsapp-support.test.ts'))).digest('hex'),'71feb0334fa16bd51bfe6a769e279e201c9e3820403f64aa0a02a977c46de4a2','exact V4.24.6 WhatsApp route tests');
 assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'backend/a-usta56/src/notifications/whatsapp-business.ts'))).digest('hex'),'7d23594b0d435cb06abc4a9c43946a697f312f76b8e7216a13e694a6c6fdf187','exact V4.24.5 WhatsApp notification adapter');
 assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'backend/a-usta56/tests/whatsapp-business.test.ts'))).digest('hex'),'957a695ab4205feeb48febf732fc9071125884bf3b3a92231fe689d5f87f9c50','exact V4.24.5 WhatsApp adapter contract');
 // V4.22.5 operational TEST runner is a dedicated tool; do not treat its implementation as protected backend runtime.
 protectedPaths.splice(protectedPaths.indexOf(':(exclude)backend/a-usta56/tools/v414-listing-e2e.mjs'),0,':(exclude)backend/a-usta56/tools/v4225-live-e2e.mjs');
 // V4.7.4 notification code is excluded only by exact paths and pinned full-content hashes.
 const v474NotificationFiles=[
  ['backend/a-usta56/src/notifications/push-worker.ts','0810b98465c5627b3d64de2b8b55e4ae7e343444ff8bf65c37ef8b8b31036d58'],
  ['backend/a-usta56/src/notifications/worker-gate.ts','f6ba58b0ecde70a3baf63fd7db3a200e6cc8d0684b276c7e3fa1f90868640dcc'],
  ['backend/a-usta56/src/notifications/worker.ts','e2faffec71d8e0e4cad1f4576aa319d4f8440eeae140525aa1e9cd364c733228'],
  ['supabase/migrations/20261201100000_v474_notification_outbox_realtime.sql','0d421481858793d8b868a6d039d089588e7ce4fd7021328be300da58c27d5332']
 ];
 assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,'backend/a-usta56/tests/provider-service-tariffs.test.ts'))).digest('hex'),'3526515868beca7de98a541b9f46552159f499de3806e8d253a0139946fe6fcb','exact V4.24.3 provider tariff route test');
 for(const [file,sha] of v474NotificationFiles)assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),sha,'exact V4.7.4 notification artifact: '+file);
 // V4.6.1 exact, reviewed vehicle return projection; full file SHA keeps the scope narrow.
 assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,'assets/marketplace/listing-publish.js'))).digest('hex'),'452000de9704a34f5897282449ace39dd41652bced5bc8962afc4eb2cd2c51d2','V4.23 exact idempotent listing attempt coordinator');
 // Exact approved Phase 1 mounting delta; all other Seller bytes remain fingerprinted.
 require('../helpers/personal-account-baseline.cjs').assertSellerMount(fs.readFileSync(path.join(root,'assets/marketplace/seller-verification.js'),'utf8'));
 protectedPaths.splice(protectedPaths.indexOf('assets/marketplace/seller-verification.js'),1);
 assert(cardBaseline.isReviewedFile('assets/marketplace/seller-identity.js'),'exact reviewed public identity cache');
 protectedPaths.splice(protectedPaths.indexOf('assets/marketplace/seller-identity.js'),1);
 for(const file of ["backend/a-usta56/src/notifications/listing-review-vision.ts", "backend/a-usta56/src/notifications/listing-review-worker.ts", "backend/a-usta56/src/routes/listing-review-admin.ts", "backend/a-usta56/tests/listing-review-worker.test.ts", "backend/listing-vision/Dockerfile", "backend/listing-vision/app.py", "backend/listing-vision/prepare_model.py", "backend/listing-vision/requirements.txt", "backend/listing-vision/test_app.py"]){assert(cardBaseline.isReviewedFile(file),'exact reviewed moderation path: '+file);protectedPaths.push(':(exclude)'+file);}
 assert(cardBaseline.isReviewedFile('backend/a-usta56/src/config/read-pool.ts'),'exact V4.67 read-only admission helper');protectedPaths.push(':(exclude)backend/a-usta56/src/config/read-pool.ts');
 assert.equal(cp.execFileSync('git',['diff',base,'--',...protectedPaths],{cwd:root,encoding:'utf8'}),'');
 assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,'backend/a-usta56/tools/v453-final-e2e.ps1'))).digest('hex'),'5378e74aacff518df1ab3c009682cb7cc50e21c10896e0e372271fabb6bc03d0','exact V453 disposable TEST E2E script');
 const v414RunnerFiles=[['backend/a-usta56/tools/v414-listing-e2e.mjs','4d30abd211ded300032c75e76cd7d2b8bf0489d2eb83223bae41f81784c18a41'],['backend/a-usta56/tools/v414-listing-e2e.ps1','60158e073021941755af941b1e7e2a107efa9fa58715cd9afeef7b35071fce5a'],['tests/v414-listing-e2e-runner.test.cjs','c8f1375e9304eb0e5bc01a9a9dc12761d5aea3dd10104063786aa00ee3793a6e']];
 for(const [file,sha] of v414RunnerFiles)assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),sha,'exact V4.14.4 TEST runner file: '+file);
 for(const file of cp.execFileSync('git',['ls-files','-z','--',...protectedPaths],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean)){
  assert.deepEqual(fs.readFileSync(path.join(root,file)),cp.execFileSync('git',['show',base+':'+file],{cwd:root}),file);
 }
 const approvedTest='backend/a-usta56/tests/listing-media.test.ts';
 // E.2A remains byte-pinned; V4.33 changes exactly one source-preservation
 // assertion into three assertions for overlapping media and final rechecks.
 const v448MediaTest=fs.readFileSync(path.join(root,approvedTest),'utf8');
 assert.equal(createHash('sha256').update(v448MediaTest).digest('hex'),"08fb67fb7ffddd0a708fe00240f0dc166bf9d436fb997dd2a16d93597694a796",'exact V4.48 seller identity/media contract');
 // Restore exactly the V4.48 parallel seller hydration assertion before checking all historical pins.
 const v448MediaAssertion="  assert.match(seller, /await Promise\\.all\\(\\[hydrateCards\\(eligible\\),window\\.AUSTA_SELLER_IDENTITY\\?\\.hydrate\\?\\.\\(eligible\\)\\]\\);\\s*if\\(!active\\(state\\)\\|\\|controller\\.signal\\.aborted\\)return;/);";
 assert.equal(v448MediaTest.split(v448MediaAssertion).length,2,'exact single V4.48 seller media-test delta');
 const currentMediaTest=v448MediaTest.replace(v448MediaAssertion,"  assert.match(seller, /await hydrateCards\\(eligible\\);/);");
 assert.equal(createHash('sha256').update(currentMediaTest).digest('hex'),'186f4f58514a6fa1ee3c94ecb2175cdbe97c4aedcde59ba58e4136ea4c5c72aa','exact V4.38 authorized seller media contract');
 // Restore only the exact V4.38 public-feed adapter assertion delta to verify V4.33 and E.2A.
 const v438MediaAssertion="  assert.match(seller, /await hydrateCards\\(eligible\\);/);\n  assert.match(seller, /api\\?\\.hydrateVehicleCardMedia\\?\\.\\(rows\\.filter\\(r=>r\\._source==='vehicle'\\)\\)/);\n  assert.match(seller, /const eligible=consumed\\.filter\\(row=>row\\?\\.id&&row\\.status==='active'&&row\\.payload\\?\\.seller_profile_id===state\\.id/);";
 assert.equal(currentMediaTest.split(v438MediaAssertion).length,2,'exact single V4.38 seller media-test delta');
 const reviewedMediaTest=currentMediaTest.replace(v438MediaAssertion,"  assert.ok(seller.includes(\"await api.hydrateVehicleCardMedia(eligible)\"));");
 assert.equal(createHash('sha256').update(reviewedMediaTest).digest('hex'),'f1541429ad7fdf963932e930e0b1047c598ca9fb0beb29d3751825a1d45ae0d3','exact V4.33 authorized parallel detail media contract');
 const v433MediaAssertion="  assert.match(detail, /\\[row\\]=await Promise\\.all\\(\\[hooks\\.hydrate\\(row\\),identity\\]\\);check\\(c\\);\\s*const fresh=await read\\(c\\);if\\(!fresh\\)return unavailable\\(c\\);/);\n  assert.match(detail, /fresh\\.seller_profile_id!==row\\.seller_profile_id\\|\\|fresh\\[c\\.config\\.field\\]!==row\\[c\\.config\\.field\\]/);\n  assert.match(detail, /await actor\\(c\\);check\\(c\\);\\s*const item=/);";
 assert.equal(reviewedMediaTest.split(v433MediaAssertion).length,2,'exact single V4.33 media-test delta');
 const restoredMediaTest=reviewedMediaTest.replace(v433MediaAssertion,"  assert.ok(detail.includes(\"row=await hooks.hydrate(row);check(c);\"));");
 assert.equal(createHash('sha256').update(restoredMediaTest).digest('hex'),'c201de5d6ccbfc41303acb398313b1b44f6c32a711b82f55903f51c0471f4555','historical E.2A media test remains byte-identical outside V4.33 delta');
 // V4.3.14 adds exactly one fail-closed provider adapter and its test. Keep
 // them exact-path exceptions and fingerprint their reviewed contents.
 const reviewedPaymentFiles=[
  ['backend/a-usta56/src/payments/provider.ts','ce539a560a8c385e2a00436f9d5c02c841e5796e9b0bc70e4a80768735873d46'],
  ['backend/a-usta56/tests/payment-provider.test.ts','156fd276bd21a95719c0ee9451ee70ab4b395042996dc6829868dad3e3564fd8']
 ];
 for(const [file,sha] of reviewedPaymentFiles)assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),sha,file);
 // V4.4.1 charging subscription adapter is reviewed as one exact, fail-closed file.
 const chargingAdapter='backend/a-usta56/src/payments/charging-subscription-provider.ts';
 assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,chargingAdapter))).digest('hex'),'ff37cad5cb2c342d7ef6cb33562df3839b2a72ffc867dd988444ee13695e668b',chargingAdapter);
 const chargingAdapterTest='backend/a-usta56/tests/charging-subscription-provider.test.ts';
 assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,chargingAdapterTest))).digest('hex'),'681965c7fef30f10c2d61eaae15006cb83fc92946a40a3d41759c6868f3676d0',chargingAdapterTest);
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');assert.match(html,/MANAGED_LISTING_FIELDS = Object\.freeze\(\[[\s\S]*?'seller_profile_id'/);
});
if(!process.env.P2A_CHILD){
 const matrix=[
  ['ownership',"      AND sp.owner_id = NEW.owner_id\n",'','Auto Dealer: foreign seller owner rejected'],
  ['active',"      AND sp.status = 'active'\n",'','Auto Dealer: ineligible pending/verified INSERT rejected'],
  ['verified',"\n      AND sp.verification_status = 'verified'",'','Auto Dealer: ineligible active/unverified INSERT rejected'],
  ['business compatibility',"IF v_business_type <> 'dealer' THEN",'IF false THEN','Auto Dealer: incompatible store rejected'],
  ['protected backend production path','const token = authorization.slice("Bearer ".length).trim();','const token = "unverified";','migration is functions-only']
 ];
 for(const [name,from,to,pattern] of matrix)test('P2.A mutation: seller '+name,()=>{
  const target=name==='protected backend production path'?path.join(root,'backend/a-usta56/src/middleware/auth.ts'):migrationPath;
  assert.ok(fs.readFileSync(target,'utf8').includes(from),'mutation target exists');
  const bootstrap=[
   "const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');",
   'const read=fs.readFileSync,target='+JSON.stringify(target)+',from='+JSON.stringify(from)+',to='+JSON.stringify(to)+';let hits=0;',
   "fs.readFileSync=function(file){const data=read.apply(this,arguments);if(path.resolve(String(file))!==target)return data;assert.ok(String(data).includes(from),'mutation target disappeared');hits++;const changed=String(data).replace(from,to);return typeof data==='string'?changed:Buffer.from(changed);};",
   "process.on('beforeExit',()=>assert.ok(hits>0,'mutation was not exercised'));",
   'require('+JSON.stringify(__filename)+');'
  ].join('\n');
  const env={...process.env,P2A_CHILD:'1',P2A_STATIC_CHILD:name==='protected backend production path'?'1':'0'};delete env.NODE_TEST_CONTEXT;
  const run=cp.spawnSync(process.execPath,['--test-reporter=tap','--test-name-pattern='+pattern,'-e',bootstrap],{cwd:root,env,encoding:'utf8',maxBuffer:2e6});
  assert.equal(run.signal,null);assert.notEqual(run.status,0,'mutant escaped '+name);
  assert.match(run.stdout,/not ok /);assert.match(run.stdout,/AssertionError/);
  assert.doesNotMatch(run.stdout+run.stderr,/Cannot find (?:module|package)|mutation target disappeared|mutation was not exercised/);
 });
}
test('missing JWT on authenticated role fails before privileged seller lookup',()=>scenario(async()=>{
 const id=await seller(groups[0]);await user('');const e=await rejected(()=>insert(groups[0],id),'P0001');assert.match(e.message,/Giriş tələb olunur/);
}));
test('custom untrusted no-JWT role cannot use a temporary trigger as a private owner oracle',()=>scenario(async()=>{
 const id=await seller(groups[0],'active','verified',foreign);
 await db.exec('CREATE ROLE guard_probe_role; SET ROLE guard_probe_role; CREATE TEMP TABLE guard_probe(owner_id uuid,seller_profile_id uuid); CREATE TRIGGER probe BEFORE INSERT ON guard_probe FOR EACH ROW EXECUTE FUNCTION public.austa_validate_vehicle_seller_profile()');
 const e=await rejected(()=>db.query('INSERT INTO guard_probe VALUES($1,$2)',[foreign,id]),'P0001');assert.match(e.message,/Giriş tələb olunur/);
}));
test('trusted SQL with no JWT retains eligible attachment without broadening public grants',()=>scenario(async()=>{
 const id=await seller(groups[0]);const row=await insert(groups[0],id);assert.equal(row.seller_profile_id,id);
}));

// P2.D.1 exact reviewed configuration, including newly introduced files.
function assertP2D1Configuration(){
 require('../helpers/e2b-baseline.cjs').assertScope();
 const reviewed={
  "backend/a-usta56/src/diagnostics/admission.ts": "02d2cee6a650ffd3962ba39b4a284bd62540b756c7ece2ba8b3390e0f6b4ee8b",
  "backend/a-usta56/src/routes/listing-media.ts": "c5856ed33bac19d6f0a30b4cb4dc30e0a8831712af949350a1fc61021b9bdbe8",
  "backend/a-usta56/src/config/server.ts": "3d02e1e30e031f64f82b56e9f7b5203b6af545d8b4adfeb2d96dcd063f1808d2",
  "backend/a-usta56/src/routes/provider-service-tariffs.ts": "2f0c25a1c89d29935578eb9f0f42e1259d96204e6b3f465b7387eb972a322291",
  "backend/a-usta56/.env.example": "d18549a278fc9fd5b95e57243b423d8f6ba8a44942be50221e5c82e616149fdc",
  "backend/a-usta56/src/config/cors.ts": "24b3ffa59a096bfb74c42e26fa2c76e1a8e95dbe747e9383deb0a3eb65082c7e",
  "backend/a-usta56/src/config/env.ts": "cce30ee7759f81465f19d3edaf7cc462df2cce84ac89a29dc8366a5001394807",
  "backend/a-usta56/tests/cors.test.ts": "bb91f9f8bc1c02146ab6819d14615019e889d9f9494bebdae8ade6bd3587763c",
  "backend/a-usta56/src/diagnostics/foundation.ts": "fc6a6cdeda3f510326baf785c3c779d3ccc1719f52e1f1bdffde73437700acee",
  "backend/a-usta56/package.json": "248af11340cbc91db2e2960df06dd5a5982e8a5ef3ebfe1e114466ba1100bc18",
  "backend/a-usta56/package-lock.json": "fb3575fd4b25888badc2e0fd3192cba2f756a216d21d1c72c950e6506cfa9d19",
  "backend/a-usta56/.gitignore": "a459038af144bb649dd32c98f20e160838ec500ed5580fb1669ed0860196e140",
  ".node-version": "9185b9f67843cabfa8054f65ce47ce0b52036b0bfe07ae5a6b834d97cc127140",
  "backend/a-usta56/src/routes/google-places.ts": "9ce9199937878bc8b872d0754d02bf84347da8bcab5bc9e41814c95513d2772f",
  "backend/a-usta56/tests/google-places.test.ts": "d9c142e527c6c59960124e5769218fb26362c4164e8695e3102be588484b374f",
  ".github/workflows/main.yml": "c018434015ffff24bd328aebcb4d87198b2ef8db767d83fd226aa0c42cf53518"
};
 // V4.70 security review: only these exact existing runtime fingerprints advance.
 const v470Reviewed={
  "backend/a-usta56/src/diagnostics/admission.ts": "752dd8ad417dcd805ce44d1ad3b00fddbaaf819a4e15852a00b5fb302aa2ba6d",
  "backend/a-usta56/src/diagnostics/foundation.ts": "612886f01dcd2d42b8716739caa6a8dd4dd904ca762fbba32ea952d61950b636",
  "backend/a-usta56/src/middleware/auth.ts": "96bdac82ec949a78b8720feda0c1a8d5a9306dc80c742135c8a8aaed70ba67e0",
 };
 for(const [file,sha256] of Object.entries({...reviewed,...v470Reviewed})){
  assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),sha256,file);
 }
}
test('P2.D.1 approved dependency/runtime files retain exact reviewed contents',assertP2D1Configuration);

// E.2A exact-path/content authorization. Exercise the actual three historical
// guards with synthetic tracked-candidate discovery; no source/index mutation.
for(const candidate of [
 'backend/a-usta56/src/config/server.ts',
 'backend/a-usta56/src/diagnostics/admission.ts',
 'backend/a-usta56/src/routes/listing-media.ts',
 'backend/a-usta56/src/notifications/worker-gate.ts',
 'backend/a-usta56/src/diagnostics/unapproved-neighbor.ts',
 'backend/a-usta56/src/config/unapproved-neighbor.ts',
 'backend/a-usta56/src/middleware/auth.ts',
 'backend/a-usta56/package.json',
 'backend/a-usta56/package-lock.json',
])test('E2A historical guard exact candidate: '+candidate,()=>{
 const approved=['backend/a-usta56/src/config/server.ts','backend/a-usta56/src/diagnostics/admission.ts','backend/a-usta56/src/routes/listing-media.ts','backend/a-usta56/src/notifications/worker-gate.ts'];
 const protectedBytes=['backend/a-usta56/src/middleware/auth.ts','backend/a-usta56/package.json','backend/a-usta56/package-lock.json'].includes(candidate);
 const bootstrap=`const cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),old=cp.execFileSync,read=fs.readFileSync;
 cp.execFileSync=function(cmd,args,opts){if(cmd==='git'&&args[0]==='diff'&&args.includes('backend')){if(args.includes('--name-only'))return ${JSON.stringify(candidate+'\n')};if(!args.includes(':(exclude)'+${JSON.stringify(candidate)}))return 'unauthorized tracked diff';}return old.apply(this,arguments);};
 ${protectedBytes?`fs.readFileSync=function(file){const data=read.apply(this,arguments);if(path.resolve(String(file))!==${JSON.stringify(path.join(root,candidate))})return data;const changed=String(data)+'\\n/* unauthorized */\\n';return typeof data==='string'?changed:Buffer.from(changed);};`:''}
 require(${JSON.stringify(path.join(root,'tests/listing-validation.test.cjs'))});require(${JSON.stringify(path.join(root,'tests/listing-metadata-partial.test.cjs'))});require(${JSON.stringify(path.join(root,'tests/db/seller-eligibility.test.cjs'))});`;
 const env={...process.env,P2A_CHILD:'1',P2A_STATIC_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
 const run=cp.spawnSync(process.execPath,['--test-reporter=tap','--test-name-pattern=protected runtime assets|protected scripts and modules|migration is functions-only','-e',bootstrap],{cwd:root,env,encoding:'utf8',maxBuffer:2e6});
 if(approved.includes(candidate)){assert.equal(run.status,0,run.stdout+run.stderr);assert.match(run.stdout,/# pass 3/);}else{assert.notEqual(run.status,0);assert.match(run.stdout,/AssertionError/);}
 assert.doesNotMatch(run.stdout+run.stderr,/SyntaxError|Cannot find (?:module|package)/);
});
for(const candidate of ['backend/a-usta56/src/config/server.ts','backend/a-usta56/src/diagnostics/admission.ts','backend/a-usta56/src/diagnostics/foundation.ts','backend/a-usta56/src/middleware/auth.ts','backend/a-usta56/src/routes/listing-media.ts','backend/a-usta56/src/notifications/worker-gate.ts'])test('E2A newly reviewed content remains fingerprint protected: '+candidate,()=>{
 const bootstrap=`const fs=require('node:fs'),path=require('node:path'),read=fs.readFileSync;let hits=0;
 fs.readFileSync=function(file){const data=read.apply(this,arguments);if(path.resolve(String(file))!==${JSON.stringify(path.join(root,candidate))})return data;hits++;const changed=String(data)+'\\n/* unreviewed change */\\n';return typeof data==='string'?changed:Buffer.from(changed);};
 process.on('beforeExit',()=>require('node:assert/strict').ok(hits>0,'mutation not exercised'));
 require(${JSON.stringify(path.join(root,'tests/listing-validation.test.cjs'))});require(${JSON.stringify(path.join(root,'tests/listing-metadata-partial.test.cjs'))});require(${JSON.stringify(path.join(root,'tests/db/seller-eligibility.test.cjs'))});`;
 const env={...process.env,P2A_CHILD:'1',P2A_STATIC_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
 const run=cp.spawnSync(process.execPath,['--test-reporter=tap','--test-name-pattern=protected runtime assets|protected scripts and modules|migration is functions-only','-e',bootstrap],{cwd:root,env,encoding:'utf8',maxBuffer:2e6});
 assert.notEqual(run.status,0);assert.match(run.stdout,/# fail 3/);assert.match(run.stdout,/AssertionError/);assert.doesNotMatch(run.stdout+run.stderr,/SyntaxError|Cannot find (?:module|package)|mutation not exercised/);
});

if(!process.env.P2A_CHILD)for(const target of ['backend/a-usta56/src/config/privileged-fetch.ts','backend/a-usta56/tests/privileged-fetch.test.ts'])test('reviewed server-key mutation rejected by all historical guards: '+target,()=>{
  const bootstrap=`const fs=require('node:fs'),path=require('node:path'),read=fs.readFileSync;
  fs.readFileSync=function(file,...args){const value=read.call(this,file,...args);if(path.resolve(String(file))===path.resolve(${JSON.stringify(target)})){return typeof value==='string'?value+'\\n/* unauthorized */':Buffer.concat([value,Buffer.from('\\n/* unauthorized */')]);}return value;};
  require('./tests/listing-validation.test.cjs');require('./tests/listing-metadata-partial.test.cjs');require('./tests/db/seller-eligibility.test.cjs');`;
  const env={...process.env,P2A_CHILD:'1',P2A_STATIC_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
  const run=cp.spawnSync(process.execPath,['--test-reporter=tap','--test-name-pattern=protected runtime assets|protected scripts and modules|migration is functions-only','-e',bootstrap],{cwd:root,env,encoding:'utf8',maxBuffer:2e6});
  assert.equal(run.signal,null,run.stderr);assert.notEqual(run.status,0);assert.match(run.stdout,/# fail 3/,run.stdout+run.stderr);assert.match(run.stdout,/exact server-key compatibility correction/);assert.doesNotMatch(run.stdout+run.stderr,/Cannot find (?:module|package)|SyntaxError/);
});
