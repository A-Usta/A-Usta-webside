-- V4.46: lock the evidence to the owner, stage and uploaded private object.
BEGIN;
ALTER TABLE public.rental_bookings ADD COLUMN IF NOT EXISTS currency text;
CREATE OR REPLACE VIEW public.rental_listings WITH (security_invoker=true) AS
  SELECT v.id AS listing_id,v.owner_id,v.brand,v.model,v.year,v.region,v.district,v.address,v.daily_price,v.deposit,
    v.currency::text AS currency,v.description,v.phone,v.status
  FROM public.vehicle_listings v WHERE v.listing_type='rent' AND v.status='active' AND (v.expires_at IS NULL OR v.expires_at>statement_timestamp());
REVOKE ALL ON public.rental_listings FROM PUBLIC;
GRANT SELECT ON public.rental_listings TO anon,authenticated;



CREATE OR REPLACE FUNCTION public.austa_rental_create_booking(
  p_listing_id uuid,p_pickup_at timestamptz,p_return_at timestamptz,
  p_pickup_address text,p_return_address text,p_customer_note text DEFAULT ''
) RETURNS public.rental_bookings
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); listing public.vehicle_listings%ROWTYPE; result public.rental_bookings%ROWTYPE; day_count integer;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  IF p_listing_id IS NULL OR p_pickup_at IS NULL OR p_return_at IS NULL OR p_pickup_at<=statement_timestamp() OR p_return_at<=p_pickup_at
     OR length(btrim(coalesce(p_pickup_address,''))) NOT BETWEEN 3 AND 300
     OR length(btrim(coalesce(p_return_address,''))) NOT BETWEEN 3 AND 300
     OR length(coalesce(p_customer_note,''))>2000 THEN
    RAISE EXCEPTION 'Invalid rental booking details' USING ERRCODE='22023';
  END IF;
  SELECT * INTO listing FROM public.vehicle_listings WHERE id=p_listing_id AND listing_type='rent' AND status='active' AND (expires_at IS NULL OR expires_at>statement_timestamp()) FOR SHARE;
  IF NOT FOUND OR listing.owner_id=actor THEN RAISE EXCEPTION 'Rental listing unavailable' USING ERRCODE='42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_listing_id::text,0));
  IF EXISTS(SELECT 1 FROM public.rental_bookings b WHERE b.listing_id=p_listing_id AND b.status IN ('pending','confirmed','active') AND b.pickup_at<p_return_at AND b.return_at>p_pickup_at) THEN
    RAISE EXCEPTION 'Rental listing already has an overlapping booking' USING ERRCODE='23P01';
  END IF;
  day_count:=greatest(1,ceil(extract(epoch FROM (p_return_at-p_pickup_at))/86400.0)::integer);
  IF coalesce(listing.daily_price,listing.price,0)<0 OR coalesce(listing.daily_price,listing.price,0)=0 THEN
    RAISE EXCEPTION 'Rental listing has no valid published daily price' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.rental_bookings(customer_id,owner_id,listing_id,vehicle_name,pickup_at,return_at,pickup_address,return_address,daily_price,total_price,deposit_amount,status,customer_note,currency)
  VALUES(actor,listing.owner_id,listing.id,concat_ws(' ',listing.brand,listing.model),p_pickup_at,p_return_at,btrim(p_pickup_address),btrim(p_return_address),coalesce(listing.daily_price,listing.price),coalesce(listing.daily_price,listing.price)*day_count,coalesce(listing.deposit,0),'pending',coalesce(p_customer_note,''),listing.currency) RETURNING * INTO result;
  RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.austa_rental_get_or_create_inspection(p_booking_id uuid,p_stage text,p_mileage_km integer,p_fuel_level_percent smallint,p_notes text DEFAULT '')
