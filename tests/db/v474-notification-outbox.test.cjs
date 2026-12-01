'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const root=path.resolve(__dirname,'../..');
const migration=fs.readFileSync(path.join(root,'supabase/migrations/20261201100000_v474_notification_outbox_realtime.sql'),'utf8');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',C='33333333-3333-4333-8333-333333333333';
let db;
async function as(uid,role,fn){await db.exec(`SET ROLE ${role}`);await db.query("SELECT set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role',$2,false)",[uid||'',role]);try{return await fn();}finally{await db.exec('RESET ROLE');}}
before(async()=>{
 db=new PGlite();
 await db.exec(`CREATE ROLE anon NOLOGIN;CREATE ROLE authenticated NOLOGIN;CREATE ROLE service_role NOLOGIN BYPASSRLS;
 CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid PRIMARY KEY);CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.role',true),'')$$;
 GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
 CREATE SCHEMA austa_private;GRANT USAGE ON SCHEMA austa_private TO anon,authenticated,service_role;
 CREATE SCHEMA storage;GRANT USAGE ON SCHEMA storage TO anon,authenticated,service_role;
 CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 CREATE TABLE storage.objects(id bigint GENERATED ALWAYS AS IDENTITY,bucket_id text NOT NULL,name text NOT NULL);
 ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated,anon;
 CREATE POLICY legacy_broad_storage ON storage.objects FOR ALL TO authenticated,anon USING(true) WITH CHECK(true);
 CREATE TABLE austa_private.listing_conversations(id uuid PRIMARY KEY,buyer_id uuid NOT NULL,seller_id uuid NOT NULL);
 CREATE TABLE austa_private.listing_messages(id uuid PRIMARY KEY,conversation_id uuid NOT NULL,sender_id uuid NOT NULL,read_at timestamptz);
 CREATE TABLE public.service_orders(id uuid PRIMARY KEY,customer_id uuid NOT NULL,service_category text NOT NULL,status text NOT NULL,updated_at timestamptz NOT NULL DEFAULT now());
 CREATE TABLE public.service_order_assignments(id uuid PRIMARY KEY,order_id uuid NOT NULL REFERENCES service_orders(id),provider_id uuid NOT NULL,status text NOT NULL);
 CREATE SCHEMA realtime;CREATE TABLE realtime.messages(id bigint GENERATED ALWAYS AS IDENTITY,topic text);ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;GRANT SELECT,INSERT,UPDATE,DELETE ON realtime.messages TO authenticated,anon;CREATE POLICY legacy_broad_realtime_insert ON realtime.messages FOR INSERT TO authenticated,anon WITH CHECK(true);CREATE TABLE realtime.sent_broadcasts(topic text,event text,operation text);
 CREATE FUNCTION realtime.topic() RETURNS text LANGUAGE sql STABLE AS $$SELECT current_setting('request.jwt.claim.topic',true)$$;
 CREATE FUNCTION realtime.broadcast_changes(text,text,text,text,text,anyelement,anyelement) RETURNS void LANGUAGE plpgsql AS $$BEGIN INSERT INTO realtime.sent_broadcasts VALUES($1,$2,$3);END$$;
 INSERT INTO auth.users VALUES('${A}'),('${B}'),('${C}');
 GRANT SELECT,INSERT,UPDATE,DELETE ON austa_private.listing_conversations,austa_private.listing_messages TO authenticated;
 GRANT SELECT,INSERT,UPDATE,DELETE ON public.service_orders,public.service_order_assignments TO authenticated;
 GRANT USAGE ON SCHEMA realtime TO anon,authenticated,service_role;
 `);
 await db.exec(migration);
});
after(async()=>db?.close());

test('notification history and device tokens are owner scoped; client cannot read private storage',async()=>{
 const token='ExponentPushToken[unit-test-device]';
 const device=(await as(A,'authenticated',()=>db.query('select public.austa_register_push_device($1,$2,$3) id',[token,'android','device-0001']))).rows[0].id;
 assert.ok(device);
 await assert.rejects(as(null,'anon',()=>db.query('select public.austa_register_push_device($1,$2,$3)',[token,'android','device-0002'])),{code:'42501'});
 await assert.rejects(as(A,'authenticated',()=>db.query('select * from austa_private.push_devices')),{code:'42501'});
 await db.query("select austa_private.enqueue_notification($1,'fixture:event','service_order_status','Status','Yeniləndi','/orders/11111111-1111-4111-8111-111111111111')",[A]);
 assert.equal((await as(A,'authenticated',()=>db.query('select count(*)::int n from public.austa_list_my_notifications()'))).rows[0].n,1);
 assert.equal((await as(B,'authenticated',()=>db.query('select count(*)::int n from public.austa_list_my_notifications()'))).rows[0].n,0);
 assert.equal((await as(B,'authenticated',()=>db.query('select public.austa_mark_my_notification_read($1,true) n',[device]))).rows[0].n,false);
 await db.query("update austa_private.notification_outbox set status='sent',sent_at=now() where event_key='fixture:event'");
});

