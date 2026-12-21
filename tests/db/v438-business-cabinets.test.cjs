const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const root=path.resolve(__dirname,'../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
let db,ids={};
async function user(uid,fn,role='authenticated'){await db.exec('SET ROLE '+role);await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[uid||'']);try{return await fn();}finally{await db.exec('RESET ROLE');await db.query("SELECT set_config('request.jwt.claim.sub','',false)");}}
const query=(sql,args=[])=>db.query(sql,args),create=(uid,sector)=>user(uid,()=>query("SELECT * FROM austa_create_business_cabinet($1,'Synthetic company','legal_entity')",[sector])).then(r=>r.rows[0]);
const save=(uid,id,sector,consent)=>user(uid,()=>query("SELECT austa_save_business_cabinet($1,$2,'Public description','Public address','09:00–18:00',$3)",[id,sector,consent]));
const publicProfile=id=>user(null,()=>query('SELECT * FROM austa_get_public_business_cabinet($1)',[id]),'anon').then(r=>r.rows);
before(async()=>{db=new PGlite();await db.exec(read('tests/db/fixtures/pre-p12a-contract.sql'));await db.exec("ALTER TABLE seller_profiles ALTER COLUMN id SET DEFAULT gen_random_uuid(); ALTER TABLE seller_verification_applications ALTER COLUMN id SET DEFAULT gen_random_uuid(); ALTER TABLE seller_verification_applications ADD COLUMN applicant_type text; ALTER TABLE seller_verification_applications ADD COLUMN tax_id text, ADD COLUMN legal_name text, ADD COLUMN representative_name text, ADD COLUMN phone text, ADD COLUMN region text, ADD COLUMN address text; CREATE TABLE public.seller_verification_documents(id uuid DEFAULT gen_random_uuid(),application_id uuid,seller_profile_id uuid,owner_id uuid,document_type text,storage_bucket text,storage_path text,mime_type text,file_size bigint); CREATE SCHEMA storage; CREATE TABLE storage.objects(bucket_id text,name text);");await db.exec(`CREATE FUNCTION private.reject_seller_verification_internal(p_seller uuid,p_app uuid,p_actor uuid) RETURNS void LANGUAGE plpgsql AS $$ BEGIN UPDATE public.seller_profiles SET status='pending',verification_status='rejected' WHERE id=p_seller; UPDATE public.seller_verification_applications SET status='rejected',reviewed_by=p_actor,reviewed_at=now() WHERE id=p_app AND seller_profile_id=p_seller; END $$;`); /* Isolated stand-in for the existing hosted rejection dependency; not deployed. */ await db.exec(`CREATE SCHEMA austa_private;
 CREATE TABLE austa_private.user_notifications(id uuid DEFAULT gen_random_uuid(),owner_id uuid,event_key text,event_type text,title text,body text,target_path text,UNIQUE(owner_id,event_key),CHECK(length(body) BETWEEN 1 AND 240));
 CREATE FUNCTION austa_private.enqueue_notification(p_owner uuid,p_event_key text,p_type text,p_title text,p_body text,p_path text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE n uuid; BEGIN INSERT INTO austa_private.user_notifications(owner_id,event_key,event_type,title,body,target_path) VALUES(p_owner,p_event_key,p_type,p_title,p_body,p_path) ON CONFLICT(owner_id,event_key) DO NOTHING RETURNING id INTO n; RETURN n; END $$;
 REVOKE ALL ON FUNCTION austa_private.enqueue_notification(uuid,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
 CREATE FUNCTION public.submit_seller_verification_application(p_application_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE sid uuid; BEGIN UPDATE public.seller_verification_applications SET status='submitted',submitted_at=now() WHERE id=p_application_id AND owner_id=auth.uid() AND status='draft' RETURNING seller_profile_id INTO sid; IF sid IS NULL THEN RAISE EXCEPTION 'Invalid draft'; END IF; UPDATE public.seller_profiles SET status='pending',verification_status='pending' WHERE id=sid; END $$;`); /* Synthetic local models of hosted submit and bound outbox; not deployed. */ await db.exec(read('tests/db/fixtures/pre-v438-provider-kyc.sql'));await db.exec(read('supabase/migrations/20261219120000_v438_business_cabinets.sql'));});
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