RETURNS public.rental_inspections
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); b public.rental_bookings%ROWTYPE; result public.rental_inspections%ROWTYPE;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  SELECT * INTO b FROM public.rental_bookings WHERE id=p_booking_id FOR UPDATE;
  IF NOT FOUND OR actor IS DISTINCT FROM b.owner_id THEN RAISE EXCEPTION 'Rental booking not found' USING ERRCODE='42501'; END IF;
  IF p_stage='pickup' AND b.status<>'confirmed' OR p_stage='return' AND b.status<>'active' THEN RAISE EXCEPTION 'Inspection stage does not match booking state' USING ERRCODE='55000'; END IF;
  IF p_stage NOT IN ('pickup','return') OR p_mileage_km<0 OR p_fuel_level_percent NOT BETWEEN 0 AND 100 OR length(coalesce(p_notes,''))>2000 THEN RAISE EXCEPTION 'Invalid inspection details' USING ERRCODE='22023'; END IF;
  INSERT INTO public.rental_inspections(booking_id,stage,created_by,mileage_km,fuel_level_percent,notes)
  VALUES(p_booking_id,p_stage,actor,p_mileage_km,p_fuel_level_percent,coalesce(p_notes,''))
  ON CONFLICT(booking_id,stage) DO NOTHING;
  SELECT * INTO result FROM public.rental_inspections WHERE booking_id=p_booking_id AND stage=p_stage;
  RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.austa_rental_add_damage(p_booking_id uuid,p_inspection_id uuid,p_view_label text,p_description text,p_is_new_damage boolean)
RETURNS public.rental_damage_reports
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); result public.rental_damage_reports%ROWTYPE; i public.rental_inspections%ROWTYPE; b public.rental_bookings%ROWTYPE;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  SELECT * INTO i FROM public.rental_inspections WHERE id=p_inspection_id AND booking_id=p_booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Rental inspection not found' USING ERRCODE='42501'; END IF;
  SELECT * INTO b FROM public.rental_bookings WHERE id=p_booking_id FOR UPDATE;
  IF actor IS DISTINCT FROM b.owner_id THEN RAISE EXCEPTION 'Rental booking not found' USING ERRCODE='42501'; END IF;
  IF NOT ((i.stage='pickup' AND b.status='confirmed') OR (i.stage='return' AND b.status='active'))
    OR EXISTS(SELECT 1 FROM public.rental_signoffs s WHERE s.inspection_id=i.id AND s.accepted)
    THEN RAISE EXCEPTION 'Rental evidence is locked' USING ERRCODE='55000'; END IF;
  INSERT INTO public.rental_damage_reports(booking_id,inspection_id,reported_by,view_label,description,is_new_damage)
  VALUES(p_booking_id,p_inspection_id,actor,p_view_label,left(btrim(p_description),2000),p_is_new_damage) RETURNING * INTO result;
  RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.austa_rental_register_evidence(
  p_booking_id uuid,p_inspection_id uuid,p_storage_path text,p_view_label text,p_description text DEFAULT ''
) RETURNS public.rental_evidence
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); i public.rental_inspections%ROWTYPE; b public.rental_bookings%ROWTYPE; result public.rental_evidence%ROWTYPE;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  SELECT * INTO i FROM public.rental_inspections WHERE id=p_inspection_id AND booking_id=p_booking_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Rental inspection not found' USING ERRCODE='P0002'; END IF;
  SELECT * INTO b FROM public.rental_bookings WHERE id=p_booking_id FOR UPDATE;
  IF actor IS DISTINCT FROM b.owner_id THEN RAISE EXCEPTION 'Rental booking not found' USING ERRCODE='42501'; END IF;
  IF p_storage_path !~ ('^'||p_booking_id::text||'/'||p_inspection_id::text||'/'||actor::text||'/[A-Za-z0-9._-]{1,160}$')
     OR p_view_label NOT IN ('front','rear','left','right','interior','damage','other')
     OR length(coalesce(p_description,''))>1000 THEN RAISE EXCEPTION 'Invalid rental evidence metadata' USING ERRCODE='22023'; END IF;
  IF NOT ((i.stage='pickup' AND b.status='confirmed') OR (i.stage='return' AND b.status='active'))
    OR EXISTS(SELECT 1 FROM public.rental_signoffs s WHERE s.inspection_id=i.id AND s.accepted)
    THEN RAISE EXCEPTION 'Rental evidence is locked' USING ERRCODE='55000'; END IF;
  IF NOT EXISTS(SELECT 1 FROM storage.objects o WHERE o.bucket_id='rental-evidence' AND o.name=p_storage_path)
    THEN RAISE EXCEPTION 'Uploaded rental photo not found' USING ERRCODE='23514'; END IF;
  INSERT INTO public.rental_evidence(booking_id,inspection_id,uploader_id,storage_path,view_label,description)
  VALUES(p_booking_id,p_inspection_id,actor,p_storage_path,p_view_label,coalesce(p_description,'')) RETURNING * INTO result;
  RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.austa_rental_signoff(p_inspection_id uuid,p_accepted boolean,p_comment text DEFAULT '')
