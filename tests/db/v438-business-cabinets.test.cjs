const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
let db,ids={};
async function user(uid,fn,role='authenticated'){await db.exec('SET ROLE '+role);await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[uid||'']);try{return await fn();}finally{await db.exec('RESET ROLE');}}
const query=(sql,args=[])=>db.query(sql,args),create=(uid,sector)=>user(uid,()=>query("SELECT * FROM austa_create_business_cabinet($1,'Synthetic company','legal_entity')",[sector])).then(r=>r.rows[0]);
const save=(uid,id,sector,consent)=>user(uid,()=>query("SELECT austa_save_business_cabinet($1,$2,'Public description','Public address','09:00–18:00',$3)",[id,sector,consent]));
const publicProfile=id=>user(null,()=>query('SELECT * FROM austa_get_public_business_cabinet($1)',[id]),'anon').then(r=>r.rows);
before(async()=>{db=new PGlite();await db.exec(read('tests/db/fixtures/pre-p12a-contract.sql'));await db.exec("ALTER TABLE seller_profiles ALTER COLUMN id SET DEFAULT gen_random_uuid(); ALTER TABLE seller_verification_applications ALTER COLUMN id SET DEFAULT gen_random_uuid(); ALTER TABLE seller_verification_applications ADD COLUMN applicant_type text;");await db.exec(read('supabase/migrations/20261219120000_v438_business_cabinets.sql'));});
after(async()=>db?.close());
test('all seven businesses can have independent private pending cabinets; no self-verification',async()=>{
 for(const sector of ['dealer','rent','service','moto','leasing','insurance','sober_driver']){const r=await create(A,sector);ids[sector]=r.seller_profile_id;assert.ok(r.application_id);assert.equal((await publicProfile(r.seller_profile_id)).length,0);}
 const own=(await user(A,()=>query('SELECT * FROM austa_get_my_business_cabinets()'))).rows;assert.equal(own.length,7);
 for(const row of own){assert.equal(row.status,'pending');assert.equal(row.verification_status,'unverified');assert.equal(row.official_status,'none');assert.equal(row.application_status,'draft');}
 assert.equal((await user(B,()=>query('SELECT * FROM austa_get_my_business_cabinets()'))).rows.length,0);
 await assert.rejects(create(A,'dealer'),{code:'23505'});await assert.rejects(create(B,'unknown'),{code:'22023'});
 await assert.rejects(user(null,()=>query("SELECT * FROM austa_create_business_cabinet('dealer','Guest','legal_entity')"),'anon'),{code:'42501'});
});
test('pending owner may edit settings; cross owner, sector mutation and raw access denied',async()=>{
 await save(A,ids.dealer,'dealer',true);assert.equal((await publicProfile(ids.dealer)).length,0);
 await assert.rejects(save(B,ids.dealer,'dealer',true),{code:'42501'});await assert.rejects(save(A,ids.dealer,'insurance',true),{code:'42501'});await assert.rejects(save(A,ids.dealer,'rent',true),{code:'22023'});
 await assert.rejects(user(A,()=>query('SELECT * FROM business_cabinet_settings')),{code:'42501'});
 await assert.rejects(user(null,()=>query('SELECT * FROM business_cabinet_settings'),'anon'),{code:'42501'});
});
test('verified only and explicit consent; no owner or KYC fields in public projection',async()=>{
 await query("UPDATE seller_profiles SET status='active',verification_status='verified' WHERE id=$1",[ids.dealer]);
 let [p]=await publicProfile(ids.dealer);assert.equal(p.description,'Public description');assert.equal(p.address,'Public address');assert.ok(!Object.hasOwn(p,'owner_id'));assert.ok(!Object.hasOwn(p,'application_id'));assert.equal(p.official_status,'none');
 await save(A,ids.dealer,'dealer',false);[p]=await publicProfile(ids.dealer);assert.equal(p.description,null);assert.equal(p.address,null);assert.equal(p.working_hours,null);
 await query("UPDATE seller_profiles SET status='suspended' WHERE id=$1",[ids.dealer]);assert.equal((await publicProfile(ids.dealer)).length,0);
});