const ADMIN='33333333-3333-4333-8333-333333333333';
test('automatic precheck records a reason without granting verified status; owner/admin only',async()=>{
 await query("INSERT INTO profiles(id,role,is_active) VALUES($1,'admin',true),($2,'customer',true)",[ADMIN,B]);
 const [app]=(await query("SELECT id FROM seller_verification_applications WHERE seller_profile_id=$1",[ids.service])).rows;
 await query("UPDATE seller_verification_applications SET tax_id='1234567890',legal_name='Synthetic legal name',representative_name='Synthetic agent',phone='0500000000',region='Bakı',address='Synthetic address',status='submitted',submitted_at=now() WHERE id=$1",[app.id]);
 await query("UPDATE seller_profiles SET verification_status='pending' WHERE id=$1",[ids.service]);
 const [owner]=(await user(A,()=>query('SELECT * FROM austa_get_my_business_cabinets()'))).rows.filter(p=>p.id===ids.service);
 assert.match(owner.review_reason,/Sənəd faylı çatışmır/);assert.equal(owner.verification_status,'pending');assert.equal((await publicProfile(ids.service)).length,0);
 await assert.rejects(user(B,()=>query("SELECT * FROM austa_admin_business_review_queue('pending',0)")),{code:'42501'});
 await assert.rejects(user(A,()=>query("SELECT austa_admin_business_decision($1,'approve','owner bypass')",[app.id])),{code:'42501'});
 await assert.rejects(user(null,()=>query("SELECT * FROM austa_admin_business_review_queue('pending',0)"),'anon'),{code:'42501'});
 await assert.rejects(user(A,()=>query('SELECT * FROM private.austa_business_review_notes')),{code:'42501'});
 const pending=(await user(ADMIN,()=>query("SELECT * FROM austa_admin_business_review_queue('pending',0)"))).rows;
 assert.equal(pending.find(row=>row.application_id===app.id).sector,'service');
 await assert.rejects(user(ADMIN,()=>query("SELECT austa_admin_business_decision($1,'reject','')",[app.id])),{code:'22023'});
 await assert.rejects(user(ADMIN,()=>query("SELECT austa_admin_business_decision($1,'approve','missing documents')",[app.id])),{code:'22023'});
 const [r]=(await user(ADMIN,()=>query("SELECT austa_admin_business_decision($1,'reject','Sənədlər çatışmır') AS result",[app.id]))).rows;
 assert.equal(r.result.success,true);
 assert.equal((await user(A,()=>query('SELECT * FROM austa_get_my_business_cabinets()'))).rows.find(p=>p.id===ids.service).review_reason,'Sənədlər çatışmır');
 assert.equal((await publicProfile(ids.service)).length,0);
 await assert.rejects(user(ADMIN,()=>query("SELECT austa_admin_business_decision($1,'approve','stale decision')",[app.id])),{code:'40001'});
});
test('all required files present is NOT official business verification; admin decision requires reason and exact application',async()=>{
 const [app]=(await query("SELECT id FROM seller_verification_applications WHERE seller_profile_id=$1",[ids.insurance])).rows;
 for(const kind of ['identity_document','tax_registration','business_registration']){
  const storagePath=A+'/'+ids.insurance+'/'+app.id+'/'+kind+'.pdf';
  await query("INSERT INTO storage.objects(bucket_id,name) VALUES('seller-verification',$1)",[storagePath]);
  await query("INSERT INTO seller_verification_documents(application_id,seller_profile_id,owner_id,document_type,storage_bucket,storage_path,mime_type,file_size) VALUES($1,$2,$3,$4,'seller-verification',$5,'application/pdf',200)",[app.id,ids.insurance,A,kind,storagePath]);
 }
 await query("UPDATE seller_verification_applications SET tax_id='1234567890',legal_name='Synthetic legal name',representative_name='Synthetic agent',phone='0500000000',region='Bakı',address='Synthetic address',status='submitted',submitted_at=now() WHERE id=$1",[app.id]);
 await query("UPDATE seller_profiles SET verification_status='pending' WHERE id=$1",[ids.insurance]);
 let owner=(await user(A,()=>query('SELECT * FROM austa_get_my_business_cabinets()'))).rows.find(p=>p.id===ids.insurance);
 assert.match(owner.review_reason,/Rəsmi reyestr və nümayəndə səlahiyyəti hələ təsdiqlənməyib/);assert.equal((await publicProfile(ids.insurance)).length,0);
 await assert.rejects(user(B,()=>query("SELECT austa_admin_business_decision($1,'approve','bypass')",[app.id])),{code:'42501'});
 await assert.rejects(user(ADMIN,()=>query("SELECT austa_admin_business_decision($1,'approve','')",[app.id])),{code:'22023'});
 const start=(await user(ADMIN,()=>query("SELECT austa_admin_business_decision($1,'start','') AS result",[app.id]))).rows[0].result;assert.equal(start.status,'under_review');
 const approved=(await user(ADMIN,()=>query("SELECT austa_admin_business_decision($1,'approve','Synthetic official evidence checked') AS result",[app.id]))).rows[0].result;assert.equal(approved.success,true);
 owner=(await user(A,()=>query('SELECT * FROM austa_get_my_business_cabinets()'))).rows.find(p=>p.id===ids.insurance);
 assert.equal(owner.verification_status,'verified');assert.equal(owner.official_status,'none');assert.equal(owner.review_reason,'Synthetic official evidence checked');
 assert.equal((await publicProfile(ids.insurance)).length,1);
});

