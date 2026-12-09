const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');

const migration=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261209120000_v424_provider_service_tariffs.sql'),'utf8');

test('provider tariffs start empty, require bounded AZN rates and preserve append-only review history',async()=>{
  const db=new PGlite();
  try{
    await db.exec("CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS; CREATE SCHEMA auth; CREATE SCHEMA austa_private; CREATE TABLE auth.users(id uuid PRIMARY KEY); CREATE TABLE public.service_provider_listings(id uuid PRIMARY KEY);");
    await db.exec(migration);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM austa_private.provider_service_tariffs')).rows[0].n,0,'no unverified provider or tariff is fabricated');
    const user='11111111-1111-4111-8111-111111111111',listing='22222222-2222-4222-8222-222222222222',tariff='33333333-3333-4333-8333-333333333333';
    await db.query('INSERT INTO auth.users(id) VALUES($1)',[user]);
    await db.query('INSERT INTO public.service_provider_listings(id) VALUES($1)',[listing]);
    await db.query("INSERT INTO austa_private.provider_service_tariffs(id,provider_listing_id,provider_owner_id,service_code,pricing_model,minimum_minor,maximum_minor,status,created_by,updated_by) VALUES($1,$2,$3,'engine_oil','fixed',5000,5000,'pending',$3,$3)",[tariff,listing,user]);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM austa_private.provider_service_tariff_history WHERE tariff_id=$1',[tariff])).rows[0].n,1);
    await assert.rejects(db.query("UPDATE austa_private.provider_service_tariffs SET status='approved' WHERE id=$1",[tariff]),/check constraint/);
    await assert.rejects(db.query("INSERT INTO austa_private.provider_service_tariffs(provider_listing_id,provider_owner_id,service_code,pricing_model,minimum_minor,maximum_minor,created_by,updated_by) VALUES($1,$2,'bad code','fixed',-1,-1,$2,$2)",[listing,user]),/check constraint/);
    await assert.rejects(db.exec("SET ROLE authenticated; SELECT * FROM austa_private.provider_service_tariffs;"),/permission denied/);
    await db.exec('RESET ROLE');
    await assert.rejects(db.exec("UPDATE austa_private.provider_service_tariff_history SET action='approved' WHERE tariff_id='33333333-3333-4333-8333-333333333333'"),/append-only/);
  }finally{await db.close();}
});
