const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const statusMigration=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261209110000_v424_whatsapp_delivery_status.sql'),'utf8');
const inboxMigration=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261210100000_v4246_whatsapp_support_inbox.sql'),'utf8');

test('WhatsApp support inbox stores inbound content privately, deduplicates Meta delivery, and gates RPCs to service role',async()=>{
 const db=new PGlite();
 try{
  await db.exec("CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN; CREATE SCHEMA auth; CREATE SCHEMA austa_private; CREATE TABLE auth.users(id uuid PRIMARY KEY); CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting('request.jwt.claim.role',true) $$; CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;");
  await db.exec(statusMigration); await db.exec(inboxMigration);
  const adminId='11111111-1111-4111-8111-111111111111';
  await db.query('INSERT INTO auth.users(id) VALUES($1)',[adminId]);
  await assert.rejects(db.query("SELECT public.austa_capture_whatsapp_support_message('wamid.INBOUND123456','994501234567','Aysel','text','help',NULL,NULL,NULL,clock_timestamp())"),/Service role required/);
  await db.exec("SET ROLE service_role; SET request.jwt.claim.role='service_role';");
  const at=new Date(Date.now()-60_000).toISOString();
  const input=['wamid.INBOUND123456','994501234567','Aysel','text','Texniki problem var',null,null,null,at];
  const call="SELECT public.austa_capture_whatsapp_support_message($1,$2,$3,$4,$5,$6,$7,$8,$9)";
  await db.query(call,input); await db.query(call,input);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM austa_private.whatsapp_support_conversations')).rows[0].n,1);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM austa_private.whatsapp_support_messages')).rows[0].n,1);
  assert.equal((await db.query('SELECT unread_count FROM austa_private.whatsapp_support_conversations')).rows[0].unread_count,1);
  await db.exec('RESET ROLE');
  await assert.rejects(db.exec('SET ROLE anon; SELECT * FROM austa_private.whatsapp_support_messages'),/permission denied/);
  await db.exec('RESET ROLE; SET ROLE service_role; SET request.jwt.claim.role=\'service_role\';');
  const listed=await db.query("SELECT id FROM public.austa_admin_list_whatsapp_support_conversations(NULL,'open',NULL,50)");
  assert.equal(listed.rows.length,1);
  const id=listed.rows[0].id;
  assert.equal((await db.query('SELECT public.austa_admin_mark_whatsapp_support_read($1,$2)',[id,adminId])).rows[0].austa_admin_mark_whatsapp_support_read,true);
  assert.equal((await db.query('SELECT unread_count FROM austa_private.whatsapp_support_conversations')).rows[0].unread_count,0);
  await db.query("SELECT public.austa_admin_update_whatsapp_support_conversation($1,$2,'in_progress','complaint')",[id,adminId]);
  assert.equal((await db.query('SELECT status,category FROM austa_private.whatsapp_support_conversations')).rows[0].category,'complaint');
  await assert.rejects(db.query("SELECT public.austa_capture_whatsapp_support_message('wamid.BAD','994501234567','Aysel','text','help',NULL,NULL,NULL,$1)",[at]),/Invalid WhatsApp support message/);
  await db.exec('RESET ROLE');
  const grants=await db.query("SELECT grantee,privilege_type FROM information_schema.role_table_grants WHERE table_schema='austa_private' AND table_name='whatsapp_support_messages' AND grantee IN ('anon','authenticated','service_role') ORDER BY grantee,privilege_type");
  assert.ok(grants.rows.every(row=>row.grantee==='service_role'));
 }finally{await db.close();}
});

test('inbox migration contains no order notification trigger and storage access is admin backend only',()=>{
 assert.doesNotMatch(inboxMigration,/CREATE TRIGGER[\s\S]{0,180}(service_orders|rental_bookings|charging_reservations)/i);
 assert.match(inboxMigration,/FORCE ROW LEVEL SECURITY/);
 assert.match(inboxMigration,/REVOKE ALL ON austa_private\.whatsapp_support_conversations, austa_private\.whatsapp_support_messages FROM PUBLIC, anon, authenticated/);
 assert.match(inboxMigration,/austa_admin_whatsapp_media_allowed/);
});