test('owner receives one correction notification immediately, can repair draft, and cannot submit another business',async()=>{
 const [app]=(await query('SELECT id FROM seller_verification_applications WHERE seller_profile_id=$1',[ids.moto])).rows;
 const submit=uid=>user(uid,()=>query('SELECT austa_submit_business_for_check($1) result',[app.id])).then(r=>r.rows[0].result);
 await assert.rejects(submit(B),{code:'42501'});
 await assert.rejects(user(null,()=>query('SELECT austa_submit_business_for_check($1)',[app.id]),'anon'),{code:'42501'});
 const failure=await submit(A);assert.equal(failure.status,'needs_correction');assert.match(failure.reason,/VÖEN/);
 assert.equal((await submit(A)).status,'needs_correction');
 let notifications=(await query("SELECT * FROM austa_private.user_notifications WHERE event_key LIKE $1",['business-verification:'+app.id+':%'])).rows;
 assert.equal(notifications.length,1);assert.equal(notifications[0].owner_id,A);assert.equal(notifications[0].event_type,'seller_verification');assert.equal(notifications[0].target_path,'/account');assert.match(notifications[0].body,/VÖEN/);
 assert.equal((await query('SELECT status FROM seller_verification_applications WHERE id=$1',[app.id])).rows[0].status,'draft');
 await query("UPDATE seller_verification_applications SET tax_id='1234567890',legal_name='Synthetic legal name',representative_name='Synthetic agent',phone='0500000000',region='Bakı',address='Synthetic address' WHERE id=$1",[app.id]);
 assert.match((await submit(A)).reason,/Sənəd faylı çatışmır/);
 for(const kind of ['identity_document','tax_registration','business_registration']){
  const storagePath=A+'/'+ids.moto+'/'+app.id+'/'+kind+'.pdf';
  await query("INSERT INTO storage.objects(bucket_id,name) VALUES('seller-verification',$1)",[storagePath]);
  await query("INSERT INTO seller_verification_documents(application_id,seller_profile_id,owner_id,document_type,storage_bucket,storage_path,mime_type,file_size) VALUES($1,$2,$3,$4,'seller-verification',$5,'application/pdf',200)",[app.id,ids.moto,A,kind,storagePath]);
 }
 assert.equal((await submit(A)).status,'submitted');assert.equal((await publicProfile(ids.moto)).length,0);
 const row=(await user(A,()=>query('SELECT * FROM austa_get_my_business_cabinets()'))).rows.find(p=>p.id===ids.moto);
 assert.equal(row.verification_status,'pending');assert.match(row.review_reason,/Rəsmi reyestr/);
 notifications=(await query("SELECT * FROM austa_private.user_notifications WHERE event_key LIKE $1",['business-verification:'+app.id+':%'])).rows;
 assert.equal(notifications.length,2);assert(notifications.every(n=>n.owner_id===A));
 await assert.rejects(user(A,()=>query('SELECT * FROM austa_private.user_notifications')),{code:'42501'});
});
test('official admin decision emits one owner notification, not a public broadcast',async()=>{
 for(const [sector,decision] of [['service','rejected'],['insurance','approved']]){
  const [app]=(await query('SELECT id FROM seller_verification_applications WHERE seller_profile_id=$1',[ids[sector]])).rows;
  const key='business-verification:'+app.id+':'+decision;
  const rows=(await query('SELECT * FROM austa_private.user_notifications WHERE event_key=$1',[key])).rows;
  assert.equal(rows.length,1);assert.equal(rows[0].owner_id,A);assert.equal(rows[0].event_type,'seller_verification');
  assert.doesNotMatch(rows[0].body,/1234567890|Synthetic legal name/);
 }
});

