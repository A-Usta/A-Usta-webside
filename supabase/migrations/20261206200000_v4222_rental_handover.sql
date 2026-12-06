-- V4.22.2: private, participant-scoped rental booking and pickup/return evidence.
-- The canonical vehicle/listing source remains vehicle_listings; this migration
-- does not create the legacy generic listings/vehicles data model from PR #56.
BEGIN;

CREATE TABLE IF NOT EXISTS public.rental_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  listing_id uuid NOT NULL REFERENCES public.vehicle_listings(id) ON DELETE RESTRICT,
  vehicle_name text NOT NULL,
  pickup_at timestamptz NOT NULL,
  return_at timestamptz NOT NULL,
  pickup_address text NOT NULL,
  return_address text NOT NULL,
  daily_price numeric(12,2) NOT NULL,
  total_price numeric(12,2) NOT NULL,
  deposit_amount numeric(12,2) NOT NULL DEFAULT 0,
  deposit_status text NOT NULL DEFAULT 'not_collected',
  status text NOT NULL DEFAULT 'pending',
  customer_note text NOT NULL DEFAULT '',
  owner_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rental_bookings_dates_check CHECK (return_at > pickup_at),
  CONSTRAINT rental_bookings_prices_check CHECK (daily_price >= 0 AND total_price >= 0 AND deposit_amount >= 0)
);

-- Production already has a booking table created outside the migration chain.
-- Bring it forward additively; never rewrite or delete its existing records.
ALTER TABLE public.rental_bookings
  ADD COLUMN IF NOT EXISTS customer_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS listing_id uuid REFERENCES public.vehicle_listings(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS vehicle_name text,
  ADD COLUMN IF NOT EXISTS pickup_at timestamptz,
  ADD COLUMN IF NOT EXISTS return_at timestamptz,
  ADD COLUMN IF NOT EXISTS pickup_address text,
  ADD COLUMN IF NOT EXISTS return_address text,
  ADD COLUMN IF NOT EXISTS daily_price numeric(12,2),
  ADD COLUMN IF NOT EXISTS total_price numeric(12,2),
  ADD COLUMN IF NOT EXISTS deposit_amount numeric(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS deposit_status text DEFAULT 'not_collected',
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS customer_note text DEFAULT '',
  ADD COLUMN IF NOT EXISTS owner_note text DEFAULT '',
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now(),
  ADD COLUMN IF NOT EXISTS confirmed_at timestamptz,
  ADD COLUMN IF NOT EXISTS started_at timestamptz,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

CREATE INDEX IF NOT EXISTS rental_bookings_customer_history_idx ON public.rental_bookings(customer_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS rental_bookings_owner_history_idx ON public.rental_bookings(owner_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS rental_bookings_listing_dates_idx ON public.rental_bookings(listing_id, pickup_at, return_at)
  WHERE status IN ('pending','confirmed','active');

CREATE OR REPLACE VIEW public.rental_listings WITH (security_invoker=true) AS
  SELECT v.id AS listing_id,v.owner_id,v.brand,v.model,v.year,v.region,v.district,v.address,v.daily_price,v.deposit,
    to_jsonb(v)->>'currency' AS currency,v.description,v.phone,v.status
  FROM public.vehicle_listings v WHERE v.listing_type='rent';
REVOKE ALL ON public.rental_listings FROM PUBLIC;
GRANT SELECT ON public.rental_listings TO anon,authenticated;

CREATE TABLE IF NOT EXISTS public.rental_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.rental_bookings(id) ON DELETE RESTRICT,
  stage text NOT NULL CHECK (stage IN ('pickup','return')),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  mileage_km integer NOT NULL CHECK (mileage_km >= 0),
  fuel_level_percent smallint NOT NULL CHECK (fuel_level_percent BETWEEN 0 AND 100),
  notes text NOT NULL DEFAULT '',
  captured_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(booking_id,stage)
);
CREATE INDEX IF NOT EXISTS rental_inspections_booking_idx ON public.rental_inspections(booking_id, stage);

CREATE TABLE IF NOT EXISTS public.rental_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.rental_bookings(id) ON DELETE RESTRICT,
  inspection_id uuid NOT NULL REFERENCES public.rental_inspections(id) ON DELETE RESTRICT,
  uploader_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  storage_bucket text NOT NULL DEFAULT 'rental-evidence' CHECK (storage_bucket='rental-evidence'),
  storage_path text NOT NULL UNIQUE,
  media_type text NOT NULL DEFAULT 'image' CHECK (media_type='image'),
  view_label text NOT NULL CHECK (view_label IN ('front','rear','left','right','interior','damage','other')),
  description text NOT NULL DEFAULT '',
  captured_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(inspection_id,storage_path)
);
CREATE INDEX IF NOT EXISTS rental_evidence_inspection_idx ON public.rental_evidence(inspection_id, created_at, id);

CREATE TABLE IF NOT EXISTS public.rental_damage_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES public.rental_bookings(id) ON DELETE RESTRICT,
  inspection_id uuid NOT NULL REFERENCES public.rental_inspections(id) ON DELETE RESTRICT,
  reported_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  view_label text NOT NULL CHECK (view_label IN ('front','rear','left','right','interior','other')),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 1 AND 2000),
  is_new_damage boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rental_damage_reports_booking_idx ON public.rental_damage_reports(booking_id, created_at, id);

CREATE TABLE IF NOT EXISTS public.rental_signoffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id uuid NOT NULL REFERENCES public.rental_inspections(id) ON DELETE RESTRICT,
  signer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  accepted boolean NOT NULL,
  comment text NOT NULL DEFAULT '',
  signed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(inspection_id,signer_id)
);
CREATE INDEX IF NOT EXISTS rental_signoffs_inspection_idx ON public.rental_signoffs(inspection_id, signer_id);

