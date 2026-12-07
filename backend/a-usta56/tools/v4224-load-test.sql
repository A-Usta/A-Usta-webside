-- Isolated PostgreSQL capacity probe. Uses a TEMP table and rolls back all rows.
-- Run only against a disposable local PostgreSQL database named austa_load_test.
DO $$ BEGIN
  IF current_database() <> 'austa_load_test' THEN
    RAISE EXCEPTION 'Refusing load probe outside disposable local database austa_load_test';
  END IF;
  IF inet_server_addr() IS NOT NULL AND inet_server_addr() NOT IN ('127.0.0.1'::inet, '::1'::inet) THEN
    RAISE EXCEPTION 'Refusing non-local PostgreSQL server';
  END IF;
END $$;

BEGIN;
CREATE TEMP TABLE v4224_load_listings (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category text NOT NULL,
  status text NOT NULL,
  published_at timestamptz NOT NULL,
  price_minor bigint NOT NULL,
  payload jsonb NOT NULL
) ON COMMIT DROP;

INSERT INTO v4224_load_listings(category,status,published_at,price_minor,payload)
SELECT (ARRAY['cars','rent','parts','accessories','moto','special','bus','water','caravan','trailer','plate','usta','leasing','insurance','sober_driver','dealer','service'])[((n-1)%17)+1],
       'active', clock_timestamp() - (n || ' seconds')::interval, (n%500000000)::bigint,
       jsonb_build_object('brand','fixture-'||((n-1)%1000),'region','fixture-'||((n-1)%20))
FROM generate_series(1,100000) AS s(n);

CREATE INDEX v4224_load_feed_idx ON v4224_load_listings(category,published_at DESC,id DESC) WHERE status='active';
CREATE INDEX v4224_load_price_idx ON v4224_load_listings(category,price_minor,id) WHERE status='active';
ANALYZE v4224_load_listings;

EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT id,category,published_at,price_minor FROM v4224_load_listings
WHERE status='active' AND category='cars' ORDER BY published_at DESC,id DESC LIMIT 24;

EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT id,category,published_at,price_minor FROM v4224_load_listings
WHERE status='active' AND category='cars' AND price_minor BETWEEN 100000 AND 100000000
ORDER BY price_minor,id LIMIT 24;

DO $$ DECLARE n bigint; BEGIN SELECT count(*) INTO n FROM v4224_load_listings; IF n<>100000 THEN RAISE EXCEPTION 'Expected 100000 isolated fixture rows, got %',n; END IF; RAISE NOTICE 'V4.22.4 isolated 100k fixture PASS'; END $$;
ROLLBACK;