test('professional registration and admin review: three distinct service roles, rejection reason, no client activation',async()=>{
 const [bucket]=(await query("SELECT public,file_size_limit,allowed_mime_types FROM storage.buckets WHERE id='austa-kyc'")).rows;assert.equal(bucket.public,false);assert.equal(Number(bucket.file_size_limit),10485760);assert.deepEqual(bucket.allowed_mime_types,['image/jpeg','image/png','image/webp']);
 const cases=[['mechanic','44444444-4444-4444-8444-444444444444','A123456'],['tow','55555555-5555-4555-8555-555555555555','B123456'],['cargo','66666666-6666-4666-8666-666666666666','C123456']];
 const submit=(id,role,fin,doc)=>user(id,()=>query("SELECT austa_submit_my_service_provider($1,'Synthetic applicant','+994500000001',$2,'4 il','Synthetic sector','Bakı','Synthetic address',$3) AS result",[role,fin,doc]));
 const decide=(actor,id,decision,reason)=>user(actor,()=>query('SELECT admin_review_provider_kyc($1,$2,$3) AS result',[id,decision,reason]));
 for(const [role,id,fin] of cases){
  await query("INSERT INTO profiles(id,role,is_active) VALUES($1,'customer',true)",[id]);
  const doc=id+'/11111111-2222-4333-8444-555555555555.jpg';
  await assert.rejects(submit(id,role,fin,doc),{code:'22023'});
  await query("INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('austa-kyc',$1,jsonb_build_object('size',4096,'mimetype','image/jpeg'))",[doc]);
  await assert.rejects(submit(id,'admin',fin,doc),{code:'22023'});
  assert.equal((await submit(id,role,fin,doc)).rows[0].result.status,'passed');
  assert.equal((await query('SELECT role FROM profiles WHERE id=$1',[id])).rows[0].role,'customer');
  await assert.rejects(user(id,()=>query("UPDATE provider_profiles SET kyc_status='approved' WHERE user_id=$1",[id])),{code:'42501'});
  await assert.rejects(user(id,()=>query("UPDATE profiles SET role='admin' WHERE id=$1",[id])));
  await assert.rejects(decide(id,id,'approve',null),{code:'42501'});
  await assert.rejects(submit(id,role,fin,doc),{code:'40001'});
  if(role==='tow'){
   await assert.rejects(decide(ADMIN,id,'reject',''),{code:'22023'});
   await decide(ADMIN,id,'reject','Sənəd aydın deyil');
   assert.equal((await query('SELECT rejection_reason FROM provider_profiles WHERE user_id=$1',[id])).rows[0].rejection_reason,'Sənəd aydın deyil');
   const doc2=id+'/22222222-2222-4333-8444-555555555555.jpg';
   await query("INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('austa-kyc',$1,jsonb_build_object('size',4096,'mimetype','image/jpeg'))",[doc2]);
   assert.equal((await submit(id,role,fin,doc2)).rows[0].result.status,'passed');
  }
  await decide(ADMIN,id,'approve',null);
  assert.equal((await query('SELECT role FROM profiles WHERE id=$1',[id])).rows[0].role,role);
  assert.equal((await query('SELECT kyc_status FROM provider_profiles WHERE user_id=$1',[id])).rows[0].kyc_status,'approved');
  assert.equal((await query("SELECT COUNT(*)::int n FROM austa_private.user_notifications WHERE owner_id=$1 AND event_key LIKE 'provider-kyc:decision:%'",[id])).rows[0].n,role==='tow'?2:1);
  await assert.rejects(decide(ADMIN,id,'approve',null),{code:'40001'});
  await assert.rejects(submit(id,role,fin,doc),{code:'40001'});
  await assert.rejects(user(B,()=>query('SELECT private.austa_apply_reviewed_provider_role($1,$2)',[B,role])),{code:'42501'});
  assert.equal((await user(B,()=>query('SELECT user_id FROM provider_profiles WHERE user_id=$1',[id]))).rows.length,0);
 }
 assert.equal((await query("SELECT pg_has_role('authenticated','austa_kyc_role_writer','MEMBER') AS can_assume")).rows[0].can_assume,false);
 assert.equal((await query("SELECT has_function_privilege('anon','public.austa_submit_my_service_provider(text,text,text,text,text,text,text,text,text)','EXECUTE') AS allowed")).rows[0].allowed,false);
});

