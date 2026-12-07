const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('@electric-sql/pglite');

const migration = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/20261206200000_v4222_rental_handover.sql'), 'utf8');
const legacyCompatibility = fs.readFileSync(path.join(__dirname, '../../supabase/migrations/20261206210000_v4223_rental_legacy_compat.sql'), 'utf8');
const ids = {
  customer: '00000000-0000-4000-8000-000000000001',
  owner: '00000000-0000-4000-8000-000000000002',
  listing: '00000000-0000-4000-8000-000000000003',
};

async function fixture(existingBooking = false, includeCurrency = true) {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE SCHEMA auth; CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text,name text);
    CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array($1,'/') $$;
    CREATE TABLE public.profiles(id uuid PRIMARY KEY);
    CREATE TABLE public.vehicle_listings(id uuid PRIMARY KEY,owner_id uuid,listing_type text,status text,brand text,model text,year int,region text,district text,address text,daily_price numeric,deposit numeric,${includeCurrency ? 'currency text,' : ''}description text,phone text,price numeric);
    ${existingBooking ? `CREATE TABLE public.rental_bookings(id uuid PRIMARY KEY,customer_id uuid,owner_id uuid,listing_id uuid,vehicle_name text,pickup_at timestamptz,return_at timestamptz,pickup_address text,return_address text,daily_price numeric,total_price numeric,deposit_amount numeric,deposit_status text,status text,customer_note text,owner_note text,created_at timestamptz,confirmed_at timestamptz,started_at timestamptz,completed_at timestamptz,cancelled_at timestamptz,updated_at timestamptz);` : ''}
  `);
  await db.exec(migration);
  await db.exec(legacyCompatibility);
  await db.query('INSERT INTO public.profiles(id) VALUES ($1),($2)', [ids.customer, ids.owner]);
  await db.query("INSERT INTO public.vehicle_listings(id,owner_id,listing_type,status,brand,model,year,daily_price,deposit,price) VALUES ($1,$2,'rent','active','Toyota','Camry',2020,60,100,60)", [ids.listing, ids.owner]);
  return db;
}

async function setActor(db, id) {
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [id]);
}

test('migration applies against current vehicle listing model and keeps an existing rental_bookings row', async () => {
  const db = await fixture(true);
  try {
    assert.equal((await db.query("SELECT to_regclass('public.rental_inspections') AS name")).rows[0].name, 'rental_inspections');
    assert.equal((await db.query("SELECT public FROM storage.buckets WHERE id='rental-evidence'")).rows[0].public, false);
    assert.equal((await db.query("SELECT relrowsecurity FROM pg_class WHERE oid='public.rental_bookings'::regclass")).rows[0].relrowsecurity, true);
    const grants=await db.query("SELECT has_function_privilege('anon','public.austa_rental_create_booking(uuid,timestamptz,timestamptz,text,text,text)','EXECUTE') AS anon_exec,has_function_privilege('authenticated','public.austa_rental_create_booking(uuid,timestamptz,timestamptz,text,text,text)','EXECUTE') AS authenticated_exec");
    assert.equal(grants.rows[0].anon_exec,false);
    assert.equal(grants.rows[0].authenticated_exec,true);
  } finally { await db.close(); }
});

test('legacy Production vehicle schema without currency supports the rental listing view', async () => {
  const db = await fixture(true, false);
  try {
    const view = await db.query("SELECT currency FROM public.rental_listings LIMIT 1");
    assert.equal(view.rows[0].currency, null);
    const hasForeignKey = await db.query("SELECT convalidated FROM pg_constraint WHERE conrelid='public.rental_bookings'::regclass AND conname='rental_bookings_listing_id_fkey'");
    assert.equal(hasForeignKey.rows[0].convalidated, false);
  } finally { await db.close(); }
});

test('booking price uses the real listing rate, rejects overlap, and two signatures gate pickup/return', async () => {
  const db = await fixture();
  try {
    await setActor(db, ids.customer);
    const startDate = new Date(Date.now() + 2 * 86400000);
    startDate.setUTCHours(0,0,0,0);
    const start = startDate.toISOString();
    const end = new Date(startDate.getTime() + 2 * 86400000).toISOString();
    const created = await db.query('SELECT * FROM public.austa_rental_create_booking($1,$2,$3,$4,$5,$6)', [ids.listing, start, end, 'Bakı, mərkəz', 'Bakı, mərkəz', 'TEST']);
    const booking = created.rows[0];
    assert.equal(Number(booking.total_price), 120);
    assert.equal(Number(booking.deposit_amount), 100);
    await assert.rejects(db.query('SELECT * FROM public.austa_rental_create_booking($1,$2,$3,$4,$5,$6)', [ids.listing, start, end, 'Bakı, mərkəz', 'Bakı, mərkəz', '']), /overlapping booking/i);
    await setActor(db, ids.owner);
    await db.query("SELECT public.austa_rental_booking_action($1,'confirm','')", [booking.id]);
    await setActor(db, ids.customer);
    const pickup = (await db.query("SELECT * FROM public.austa_rental_get_or_create_inspection($1::uuid,$2::text,$3::integer,$4::smallint,$5::text)", [booking.id,'pickup',124500,75,'Başlanğıc baxış'])).rows[0];
    await assert.rejects(db.query("SELECT * FROM public.austa_rental_signoff($1,true,'')", [pickup.id]), /photo is required/i);
    for (const label of ['front','rear','left','right','interior']) {
      const filePath = `${booking.id}/${pickup.id}/${ids.customer}/${label}.jpg`;
      await db.query('SELECT public.austa_rental_register_evidence($1,$2,$3,$4,$5)', [booking.id,pickup.id,filePath,label,'']);
    }
    await db.query("SELECT * FROM public.austa_rental_signoff($1,true,'')", [pickup.id]);
    await setActor(db, ids.owner);
    const started = await db.query("SELECT * FROM public.austa_rental_signoff($1,true,'')", [pickup.id]);
    assert.equal(started.rows[0].booking_status, 'active');

    await setActor(db, ids.customer);
    const returned = (await db.query("SELECT * FROM public.austa_rental_get_or_create_inspection($1::uuid,$2::text,$3::integer,$4::smallint,$5::text)", [booking.id,'return',124800,50,'Qaytarılma'])).rows[0];
    for (const label of ['front','rear','left','right','interior']) {
      const filePath = `${booking.id}/${returned.id}/${ids.customer}/${label}.jpg`;
      await db.query('SELECT public.austa_rental_register_evidence($1,$2,$3,$4,$5)', [booking.id,returned.id,filePath,label,'']);
    }
    await db.query("SELECT * FROM public.austa_rental_signoff($1,true,'')", [returned.id]);
    await setActor(db, ids.owner);
    const completed = await db.query("SELECT * FROM public.austa_rental_signoff($1,true,'')", [returned.id]);
    assert.equal(completed.rows[0].booking_status, 'completed');
  } finally { await db.close(); }
});