ALTER TABLE public.rental_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rental_inspections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rental_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rental_damage_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rental_signoffs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rental_bookings_participant_select ON public.rental_bookings;
CREATE POLICY rental_bookings_participant_select ON public.rental_bookings FOR SELECT TO authenticated
  USING (customer_id=(SELECT auth.uid()) OR owner_id=(SELECT auth.uid()));
DROP POLICY IF EXISTS rental_inspections_participant_select ON public.rental_inspections;
CREATE POLICY rental_inspections_participant_select ON public.rental_inspections FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.rental_bookings b WHERE b.id=booking_id AND (b.customer_id=(SELECT auth.uid()) OR b.owner_id=(SELECT auth.uid()))));
DROP POLICY IF EXISTS rental_evidence_participant_select ON public.rental_evidence;
CREATE POLICY rental_evidence_participant_select ON public.rental_evidence FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.rental_bookings b WHERE b.id=booking_id AND (b.customer_id=(SELECT auth.uid()) OR b.owner_id=(SELECT auth.uid()))));
DROP POLICY IF EXISTS rental_damage_participant_select ON public.rental_damage_reports;
CREATE POLICY rental_damage_participant_select ON public.rental_damage_reports FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.rental_bookings b WHERE b.id=booking_id AND (b.customer_id=(SELECT auth.uid()) OR b.owner_id=(SELECT auth.uid()))));
DROP POLICY IF EXISTS rental_signoffs_participant_select ON public.rental_signoffs;
CREATE POLICY rental_signoffs_participant_select ON public.rental_signoffs FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.rental_inspections i JOIN public.rental_bookings b ON b.id=i.booking_id WHERE i.id=inspection_id AND (b.customer_id=(SELECT auth.uid()) OR b.owner_id=(SELECT auth.uid()))));

-- Writes go through owner-checked RPCs; clients cannot forge booking states or signoffs.
REVOKE INSERT, UPDATE, DELETE ON public.rental_bookings,public.rental_inspections,public.rental_evidence,public.rental_damage_reports,public.rental_signoffs FROM anon,authenticated;
GRANT SELECT ON public.rental_bookings,public.rental_inspections,public.rental_evidence,public.rental_damage_reports,public.rental_signoffs TO authenticated;