RETURNS TABLE(inspection_id uuid,booking_status text,both_accepted boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); i public.rental_inspections%ROWTYPE; b public.rental_bookings%ROWTYPE; n integer; rejected boolean;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='28000'; END IF;
  SELECT * INTO i FROM public.rental_inspections WHERE id=p_inspection_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Rental inspection not found' USING ERRCODE='P0002'; END IF;
  SELECT * INTO b FROM public.rental_bookings WHERE id=i.booking_id FOR UPDATE;
  IF actor NOT IN (b.customer_id,b.owner_id) THEN RAISE EXCEPTION 'Rental inspection not found' USING ERRCODE='42501'; END IF;
  IF (i.stage='pickup' AND b.status<>'confirmed') OR (i.stage='return' AND b.status<>'active') THEN RAISE EXCEPTION 'Inspection is no longer signable' USING ERRCODE='55000'; END IF;
  IF p_accepted IS NULL THEN RAISE EXCEPTION 'Invalid signoff' USING ERRCODE='22023'; END IF;
  IF p_accepted AND NOT EXISTS (
    SELECT 1 FROM public.rental_evidence e JOIN storage.objects o ON o.bucket_id=e.storage_bucket AND o.name=e.storage_path WHERE e.inspection_id=i.id AND e.view_label='front'
  ) THEN RAISE EXCEPTION 'Front photo is required before signoff' USING ERRCODE='23514'; END IF;
  IF p_accepted AND NOT EXISTS (
    SELECT 1 FROM public.rental_evidence e JOIN storage.objects o ON o.bucket_id=e.storage_bucket AND o.name=e.storage_path WHERE e.inspection_id=i.id AND e.view_label='rear'
  ) THEN RAISE EXCEPTION 'Rear photo is required before signoff' USING ERRCODE='23514'; END IF;
  IF p_accepted AND NOT EXISTS (
    SELECT 1 FROM public.rental_evidence e JOIN storage.objects o ON o.bucket_id=e.storage_bucket AND o.name=e.storage_path WHERE e.inspection_id=i.id AND e.view_label='left'
  ) THEN RAISE EXCEPTION 'Left-side photo is required before signoff' USING ERRCODE='23514'; END IF;
  IF p_accepted AND NOT EXISTS (
    SELECT 1 FROM public.rental_evidence e JOIN storage.objects o ON o.bucket_id=e.storage_bucket AND o.name=e.storage_path WHERE e.inspection_id=i.id AND e.view_label='right'
  ) THEN RAISE EXCEPTION 'Right-side photo is required before signoff' USING ERRCODE='23514'; END IF;
  IF p_accepted AND NOT EXISTS (
    SELECT 1 FROM public.rental_evidence e JOIN storage.objects o ON o.bucket_id=e.storage_bucket AND o.name=e.storage_path WHERE e.inspection_id=i.id AND e.view_label='interior'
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

DROP POLICY IF EXISTS rental_evidence_storage_insert_participant ON storage.objects;
CREATE POLICY rental_evidence_storage_insert_participant ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id='rental-evidence' AND (storage.foldername(name))[3]=(SELECT auth.uid())::text AND EXISTS (
    SELECT 1 FROM public.rental_bookings b JOIN public.rental_inspections i ON i.booking_id=b.id
    WHERE b.id::text=(storage.foldername(name))[1] AND i.id::text=(storage.foldername(name))[2]
      AND b.owner_id=(SELECT auth.uid())
      AND ((i.stage='pickup' AND b.status='confirmed') OR (i.stage='return' AND b.status='active'))
      AND NOT EXISTS(SELECT 1 FROM public.rental_signoffs s WHERE s.inspection_id=i.id AND s.accepted)
  )
);