test('private profile avatar storage remains owner-only',async()=>{
 const name=A+'/avatar.jpg';
 await as(A,'authenticated',()=>db.query('select public.austa_set_my_profile_avatar_path($1)',[name]));
 await as(A,'authenticated',()=>db.query("insert into storage.objects(bucket_id,name) values('account-avatars',$1)",[name]));
 assert.equal((await as(A,'authenticated',()=>db.query("select count(*)::int n from storage.objects where bucket_id='account-avatars' and name=$1",[name]))).rows[0].n,1);
 assert.equal((await as(B,'authenticated',()=>db.query("select count(*)::int n from storage.objects where bucket_id='account-avatars' and name=$1",[name]))).rows[0].n,0);
 await assert.rejects(as(B,'authenticated',()=>db.query("insert into storage.objects(bucket_id,name) values('account-avatars',$1)",[name])));
 assert.equal((await as(null,'anon',()=>db.query("select count(*)::int n from storage.objects where bucket_id='account-avatars'"))).rows[0].n,0);
 await assert.rejects(as(B,'authenticated',()=>db.query('select public.austa_set_my_profile_avatar_path($1)',[name])),{code:'22023'});
});

test('service-role outbox dispatch is idempotent and records provider tickets',async()=>{
 const token='ExponentPushToken[second-device]';
 await as(B,'authenticated',()=>db.query('select public.austa_register_push_device($1,$2,$3)',[token,'ios','device-0002']));
 await db.query("select austa_private.enqueue_notification($1,'fixture:push','service_order_offered','Yeni sifariş','Usta sifarişi','/orders/22222222-2222-4222-8222-222222222222')",[B]);
 await db.query("select austa_private.enqueue_notification($1,'fixture:push','service_order_offered','Yeni sifariş','Usta sifarişi','/orders/22222222-2222-4222-8222-222222222222')",[B]);
 const claimed=(await db.query("select count(*)::int n from austa_private.notification_outbox o join austa_private.push_devices d on d.id=o.push_device_id where d.owner_id=$1",[B])).rows[0].n;
 assert.equal(claimed,1);
 const jobs=(await as(null,'service_role',()=>db.query('select * from public.austa_claim_notification_push(10)'))).rows;
 assert.equal(jobs.length,1);assert.equal(jobs[0].expo_push_token,token);
 assert.equal((await as(null,'service_role',()=>db.query('select public.austa_finish_notification_push($1,$2,null,60) status',[jobs[0].outbox_id,'ticket-1']))).rows[0].status,'sent');
 assert.equal((await as(null,'service_role',()=>db.query('select count(*)::int n from public.austa_claim_notification_push(10)'))).rows[0].n,0);
 await assert.rejects(as(C,'authenticated',()=>db.query('select * from public.austa_claim_notification_push(10)')),{code:'42501'});
});

test('message triggers target only the other conversation participant and event key deduplicates',async()=>{
 const conv='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',msg='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
 await db.query('insert into austa_private.listing_conversations values($1,$2,$3)',[conv,A,B]);
 await db.query('insert into austa_private.listing_messages values($1,$2,$3,null)',[msg,conv,A]);
 const a=(await db.query("select count(*)::int n from austa_private.user_notifications where owner_id=$1 and event_type='listing_message'",[A])).rows[0].n;
 const b=(await db.query("select count(*)::int n from austa_private.user_notifications where owner_id=$1 and event_type='listing_message'",[B])).rows[0].n;
 const c=(await db.query("select count(*)::int n from austa_private.user_notifications where owner_id=$1 and event_type='listing_message'",[C])).rows[0].n;
 assert.equal(a,0);assert.equal(b,1);assert.equal(c,0);
 await db.query('update austa_private.listing_messages set read_at=now() where id=$1',[msg]);
 assert.equal((await db.query("select count(*)::int n from austa_private.user_notifications where owner_id=$1 and event_type='listing_message'",[B])).rows[0].n,1);
 assert.equal((await db.query("select count(*)::int n from realtime.sent_broadcasts where topic=$1 and event='messages' and operation='UPDATE'",['conversation-'+conv])).rows[0].n,1);
 const notificationId=(await db.query("select id from austa_private.user_notifications where owner_id=$1 and event_type='listing_message'",[B])).rows[0].id;
 await as(B,'authenticated',()=>db.query('select public.austa_mark_my_notification_read($1,true)',[notificationId]));
 assert.equal((await db.query("select count(*)::int n from realtime.sent_broadcasts where topic=$1 and event='notifications' and operation='UPDATE'",['user-'+B])).rows[0].n,1);
});

