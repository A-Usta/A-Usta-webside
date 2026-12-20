-- V4.22.3: finish compatibility with older rental_bookings tables and
-- vehicle_listings schemas that predate the currency column.
BEGIN;

CREATE OR REPLACE VIEW public.rental_listings WITH (security_invoker=true) AS
  SELECT v.id AS listing_id,v.owner_id,v.brand,v.model,v.year,v.region,v.district,v.address,v.daily_price,v.deposit,
    to_jsonb(v)->>'currency' AS currency,v.description,v.phone,v.status
  FROM public.vehicle_listings v WHERE v.listing_type='rent';
REVOKE ALL ON public.rental_listings FROM PUBLIC;
GRANT SELECT ON public.rental_listings TO anon,authenticated;

-- Preserve existing rows, including any old orphaned listing references, but
-- enforce the relationship for new booking writes going forward.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.rental_bookings'::regclass
      AND conname='rental_bookings_listing_id_fkey'
  ) THEN
    ALTER TABLE public.rental_bookings
      ADD CONSTRAINT rental_bookings_listing_id_fkey
      FOREIGN KEY (listing_id) REFERENCES public.vehicle_listings(id)
      ON DELETE RESTRICT NOT VALID;
  END IF;
END $$;

COMMIT;