CREATE OR REPLACE FUNCTION austa_private.notify_rental_booking_event()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE
  booking_path text := '/rentals?booking_id=' || NEW.id::text;
  event_suffix text;
  status_label text;
BEGIN
  IF TG_OP='INSERT' THEN
    PERFORM austa_private.enqueue_notification(
      NEW.customer_id, 'rental-booking:' || NEW.id::text || ':created:customer',
      'rental_booking', 'İcarə sorğusu göndərildi',
      'Avtomobil sahibi rezervasiya sorğunuzu aldı.', booking_path
    );
    PERFORM austa_private.enqueue_notification(
      NEW.owner_id, 'rental-booking:' || NEW.id::text || ':created:owner',
      'rental_booking', 'Yeni icarə rezervasiyası',
      'Avtomobiliniz üçün yeni rezervasiya sorğusu var.', booking_path
    );
    RETURN NEW;
  END IF;
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
  status_label := CASE NEW.status
    WHEN 'confirmed' THEN 'təsdiqləndi'
    WHEN 'cancelled' THEN 'ləğv edildi'
    WHEN 'active' THEN 'götürülmə mərhələsi başladı'
    WHEN 'completed' THEN 'təhvil-təslim tamamlandı'
    ELSE 'yeniləndi'
  END;
  event_suffix := OLD.status || ':' || NEW.status;
  PERFORM austa_private.enqueue_notification(
    NEW.customer_id, 'rental-booking:' || NEW.id::text || ':' || event_suffix || ':customer',
    'rental_booking', 'İcarə rezervasiyası yeniləndi',
    'Rezervasiyanız ' || status_label || '.', booking_path
  );
  PERFORM austa_private.enqueue_notification(
    NEW.owner_id, 'rental-booking:' || NEW.id::text || ':' || event_suffix || ':owner',
    'rental_booking', 'İcarə rezervasiyası yeniləndi',
    'Rezervasiyanız ' || status_label || '.', booking_path
  );
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION austa_private.notify_rental_booking_event() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS austa_rental_booking_push_notifications ON public.rental_bookings;
CREATE TRIGGER austa_rental_booking_push_notifications
  AFTER INSERT OR UPDATE OF status ON public.rental_bookings
  FOR EACH ROW EXECUTE FUNCTION austa_private.notify_rental_booking_event();


CREATE OR REPLACE FUNCTION austa_private.notify_rental_evidence_ready()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE b public.rental_bookings%ROWTYPE; i public.rental_inspections%ROWTYPE;
BEGIN
 SELECT * INTO b FROM public.rental_bookings WHERE id=NEW.booking_id;
 SELECT * INTO i FROM public.rental_inspections WHERE id=NEW.inspection_id;
 IF (SELECT count(DISTINCT e.view_label) FROM public.rental_evidence e JOIN storage.objects o ON o.bucket_id=e.storage_bucket AND o.name=e.storage_path
   WHERE e.inspection_id=i.id AND e.view_label IN ('front','rear','left','right','interior'))=5 THEN
   PERFORM austa_private.enqueue_notification(b.customer_id,'rental-evidence:'||i.id::text||':ready','rental_booking',
     'İcarə təhvil-təslim şəkilləri hazırdır','Avtomobilin şəkillərini yoxlayın və təsdiqləyin.','/rentals?booking_id='||b.id::text);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION austa_private.notify_rental_evidence_ready() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS austa_rental_evidence_ready ON public.rental_evidence;
CREATE TRIGGER austa_rental_evidence_ready AFTER INSERT ON public.rental_evidence FOR EACH ROW EXECUTE FUNCTION austa_private.notify_rental_evidence_ready();

NOTIFY pgrst, 'reload schema';
COMMIT;