test('provider journey stage is atomic, ordered, owner scoped, and not a replacement for service-order status',async()=>{
 const order='cccccccc-cccc-4ccc-8ccc-cccccccccccc',assignment='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
 await db.query("insert into public.service_orders(id,customer_id,service_category,status) values($1,$2,'mechanic_service','pending')",[order,A]);
 await db.query("insert into public.service_order_assignments(id,order_id,provider_id,status) values($1,$2,$3,'offered')",[assignment,order,B]);
 await db.query("update public.service_orders set status='accepted' where id=$1",[order]);
 assert.equal((await db.query('select provider_stage from public.service_orders where id=$1',[order])).rows[0].provider_stage,'accepted');
 await assert.rejects(as(C,'authenticated',()=>db.query('select public.austa_set_my_service_order_stage($1,$2)',[order,'en_route'])),{code:'42501'});
 await as(B,'authenticated',()=>db.query("update public.service_order_assignments set status='accepted' where id=$1",[assignment]));
 await assert.rejects(as(B,'authenticated',()=>db.query('select public.austa_set_my_service_order_stage($1,$2)',[order,'arrived'])),{code:'23514'});
 assert.equal((await as(B,'authenticated',()=>db.query('select public.austa_set_my_service_order_stage($1,$2) stage',[order,'en_route']))).rows[0].stage,'en_route');
 assert.equal((await as(B,'authenticated',()=>db.query('select public.austa_set_my_service_order_stage($1,$2) stage',[order,'arrived']))).rows[0].stage,'arrived');
 await db.query("update public.service_orders set status='in_progress' where id=$1",[order]);
 const current=(await db.query('select status,provider_stage from public.service_orders where id=$1',[order])).rows[0];
 assert.deepEqual(current,{status:'in_progress',provider_stage:'service_started'});
 assert.equal((await db.query("select count(*)::int n from austa_private.user_notifications where owner_id=$1 and event_type='service_order_status'",[A])).rows[0].n,5);
});

test('migration uses private Realtime topics, strict service authorization, and no public token table grants',async()=>{
 assert.ok(migration.includes("to_regprocedure('realtime.broadcast_changes(text,text,text,text,text,record,record,text)')"),'preflight recognizes TEST Realtime with default ROW level');
 assert.ok(migration.includes("to_regprocedure('realtime.broadcast_changes(text,text,text,text,text,anyelement,anyelement)')"),'preflight keeps compatibility with the legacy seven-argument mock');
 const strictTopicPatterns=['user','conversation','service-order'].map(topic => "realtime.topic() ~ '^"+topic+"-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12} assert.match(migration,/FOR SELECT TO authenticated USING \(austa_private\.authorize_realtime_topic\(\)\)/);
 assert.match(migration,/auth\.role\(\) IS DISTINCT FROM 'service_role'/);
 assert.match(migration,/REVOKE ALL ON austa_private\.user_notifications,austa_private\.push_devices,austa_private\.notification_outbox FROM PUBLIC,anon,authenticated/);
 assert.match(migration,/UNIQUE\(owner_id,event_key\)/);
 assert.match(migration,/UNIQUE\(event_key,push_device_id\)/);
 const clientWritePolicies=(await db.query("select policyname,permissive,with_check from pg_policies where schemaname='realtime' and tablename='messages' and cmd='INSERT' and roles @> ARRAY['authenticated']::name[] order by policyname")).rows;
 assert.deepEqual(clientWritePolicies,[{policyname:'austa_v474_realtime_no_client_insert',permissive:'RESTRICTIVE',with_check:'false'},{policyname:'legacy_broad_realtime_insert',permissive:'PERMISSIVE',with_check:'true'}],'a restrictive owner migration must override even a legacy broad broadcast policy');
 await assert.rejects(as(A,'authenticated',()=>db.query("insert into realtime.messages(topic) values('user-'||$1)",[A])),'client cannot write server broadcast rows');
});");
 for(const pattern of strictTopicPatterns) assert.ok(migration.includes(pattern),'strict canonical UUID topic guard: '+pattern.slice(0,30));
 assert.match(migration,/FOR SELECT TO authenticated USING \(austa_private\.authorize_realtime_topic\(\)\)/);
 assert.match(migration,/auth\.role\(\) IS DISTINCT FROM 'service_role'/);
 assert.match(migration,/REVOKE ALL ON austa_private\.user_notifications,austa_private\.push_devices,austa_private\.notification_outbox FROM PUBLIC,anon,authenticated/);
 assert.match(migration,/UNIQUE\(owner_id,event_key\)/);
 assert.match(migration,/UNIQUE\(event_key,push_device_id\)/);
 const clientWritePolicies=(await db.query("select policyname,permissive,with_check from pg_policies where schemaname='realtime' and tablename='messages' and cmd='INSERT' and roles @> ARRAY['authenticated']::name[] order by policyname")).rows;
 assert.deepEqual(clientWritePolicies,[{policyname:'austa_v474_realtime_no_client_insert',permissive:'RESTRICTIVE',with_check:'false'},{policyname:'legacy_broad_realtime_insert',permissive:'PERMISSIVE',with_check:'true'}],'a restrictive owner migration must override even a legacy broad broadcast policy');
 await assert.rejects(as(A,'authenticated',()=>db.query("insert into realtime.messages(topic) values('user-'||$1)",[A])),'client cannot write server broadcast rows');
});