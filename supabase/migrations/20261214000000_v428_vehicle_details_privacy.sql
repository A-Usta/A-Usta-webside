-- V4.28 vehicle details privacy: independent, compatible with the existing client.
-- The public details column contains ONLY normalized catalog equipment. Unknown
-- raw values are not accepted by public writes. A separate protected migration
-- must archive any preexisting noncanonical JSON; never overwrite it here.
BEGIN;
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid='public.vehicle_listings'::regclass AND relrowsecurity) THEN
    RAISE EXCEPTION 'Vehicle listing RLS required';
  END IF;
END $guard$;

ALTER TABLE public.vehicle_listings ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}'::jsonb;
-- Only exact catalog equipment strings, never arbitrary values, objects or unknown keys.
-- Accept the established serialized-array format and actual JSON arrays; malformed values fail closed.
CREATE OR REPLACE FUNCTION public.austa_vehicle_public_details(p_details jsonb,p_listing_type text)
RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE
SET search_path=''
AS $fn$
DECLARE raw jsonb; allowed text[]; safe jsonb;
BEGIN
  IF jsonb_typeof(p_details) IS DISTINCT FROM 'object' THEN RETURN '{}'::jsonb; END IF;
  allowed := CASE p_listing_type WHEN 'sale' THEN ARRAY['Yüngül lehimli disklər', 'ABS', 'ESP', 'Kondisioner', 'Klimat-kontrol', 'Yağış sensoru', 'İşıq sensoru', 'Mərkəzi qapanma', 'Park radarı', 'Arxa görüntü kamerası', '360° kamera', 'Ksenon / LED faralar', 'Yan pərdələr', 'Oturacaqların isidilməsi', 'Oturacaqların ventilyasiyası', 'Dəri salon', 'Kruiz-kontrol', 'Adaptiv kruiz-kontrol', 'Start-stop', 'Açarsız giriş', 'Elektrik oturacaqlar', 'Panoramik dam', 'Lyuk', 'Bluetooth / multimedia', 'Naviqasiya']::text[]
    WHEN 'rent' THEN ARRAY['Kondisioner', 'Uşaq oturacağı', 'GPS / naviqasiya', 'Tam sığorta', 'Çatdırılma xidməti', 'Bluetooth / multimedia', 'Avtomat ötürücü', 'Wi-Fi']::text[] ELSE ARRAY[]::text[] END;
  raw := p_details->'equipment';
  IF jsonb_typeof(raw)='string' THEN
    IF length(raw #>> '{}')>8192 THEN RETURN '{}'::jsonb; END IF;
    BEGIN
      raw := (raw #>> '{}')::jsonb;
    EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN '{}'::jsonb;
    END;
  END IF;
  IF jsonb_typeof(raw) IS DISTINCT FROM 'array' THEN RETURN '{}'::jsonb; END IF;
  SELECT coalesce(jsonb_agg(to_jsonb(option) ORDER BY ordinal),'[]'::jsonb) INTO safe
  FROM unnest(allowed) WITH ORDINALITY AS catalog(option,ordinal)
  WHERE raw @> jsonb_build_array(option);
  RETURN jsonb_build_object('equipment',safe);
END $fn$;

REVOKE ALL ON FUNCTION public.austa_vehicle_public_details(jsonb,text) FROM PUBLIC,anon,authenticated;
-- Pure deterministic transformation, with no database reads.
GRANT EXECUTE ON FUNCTION public.austa_vehicle_public_details(jsonb,text) TO authenticated,service_role;

-- Fail closed if a legacy installation already has any unreviewed JSON.
-- Production has no preexisting details column. No historical row is rewritten.
DO $guard$
BEGIN
  IF EXISTS (SELECT 1 FROM public.vehicle_listings WHERE details <> '{}'::jsonb
    AND details IS DISTINCT FROM public.austa_vehicle_public_details(details,listing_type)) THEN
    RAISE EXCEPTION 'Legacy vehicle details need private preservation before projection activation';
  END IF;
END $guard$;

-- Only canonical output of the exact catalog allowlist may persist in the public
-- table, including writes from privileged application paths.
ALTER TABLE public.vehicle_listings ADD CONSTRAINT vehicle_listings_details_public_only_check
CHECK (details='{}'::jsonb OR details=public.austa_vehicle_public_details(details,listing_type));

CREATE OR REPLACE FUNCTION austa_private.v428_normalize_vehicle_equipment()
RETURNS trigger
LANGUAGE plpgsql SET search_path=''
AS $fn$
DECLARE safe jsonb; raw jsonb; parsed jsonb;
BEGIN
  IF NEW.details='{}'::jsonb THEN RETURN NEW; END IF;
  IF jsonb_typeof(NEW.details) IS DISTINCT FROM 'object' OR (NEW.details-'equipment') <> '{}'::jsonb
     OR NOT (NEW.details ? 'equipment') THEN
    RAISE EXCEPTION 'Only catalog equipment may be stored in public vehicle details' USING ERRCODE='22023';
  END IF;
  raw:=NEW.details->'equipment';
  IF jsonb_typeof(raw)='string' THEN
    IF length(raw #>> '{}')>8192 THEN RAISE EXCEPTION 'Invalid equipment list' USING ERRCODE='22023'; END IF;
    BEGIN
      parsed:=(raw #>> '{}')::jsonb;
    EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
      RAISE EXCEPTION 'Invalid equipment list' USING ERRCODE='22023';
    END;
  ELSE parsed:=raw;
  END IF;
  IF jsonb_typeof(parsed) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Invalid equipment list' USING ERRCODE='22023';
  END IF;
  safe:=public.austa_vehicle_public_details(NEW.details,NEW.listing_type);
  IF NOT (safe ? 'equipment') OR jsonb_array_length(parsed)<>jsonb_array_length(safe->'equipment')
     OR NOT ((safe->'equipment') @> parsed AND parsed @> (safe->'equipment')) THEN
    RAISE EXCEPTION 'Only catalog equipment may be stored in public vehicle details' USING ERRCODE='22023';
  END IF;
  NEW.details:=safe;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION austa_private.v428_normalize_vehicle_equipment() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER v428_normalize_vehicle_equipment BEFORE INSERT OR UPDATE OF details,listing_type
ON public.vehicle_listings FOR EACH ROW EXECUTE FUNCTION austa_private.v428_normalize_vehicle_equipment();

-- No new raw-JSON SELECT grant. Column-level roles on newer installations may
-- read only the constraint-protected public projection.
-- Existing grants remain unchanged; the projection's contents are constrained.
DO $guard$
BEGIN
  IF EXISTS (SELECT 1 FROM public.vehicle_listings WHERE details<>'{}'::jsonb
       AND details IS DISTINCT FROM public.austa_vehicle_public_details(details,listing_type))
  THEN RAISE EXCEPTION 'Vehicle details privacy check failed'; END IF;
END $guard$;
COMMIT;