test('V4.42 private professional details, all three roles, GPS and distinct vehicle fields; no role or approval is granted',async()=>{
 await db.exec("DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN; END IF; END $$;");
 await db.exec(read('supabase/migrations/20261220154009_v442_professional_registration_details.sql'));
 const fixture=[['mechanic','e4420000-0000-4000-8000-000000000011','Z442011'],['tow','e4420000-0000-4000-8000-000000000012','Z442012'],['cargo','e4420000-0000-4000-8000-000000000013','Z442013']];
 for(const [role,id,fin] of fixture){
  await query("INSERT INTO profiles(id,role,is_active) VALUES($1,'customer',true)",[id]);const doc=id+'/11111111-2222-4333-8444-555555555555.jpg';
  await query("INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('austa-kyc',$1,jsonb_build_object('size',4096,'mimetype','image/jpeg'))",[doc]);
  const submit=details=>user(id,()=>query("SELECT austa_submit_my_service_provider_v2($1,'Synthetic applicant','+994500000001',$2,'4 il','Synthetic sector','Bakı','Synthetic address',$3,$4::jsonb) AS result",[role,fin,doc,JSON.stringify(details)]));
  const details={voen:'1234567890',about:'Synthetic',latitude:40,longitude:49,...(role==='mechanic'?{}:{vehicle_make:'Fixture',vehicle_model:'Test',vehicle_plate:'00XX000',vehicle_year:2020})};
  await assert.rejects(submit({...details,latitude:999}),{code:'22023'});
  if(role!=='mechanic')await assert.rejects(submit({...details,vehicle_make:''}),{code:'22023'});
  await submit(details);
  const own=(await user(id,()=>query('SELECT austa_get_my_service_provider_details() details'))).rows[0].details;
  assert.equal(own.requested_role,role);assert.equal(own.latitude,40);assert.equal(own.vehicle_plate,role==='mechanic'?null:'00XX000');
  assert.equal((await user(B,()=>query('SELECT austa_get_my_service_provider_details() details'))).rows[0].details,null);
  assert.equal((await query('SELECT role FROM profiles WHERE id=$1',[id])).rows[0].role,'customer');
  assert.equal((await query('SELECT kyc_status FROM provider_profiles WHERE user_id=$1',[id])).rows[0].kyc_status,'pending');
  await assert.rejects(user(id,()=>query('SELECT * FROM private.austa_provider_registration_details')),{code:'42501'});
 }
 assert.equal((await query("SELECT has_function_privilege('anon','public.austa_submit_my_service_provider_v2(text,text,text,text,text,text,text,text,text,jsonb)','EXECUTE') AS allowed")).rows[0].allowed,false);
 assert.equal((await query("SELECT has_column_privilege('service_role','public.provider_profiles','fin_code','SELECT') allowed")).rows[0].allowed,false);
 assert.equal((await query("SELECT has_column_privilege('service_role','public.provider_profiles','kyc_status','SELECT') allowed")).rows[0].allowed,true);
});