CREATE OR REPLACE FUNCTION public.austa_rental_create_booking(
  p_listing_id uuid,p_pickup_at timestamptz,p_return_at timestamptz,
  p_pickup_address text,p_return_address text,p_customer_note text DEFAULT ''
) RETURNS public.rental_bookings
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); listing public.vehicle_listings%ROWTYPE; result public.rental_bookings%ROWTYPE; day_count integer;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  IF p_listing_id IS NULL OR p_pickup_at<=statement_timestamp() OR p_return_at<=p_pickup_at
     OR length(btrim(coalesce(p_pickup_address,''))) NOT BETWEEN 3 AND 300
     OR length(btrim(coalesce(p_return_address,''))) NOT BETWEEN 3 AND 300
     OR length(coalesce(p_customer_note,''))>2000 THEN
    RAISE EXCEPTION 'Invalid rental booking details' USING ERRCODE='22023';
  END IF;
  SELECT * INTO listing FROM public.vehicle_listings WHERE id=p_listing_id AND listing_type='rent' AND status='active' FOR SHARE;
  IF NOT FOUND OR listing.owner_id=actor THEN RAISE EXCEPTION 'Rental listing unavailable' USING ERRCODE='42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_listing_id::text,0));
  IF EXISTS(SELECT 1 FROM public.rental_bookings b WHERE b.listing_id=p_listing_id AND b.status IN ('pending','confirmed','active') AND b.pickup_at<p_return_at AND b.return_at>p_pickup_at) THEN
    RAISE EXCEPTION 'Rental listing already has an overlapping booking' USING ERRCODE='23P01';
  END IF;
  day_count:=greatest(1,ceil(extract(epoch FROM (p_return_at-p_pickup_at))/86400.0)::integer);
  IF coalesce(listing.daily_price,listing.price,0)<0 OR coalesce(listing.daily_price,listing.price,0)=0 THEN
    RAISE EXCEPTION 'Rental listing has no valid published daily price' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.rental_bookings(customer_id,owner_id,listing_id,vehicle_name,pickup_at,return_at,pickup_address,return_address,daily_price,total_price,deposit_amount,status,customer_note)
  VALUES(actor,listing.owner_id,listing.id,concat_ws(' ',listing.brand,listing.model),p_pickup_at,p_return_at,btrim(p_pickup_address),btrim(p_return_address),coalesce(listing.daily_price,listing.price),coalesce(listing.daily_price,listing.price)*day_count,coalesce(listing.deposit,0),'pending',coalesce(p_customer_note,'')) RETURNING * INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.austa_rental_create_booking(uuid,timestamptz,timestamptz,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_rental_create_booking(uuid,timestamptz,timestamptz,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.austa_rental_booking_action(p_booking_id uuid,p_action text,p_owner_note text DEFAULT '')
RETURNS public.rental_bookings
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); b public.rental_bookings%ROWTYPE; next_status text;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  SELECT * INTO b FROM public.rental_bookings WHERE id=p_booking_id FOR UPDATE;
  IF NOT FOUND OR actor NOT IN (b.customer_id,b.owner_id) THEN RAISE EXCEPTION 'Rental booking not found' USING ERRCODE='42501'; END IF;
  IF p_action='confirm' AND actor=b.owner_id AND b.status='pending' THEN next_status:='confirmed';
  ELSIF p_action='decline' AND actor=b.owner_id AND b.status='pending' THEN next_status:='cancelled';
  ELSIF p_action='cancel' AND actor IN (b.customer_id,b.owner_id) AND b.status IN ('pending','confirmed') THEN next_status:='cancelled';
  ELSE RAISE EXCEPTION 'Rental booking action is not allowed in this state' USING ERRCODE='42501'; END IF;
  UPDATE public.rental_bookings SET status=next_status,owner_note=CASE WHEN actor=owner_id AND p_action IN ('confirm','decline') THEN left(coalesce(p_owner_note,''),2000) ELSE owner_note END,
    confirmed_at=CASE WHEN next_status='confirmed' THEN statement_timestamp() ELSE confirmed_at END,
    cancelled_at=CASE WHEN next_status='cancelled' THEN statement_timestamp() ELSE cancelled_at END,updated_at=statement_timestamp()
    WHERE id=p_booking_id RETURNING * INTO b;
  RETURN b;
END $$;
REVOKE ALL ON FUNCTION public.austa_rental_booking_action(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_rental_booking_action(uuid,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.austa_rental_get_or_create_inspection(p_booking_id uuid,p_stage text,p_mileage_km integer,p_fuel_level_percent smallint,p_notes text DEFAULT '')
RETURNS public.rental_inspections
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); b public.rental_bookings%ROWTYPE; result public.rental_inspections%ROWTYPE;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  SELECT * INTO b FROM public.rental_bookings WHERE id=p_booking_id FOR UPDATE;
  IF NOT FOUND OR actor NOT IN (b.customer_id,b.owner_id) THEN RAISE EXCEPTION 'Rental booking not found' USING ERRCODE='42501'; END IF;
  IF p_stage='pickup' AND b.status<>'confirmed' OR p_stage='return' AND b.status<>'active' THEN RAISE EXCEPTION 'Inspection stage does not match booking state' USING ERRCODE='55000'; END IF;
  IF p_stage NOT IN ('pickup','return') OR p_mileage_km<0 OR p_fuel_level_percent NOT BETWEEN 0 AND 100 OR length(coalesce(p_notes,''))>2000 THEN RAISE EXCEPTION 'Invalid inspection details' USING ERRCODE='22023'; END IF;
  INSERT INTO public.rental_inspections(booking_id,stage,created_by,mileage_km,fuel_level_percent,notes)
  VALUES(p_booking_id,p_stage,actor,p_mileage_km,p_fuel_level_percent,coalesce(p_notes,''))
  ON CONFLICT(booking_id,stage) DO NOTHING;
  SELECT * INTO result FROM public.rental_inspections WHERE booking_id=p_booking_id AND stage=p_stage;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.austa_rental_get_or_create_inspection(uuid,text,integer,smallint,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_rental_get_or_create_inspection(uuid,text,integer,smallint,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.austa_rental_add_damage(p_booking_id uuid,p_inspection_id uuid,p_view_label text,p_description text,p_is_new_damage boolean)
RETURNS public.rental_damage_reports
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); result public.rental_damage_reports%ROWTYPE;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.rental_inspections i JOIN public.rental_bookings b ON b.id=i.booking_id WHERE i.id=p_inspection_id AND i.booking_id=p_booking_id AND actor IN (b.customer_id,b.owner_id)) THEN RAISE EXCEPTION 'Rental inspection not found' USING ERRCODE='42501'; END IF;
  INSERT INTO public.rental_damage_reports(booking_id,inspection_id,reported_by,view_label,description,is_new_damage)
  VALUES(p_booking_id,p_inspection_id,actor,p_view_label,left(btrim(p_description),2000),p_is_new_damage) RETURNING * INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.austa_rental_add_damage(uuid,uuid,text,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_rental_add_damage(uuid,uuid,text,text,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.austa_rental_register_evidence(
  p_booking_id uuid,p_inspection_id uuid,p_storage_path text,p_view_label text,p_description text DEFAULT ''
) RETURNS public.rental_evidence
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); i public.rental_inspections%ROWTYPE; b public.rental_bookings%ROWTYPE; result public.rental_evidence%ROWTYPE;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  SELECT * INTO i FROM public.rental_inspections WHERE id=p_inspection_id AND booking_id=p_booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Rental inspection not found' USING ERRCODE='P0002'; END IF;
  SELECT * INTO b FROM public.rental_bookings WHERE id=p_booking_id;
  IF actor NOT IN (b.customer_id,b.owner_id) THEN RAISE EXCEPTION 'Rental booking not found' USING ERRCODE='42501'; END IF;
  IF p_storage_path !~ ('^'||p_booking_id::text||'/'||p_inspection_id::text||'/'||actor::text||'/[A-Za-z0-9._-]{1,160}$')
     OR p_view_label NOT IN ('front','rear','left','right','interior','damage','other')
     OR length(coalesce(p_description,''))>1000 THEN RAISE EXCEPTION 'Invalid rental evidence metadata' USING ERRCODE='22023'; END IF;
  INSERT INTO public.rental_evidence(booking_id,inspection_id,uploader_id,storage_path,view_label,description)
  VALUES(p_booking_id,p_inspection_id,actor,p_storage_path,p_view_label,coalesce(p_description,'')) RETURNING * INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.austa_rental_register_evidence(uuid,uuid,text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_rental_register_evidence(uuid,uuid,text,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.austa_rental_signoff(p_inspection_id uuid,p_accepted boolean,p_comment text DEFAULT '')
RETURNS TABLE(inspection_id uuid,booking_status text,both_accepted boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); i public.rental_inspections%ROWTYPE; b public.rental_bookings%ROWTYPE; n integer; rejected boolean;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  SELECT * INTO i FROM public.rental_inspections WHERE id=p_inspection_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Rental inspection not found' USING ERRCODE='P0002'; END IF;
  SELECT * INTO b FROM public.rental_bookings WHERE id=i.booking_id FOR UPDATE;
  IF actor NOT IN (b.customer_id,b.owner_id) THEN RAISE EXCEPTION 'Rental inspection not found' USING ERRCODE='42501'; END IF;
  IF (i.stage='pickup' AND b.status<>'confirmed') OR (i.stage='return' AND b.status<>'active') THEN RAISE EXCEPTION 'Inspection is no longer signable' USING ERRCODE='55000'; END IF;
  IF p_accepted AND NOT EXISTS (
    SELECT 1 FROM public.rental_evidence e WHERE e.inspection_id=i.id AND e.view_label='front'
  ) THEN RAISE EXCEPTION 'Front photo is required before signoff' USING ERRCODE='23514'; END IF;
  IF p_accepted AND NOT EXISTS (
    SELECT 1 FROM public.rental_evidence e WHERE e.inspection_id=i.id AND e.view_label='rear'
  ) THEN RAISE EXCEPTION 'Rear photo is required before signoff' USING ERRCODE='23514'; END IF;
  IF p_accepted AND NOT EXISTS (
    SELECT 1 FROM public.rental_evidence e WHERE e.inspection_id=i.id AND e.view_label='left'
  ) THEN RAISE EXCEPTION 'Left-side photo is required before signoff' USING ERRCODE='23514'; END IF;
  IF p_accepted AND NOT EXISTS (
    SELECT 1 FROM public.rental_evidence e WHERE e.inspection_id=i.id AND e.view_label='right'
  ) THEN RAISE EXCEPTION 'Right-side photo is required before signoff' USING ERRCODE='23514'; END IF;
  IF p_accepted AND NOT EXISTS (
    SELECT 1 FROM public.rental_evidence e WHERE e.inspection_id=i.id AND e.view_label='interior'
  ) THEN RAISE EXCEPTION 'Interior photo is required before signoff' USING ERRCODE='23514'; END IF;
  INSERT INTO public.rental_signoffs(inspection_id,signer_id,accepted,comment) VALUES(i.id,actor,p_accepted,left(coalesce(p_comment,''),1000))
    ON CONFLICT ON CONSTRAINT rental_signoffs_inspection_id_signer_id_key DO UPDATE SET accepted=EXCLUDED.accepted,comment=EXCLUDED.comment,signed_at=statement_timestamp();
  SELECT count(*) FILTER(WHERE s.accepted),bool_or(NOT s.accepted) INTO n,rejected
    FROM public.rental_signoffs s WHERE s.inspection_id=i.id AND s.signer_id IN (b.customer_id,b.owner_id);
  IF coalesce(rejected,false) THEN RETURN QUERY SELECT i.id,b.status,false; RETURN; END IF;
  IF n=2 THEN
    IF i.stage='pickup' THEN UPDATE public.rental_bookings SET status='active',started_at=statement_timestamp(),updated_at=statement_timestamp() WHERE id=b.id AND status='confirmed';
    ELSE UPDATE public.rental_bookings SET status='completed',completed_at=statement_timestamp(),updated_at=statement_timestamp() WHERE id=b.id AND status='active'; END IF;
    SELECT * INTO b FROM public.rental_bookings WHERE id=b.id;
    RETURN QUERY SELECT i.id,b.status,true;
  ELSE RETURN QUERY SELECT i.id,b.status,false; END IF;
END $$;
REVOKE ALL ON FUNCTION public.austa_rental_signoff(uuid,boolean,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.austa_rental_signoff(uuid,boolean,text) TO authenticated;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('rental-evidence','rental-evidence',false,10485760,ARRAY['image/jpeg','image/png','image/webp']::text[])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=10485760,allowed_mime_types=EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS rental_evidence_storage_select_participant ON storage.objects;
CREATE POLICY rental_evidence_storage_select_participant ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id='rental-evidence' AND CASE WHEN (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$' THEN EXISTS(
    SELECT 1 FROM public.rental_bookings b
    WHERE b.id=(storage.foldername(name))[1]::uuid AND (b.customer_id=(SELECT auth.uid()) OR b.owner_id=(SELECT auth.uid()))
  ) ELSE false END
);
DROP POLICY IF EXISTS rental_evidence_storage_insert_participant ON storage.objects;
CREATE POLICY rental_evidence_storage_insert_participant ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id='rental-evidence' AND (storage.foldername(name))[3]=(SELECT auth.uid())::text AND CASE WHEN (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$' THEN EXISTS(
    SELECT 1 FROM public.rental_bookings b
    WHERE b.id=(storage.foldername(name))[1]::uuid AND (b.customer_id=(SELECT auth.uid()) OR b.owner_id=(SELECT auth.uid()))
  ) ELSE false END
);
-- Evidence is immutable after upload; no client update or delete policy is granted.

COMMIT;
