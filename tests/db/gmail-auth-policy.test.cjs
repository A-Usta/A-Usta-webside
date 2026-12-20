const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');

const migration=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261208130000_gmail_auth_policy.sql'),'utf8');

test('new Supabase identities require a Gmail address and normalize it server-side',async()=>{
  const db=new PGlite();
  try{
    await db.exec('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text);');
    await db.exec(migration);
    const id='11111111-1111-4111-8111-111111111111';
    await db.query('INSERT INTO auth.users(id,email) VALUES($1,$2)',[id,'  Example.User+tag@GMAIL.com  ']);
    const accepted=await db.query('SELECT email FROM auth.users WHERE id=$1',[id]);
    assert.equal(accepted.rows[0].email,'example.user+tag@gmail.com');
    await assert.rejects(db.query('INSERT INTO auth.users(id,email) VALUES($1,$2)',['22222222-2222-4222-8222-222222222222','person@example.com']),/requires a Gmail address/);
    await assert.rejects(db.query('INSERT INTO auth.users(id,email) VALUES($1,$2)',['44444444-4444-4444-8444-444444444444','person@gmailxcom']),/requires a Gmail address/);
    await assert.rejects(db.query('INSERT INTO auth.users(id,email) VALUES($1,$2)',['33333333-3333-4333-8333-333333333333',null]),/requires a Gmail address/);
    await assert.rejects(db.query('UPDATE auth.users SET email=$1 WHERE id=$2',['person@example.com',id]),/requires a Gmail address/);
    const unchanged=await db.query('SELECT email FROM auth.users WHERE id=$1',[id]);
    assert.equal(unchanged.rows[0].email,'example.user+tag@gmail.com');
  }finally{await db.close();}
});
