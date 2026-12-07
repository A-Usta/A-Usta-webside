const {test}=require('node:test');
const assert=require('node:assert/strict');
const {PGlite}=require(process.env.P12A_PGLITE_MODULE||'@electric-sql/pglite');

test('isolated in-memory PostgreSQL handles 100000 listings with feed and price pagination indexes',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   CREATE TEMP TABLE load_listings(
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    category text NOT NULL,status text NOT NULL,published_at timestamptz NOT NULL,
    price_minor bigint NOT NULL,payload jsonb NOT NULL
   );
   INSERT INTO load_listings(category,status,published_at,price_minor,payload)
   SELECT (ARRAY['cars','rent','parts','accessories','moto','special','bus','water','caravan','trailer','plate','usta','leasing','insurance','sober_driver','dealer','service'])[((n-1)%17)+1],
     'active',clock_timestamp()-(n||' seconds')::interval,(n*1000)::bigint,
     jsonb_build_object('fixture',n)
   FROM generate_series(1,100000) AS s(n);
   CREATE INDEX load_feed_idx ON load_listings(category,published_at DESC,id DESC) WHERE status='active';
   CREATE INDEX load_price_idx ON load_listings(category,price_minor,id) WHERE status='active';
   ANALYZE load_listings;
  `);
  const count=await db.query('SELECT count(*)::int AS rows FROM load_listings');
  assert.equal(count.rows[0].rows,100000);
  const newest=await db.query("SELECT id FROM load_listings WHERE status='active' AND category='cars' ORDER BY published_at DESC,id DESC LIMIT 24");
  const price=await db.query("SELECT id FROM load_listings WHERE status='active' AND category='cars' AND price_minor BETWEEN 100000 AND 100000000 ORDER BY price_minor,id LIMIT 24");
  assert.equal(newest.rows.length,24);assert.equal(price.rows.length,24);
  assert.equal(new Set(newest.rows.map(x=>x.id)).size,24);assert.equal(new Set(price.rows.map(x=>x.id)).size,24);
 }finally{await db.close();}
});
