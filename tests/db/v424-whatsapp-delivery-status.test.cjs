const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');

const migration=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261209110000_v424_whatsapp_delivery_status.sql'),'utf8');

test('WhatsApp status RPC stores only bounded idempotent delivery metadata for service role',async()=>{
  const db=new PGlite();
  try{
    await db.exec("CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN; CREATE SCHEMA auth; CREATE SCHEMA austa_private; CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting('request.jwt.claim.role',true) $$;");
    await db.exec(migration);
    await assert.rejects(db.query("SELECT public.austa_record_whatsapp_delivery_status('wamid.ABCDEFGH123456','delivered',clock_timestamp())"),/Service role required/);
    await db.exec("SET ROLE service_role; SET request.jwt.claim.role='service_role';");
    const event={id:'wamid.ABCDEFGH123456',status:'delivered',at:new Date(Date.now()-60_000).toISOString()};
    await db.query('SELECT public.austa_record_whatsapp_delivery_status($1,$2,$3)',[event.id,event.status,event.at]);
    await db.query('SELECT public.austa_record_whatsapp_delivery_status($1,$2,$3)',[event.id,event.status,event.at]);
    await db.exec('RESET ROLE');
    assert.equal((await db.query('SELECT count(*)::int AS n FROM austa_private.whatsapp_delivery_status_events')).rows[0].n,1);
    await assert.rejects(db.query("SELECT public.austa_record_whatsapp_delivery_status('wamid.BAD','delivered',clock_timestamp())"),/Invalid WhatsApp delivery status/);
    await assert.rejects(db.query("SELECT public.austa_record_whatsapp_delivery_status('wamid.ABCDEFGH123456','read',clock_timestamp()+interval '10 minutes')"),/Invalid WhatsApp delivery status/);
    const columns=await db.query("SELECT column_name FROM information_schema.columns WHERE table_schema='austa_private' AND table_name='whatsapp_delivery_status_events'");
    assert.deepEqual(columns.rows.map(row=>row.column_name).sort(),['provider_message_id','received_at','status','status_at']);
    await assert.rejects(db.exec('SET ROLE anon; SELECT * FROM austa_private.whatsapp_delivery_status_events'),/permission denied/);
  }finally{await db.close();}
});
