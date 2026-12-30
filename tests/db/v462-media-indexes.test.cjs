'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const migration=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261230233000_v462_media_read_indexes.sql'),'utf8');
test('media read indexes preserve rows and RLS, and switch 100k-row fixture to indexed lookup',async()=>{
 const db=new PGlite();
 try{
  await db.exec("CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;");
  for(const table of ['listing_media','auto_dealer_media','service_provider_media']){
   await db.exec(`CREATE TABLE public.${table}(id bigint PRIMARY KEY,listing_id bigint NOT NULL,sort_order integer NOT NULL,created_at timestamptz NOT NULL,media_type text NOT NULL,owner_id text NOT NULL);
    ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.${table} TO authenticated;
    CREATE POLICY scoped ON public.${table} FOR SELECT TO authenticated USING(owner_id=current_setting('fixture.actor',true));`);
  }
  await db.exec("INSERT INTO public.auto_dealer_media SELECT i,(i-1)/10, i%10, now()-i*interval '1 minute',CASE WHEN i%10=0 THEN 'video' ELSE 'image' END,CASE WHEN i<=10 THEN 'a' ELSE 'b' END FROM generate_series(1,100000) i; ANALYZE public.auto_dealer_media;");
  const query="SELECT id FROM public.auto_dealer_media WHERE listing_id=0 ORDER BY sort_order,created_at";
  const plan=async()=> (await db.query('EXPLAIN (ANALYZE,FORMAT JSON) '+query)).rows[0]['QUERY PLAN'][0];
  const before=await plan();
  const expected=await db.query(query);
  await db.exec(migration);await db.exec(migration);
  const after=await plan();
  assert.deepEqual((await db.query(query)).rows,expected.rows);
  assert.match(JSON.stringify(after.Plan),/v462_dealer_media_listing_order/);
  assert.equal(Number((await db.query('SELECT count(*) FROM public.auto_dealer_media')).rows[0].count),100000);
  await db.exec("SET ROLE authenticated; SELECT set_config('fixture.actor','a',false);");
  assert.equal(Number((await db.query('SELECT count(*) FROM public.auto_dealer_media')).rows[0].count),10);
  assert.equal((await db.query(query.replace('listing_id=0','listing_id=1'))).rows.length,0);
  await db.exec('RESET ROLE; SET ROLE anon');
  await assert.rejects(db.query(query),/permission denied/);
  console.log('Synthetic DB 100,000 media rows: scan '+before['Execution Time']+' ms -> indexed '+after['Execution Time']+' ms (local fixture, not production)');
 }finally{await db.close();}
});
