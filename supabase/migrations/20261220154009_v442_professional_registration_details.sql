-- V4.42: private professional registration detail and narrowly scoped backend read.
CREATE TABLE IF NOT EXISTS private.austa_provider_registration_details(
 user_id uuid PRIMARY KEY REFERENCES public.provider_profiles(user_id) ON DELETE CASCADE,
 requested_role text NOT NULL CHECK (requested_role IN ('mechanic','tow','cargo')),
 voen text CHECK(voen IS NULL OR voen ~ '^[0-9]{10}$'),
 about text NOT NULL CHECK(length(about) BETWEEN 1 AND 500),
 vehicle_make text, vehicle_model text, vehicle_plate text, vehicle_year integer,
 latitude double precision NOT NULL CHECK(latitude BETWEEN -90 AND 90),
 longitude double precision NOT NULL CHECK(longitude BETWEEN -180 AND 180),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK((requested_role='mechanic' AND vehicle_make IS NULL AND vehicle_model IS NULL AND vehicle_plate IS NULL AND vehicle_year IS NULL)
 OR (requested_role IN ('tow','cargo') AND vehicle_make IS NOT NULL AND length(vehicle_make) BETWEEN 1 AND 60 AND vehicle_model IS NOT NULL AND length(vehicle_model) BETWEEN 1 AND 60 AND vehicle_plate IS NOT NULL AND length(vehicle_plate) BETWEEN 1 AND 20 AND vehicle_year IS NOT NULL AND vehicle_year BETWEEN 1900 AND 2100))
);
ALTER TABLE private.austa_provider_registration_details ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.austa_provider_registration_details FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.austa_submit_my_service_provider_v2(
 p_role text,p_name text,p_phone text,p_fin text,p_experience text,p_sector text,p_region text,p_address text,p_document_path text,p_details jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid:=auth.uid(); result jsonb; vat text; bio text; make text; model text; plate text; yr integer; lat double precision; lon double precision;
BEGIN
 IF actor IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 IF p_role IS NULL OR p_role NOT IN ('mechanic','tow','cargo') OR p_details IS NULL OR jsonb_typeof(p_details)<>'object' OR pg_column_size(p_details)>4096 THEN RAISE EXCEPTION 'Invalid registration details' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(p_details) k WHERE k NOT IN ('voen','about','vehicle_make','vehicle_model','vehicle_plate','vehicle_year','latitude','longitude')) THEN RAISE EXCEPTION 'Invalid registration fields' USING ERRCODE='22023'; END IF;
 vat:=nullif(btrim(coalesce(p_details->>'voen','')),'');bio:=btrim(coalesce(p_details->>'about',''));
 IF (vat IS NOT NULL AND vat !~ '^[0-9]{10}$') OR length(bio) NOT BETWEEN 1 AND 500 OR coalesce(jsonb_typeof(p_details->'latitude'),'')<>'number' OR coalesce(jsonb_typeof(p_details->'longitude'),'')<>'number' THEN RAISE EXCEPTION 'Invalid registration details' USING ERRCODE='22023'; END IF;
 lat:=(p_details->>'latitude')::double precision;lon:=(p_details->>'longitude')::double precision;
 IF NOT(lat BETWEEN -90 AND 90 AND lon BETWEEN -180 AND 180) THEN RAISE EXCEPTION 'Invalid registration location' USING ERRCODE='22023'; END IF;
 IF p_role IN ('tow','cargo') THEN
  make:=btrim(coalesce(p_details->>'vehicle_make',''));model:=btrim(coalesce(p_details->>'vehicle_model',''));plate:=upper(btrim(coalesce(p_details->>'vehicle_plate','')));
  IF length(make) NOT BETWEEN 1 AND 60 OR length(model) NOT BETWEEN 1 AND 60 OR length(plate) NOT BETWEEN 1 AND 20 OR coalesce(p_details->>'vehicle_year','') !~ '^[0-9]{4}$' THEN RAISE EXCEPTION 'Invalid driver vehicle data' USING ERRCODE='22023'; END IF;
  yr:=(p_details->>'vehicle_year')::integer; IF yr NOT BETWEEN 1900 AND 2100 THEN RAISE EXCEPTION 'Invalid driver vehicle year' USING ERRCODE='22023'; END IF;
 END IF;
 -- Existing authority owns KYC validation, locking, notices and pending status.
 result:=public.austa_submit_my_service_provider(p_role,p_name,p_phone,p_fin,p_experience,p_sector,p_region,p_address,p_document_path);
 INSERT INTO private.austa_provider_registration_details(user_id,requested_role,voen,about,vehicle_make,vehicle_model,vehicle_plate,vehicle_year,latitude,longitude)
 VALUES(actor,p_role,vat,bio,make,model,plate,yr,lat,lon)
 ON CONFLICT(user_id) DO UPDATE SET requested_role=excluded.requested_role,voen=excluded.voen,about=excluded.about,vehicle_make=excluded.vehicle_make,vehicle_model=excluded.vehicle_model,vehicle_plate=excluded.vehicle_plate,vehicle_year=excluded.vehicle_year,latitude=excluded.latitude,longitude=excluded.longitude,updated_at=now();
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.austa_submit_my_service_provider_v2(text,text,text,text,text,text,text,text,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.austa_submit_my_service_provider_v2(text,text,text,text,text,text,text,text,text,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.austa_get_my_service_provider_details() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT to_jsonb(d)-'user_id' FROM private.austa_provider_registration_details d WHERE auth.uid() IS NOT NULL AND d.user_id=auth.uid()
$$;
REVOKE ALL ON FUNCTION public.austa_get_my_service_provider_details() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.austa_get_my_service_provider_details() TO authenticated;
GRANT SELECT(user_id,requested_role,kyc_status) ON public.provider_profiles TO service_role;
NOTIFY pgrst, 'reload schema';
