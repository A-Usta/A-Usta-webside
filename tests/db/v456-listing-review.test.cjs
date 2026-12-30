'use strict';
const {test,before,after}=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{PGlite}=require('@electric-sql/pglite');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const mapping=[['vehicle_listings','listing_media','listing-media','vehicle_listings_status_check'],['marketplace_listings','marketplace_listing_media','marketplace-media','marketplace_listings_status_check'],['service_provider_listings','service_provider_media','provider-media','service_provider_status_check'],['auto_dealer_listings','auto_dealer_media','auto-dealer-media','auto_dealer_status_check']];
let db;
async function as(role,uid,fn){await db.exec('SET ROLE '+role);await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[uid||'']);try{return await fn();}finally{await db.exec('RESET ROLE');}}
const sql=(q,args=[])=>db.query(q,args);
const submit=(t,id,email='a@example.com')=>as('authenticated',A,()=>sql('select public.austa_submit_listing_review($1,$2,$3) as r',[t,id,email]));
before(async()=>{
 db=new PGlite();await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;
 CREATE SCHEMA auth;CREATE SCHEMA storage;CREATE SCHEMA austa_private;
 CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz);
 INSERT INTO auth.users VALUES ('${A}','a@example.com',now()),('${B}','b@example.com',now());
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 GRANT USAGE ON SCHEMA auth,storage TO anon,authenticated,service_role;
 CREATE TABLE public.profiles(id uuid PRIMARY KEY,role text,is_active boolean);
 CREATE TABLE public.seller_profiles(id uuid PRIMARY KEY,owner_id uuid,status text,verification_status text);
 INSERT INTO public.profiles VALUES ('${A}','user',true),('${B}','admin',true);
 CREATE TABLE austa_private.listing_detail_metrics(listing_source text,listing_id uuid,public_number bigint);
 CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text,metadata jsonb);
 ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;GRANT ALL ON storage.objects TO authenticated;
 CREATE POLICY fixture_owner_storage ON storage.objects TO authenticated USING(split_part(name,'/',1)=auth.uid()::text) WITH CHECK(split_part(name,'/',1)=auth.uid()::text);
 `);
 for(const [t,m,,constraint] of mapping)await db.exec(`
 CREATE TABLE ${t}(id uuid PRIMARY KEY,owner_id uuid NOT NULL,status text CONSTRAINT ${constraint} CHECK(status IN ('active','draft','inactive')),first_published_at timestamptz,phone text,brand text,model text,year int,price numeric,daily_price numeric,listing_type text,title text,name text,dealer_name text,category text,provider_type text,details jsonb,vin text,seller_profile_id uuid);
 CREATE TABLE ${m}(listing_id uuid,owner_id uuid,storage_path text,media_type text);
 ALTER TABLE ${t} ENABLE ROW LEVEL SECURITY;ALTER TABLE ${m} ENABLE ROW LEVEL SECURITY;
 GRANT SELECT ON ${t} TO anon; GRANT SELECT,INSERT,UPDATE,DELETE ON ${t},${m} TO authenticated;
 CREATE POLICY owner_read ON ${t} FOR SELECT TO anon,authenticated USING(status='active' OR owner_id=auth.uid());
 CREATE POLICY owner_write ON ${t} FOR ALL TO authenticated USING(owner_id=auth.uid()) WITH CHECK(owner_id=auth.uid());
 CREATE POLICY owner_media ON ${m} FOR ALL TO authenticated USING(owner_id=auth.uid()) WITH CHECK(owner_id=auth.uid());
 `);
 await db.exec(fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261229120000_v456_listing_review.sql'),'utf8'));
 await db.exec(`
 -- Production keeps the private schema inaccessible to authenticated users.
 CREATE VIEW public.austa_public_listing_feed AS
 SELECT 'vehicle'::text source,id,status,statement_timestamp()+interval '1 day' expires_at FROM vehicle_listings WHERE status='active'
 UNION ALL SELECT 'marketplace',id,status,statement_timestamp()+interval '1 day' FROM marketplace_listings WHERE status='active'
 UNION ALL SELECT 'service_provider',id,status,statement_timestamp()+interval '1 day' FROM service_provider_listings WHERE status='active'
 UNION ALL SELECT 'auto_dealer',id,status,statement_timestamp()+interval '1 day' FROM auto_dealer_listings WHERE status='active';
 GRANT SELECT ON public.austa_public_listing_feed TO authenticated,anon;
 CREATE TABLE public.listing_favorites(user_id uuid,vehicle_listing_id uuid,marketplace_listing_id uuid,service_provider_listing_id uuid,auto_dealer_listing_id uuid,
 listing_id uuid GENERATED ALWAYS AS(coalesce(vehicle_listing_id,marketplace_listing_id,service_provider_listing_id,auto_dealer_listing_id)) STORED,
 listing_source text GENERATED ALWAYS AS(CASE WHEN vehicle_listing_id IS NOT NULL THEN 'vehicle' WHEN marketplace_listing_id IS NOT NULL THEN 'marketplace' WHEN service_provider_listing_id IS NOT NULL THEN 'service_provider' ELSE 'auto_dealer' END) STORED,
 CHECK(num_nonnulls(vehicle_listing_id,marketplace_listing_id,service_provider_listing_id,auto_dealer_listing_id)=1), UNIQUE(user_id,listing_source,listing_id));
 ALTER TABLE public.listing_favorites ENABLE ROW LEVEL SECURITY;
 GRANT SELECT,INSERT,DELETE ON public.listing_favorites TO authenticated;
 CREATE POLICY own_favorites_read ON listing_favorites FOR SELECT TO authenticated USING(user_id=auth.uid());
 CREATE POLICY own_favorites_delete ON listing_favorites FOR DELETE TO authenticated USING(user_id=auth.uid());
 `);
 await db.exec(fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261230120000_v460_listing_visibility_favorites.sql'),'utf8'));
 await db.exec(fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261230230000_v461_owner_favorite_counts.sql'),'utf8'));

});after(async()=>db?.close());
async function seed([t,m,b],id,good=true){
 const file=A+'/'+id+'/photo.jpg';
 await as('authenticated',A,async()=>{
 await sql(`INSERT INTO ${t}(id,owner_id,status,phone,brand,model,year,price,listing_type,title,name,dealer_name) VALUES($1,$2,'draft','+994501234567','BMW','X5',2020,100,'sale','Test','Test','Test')`,[id,A]);
 await sql(`UPDATE ${t} SET category='parts',provider_type='service' WHERE id=$1`,[id]);
 if(good){await sql('INSERT INTO storage.objects(bucket_id,name,metadata) VALUES($1,$2,$3)',[b,file,{size:128,mimetype:'image/jpeg'}]);await sql(`INSERT INTO ${m} VALUES($1,$2,$3,'image')`,[id,A,file]);}
 });return file;
}
for(const [i,entry] of mapping.entries())test(entry[0]+' pending private, immutable, owner scoped, approved only after server review',async()=>{
 const [t,m,b]=entry,id='00000000-0000-4000-8000-00000000000'+i,file=await seed(entry,id);
 await assert.rejects(as('authenticated',A,()=>sql(`UPDATE ${t} SET status='active' WHERE id=$1`,[id])),{code:'42501'});
 await assert.rejects(submit(t,id,'b@example.com'),{code:'22023'});
 await assert.rejects(as('authenticated',B,()=>sql('select public.austa_submit_listing_review($1,$2,$3)',[t,id,'b@example.com'])),{code:'42501'});
 assert.equal((await submit(t,id)).rows[0].r.status,'pending');
 assert.equal((await submit(t,id)).rows[0].r.status,'pending');
 assert.equal((await as('anon',null,()=>sql(`select * from ${t} where id=$1`,[id]))).rows.length,0);
 assert.equal((await as('authenticated',B,()=>sql(`select * from ${t} where id=$1`,[id]))).rows.length,0);
 assert.equal((await as('authenticated',B,()=>sql('select * from public.austa_my_listing_reviews()'))).rows.length,0);
 await assert.rejects(as('authenticated',A,()=>sql(`UPDATE ${t} SET title='changed' WHERE id=$1`,[id])),{code:'42501'});
 await assert.rejects(as('authenticated',A,()=>sql(`DELETE FROM ${m} WHERE listing_id=$1`,[id])),{code:'42501'});
 assert.equal((await as('authenticated',A,()=>sql('DELETE FROM storage.objects WHERE bucket_id=$1 AND name=$2 RETURNING id',[b,file]))).rows.length,0);
 const rev=(await as('service_role',null,()=>sql('select * from public.austa_pending_listing_reviews()'))).rows.find(x=>x.listing_id===id).revision;
 const args=[t,id,rev,true,null];const decide=()=>sql('select public.austa_decide_listing_review($1,$2,$3,$4,$5) r',args);
 await assert.rejects(as('authenticated',A,decide),{code:'42501'});
 await assert.rejects(as('service_role',null,decide),{code:'42501'});
 await as('service_role',null,()=>sql('select public.austa_mark_listing_review_bytes($1,$2,$3)',args.slice(0,3)));
 await assert.rejects(as('service_role',null,decide),{code:'42501'});
 await assert.rejects(as('authenticated',A,()=>sql('select public.austa_admin_listing_review_queue()')),{code:'42501'});
 await assert.rejects(as('authenticated',A,()=>sql('select public.austa_admin_listing_review_decision($1,$2,$3,true,null,true)',args.slice(0,3))),{code:'42501'});
 await assert.rejects(as('service_role',null,()=>sql('select public.austa_admin_listing_review_detail($1,$2,$3,$4)',[A,...args.slice(0,3)])),{code:'42501'});
 const detail=(await as('service_role',null,()=>sql('select public.austa_admin_listing_review_detail($1,$2,$3,$4) r',[B,...args.slice(0,3)]))).rows[0].r;
 assert.equal(detail.media[0].path,file);
 await as('service_role',null,()=>sql("select public.austa_mark_listing_review_vision($1,$2,$3,'manual_required',$4)",[...args.slice(0,3),JSON.stringify([{image:1,subject:'uncertain',issue:'unavailable'}])]));
 await assert.rejects(as('authenticated',B,()=>sql('select public.austa_admin_listing_review_decision($1,$2,$3,true,null,false)',args.slice(0,3))),{code:'42501'});
 assert.equal((await as('authenticated',B,()=>sql('select public.austa_admin_listing_review_decision($1,$2,$3,true,null,true) r',args.slice(0,3)))).rows[0].r.status,'active');
 await assert.rejects(as('authenticated',B,()=>sql('select public.austa_admin_listing_review_decision($1,$2,$3,true,null,true)',args.slice(0,3))),{code:'40001'});
 assert.equal((await as('anon',null,()=>sql(`select * from ${t} where id=$1`,[id]))).rows.length,1);
});
test('missing photo rejected, exact private reason, atomic mail lease and forbidden client claim',async()=>{
 const id='00000000-0000-4000-8000-000000000009';await seed(mapping[0],id,false);
 assert.equal((await submit(mapping[0][0],id)).rows[0].r.status,'rejected');
 const r=(await as('authenticated',A,()=>sql('select * from public.austa_my_listing_reviews()'))).rows.find(x=>x.listing_id===id);
 assert.match(r.reason,/şəkil/);
 const claim=()=>sql("select public.austa_claim_listing_review_mail('a@example.com') r");
 await assert.rejects(as('authenticated',A,claim),{code:'42501'});
 const mail=(await as('service_role',null,claim)).rows[0].r;assert.equal(mail.recipient,'a@example.com');
 assert.equal((await as('service_role',null,()=>sql('select public.austa_finish_listing_review_mail($1,$2,true) r',[mail.revision,mail.lease_token]))).rows[0].r,true);
 assert.equal((await as('service_role',null,()=>sql('select public.austa_finish_listing_review_mail($1,$2,true) r',[mail.revision,mail.lease_token]))).rows[0].r,false);
});

test('all 17 categories mapped to locked listing sources',async()=>{
 const cases=[['vehicle_listings',{listing_type:'sale'},'cars'],['vehicle_listings',{listing_type:'rent'},'rent'],['auto_dealer_listings',{},'dealer'],...['parts','accessories','moto','special','bus','water','caravan','trailer','plate'].map(category=>['marketplace_listings',{category},category]),['service_provider_listings',{provider_type:'usta'},'usta'],['service_provider_listings',{provider_type:'service'},'service'],...['insurance','leasing','sober_driver'].map(category=>['service_provider_listings',{details:{service_category:category}},category])];
 assert.equal(cases.length,17);
 for(const [src,d,expected] of cases)assert.equal((await sql('select austa_private.review_category($1,$2) r',[src,JSON.stringify(d)])).rows[0].r,expected);
});

test('automatic decisions are atomic, exact-revision, complete, service-only and require no admin',async()=>{
 for(const [i,entry] of mapping.entries()){
  const [t,m,b]=entry,id='00000000-0000-4000-8000-00000000001'+i;await seed(entry,id);
  const file=A+'/'+id+'/second.jpg';
  await as('authenticated',A,async()=>{
   await sql('INSERT INTO storage.objects(bucket_id,name,metadata) VALUES($1,$2,$3)',[b,file,{size:128,mimetype:'image/jpeg'}]);
   await sql(`INSERT INTO ${m} VALUES($1,$2,$3,'image')`,[id,A,file]);
  });
  assert.equal((await submit(t,id)).rows[0].r.status,'pending');
  const rev=(await as('service_role',null,()=>sql('select * from public.austa_pending_listing_reviews()'))).rows.find(x=>x.listing_id===id).revision;
  const match=n=>({image:n,subject:'match',issue:'none'});
  const finish=(f,r=rev)=>sql('select public.austa_finish_automatic_listing_review($1,$2,$3,$4) r',[t,id,r,JSON.stringify(f)]);
  await assert.rejects(as('authenticated',A,()=>finish([match(1),match(2)])),{code:'42501'});
  await assert.rejects(as('service_role',null,()=>finish([match(1),match(2)])),{code:'40001'});
  await as('service_role',null,()=>sql('select public.austa_claim_listing_review_vision($1,$2,$3)',[t,id,rev]));
  await assert.rejects(as('service_role',null,()=>finish([match(1)])));
  await assert.rejects(as('service_role',null,()=>finish([match(1),match(1)])));
  await assert.rejects(as('service_role',null,()=>finish([match(1),{image:2,subject:'uncertain',issue:'unavailable'}])));
  await assert.rejects(as('service_role',null,()=>finish([match(1),match(2)],'00000000-0000-4000-8000-000000000099')),{code:'40001'});
  assert.equal((await sql('select bytes_checked_at from austa_private.listing_reviews where listing_id=$1',[id])).rows[0].bytes_checked_at,null);
  assert.equal((await as('anon',null,()=>sql(`select * from ${t} where id=$1`,[id]))).rows.length,0);
  const findings=[match(1),i%2===0?match(2):{image:2,subject:'uncertain',issue:'uncertain'}];
  const status=i%2===0?'active':'rejected';
  assert.equal((await as('service_role',null,()=>finish(findings))).rows[0].r.status,status);
  const row=(await sql('select * from austa_private.listing_reviews where listing_id=$1',[id])).rows[0];
  assert.equal(row.reviewer_id,null);
  assert.equal(row.status,status==='active'?'approved':'rejected');
  if(status==='rejected')assert.match(row.reason,/2-ci şəkil.*avtomatik təsdiqləmək/);
  assert.equal((await sql('select count(*) n from austa_private.listing_review_mail where revision=$1',[rev])).rows[0].n,1);
  assert.equal((await as('anon',null,()=>sql(`select * from ${t} where id=$1`,[id]))).rows.length,status==='active'?1:0);
  await assert.rejects(as('service_role',null,()=>finish(findings)),{code:'40001'});
 }
});
test('VIN syntax and business affiliation rejected without sending data to vision',async()=>{
 const [t]=mapping[0],bad='00000000-0000-4000-8000-000000000020',business='00000000-0000-4000-8000-000000000021',good='00000000-0000-4000-8000-000000000022';
 await seed(mapping[0],bad);await seed(mapping[0],business);await seed(mapping[0],good);
 await sql(`update ${t} set vin='INVALID' where id=$1`,[bad]);
 await sql('insert into public.seller_profiles values($1,$2,$3,$4)',[B,B,'active','verified']);
 await sql(`update ${t} set seller_profile_id=$2 where id=$1`,[business,B]);
 await sql(`update ${t} set vin='WBA12345678901234' where id=$1`,[good]);
 for(const [id,expected] of [[bad,/VIN-kod/],[business,/Biznes profili/]]){
  assert.equal((await submit(t,id)).rows[0].r.status,'rejected');
  assert.match((await sql('select reason from austa_private.listing_reviews where listing_id=$1',[id])).rows[0].reason,expected);
 }
 assert.equal((await submit(t,good)).rows[0].r.status,'pending');
});

test('all four listing sources can be favorited by another account, counts only owner, no private likes',async()=>{
 const types=['vehicle','marketplace','service_provider','auto_dealer'];
 for(const [i,src] of types.entries()){
  const id='00000000-0000-4000-8000-00000000000'+i, fk=src+'_listing_id';
  await as('authenticated',B,()=>sql(`insert into listing_favorites(user_id,${fk}) values($1,$2)`,[B,id]));
  await assert.rejects(as('authenticated',B,()=>sql(`insert into listing_favorites(user_id,${fk}) values($1,$2)`,[A,id])),{code:'42501'});
 }
 assert.equal((await sql("select has_schema_privilege('authenticated','austa_private','USAGE') as allowed")).rows[0].allowed,false);
 const counts=(await as('authenticated',A,()=>sql('select * from public.austa_my_listing_favorite_counts()'))).rows;
 assert.equal(counts.length,4);assert.ok(counts.every(row=>Number(row.favorite_count)===1));
 assert.equal((await as('authenticated',B,()=>sql('select * from public.austa_my_listing_favorite_counts()'))).rows.length,0);
 assert.equal((await as('authenticated',A,()=>sql('select * from listing_favorites'))).rows.length,0);
 await assert.rejects(as('anon',null,()=>sql('select * from public.austa_my_listing_favorite_counts()')),{code:'42501'});
 await assert.rejects(as('authenticated',B,()=>sql('insert into listing_favorites(user_id,vehicle_listing_id) values($1,$2)',[B,'00000000-0000-4000-8000-000000000009'])),{code:'42501'});
});
test('pending submission outbox is unique per review and independent of final decision',async()=>{
 const id='00000000-0000-4000-8000-000000000000';
 const mails=(await sql('select status,revision,recipient from austa_private.listing_review_mail where listing_id=$1 order by created_at',[id])).rows;
 assert.deepEqual(mails.map(row=>row.status),['pending','approved']);assert.notEqual(mails[0].revision,mails[1].revision);
 assert.ok(mails.every(row=>row.recipient==='a@example.com'));
});
