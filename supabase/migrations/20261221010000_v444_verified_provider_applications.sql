-- New applications never overwrite an approved provider before external evidence.
BEGIN;
CREATE TABLE private.austa_provider_applications_v444 (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 requested_role text NOT NULL CHECK(requested_role IN ('mechanic','tow','cargo')),
 previous_role text NOT NULL CHECK(previous_role IN ('customer','mechanic','tow','cargo')),
 registration jsonb NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 reason text,
 evidence_reference text,
 created_at timestamptz NOT NULL DEFAULT now(),
 decided_at timestamptz
);
ALTER TABLE private.austa_provider_applications_v444 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.austa_provider_applications_v444 FROM PUBLIC,anon,authenticated,service_role;
CREATE UNIQUE INDEX austa_provider_one_pending_v444 ON private.austa_provider_applications_v444(user_id) WHERE status='pending';

CREATE FUNCTION private.austa_v444_document_exists(p_owner uuid,p_path text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(p_path ~ ('^'||p_owner::text||'/[0-9a-f-]{36}\.(jpg|png|webp)$'),false)
 AND EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='austa-kyc' AND name=p_path
 AND metadata->>'mimetype' IN ('image/jpeg','image/png','image/webp')
 AND CASE WHEN metadata->>'size' ~ '^[0-9]{1,8}$' THEN (metadata->>'size')::integer END BETWEEN 1 AND 10485760)
$$;
REVOKE ALL ON FUNCTION private.austa_v444_document_exists(uuid,text) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.austa_submit_my_service_provider_v3(
 p_role text,p_name text,p_phone text,p_fin text,p_experience text,p_sector text,p_region text,p_address text,p_document_path text,p_details jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); old_role text; application_id uuid; driver boolean; old_kyc public.provider_profiles%ROWTYPE; payload jsonb;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 IF p_role IS NULL OR p_role NOT IN ('mechanic','tow','cargo') OR p_phone IS NULL OR p_phone !~ '^\+994[0-9]{9}$'
 OR p_fin IS NULL OR upper(btrim(p_fin)) !~ '^[A-Z0-9]{7}$'
 OR EXISTS(SELECT 1 FROM unnest(ARRAY[p_name,p_experience,p_sector,p_region,p_address]) v WHERE v IS NULL OR length(btrim(v)) NOT BETWEEN 1 AND 200)
 OR p_details IS NULL OR jsonb_typeof(p_details)<>'object' OR pg_column_size(p_details)>4096
 OR NOT private.austa_v444_document_exists(actor,p_document_path)
 THEN RAISE EXCEPTION 'Invalid provider registration or missing private document' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_details) k WHERE k NOT IN ('voen','about','vehicle_make','vehicle_model','vehicle_plate','vehicle_year','latitude','longitude','vehicle_document_path','vehicle_photo_path'))
 OR length(btrim(coalesce(p_details->>'about',''))) NOT BETWEEN 1 AND 500
 OR (nullif(btrim(coalesce(p_details->>'voen','')),'') IS NOT NULL AND p_details->>'voen' !~ '^[0-9]{10}$')
 OR coalesce(jsonb_typeof(p_details->'latitude'),'')<>'number' OR coalesce(jsonb_typeof(p_details->'longitude'),'')<>'number'
 THEN RAISE EXCEPTION 'Invalid registration details' USING ERRCODE='22023'; END IF;
 IF NOT ((p_details->>'latitude')::numeric BETWEEN -90 AND 90 AND (p_details->>'longitude')::numeric BETWEEN -180 AND 180) THEN RAISE EXCEPTION 'Invalid registration location' USING ERRCODE='22023'; END IF;
 driver:=p_role IN ('tow','cargo');
 IF driver THEN
  IF length(btrim(coalesce(p_details->>'vehicle_make',''))) NOT BETWEEN 1 AND 60 OR length(btrim(coalesce(p_details->>'vehicle_model',''))) NOT BETWEEN 1 AND 60
  OR length(btrim(coalesce(p_details->>'vehicle_plate',''))) NOT BETWEEN 1 AND 20 OR coalesce(p_details->>'vehicle_year','') !~ '^[0-9]{4}$'
  OR NOT private.austa_v444_document_exists(actor,p_details->>'vehicle_document_path')
  OR NOT private.austa_v444_document_exists(actor,p_details->>'vehicle_photo_path')
  OR p_document_path IN (p_details->>'vehicle_document_path',p_details->>'vehicle_photo_path')
  OR p_details->>'vehicle_document_path'=p_details->>'vehicle_photo_path'
  THEN RAISE EXCEPTION 'Invalid driver vehicle data or documents' USING ERRCODE='22023'; END IF;
  IF (p_details->>'vehicle_year')::integer NOT BETWEEN 1900 AND 2100 THEN RAISE EXCEPTION 'Invalid driver vehicle year' USING ERRCODE='22023'; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||':provider-kyc',0));
 SELECT role INTO old_role FROM public.profiles WHERE id=actor AND is_active IS TRUE AND role IN ('customer','mechanic','tow','cargo') AND (phone_verified IS NOT TRUE OR phone=p_phone) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Active compatible account required' USING ERRCODE='42501'; END IF;
 SELECT * INTO old_kyc FROM public.provider_profiles WHERE user_id=actor FOR UPDATE;
 IF old_role<>'customer' AND (old_kyc.kyc_status IS DISTINCT FROM 'approved' OR old_kyc.requested_role IS DISTINCT FROM old_role) THEN RAISE EXCEPTION 'Active compatible account required' USING ERRCODE='42501'; END IF;
 IF old_role=p_role OR (old_kyc.kyc_status='pending' AND old_kyc.id_document_path IS NOT NULL AND old_kyc.auto_check_status<>'failed') OR EXISTS(SELECT 1 FROM private.austa_provider_applications_v444 WHERE user_id=actor AND status='pending') THEN RAISE EXCEPTION 'Application already submitted or approved' USING ERRCODE='40001'; END IF;
 payload:=p_details||jsonb_build_object('name',btrim(p_name),'phone',p_phone,'fin',upper(btrim(p_fin)),'experience',btrim(p_experience),'sector',btrim(p_sector),'region',btrim(p_region),'address',btrim(p_address),'id_document_path',p_document_path);
 IF NOT driver THEN payload:=payload-'vehicle_make'-'vehicle_model'-'vehicle_plate'-'vehicle_year'-'vehicle_document_path'-'vehicle_photo_path'; END IF;
 INSERT INTO private.austa_provider_applications_v444(user_id,requested_role,previous_role,registration) VALUES(actor,p_role,old_role,payload) RETURNING id INTO application_id;
 RETURN jsonb_build_object('id',application_id,'status','pending','requested_role',p_role,'reason','Rəsmi sənəd yoxlaması gözlənilir.');
