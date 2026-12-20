const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const migrationDir=path.join(__dirname,'../../supabase/migrations');
const prerequisiteMigrations=[
 '20261209110000_v424_whatsapp_delivery_status.sql',
 '20261210100000_v4246_whatsapp_support_inbox.sql',
 '20261210130000_v4249_whatsapp_coexistence.sql',
].map(file=>fs.readFileSync(path.join(migrationDir,file),'utf8'));
const migration=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261210150000_v42410_meta_data_deletion_callback.sql'),'utf8');

test('Meta deletion receipts store only keyed digests, are idempotent, and expose status only to service role',async()=>{
 const db=new PGlite();
 try{
  await db.exec("CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN; CREATE SCHEMA auth; GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role; CREATE TABLE auth.users(id uuid PRIMARY KEY); CREATE SCHEMA austa_private; CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting('request.jwt.claim.role',true) $$;");
  for(const prerequisite of prerequisiteMigrations) await db.exec(prerequisite);
  await db.exec(migration);
  const digest='a'.repeat(64),codeHash='b'.repeat(64);
  await assert.rejects(db.query('SELECT * FROM public.austa_record_meta_data_deletion_request($1,$2)',[digest,codeHash]),/Service role required/);
  await db.exec("SET ROLE service_role; SET request.jwt.claim.role='service_role';");
  await db.query('SELECT * FROM public.austa_record_meta_data_deletion_request($1,$2)',[digest,codeHash]);
  await db.query('SELECT * FROM public.austa_record_meta_data_deletion_request($1,$2)',[digest,codeHash]);
  const rows=await db.query('SELECT request_status,request_digest,confirmation_code_hash FROM austa_private.meta_data_deletion_requests');
  assert.equal(rows.rows.length,1);assert.equal(rows.rows[0].request_status,'pending');
  assert.deepEqual(rows.rows[0],{request_status:'pending',request_digest:digest,confirmation_code_hash:codeHash});
  assert.equal((await db.query('SELECT count(*)::int n FROM information_schema.columns WHERE table_schema=\'austa_private\' AND table_name=\'meta_data_deletion_requests\' AND column_name IN (\'user_id\',\'phone\',\'email\')')).rows[0].n,0);
  assert.equal((await db.query('SELECT request_status FROM public.austa_get_meta_data_deletion_status($1)',[codeHash])).rows[0].request_status,'pending');
  await db.exec('RESET ROLE');
  await assert.rejects(db.exec('SET ROLE anon; SELECT * FROM austa_private.meta_data_deletion_requests'),/permission denied/);
  await db.exec('RESET ROLE; SET ROLE authenticated; SET request.jwt.claim.role=\'authenticated\';');
  await assert.rejects(db.query('SELECT * FROM public.austa_get_meta_data_deletion_status($1)',[codeHash]),/permission denied|Service role required/);
  await db.exec('RESET ROLE');
 }finally{await db.close();}
});

test('Meta deletion callback migration is additive and has no account-data deletion statement',()=>{
 assert.match(migration,/ENABLE ROW LEVEL SECURITY/);assert.match(migration,/FORCE ROW LEVEL SECURITY/);
 assert.match(migration,/REVOKE ALL ON austa_private\.meta_data_deletion_requests FROM PUBLIC,anon,authenticated/);
 assert.doesNotMatch(migration,/\bDELETE\s+FROM\s+(auth\.|public\.)/i);
 assert.doesNotMatch(migration,/user_id|customer_phone|email\s+text/i);
});