test('V4.43 business logo ownership works without reopening private seller owner field',async()=>{
 await db.exec("CREATE TABLE auth.users(id uuid PRIMARY KEY); ALTER TABLE storage.buckets ADD COLUMN name text;");
 await query('INSERT INTO auth.users VALUES($1),($2)',[A,B]);
 await db.exec(read('supabase/migrations/20261125193000_v436_seller_public_avatar.sql'));
 const id=ids.rent,path=A+'/'+id+'/avatar.jpg';
 const insert=(actor,target,owner)=>user(actor,()=>query('INSERT INTO seller_profile_public_avatars(seller_profile_id,owner_id,storage_path,public_consent,consented_at) VALUES($1,$2,$3,true,now())',[target,owner,owner+'/'+target+'/avatar.jpg']));
 await assert.rejects(insert(A,id,A),{code:'42501'}); // reproduce the original RLS permission error
 await db.exec(read('supabase/migrations/20261220203000_v443_business_avatar_owner_policy.sql'));
 await insert(A,id,A);
 await assert.rejects(insert(B,id,B),{code:'42501'});
 assert.equal((await user(A,()=>query('SELECT * FROM seller_profile_public_avatars WHERE seller_profile_id=$1',[id]))).rows.length,1);
 assert.equal((await user(B,()=>query('SELECT * FROM seller_profile_public_avatars WHERE seller_profile_id=$1',[id]))).rows.length,0);
 assert.equal((await user(B,()=>query('UPDATE seller_profile_public_avatars SET public_consent=false,consented_at=null WHERE seller_profile_id=$1',[id]))).affectedRows,0);
 assert.equal((await user(A,()=>query('UPDATE seller_profile_public_avatars SET public_consent=false,consented_at=null WHERE seller_profile_id=$1',[id]))).affectedRows,1);
 await user(A,()=>query('UPDATE seller_profile_public_avatars SET public_consent=true,consented_at=now() WHERE seller_profile_id=$1',[id]));
 assert.equal((await user(null,()=>query('SELECT * FROM austa_get_public_seller_avatar($1)',[id]),'anon')).rows.length,0);
 assert.equal((await user(null,()=>query('SELECT austa_public_seller_avatar_visible($1) visible',[path]),'anon')).rows[0].visible,false);
 await assert.rejects(user(A,()=>query('SELECT owner_id FROM seller_profiles')),{code:'42501'});
 await assert.rejects(user(null,()=>query('SELECT * FROM seller_profile_public_avatars'),'anon'),{code:'42501'});
});

