const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const baseline=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261209100000_v424_legal_document_acknowledgements.sql'),'utf8');
const migration=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261210110000_v4246_legal_draft_review_reconsent.sql'),'utf8');

test('new document draft requires authenticated re-review and writes server-timestamped per-document records',async()=>{
 const db=new PGlite();
 try{
  await db.exec('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN; CREATE SCHEMA auth; CREATE SCHEMA austa_private; CREATE TABLE auth.users(id uuid PRIMARY KEY,raw_user_meta_data jsonb NOT NULL DEFAULT \'{}\'::jsonb); CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting(\'request.jwt.claim.role\',true) $$; CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting(\'request.jwt.claim.sub\',true),\'\')::uuid $$;');
  await db.exec(baseline);await db.exec(migration);
  const id='11111111-1111-4111-8111-111111111111';
  await db.query('INSERT INTO auth.users(id,raw_user_meta_data) VALUES($1,$2)',[id,JSON.stringify({legal_documents_acknowledged:true,legal_document_version:'draft-2026-12-10',acknowledged_at:'2000-01-01T00:00:00Z'})]);
  await db.exec(`SET request.jwt.claim.role='authenticated'; SET request.jwt.claim.sub='${id}';`);
  assert.equal((await db.query('SELECT public.austa_has_current_legal_draft_review()')).rows[0].austa_has_current_legal_draft_review,true);
  const count=(await db.query('SELECT count(*)::int AS n FROM austa_private.legal_document_acknowledgements WHERE user_id=$1',[id])).rows[0].n;assert.equal(count,2);
  await db.exec(`SET ROLE authenticated; SET request.jwt.claim.role='authenticated'; SET request.jwt.claim.sub='${id}';`);
  assert.equal((await db.query("SELECT public.austa_record_current_legal_draft_review('draft-2026-12-10','draft-2026-12-10')")).rows[0].austa_record_current_legal_draft_review,true);
  await assert.rejects(db.query("SELECT public.austa_record_current_legal_draft_review('draft-2026-12-09','draft-2026-12-10')"),/Current draft version required/);
  await db.exec('RESET ROLE');
  assert.equal((await db.query('SELECT count(*)::int AS n FROM austa_private.legal_document_acknowledgements WHERE user_id=$1',[id])).rows[0].n,2);
  const rows=await db.query('SELECT document_key,document_version,acknowledgement_type,acknowledged_at FROM austa_private.legal_document_acknowledgements WHERE user_id=$1 ORDER BY document_key',[id]);
  assert.deepEqual(rows.rows.map(r=>[r.document_key,r.document_version,r.acknowledgement_type]),[['privacy','draft-2026-12-10','draft_review'],['terms','draft-2026-12-10','draft_review']]);
  assert.ok(rows.rows.every(r=>new Date(r.acknowledged_at).getUTCFullYear()>2020));
  await assert.rejects(db.exec('SET ROLE anon; SELECT public.austa_has_current_legal_draft_review()'),/permission denied/);
 }finally{await db.close();}
});
