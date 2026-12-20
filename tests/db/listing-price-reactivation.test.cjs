'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const root=path.resolve(__dirname,'../..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
test('price history keeps its initial row and captures genuine price changes on reactivation',async()=>{
 const db=new PGlite();
 try{
  await db.exec(read('tests/db/fixtures/pre-v36-listings.sql'));
  await db.exec(read('supabase/migrations/20261118100000_v36_listing_detail_metrics.sql'));
  await db.exec(read('supabase/migrations/20261210133249_v4251_price_history_reactivation.sql'));
  await db.exec('BEGIN');
  await db.query("UPDATE public.vehicle_listings SET status='archived',updated_at=now()+interval '1 second' WHERE id=$1",['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa']);
  await db.query("UPDATE public.vehicle_listings SET price=9000,updated_at=now()+interval '2 seconds' WHERE id=$1",['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa']);
  await db.query("UPDATE public.vehicle_listings SET status='active',updated_at=now()+interval '3 seconds' WHERE id=$1",['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa']);
  await db.query("UPDATE public.vehicle_listings SET price=12000,updated_at=now()+interval '4 seconds' WHERE id=$1",['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa']);
  const {rows}=await db.query("SELECT price,initial_known FROM austa_private.listing_price_history WHERE listing_source='vehicle' AND listing_id=$1 ORDER BY changed_at,id",['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa']);
  assert.deepEqual(rows.map(row=>[Number(row.price),row.initial_known]),[[10000,true],[9000,false],[12000,false]]);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM austa_private.listing_price_history WHERE listing_source='vehicle' AND listing_id=$1 AND initial_known",['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'])).rows[0].n,1);
  await db.exec('ROLLBACK');
 }finally{await db.close();}
});