test('V4.44 role change remains pending, guards private documents, and changes role only on trusted evidence',async()=>{
 // Synthetic dispatch and JWT fixtures; no live account or registry calls.
 await db.exec("CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.role',true),'') $$; CREATE TABLE public.provider_services(provider_id uuid,is_active boolean); CREATE TABLE public.service_order_assignments(provider_id uuid,status text);");
 await db.exec(read('supabase/migrations/20261221010000_v444_verified_provider_applications.sql'));
 const id='44444444-4444-4444-8444-444444444444',paths=[1,2,3].map(i=>id+'/44444444-4444-4444-8444-44444444444'+i+'.jpg');
 for(const doc of paths)await query("INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('austa-kyc',$1,jsonb_build_object('size',4096,'mimetype','image/jpeg'))",[doc]);
 const details={voen:'1234567890',about:'Synthetic',latitude:40,longitude:49,vehicle_make:'Fixture',vehicle_model:'Test',vehicle_plate:'00XX000',vehicle_year:2020,vehicle_document_path:paths[1],vehicle_photo_path:paths[2]};
 const submit=d=>user(id,()=>query("SELECT austa_submit_my_service_provider_v3('tow','Synthetic applicant','+994500000001','A123456','4 il','Synthetic sector','Bakı','Synthetic address',$1,$2::jsonb) AS result",[paths[0],JSON.stringify(d)]));
 await assert.rejects(submit({...details,vehicle_photo_path:paths[1]}),{code:'22023'});
 await assert.rejects(submit({...details,vehicle_document_path:B+'/44444444-4444-4444-8444-444444444444.jpg'}),{code:'22023'});
 const app=(await submit(details)).rows[0].result;
 assert.equal(app.status,'pending');
 assert.equal((await query('SELECT role FROM profiles WHERE id=$1',[id])).rows[0].role,'mechanic');
 assert.equal((await query('SELECT kyc_status FROM provider_profiles WHERE user_id=$1',[id])).rows[0].kyc_status,'approved');
 assert.equal((await user(B,()=>query('SELECT austa_get_my_provider_application_v3() AS result'))).rows[0].result,null);
 await assert.rejects(user(id,()=>query('SELECT * FROM private.austa_provider_applications_v444')),{code:'42501'});
 await assert.rejects(user(id,()=>query('SELECT austa_get_provider_verification_evidence_v3($1)',[app.id])),{code:'42501'});
 await assert.rejects(user(id,()=>query("SELECT austa_record_provider_verification_v3($1,true,true,'fake',NULL)",[app.id])),{code:'42501'});
 await assert.rejects(submit(details),{code:'40001'});
 const decide=async(id,identity,vehicle,reason)=>{await query("SELECT set_config('request.jwt.claim.role','service_role',false)");try{return await user(null,()=>query("SELECT austa_record_provider_verification_v3($1,$2,$3,'synthetic official test only',$4) AS result",[id,identity,vehicle,reason]),'service_role');}finally{await query("SELECT set_config('request.jwt.claim.role','',false)");}};
 await decide(app.id,false,false,'Sənəd uyğun deyil');
 assert.equal((await user(id,()=>query('SELECT austa_get_my_provider_application_v3() AS result'))).rows[0].result.reason,'Sənəd uyğun deyil');
 assert.equal((await query('SELECT role FROM profiles WHERE id=$1',[id])).rows[0].role,'mechanic');
 const next=(await submit(details)).rows[0].result.id;
 await query("INSERT INTO provider_services VALUES($1,true)",[id]);
 await assert.rejects(decide(next,true,true,null),{code:'40001'});
 await query("UPDATE provider_services SET is_active=false WHERE provider_id=$1",[id]);
 await query("INSERT INTO service_order_assignments VALUES($1,'accepted')",[id]);
 await assert.rejects(decide(next,true,true,null),{code:'40001'});
 await query("UPDATE service_order_assignments SET status='completed' WHERE provider_id=$1",[id]);
 await decide(next,true,true,null);
 assert.equal((await query('SELECT role FROM profiles WHERE id=$1',[id])).rows[0].role,'tow');
 assert.equal((await query('SELECT requested_role FROM provider_profiles WHERE user_id=$1',[id])).rows[0].requested_role,'tow');
 assert.equal((await query('SELECT status FROM service_order_assignments WHERE provider_id=$1',[id])).rows[0].status,'completed');
 await assert.rejects(decide(next,true,true,null),{code:'40001'});
 assert.equal((await query("SELECT count(*)::int n FROM austa_private.user_notifications WHERE owner_id=$1 AND event_key LIKE 'provider-v444:%'",[id])).rows[0].n,2);
});
