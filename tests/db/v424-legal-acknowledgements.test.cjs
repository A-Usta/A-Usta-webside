const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');

const migration=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261209100000_v424_legal_document_acknowledgements.sql'),'utf8');

test('signup draft review is recorded per document with server timestamps and no client write surface',async()=>{
  const db=new PGlite();
  try{
    await db.exec('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN; CREATE SCHEMA auth; CREATE SCHEMA austa_private; CREATE TABLE auth.users(id uuid PRIMARY KEY,raw_user_meta_data jsonb NOT NULL DEFAULT \'{}\'::jsonb);');
    await db.exec(migration);
    const id='11111111-1111-4111-8111-111111111111';
    await db.query('INSERT INTO auth.users(id,raw_user_meta_data) VALUES($1,$2)',[id,JSON.stringify({legal_documents_acknowledged:true,legal_document_version:'draft-2026-12-09',acknowledged_at:'2000-01-01T00:00:00Z'})]);
    const rows=await db.query('SELECT document_key,document_version,acknowledgement_type,acknowledged_at FROM austa_private.legal_document_acknowledgements WHERE user_id=$1 ORDER BY document_key',[id]);
    assert.deepEqual(rows.rows.map(row=>[row.document_key,row.document_version,row.acknowledgement_type]),[
      ['privacy','draft-2026-12-09','draft_review'],['terms','draft-2026-12-09','draft_review'],
    ]);
    assert.ok(rows.rows.every(row=>new Date(row.acknowledged_at).getUTCFullYear()>2020));
    await db.query('UPDATE auth.users SET raw_user_meta_data=$1 WHERE id=$2',[JSON.stringify({legal_documents_acknowledged:true,legal_document_version:'unapproved-version'}),id]);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM austa_private.legal_document_acknowledgements WHERE user_id=$1',[id])).rows[0].n,2);
    await db.query('INSERT INTO auth.users(id,raw_user_meta_data) VALUES($1,$2)',['22222222-2222-4222-8222-222222222222',JSON.stringify({legal_documents_acknowledged:false,legal_document_version:'draft-2026-12-09'})]);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM austa_private.legal_document_acknowledgements WHERE user_id=$1',['22222222-2222-4222-8222-222222222222'])).rows[0].n,0);
    const grants=await db.query("SELECT grantee,privilege_type FROM information_schema.role_table_grants WHERE table_schema='austa_private' AND table_name='legal_document_acknowledgements' AND grantee IN ('anon','authenticated','service_role') ORDER BY grantee,privilege_type");
    assert.deepEqual(grants.rows.map(row=>[row.grantee,row.privilege_type]),[['service_role','SELECT']]);
  }finally{await db.close();}
});