END $$;
REVOKE ALL ON FUNCTION public.austa_submit_my_service_provider_v3(text,text,text,text,text,text,text,text,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.austa_submit_my_service_provider_v3(text,text,text,text,text,text,text,text,text,jsonb) TO authenticated;

CREATE FUNCTION public.austa_get_my_provider_application_v3() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('id',id,'requested_role',requested_role,'status',status,'reason',reason,'created_at',created_at)
 FROM private.austa_provider_applications_v444 WHERE user_id=auth.uid() ORDER BY created_at DESC,id DESC LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.austa_get_my_provider_application_v3() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.austa_get_my_provider_application_v3() TO authenticated;

-- The external verifier is not supplied by this migration. The trusted backend
-- may fetch a specific pending application and record an official result;
-- format checks alone never approve a person or a vehicle.
CREATE FUNCTION public.austa_get_provider_verification_evidence_v3(p_application_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('id',id,'user_id',user_id,'requested_role',requested_role,'registration',registration)
 FROM private.austa_provider_applications_v444 WHERE id=p_application_id AND status='pending' AND auth.role()='service_role'
$$;
REVOKE ALL ON FUNCTION public.austa_get_provider_verification_evidence_v3(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.austa_get_provider_verification_evidence_v3(uuid) TO service_role;

CREATE FUNCTION private.austa_v444_replace_provider_role(p_owner uuid,p_old text,p_new text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_old NOT IN ('customer','mechanic','tow','cargo') OR p_new NOT IN ('mechanic','tow','cargo') THEN RAISE EXCEPTION 'Invalid service role'; END IF;
 UPDATE public.profiles SET role=p_new,updated_at=now() WHERE id=p_owner AND role=p_old AND is_active IS TRUE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Active compatible account required' USING ERRCODE='42501'; END IF;
END $$;
GRANT CREATE ON SCHEMA private TO austa_kyc_role_writer;
ALTER FUNCTION private.austa_v444_replace_provider_role(uuid,text,text) OWNER TO austa_kyc_role_writer;
REVOKE CREATE ON SCHEMA private FROM austa_kyc_role_writer;
REVOKE ALL ON FUNCTION private.austa_v444_replace_provider_role(uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.austa_v444_replace_provider_role(uuid,text,text) TO CURRENT_USER;

CREATE FUNCTION public.austa_record_provider_verification_v3(p_application_id uuid,p_identity_matches boolean,p_vehicle_matches boolean,p_evidence_reference text,p_reason text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a private.austa_provider_applications_v444%ROWTYPE; d jsonb; actor uuid; driver boolean; verdict text; reason_text text; old_kyc public.provider_profiles%ROWTYPE;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' THEN RAISE EXCEPTION 'Trusted verifier required' USING ERRCODE='42501'; END IF;
 IF p_identity_matches IS NULL OR length(btrim(coalesce(p_evidence_reference,''))) NOT BETWEEN 1 AND 240 THEN RAISE EXCEPTION 'Official evidence required' USING ERRCODE='22023'; END IF;
 SELECT user_id INTO actor FROM private.austa_provider_applications_v444 WHERE id=p_application_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Pending application required' USING ERRCODE='40001'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||':provider-kyc',0));
 SELECT * INTO a FROM private.austa_provider_applications_v444 WHERE id=p_application_id FOR UPDATE;
 IF a.status<>'pending' THEN RAISE EXCEPTION 'Pending application required' USING ERRCODE='40001'; END IF;
 d:=a.registration;driver:=a.requested_role IN ('tow','cargo');
 IF driver AND p_vehicle_matches IS NULL THEN RAISE EXCEPTION 'Official vehicle evidence required' USING ERRCODE='22023'; END IF;
 IF NOT p_identity_matches OR (driver AND NOT p_vehicle_matches) THEN
  IF length(btrim(coalesce(p_reason,''))) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Rejection reason required' USING ERRCODE='22023'; END IF;
  verdict:='rejected';reason_text:=btrim(p_reason);
 ELSE
  -- Do not interrupt active orders or outstanding offers. Retry after they end
  -- and the provider goes offline. Historical assignments are not changed.
  PERFORM 1 FROM public.profiles WHERE id=actor AND role=a.previous_role AND is_active IS TRUE AND (phone_verified IS NOT TRUE OR phone=d->>'phone') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Active compatible account required' USING ERRCODE='42501'; END IF;
  SELECT * INTO old_kyc FROM public.provider_profiles WHERE user_id=actor FOR UPDATE;
  IF (a.previous_role<>'customer' AND (old_kyc.kyc_status IS DISTINCT FROM 'approved' OR old_kyc.requested_role IS DISTINCT FROM a.previous_role))
   OR (a.previous_role='customer' AND old_kyc.kyc_status='approved') THEN RAISE EXCEPTION 'Application state changed' USING ERRCODE='40001'; END IF;
  PERFORM 1 FROM public.provider_services WHERE provider_id=actor FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.provider_services WHERE provider_id=actor AND is_active)
   OR EXISTS(SELECT 1 FROM public.service_order_assignments WHERE provider_id=actor AND status IN ('offered','accepted','in_progress'))
  THEN RAISE EXCEPTION 'Provider must be offline with no outstanding orders' USING ERRCODE='40001'; END IF;
  IF NOT private.austa_v444_document_exists(actor,d->>'id_document_path') OR (driver AND (NOT private.austa_v444_document_exists(actor,d->>'vehicle_document_path') OR NOT private.austa_v444_document_exists(actor,d->>'vehicle_photo_path'))) THEN RAISE EXCEPTION 'Private documents missing' USING ERRCODE='22023'; END IF;
  PERFORM private.austa_v444_replace_provider_role(actor,a.previous_role,a.requested_role);
  UPDATE public.profiles SET full_name=d->>'name',phone=d->>'phone',region=d->>'region',updated_at=now() WHERE id=actor;
  INSERT INTO public.provider_profiles(user_id,requested_role,fin_code,experience,sector,region,address,id_document_path,kyc_status,auto_check_status,auto_checked_at,reviewed_at,updated_at)
  VALUES(actor,a.requested_role,d->>'fin',d->>'experience',d->>'sector',d->>'region',d->>'address',d->>'id_document_path','approved','passed',now(),now(),now())
  ON CONFLICT(user_id) DO UPDATE SET requested_role=excluded.requested_role,fin_code=excluded.fin_code,experience=excluded.experience,sector=excluded.sector,region=excluded.region,address=excluded.address,id_document_path=excluded.id_document_path,kyc_status='approved',auto_check_status='passed',auto_checked_at=now(),reviewed_at=now(),reviewed_by=NULL,rejection_reason=NULL,auto_check_reason=NULL,updated_at=now();
  INSERT INTO private.austa_provider_registration_details(user_id,requested_role,voen,about,vehicle_make,vehicle_model,vehicle_plate,vehicle_year,latitude,longitude)
  VALUES(actor,a.requested_role,nullif(btrim(d->>'voen'),''),btrim(d->>'about'),d->>'vehicle_make',d->>'vehicle_model',upper(d->>'vehicle_plate'),(d->>'vehicle_year')::integer,(d->>'latitude')::double precision,(d->>'longitude')::double precision)
  ON CONFLICT(user_id) DO UPDATE SET requested_role=excluded.requested_role,voen=excluded.voen,about=excluded.about,vehicle_make=excluded.vehicle_make,vehicle_model=excluded.vehicle_model,vehicle_plate=excluded.vehicle_plate,vehicle_year=excluded.vehicle_year,latitude=excluded.latitude,longitude=excluded.longitude,updated_at=now();
  verdict:='approved';reason_text:='Peşəkar qeydiyyat rəsmi yoxlamadan keçdi.';
 END IF;
 UPDATE private.austa_provider_applications_v444 SET status=verdict,reason=reason_text,evidence_reference=btrim(p_evidence_reference),decided_at=now() WHERE id=a.id;
 PERFORM austa_private.enqueue_notification(actor,'provider-v444:'||a.id::text||':'||verdict,'seller_verification',CASE WHEN verdict='approved' THEN 'Peşəkar hesab təsdiqləndi' ELSE 'Peşəkar müraciətinə imtina' END,left(reason_text,240),'/account');
 RETURN jsonb_build_object('status',verdict,'requested_role',a.requested_role);
END $$;
REVOKE ALL ON FUNCTION public.austa_record_provider_verification_v3(uuid,boolean,boolean,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.austa_record_provider_verification_v3(uuid,boolean,boolean,text,text) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
