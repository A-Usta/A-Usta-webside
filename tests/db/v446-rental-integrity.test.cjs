const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const migration=name=>fs.readFileSync(path.join(__dirname,'../../supabase/migrations',name),'utf8');
test('V4.46 rental booking, owner-only private evidence, two-stage acceptance, participant history and notification isolation',async()=>{
 const db=new PGlite();
 const customer='00000000-0000-4000-8000-000000000001',owner='00000000-0000-4000-8000-000000000002',outsider='00000000-0000-4000-8000-000000000004',listing='00000000-0000-4000-8000-000000000003';
 try{
  await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  CREATE SCHEMA storage; GRANT USAGE ON SCHEMA storage,auth TO authenticated,anon;
  CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
  CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
  ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY; GRANT SELECT,INSERT ON storage.objects TO authenticated;
  CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array($1,'/') $$;
  CREATE TABLE public.profiles(id uuid PRIMARY KEY);
  CREATE TABLE public.vehicle_listings(id uuid PRIMARY KEY,owner_id uuid,listing_type text,status text,brand text,model text,year int,region text,district text,address text,daily_price numeric,deposit numeric,currency text,description text,phone text,price numeric,expires_at timestamptz,private_data text);
  GRANT SELECT(id,owner_id,listing_type,status,brand,model,year,region,district,address,daily_price,deposit,currency,description,phone,expires_at) ON public.vehicle_listings TO authenticated;
  CREATE SCHEMA austa_private; CREATE TABLE austa_private.notifications(user_id uuid,event text PRIMARY KEY);
  CREATE FUNCTION austa_private.enqueue_notification(uuid,text,text,text,text,text) RETURNS void LANGUAGE sql AS $$ INSERT INTO austa_private.notifications VALUES ($1,$2) ON CONFLICT DO NOTHING $$;
  INSERT INTO profiles VALUES ('${customer}'),('${owner}'),('${outsider}');
  INSERT INTO vehicle_listings(id,owner_id,listing_type,status,brand,model,year,daily_price,deposit,currency) VALUES ('${listing}','${owner}','rent','active','Toyota','Camry',2026,50,100,'AZN');`);
  await db.exec(migration('20261206200000_v4222_rental_handover.sql'));
  await db.exec(migration('20261206210000_v4223_rental_legacy_compat.sql'));
  await db.exec(migration('20261221120000_v446_rental_handover_integrity.sql'));
  const set=async id=>{await db.exec('RESET ROLE');await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('SET ROLE authenticated');};
  await set(customer);
  assert.equal((await db.query('SELECT listing_id FROM rental_listings')).rows[0].listing_id,listing);
  const book=async()=>(await db.query("SELECT * FROM austa_rental_create_booking($1,now()+interval '2 days',now()+interval '4 days','Baku pickup','Baku return','test')",[listing])).rows[0];
  const b=await book();assert.equal(Number(b.total_price),100);assert.equal(b.currency,'AZN');
  await assert.rejects(book(),/overlapping/);
  await db.exec('RESET ROLE');assert.equal((await db.query('SELECT count(*)::int n FROM austa_private.notifications WHERE user_id=$1',[owner])).rows[0].n,1);
  await set(owner);assert.equal((await db.query('SELECT id FROM rental_bookings')).rows[0].id,b.id);
  await db.query("SELECT austa_rental_booking_action($1,'confirm','')",[b.id]);
  const inspection=async stage=>(await db.query("SELECT * FROM austa_rental_get_or_create_inspection($1,$2,100,50::smallint,'test')",[b.id,stage])).rows[0];
  await set(customer);await assert.rejects(inspection('pickup'),/not found/i);
  for(const stage of ['pickup','return']){
   await set(owner);const i=await inspection(stage);
   const names=['front','rear','left','right','interior'];
   const register=(label,file)=>db.query("SELECT austa_rental_register_evidence($1,$2,$3,$4,'')",[b.id,i.id,file,label]);
   const prefix=`${b.id}/${i.id}/${owner}/`;
   await assert.rejects(register('front',prefix+'missing.jpg'),/not found/i);
   await assert.rejects(db.query("SELECT austa_rental_signoff($1,true,'')",[i.id]),/photo is required/i);
   for(const label of names){const file=prefix+label+'.jpg';await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES ('rental-evidence',$1)",[file]);await register(label,file);}
   await set(customer);assert.equal((await db.query('SELECT count(*)::int n FROM rental_evidence WHERE inspection_id=$1',[i.id])).rows[0].n,5);
   assert.equal((await db.query("SELECT count(*)::int n FROM storage.objects WHERE name LIKE $1",[prefix+'%'])).rows[0].n,5);
   await assert.rejects(db.query("INSERT INTO storage.objects(bucket_id,name) VALUES ('rental-evidence',$1)",[`${b.id}/${i.id}/${customer}/fake.jpg`]),/row-level security/i);
   await set(outsider);assert.equal((await db.query('SELECT count(*)::int n FROM rental_bookings')).rows[0].n,0);assert.equal((await db.query('SELECT count(*)::int n FROM storage.objects')).rows[0].n,0);await assert.rejects(db.query("SELECT austa_rental_signoff($1,true,'')",[i.id]),/not found/i);
   await set(customer);const first=(await db.query("SELECT * FROM austa_rental_signoff($1,true,'')",[i.id])).rows[0];assert.equal(first.both_accepted,false);
   await set(owner);await assert.rejects(register('front',prefix+'front.jpg'),/locked/i);
   const both=(await db.query("SELECT * FROM austa_rental_signoff($1,true,'')",[i.id])).rows[0];assert.equal(both.booking_status,stage==='pickup'?'active':'completed');assert.equal(both.both_accepted,true);
  }
  for(const id of [owner,customer]){await set(id);assert.equal((await db.query('SELECT count(*)::int n FROM rental_inspections')).rows[0].n,2);assert.equal((await db.query('SELECT count(*)::int n FROM rental_evidence')).rows[0].n,10);}
  await db.exec('RESET ROLE');assert.equal((await db.query("SELECT count(*)::int n FROM austa_private.notifications WHERE event LIKE 'rental-evidence:%:ready'")).rows[0].n,2);
 }finally{await db.close();}
});
