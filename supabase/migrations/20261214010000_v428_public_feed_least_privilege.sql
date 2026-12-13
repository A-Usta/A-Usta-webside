-- V4.28: separately scoped safe read feed. No public base-table raw JSON grants.
-- Legacy base read policies are NOT modified here; owner-only lockdown follows tested client routing.
BEGIN;
-- Dedicated no-login reader, not a public/authenticated role; RLS applies to it.
DO $guard$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='austa_public_feed_reader') THEN
  CREATE ROLE austa_public_feed_reader NOLOGIN NOINHERIT NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
 END IF;
 IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='austa_public_feed_reader' AND (rolcanlogin OR rolbypassrls OR rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolinherit)) THEN
  RAISE EXCEPTION 'Unsafe feed reader role';
 END IF;
 IF pg_has_role('anon','austa_public_feed_reader','MEMBER') OR pg_has_role('authenticated','austa_public_feed_reader','MEMBER') THEN RAISE EXCEPTION 'Browser role must not inherit feed reader'; END IF;
END $guard$;
GRANT USAGE ON SCHEMA public TO austa_public_feed_reader;
-- Owner transfer requires CREATE temporarily, revoked immediately after view creation.
GRANT CREATE ON SCHEMA public TO austa_public_feed_reader;
GRANT austa_public_feed_reader TO postgres;
ALTER TABLE public.vehicle_listings
  ADD COLUMN IF NOT EXISTS vin_public boolean NOT NULL DEFAULT false;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='vehicle_listings_public_vin_requires_sale' AND conrelid='public.vehicle_listings'::regclass) THEN
    ALTER TABLE public.vehicle_listings ADD CONSTRAINT vehicle_listings_public_vin_requires_sale
      CHECK (NOT vin_public OR (listing_type='sale' AND vin IS NOT NULL AND vin ~ '^[A-HJ-NPR-Z0-9]{17}$'));
  END IF;
END $$;

GRANT INSERT (vin_public), UPDATE (vin_public) ON public.vehicle_listings TO authenticated;
GRANT SELECT (vin_public) ON public.vehicle_listings TO authenticated;
CREATE OR REPLACE FUNCTION public.austa_public_consented_vehicle_vin(p_listing_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=''
AS $$
  SELECT l.vin
  FROM public.vehicle_listings AS l
  WHERE l.id=p_listing_id
    AND l.status='active'
    AND l.expires_at>statement_timestamp()
    AND l.listing_type='sale'
    AND l.vin_public IS TRUE
    AND l.vin ~ '^[A-HJ-NPR-Z0-9]{17}$'
$$;
REVOKE ALL ON FUNCTION public.austa_public_consented_vehicle_vin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.austa_public_consented_vehicle_vin(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.austa_listing_effective_sort_at(
  p_type text,p_started_at timestamptz,p_until timestamptz,p_boosted_at timestamptz,published_at timestamptz,created_at timestamptz
) RETURNS timestamptz
LANGUAGE sql STABLE PARALLEL SAFE SET search_path=''
AS $$
  SELECT CASE
    WHEN p_type IN ('premium','vip','top','standard')
      AND p_started_at<=statement_timestamp() AND p_until>statement_timestamp()
    THEN coalesce(p_boosted_at,p_started_at,published_at,created_at)
    ELSE coalesce(published_at,created_at)
  END
$$;
REVOKE ALL ON FUNCTION public.austa_listing_effective_sort_at(text,timestamptz,timestamptz,timestamptz,timestamptz,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.austa_listing_effective_sort_at(text,timestamptz,timestamptz,timestamptz,timestamptz,timestamptz) TO anon,authenticated;

-- Public scalar fields and exact catalog items only. No nested objects or private raw keys.
CREATE OR REPLACE FUNCTION public.austa_v428_safe_listing_details(p_details jsonb,p_category text)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE SET search_path=''
AS $fn$
DECLARE projected jsonb; raw jsonb; catalog text[]; equipment jsonb;
BEGIN
 IF jsonb_typeof(p_details) IS DISTINCT FROM 'object' THEN RETURN '{}'::jsonb; END IF;
 SELECT coalesce(jsonb_object_agg(d.key,d.value),'{}'::jsonb) INTO projected
 FROM jsonb_each(p_details) d
 WHERE d.key=ANY(ARRAY[
    'rental_type','name','part_name','part_category','oem','compatibility','stock',
    'accessory_name','accessory_type','moto_type','mileage','special_type','work_hours','sale_rent',
    'capacity','water_type','vessel_type','length','engine','condition','caravan_type','beds',
    'trailer_type','load_capacity','plate_number','plate_series','document_status','company_name',
    'city','service_area','brands','price_policy','service_category','vehicle_categories',
    'vehicle_condition','customer_types','minimum_down_payment','minimum_term','maximum_term',
    'rate','interest_type','currency','minimum_financing','maximum_financing','guarantor_required',
    'income_proof_required','required_documents','terms','insurance_types','coverage','franchise',
    'contract_months','payment_methods','installments_available','online_application','claims_support',
    'repair_network','exclusions','service_24_7','working_hours','minimum_order_price','rate_per_km',
    'rate_per_hour','night_rate','city_service','intercity_service','advance_booking','urgent_service',
    'driver_experience','waiting_fee','special_conditions','order_type','deposit'
  ]::text[])
   AND jsonb_typeof(d.value) IN ('string','number','boolean');
 catalog:=CASE p_category
    WHEN 'parts' THEN ARRAY['Orijinal ehtiyat hissəsi','Alternativ ehtiyat hissəsi','Yeni','İşlənmiş','Zəmanət verilir','Quraşdırma mümkündür']::text[]
    WHEN 'accessories' THEN ARRAY['Orijinal','Yeni','İşlənmiş','Zəmanət verilir','Quraşdırma mümkündür']::text[]
    WHEN 'moto' THEN ARRAY['ABS','Dartmaya nəzarət','Baqaj qutusu','Külək qoruyucusu','Qızdırılan tutacaqlar','Mərkəzi ayaqaltı','LED faralar','Sürüşmə əleyhinə sistem']::text[]
    WHEN 'special' THEN ARRAY['Kondisioner','Kabin qızdırıcısı','GPS izləmə','Kran avadanlığı','Ön yükləyici','Arxa ekskavator','Dayaq ayaqları','Əlavə hidravlik çıxış']::text[]
    WHEN 'bus' THEN ARRAY['Kondisioner','İsitmə sistemi','Təhlükəsizlik kəmərləri','Video müşahidə','Əlçatanlıq lifti','Bağaj bölməsi','GPS izləmə']::text[]
    WHEN 'water' THEN ARRAY['GPS / kartplotter','Ekolot','VHF rabitə','Xilasedici jiletlər','Bimini / günəşlik','Kabina','Tualet','Yuxu yeri']::text[]
    WHEN 'caravan' THEN ARRAY['Mətbəx','Soyuducu','Duş','Tualet','Kondisioner','İsitmə sistemi','Günəş paneli','Su çəni','Markiz','Yuxu yeri']::text[]
    WHEN 'trailer' THEN ARRAY['Əyləc sistemi','Dayaq ayaqları','Ehtiyat təkər','Yük bərkitmə relsləri','Hidravlik qaldırıcı','Soyuducu qurğu','Kran avadanlığı']::text[]
    WHEN 'plate' THEN ARRAY['Rəsmi sənədlər mövcuddur','Qeydiyyat üçün hazırdır']::text[]
    WHEN 'service' THEN ARRAY['Kompüter diaqnostikası','Yağ dəyişimi','Mühərrik təmiri','Sürətlər qutusu təmiri','Avtoelektrik','Kondisioner xidməti','Təkər təmiri','Səyyar xidmət','Evakuator xidməti']::text[]
    WHEN 'usta' THEN ARRAY['Səyyar xidmət','Yerində təmir','Kompüter diaqnostikası','Avtoelektrik','Mühərrik təmiri','Təcili çağırış']::text[]
    WHEN 'dealer' THEN ARRAY['Texniki yoxlama mümkündür','Zəmanət təklif olunur','Trade-in qəbul edilir','Çatdırılma xidməti']::text[]
    ELSE ARRAY[]::text[] END;
 raw:=p_details->'equipment';
 IF jsonb_typeof(raw)='string' THEN
  IF length(raw #>> '{}')>8192 THEN RETURN projected; END IF;
  BEGIN raw:=(raw #>> '{}')::jsonb;
  EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RETURN projected;
  END;
 END IF;
 IF jsonb_typeof(raw)='array' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(option) ORDER BY ordinal),'[]'::jsonb) INTO equipment
  FROM unnest(catalog) WITH ORDINALITY AS c(option,ordinal) WHERE raw @> jsonb_build_array(option);
  projected:=projected||jsonb_build_object('equipment',equipment);
 END IF;
 RETURN projected;
END $fn$;
REVOKE ALL ON FUNCTION public.austa_v428_safe_listing_details(jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.austa_v428_safe_listing_details(jsonb,text) TO austa_public_feed_reader,anon,authenticated;

GRANT EXECUTE ON FUNCTION public.austa_vehicle_public_details(jsonb,text) TO anon,austa_public_feed_reader;
GRANT EXECUTE ON FUNCTION public.austa_public_consented_vehicle_vin(uuid) TO austa_public_feed_reader;
GRANT EXECUTE ON FUNCTION public.austa_listing_effective_sort_at(text,timestamptz,timestamptz,timestamptz,timestamptz,timestamptz) TO austa_public_feed_reader;
GRANT EXECUTE ON FUNCTION public.v355_provider_public_visible(uuid) TO austa_public_feed_reader;
GRANT SELECT (barter_available,body_type,brand,color,contact_name,created_at,credit_available,currency,daily_price,damage_condition,deposit,description,details,district,drivetrain,engine,engine_volume,expires_at,fuel_type,has_video,horsepower,id,last_boosted_at,listing_type,market,mileage,model,owner_id,phone,price,promotion_started_at,promotion_type,promotion_until,published_at,region,rental_type,seats,seller_profile_id,status,transmission,updated_at,vehicle_condition,vin_public,year) ON public.vehicle_listings TO austa_public_feed_reader;
GRANT SELECT (brand,category,condition,created_at,currency,description,details,district,expires_at,has_video,id,last_boosted_at,model,owner_id,phone,price,promotion_started_at,promotion_type,promotion_until,published_at,region,seller_profile_id,status,title,updated_at,year) ON public.marketplace_listings TO austa_public_feed_reader;
GRANT SELECT (about,barter_available,brands,contact_name,created_at,credit_available,dealer_name,delivery_available,details,district,expires_at,id,last_boosted_at,leasing_available,message_contact,owner_id,phone,promotion_started_at,promotion_type,promotion_until,published_at,region,seller_profile_id,status,updated_at,vehicle_condition,working_hours) ON public.auto_dealer_listings TO austa_public_feed_reader;
GRANT SELECT (about,created_at,details,district,experience,id,last_boosted_at,name,owner_id,phone,promotion_started_at,promotion_type,promotion_until,provider_type,published_at,rating,region,reviews_count,seller_profile_id,services,specialty,status,title,updated_at,working_hours) ON public.public_service_provider_listings TO austa_public_feed_reader;
CREATE POLICY v428_feed_reader_active ON public.vehicle_listings FOR SELECT TO austa_public_feed_reader USING (status='active' AND expires_at>statement_timestamp());
CREATE POLICY v428_feed_reader_active_only ON public.vehicle_listings AS RESTRICTIVE FOR SELECT TO austa_public_feed_reader USING (status='active' AND expires_at>statement_timestamp());

CREATE POLICY v428_feed_reader_active ON public.marketplace_listings FOR SELECT TO austa_public_feed_reader USING (status='active' AND expires_at>statement_timestamp());
CREATE POLICY v428_feed_reader_active_only ON public.marketplace_listings AS RESTRICTIVE FOR SELECT TO austa_public_feed_reader USING (status='active' AND expires_at>statement_timestamp());

CREATE POLICY v428_feed_reader_active ON public.auto_dealer_listings FOR SELECT TO austa_public_feed_reader USING (status='active' AND expires_at>statement_timestamp());
CREATE POLICY v428_feed_reader_active_only ON public.auto_dealer_listings AS RESTRICTIVE FOR SELECT TO austa_public_feed_reader USING (status='active' AND expires_at>statement_timestamp());
CREATE OR REPLACE VIEW public.austa_public_listing_feed
WITH (security_barrier=true, security_invoker=false) AS
SELECT
  'vehicle'::text AS source,
  CASE WHEN l.listing_type='rent' THEN 'rent' ELSE 'cars' END::text AS category,
  l.id,l.owner_id,l.status,l.created_at,l.published_at,l.updated_at,l.expires_at,
  l.promotion_type,l.promotion_started_at,l.promotion_until,l.last_boosted_at,
  CASE
    WHEN l.promotion_type='premium' AND l.promotion_started_at<=statement_timestamp() AND l.promotion_until>statement_timestamp() THEN 0
    WHEN l.promotion_type='vip' AND l.promotion_started_at<=statement_timestamp() AND l.promotion_until>statement_timestamp() THEN 1
    WHEN l.promotion_type IN ('top','standard') AND l.promotion_started_at<=statement_timestamp() AND l.promotion_until>statement_timestamp() AND l.last_boosted_at IS NOT NULL THEN 2
    ELSE 3
  END::integer AS sort_bucket,
  public.austa_listing_effective_sort_at(l.promotion_type,l.promotion_started_at,l.promotion_until,l.last_boosted_at,l.published_at,l.created_at) AS sort_at,
  jsonb_strip_nulls(jsonb_build_object(
    'id',l.id,'owner_id',l.owner_id,'listing_type',l.listing_type,'status',l.status,
    'brand',l.brand,'model',l.model,'year',l.year,'mileage',l.mileage,'body_type',l.body_type,
    'fuel_type',l.fuel_type,'transmission',l.transmission,'engine',l.engine,'color',l.color,
    'price',l.price,'daily_price',l.daily_price,'deposit',l.deposit,'currency',l.currency,
    'region',l.region,'district',l.district,'description',l.description,'phone',l.phone,
    'contact_name',l.contact_name,'vin_available',(l.vin_public AND l.listing_type='sale' AND public.austa_public_consented_vehicle_vin(l.id) IS NOT NULL),'vin',public.austa_public_consented_vehicle_vin(l.id),'has_video',l.has_video,
    'promotion_type',l.promotion_type,'promotion_started_at',l.promotion_started_at,
    'promotion_until',l.promotion_until,'last_boosted_at',l.last_boosted_at,
    'created_at',l.created_at,'updated_at',l.updated_at,'published_at',l.published_at,
    'expires_at',l.expires_at,'engine_volume',l.engine_volume,'horsepower',l.horsepower,
    'drivetrain',l.drivetrain,'vehicle_condition',l.vehicle_condition,'seats',l.seats,
    'damage_condition',l.damage_condition,'market',l.market,'barter_available',l.barter_available,
    'credit_available',l.credit_available,'seller_profile_id',l.seller_profile_id,
    'rental_type',l.rental_type,'details',public.austa_vehicle_public_details(l.details,l.listing_type)
  )) AS payload
FROM public.vehicle_listings l
WHERE l.status='active' AND l.expires_at>statement_timestamp()

UNION ALL

SELECT
  'marketplace'::text,l.category,l.id,l.owner_id,l.status,l.created_at,l.published_at,l.updated_at,l.expires_at,
  l.promotion_type,l.promotion_started_at,l.promotion_until,l.last_boosted_at,
  CASE
    WHEN l.promotion_type='premium' AND l.promotion_started_at<=statement_timestamp() AND l.promotion_until>statement_timestamp() THEN 0
    WHEN l.promotion_type='vip' AND l.promotion_started_at<=statement_timestamp() AND l.promotion_until>statement_timestamp() THEN 1
    WHEN l.promotion_type IN ('top','standard') AND l.promotion_started_at<=statement_timestamp() AND l.promotion_until>statement_timestamp() AND l.last_boosted_at IS NOT NULL THEN 2
    ELSE 3
  END::integer,
  public.austa_listing_effective_sort_at(l.promotion_type,l.promotion_started_at,l.promotion_until,l.last_boosted_at,l.published_at,l.created_at),
  jsonb_strip_nulls(jsonb_build_object(
    'id',l.id,'owner_id',l.owner_id,'category',l.category,'status',l.status,
    'title',l.title,'description',l.description,'price',l.price,'currency',l.currency,
    'brand',l.brand,'model',l.model,'year',l.year,'condition',l.condition,
    'region',l.region,'district',l.district,'phone',l.phone,'has_video',l.has_video,
    'promotion_type',l.promotion_type,'promotion_started_at',l.promotion_started_at,
    'promotion_until',l.promotion_until,'last_boosted_at',l.last_boosted_at,
    'created_at',l.created_at,'updated_at',l.updated_at,'published_at',l.published_at,
    'expires_at',l.expires_at,'seller_profile_id',l.seller_profile_id,
    'details',public.austa_v428_safe_listing_details(l.details,l.category)
  ))
FROM public.marketplace_listings l
WHERE l.status='active' AND l.expires_at>statement_timestamp()

UNION ALL

SELECT
  'auto_dealer'::text,'dealer'::text,l.id,l.owner_id,l.status,l.created_at,l.published_at,l.updated_at,l.expires_at,
  l.promotion_type,l.promotion_started_at,l.promotion_until,l.last_boosted_at,
  CASE
    WHEN l.promotion_type='premium' AND l.promotion_started_at<=statement_timestamp() AND l.promotion_until>statement_timestamp() THEN 0
    WHEN l.promotion_type='vip' AND l.promotion_started_at<=statement_timestamp() AND l.promotion_until>statement_timestamp() THEN 1
    WHEN l.promotion_type IN ('top','standard') AND l.promotion_started_at<=statement_timestamp() AND l.promotion_until>statement_timestamp() AND l.last_boosted_at IS NOT NULL THEN 2
    ELSE 3
  END::integer,
  public.austa_listing_effective_sort_at(l.promotion_type,l.promotion_started_at,l.promotion_until,l.last_boosted_at,l.published_at,l.created_at),
  jsonb_strip_nulls(jsonb_build_object(
    'id',l.id,'owner_id',l.owner_id,'status',l.status,'dealer_name',l.dealer_name,
    'contact_name',l.contact_name,'phone',l.phone,'message_contact',l.message_contact,
    'region',l.region,'district',l.district,'working_hours',l.working_hours,'brands',l.brands,
    'vehicle_condition',l.vehicle_condition,'credit_available',l.credit_available,
    'leasing_available',l.leasing_available,'barter_available',l.barter_available,
    'delivery_available',l.delivery_available,'about',l.about,'details',public.austa_v428_safe_listing_details(l.details,'dealer'),
    'promotion_type',l.promotion_type,'promotion_started_at',l.promotion_started_at,
    'promotion_until',l.promotion_until,'last_boosted_at',l.last_boosted_at,
    'created_at',l.created_at,'updated_at',l.updated_at,'published_at',l.published_at,
    'expires_at',l.expires_at,'seller_profile_id',l.seller_profile_id
  ))
FROM public.auto_dealer_listings l
WHERE l.status='active' AND l.expires_at>statement_timestamp()

UNION ALL

SELECT
  'service_provider'::text,
  CASE WHEN p.provider_type='usta' THEN 'usta' ELSE coalesce(p.details->>'service_category','service') END::text,
  p.id,p.owner_id,p.status,p.created_at,p.published_at,p.updated_at,
  coalesce(p.published_at,p.created_at)+interval '30 days',
  p.promotion_type,p.promotion_started_at,p.promotion_until,p.last_boosted_at,
  CASE
    WHEN p.promotion_type='premium' AND p.promotion_started_at<=statement_timestamp() AND p.promotion_until>statement_timestamp() THEN 0
    WHEN p.promotion_type='vip' AND p.promotion_started_at<=statement_timestamp() AND p.promotion_until>statement_timestamp() THEN 1
    WHEN p.promotion_type IN ('top','standard') AND p.promotion_started_at<=statement_timestamp() AND p.promotion_until>statement_timestamp() AND p.last_boosted_at IS NOT NULL THEN 2
    ELSE 3
  END::integer,
  public.austa_listing_effective_sort_at(p.promotion_type,p.promotion_started_at,p.promotion_until,p.last_boosted_at,p.published_at,p.created_at),
  jsonb_strip_nulls(jsonb_build_object(
    'id',p.id,'owner_id',p.owner_id,'provider_type',p.provider_type,'status',p.status,
    'title',p.title,'name',p.name,'phone',p.phone,
    'specialty',p.specialty,'services',p.services,'about',p.about,'experience',p.experience,
    'working_hours',p.working_hours,'region',p.region,'district',p.district,
    'rating',p.rating,'reviews_count',p.reviews_count,'promotion_type',p.promotion_type,
    'promotion_started_at',p.promotion_started_at,'promotion_until',p.promotion_until,
    'last_boosted_at',p.last_boosted_at,'created_at',p.created_at,'updated_at',p.updated_at,
    'published_at',p.published_at,'details',public.austa_v428_safe_listing_details(p.details,CASE WHEN p.provider_type='usta' THEN 'usta' ELSE coalesce(p.details->>'service_category','service') END),
    'seller_profile_id',p.seller_profile_id
  ))
FROM public.public_service_provider_listings p
WHERE p.status='active'
  AND coalesce(p.published_at,p.created_at)+interval '30 days'>statement_timestamp()
  AND public.v355_provider_public_visible(p.id);


ALTER VIEW public.austa_public_listing_feed OWNER TO austa_public_feed_reader;
REVOKE CREATE ON SCHEMA public FROM austa_public_feed_reader;
REVOKE ALL ON public.austa_public_listing_feed FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.austa_public_listing_feed TO anon,authenticated;
-- No client inherits the role; no grant to auth/storage/private schemas or any raw base relation.
DO $guard$
BEGIN
 IF pg_has_role('anon','austa_public_feed_reader','MEMBER') OR pg_has_role('authenticated','austa_public_feed_reader','MEMBER')
 OR has_schema_privilege('austa_public_feed_reader','public','CREATE')
 OR has_column_privilege('austa_public_feed_reader','public.vehicle_listings','vin','SELECT')
 OR has_column_privilege('austa_public_feed_reader','public.vehicle_listings','address','SELECT') THEN
  RAISE EXCEPTION 'Feed reader privilege invariant failed';
 END IF;
END $guard$;

-- Server-side keyset paging stays invoker-only over the sanitized view.
-- Vehicle technical filters read real persisted top-level fields, not raw JSON.
CREATE OR REPLACE FUNCTION public.austa_feed_filter_path(p_category text,p_key text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path=''
AS $$
 SELECT CASE p_category
  WHEN 'cars' THEN CASE p_key WHEN 'brand' THEN 'brand' WHEN 'model' THEN 'model' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' WHEN 'year' THEN 'year' WHEN 'year_min' THEN 'year' WHEN 'year_max' THEN 'year' WHEN 'price_min' THEN 'price' WHEN 'price_max' THEN 'price' WHEN 'mileage' THEN 'mileage' WHEN 'mileage_min' THEN 'mileage' WHEN 'mileage_max' THEN 'mileage' WHEN 'engine_volume_min' THEN 'engine_volume' WHEN 'engine_volume_max' THEN 'engine_volume' WHEN 'horsepower_min' THEN 'horsepower' WHEN 'horsepower_max' THEN 'horsepower' WHEN 'condition' THEN 'vehicle_condition' WHEN 'fuel_type' THEN 'fuel_type' WHEN 'transmission' THEN 'transmission' WHEN 'drivetrain' THEN 'drivetrain' WHEN 'body_type' THEN 'body_type' WHEN 'color' THEN 'color' WHEN 'vehicle_condition' THEN 'vehicle_condition' WHEN 'market' THEN 'market' WHEN 'credit_available' THEN 'credit_available' WHEN 'barter_available' THEN 'barter_available' ELSE NULL END
  WHEN 'rent' THEN CASE p_key WHEN 'brand' THEN 'brand' WHEN 'model' THEN 'model' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' WHEN 'year' THEN 'year' WHEN 'year_min' THEN 'year' WHEN 'year_max' THEN 'year' WHEN 'daily_price_min' THEN 'daily_price' WHEN 'daily_price_max' THEN 'daily_price' WHEN 'rental_type' THEN 'rental_type' WHEN 'fuel_type' THEN 'fuel_type' WHEN 'transmission' THEN 'transmission' WHEN 'body_type' THEN 'body_type' ELSE NULL END
  WHEN 'dealer' THEN CASE p_key WHEN 'dealer_name' THEN 'dealer_name' WHEN 'brands' THEN 'brands' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' WHEN 'vehicle_condition' THEN 'vehicle_condition' WHEN 'credit_available' THEN 'credit_available' WHEN 'leasing_available' THEN 'leasing_available' WHEN 'barter_available' THEN 'barter_available' WHEN 'delivery_available' THEN 'delivery_available' WHEN 'order_type' THEN 'details.order_type' ELSE NULL END
  WHEN 'service' THEN CASE p_key WHEN 'specialty' THEN 'specialty' WHEN 'services' THEN 'services' WHEN 'brands' THEN 'details.brands' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' ELSE NULL END
  WHEN 'usta' THEN CASE p_key WHEN 'specialty' THEN 'specialty' WHEN 'services' THEN 'services' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' ELSE NULL END
  WHEN 'parts' THEN CASE p_key WHEN 'title' THEN 'title' WHEN 'brand' THEN 'brand' WHEN 'model' THEN 'model' WHEN 'condition' THEN 'condition' WHEN 'price_min' THEN 'price' WHEN 'price_max' THEN 'price' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' WHEN 'oem' THEN 'details.oem' ELSE NULL END
  WHEN 'accessories' THEN CASE p_key WHEN 'title' THEN 'title' WHEN 'brand' THEN 'brand' WHEN 'model' THEN 'model' WHEN 'condition' THEN 'condition' WHEN 'price_min' THEN 'price' WHEN 'price_max' THEN 'price' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' ELSE NULL END
  WHEN 'moto' THEN CASE p_key WHEN 'brand' THEN 'brand' WHEN 'model' THEN 'model' WHEN 'year' THEN 'year' WHEN 'year_min' THEN 'year' WHEN 'year_max' THEN 'year' WHEN 'price_min' THEN 'price' WHEN 'price_max' THEN 'price' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' WHEN 'condition' THEN 'condition' WHEN 'moto_type' THEN 'details.moto_type' ELSE NULL END
  WHEN 'special' THEN CASE p_key WHEN 'brand' THEN 'brand' WHEN 'model' THEN 'model' WHEN 'year' THEN 'year' WHEN 'year_min' THEN 'year' WHEN 'year_max' THEN 'year' WHEN 'price_min' THEN 'price' WHEN 'price_max' THEN 'price' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' WHEN 'condition' THEN 'condition' WHEN 'special_type' THEN 'details.special_type' WHEN 'sale_rent' THEN 'details.sale_rent' ELSE NULL END
  WHEN 'bus' THEN CASE p_key WHEN 'brand' THEN 'brand' WHEN 'model' THEN 'model' WHEN 'year' THEN 'year' WHEN 'year_min' THEN 'year' WHEN 'year_max' THEN 'year' WHEN 'price_min' THEN 'price' WHEN 'price_max' THEN 'price' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' WHEN 'condition' THEN 'condition' WHEN 'sale_rent' THEN 'details.sale_rent' ELSE NULL END
  WHEN 'trailer' THEN CASE p_key WHEN 'brand' THEN 'brand' WHEN 'model' THEN 'model' WHEN 'year' THEN 'year' WHEN 'year_min' THEN 'year' WHEN 'year_max' THEN 'year' WHEN 'price_min' THEN 'price' WHEN 'price_max' THEN 'price' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' WHEN 'condition' THEN 'condition' WHEN 'trailer_type' THEN 'details.trailer_type' ELSE NULL END
  WHEN 'water' THEN CASE p_key WHEN 'brand' THEN 'brand' WHEN 'model' THEN 'model' WHEN 'year' THEN 'year' WHEN 'year_min' THEN 'year' WHEN 'year_max' THEN 'year' WHEN 'price_min' THEN 'price' WHEN 'price_max' THEN 'price' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' WHEN 'condition' THEN 'condition' WHEN 'water_type' THEN 'details.water_type' WHEN 'engine' THEN 'details.engine' ELSE NULL END
  WHEN 'caravan' THEN CASE p_key WHEN 'brand' THEN 'brand' WHEN 'model' THEN 'model' WHEN 'year' THEN 'year' WHEN 'year_min' THEN 'year' WHEN 'year_max' THEN 'year' WHEN 'price_min' THEN 'price' WHEN 'price_max' THEN 'price' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' WHEN 'condition' THEN 'condition' WHEN 'caravan_type' THEN 'details.caravan_type' WHEN 'sale_rent' THEN 'details.sale_rent' ELSE NULL END
  WHEN 'plate' THEN CASE p_key WHEN 'price_min' THEN 'price' WHEN 'price_max' THEN 'price' WHEN 'region' THEN 'region' WHEN 'district' THEN 'district' WHEN 'plate_number' THEN 'details.plate_number' WHEN 'plate_series' THEN 'details.plate_series' ELSE NULL END
  WHEN 'insurance' THEN CASE p_key WHEN 'company_name' THEN 'details.company_name' WHEN 'city' THEN 'details.city' WHEN 'insurance_types' THEN 'details.insurance_types' WHEN 'payment_methods' THEN 'details.payment_methods' WHEN 'online_application' THEN 'details.online_application' WHEN 'service_area' THEN 'details.service_area' ELSE NULL END
  WHEN 'sober_driver' THEN CASE p_key WHEN 'company_name' THEN 'details.company_name' WHEN 'city' THEN 'details.city' WHEN 'service_24_7' THEN 'details.service_24_7' WHEN 'city_service' THEN 'details.city_service' WHEN 'intercity_service' THEN 'details.intercity_service' WHEN 'payment_methods' THEN 'details.payment_methods' WHEN 'service_area' THEN 'details.service_area' ELSE NULL END
  WHEN 'leasing' THEN CASE p_key WHEN 'company_name' THEN 'details.company_name' WHEN 'city' THEN 'details.city' WHEN 'vehicle_condition' THEN 'details.vehicle_condition' WHEN 'customer_types' THEN 'details.customer_types' WHEN 'currency' THEN 'details.currency' WHEN 'service_area' THEN 'details.service_area' ELSE NULL END
  ELSE NULL END
$$;
REVOKE ALL ON FUNCTION public.austa_feed_filter_path(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.austa_feed_filter_path(text,text) TO anon,authenticated;

CREATE OR REPLACE FUNCTION public.austa_public_listing_page(
 p_category text DEFAULT NULL,
 p_after_bucket integer DEFAULT NULL,
 p_after_at timestamptz DEFAULT NULL,
 p_after_source text DEFAULT NULL,
 p_after_id uuid DEFAULT NULL,
 p_page_size integer DEFAULT 40,
 p_search text DEFAULT NULL,
 p_filters jsonb DEFAULT '{}'::jsonb,
 p_price_field text DEFAULT 'price',
 p_price_bounds jsonb DEFAULT '{}'::jsonb,
 p_promotions_only boolean DEFAULT false
)
RETURNS TABLE(source text,category text,id uuid,owner_id uuid,status text,created_at timestamptz,published_at timestamptz,updated_at timestamptz,expires_at timestamptz,promotion_type text,promotion_started_at timestamptz,promotion_until timestamptz,last_boosted_at timestamptz,sort_bucket integer,sort_at timestamptz,payload jsonb)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=''
AS $$
DECLARE filter_key text; filter_value text;
BEGIN
 IF p_category IS NOT NULL AND p_category NOT IN ('cars','dealer','service','rent','parts','accessories','moto','special','bus','trailer','water','caravan','plate','usta','insurance','sober_driver','leasing') THEN
  RAISE EXCEPTION 'Unsupported listing category' USING ERRCODE='22023';
 END IF;
 IF jsonb_typeof(coalesce(p_filters,'{}'::jsonb))<>'object' OR jsonb_typeof(coalesce(p_price_bounds,'{}'::jsonb))<>'object' THEN
  RAISE EXCEPTION 'Filters must be JSON objects' USING ERRCODE='22023';
 END IF;
 IF p_price_field NOT IN ('price','daily_price') THEN RAISE EXCEPTION 'Unsupported price field' USING ERRCODE='22023'; END IF;
 FOR filter_key,filter_value IN SELECT key,value FROM jsonb_each_text(coalesce(p_filters,'{}'::jsonb)) LOOP
  IF public.austa_feed_filter_path(p_category,filter_key) IS NULL THEN RAISE EXCEPTION 'Unsupported filter for category' USING ERRCODE='22023'; END IF;
 END LOOP;
 RETURN QUERY
 SELECT f.source,f.category,f.id,f.owner_id,f.status,f.created_at,f.published_at,f.updated_at,f.expires_at,f.promotion_type,f.promotion_started_at,f.promotion_until,f.last_boosted_at,f.sort_bucket,f.sort_at,f.payload
 FROM public.austa_public_listing_feed f
 WHERE (p_category IS NULL OR f.category=p_category)
  AND (NOT coalesce(p_promotions_only,false) OR f.sort_bucket<3)
  AND (nullif(btrim(p_search),'') IS NULL OR f.payload::text ILIKE '%'||replace(replace(replace(btrim(p_search),'\','\\'),'%','\%'),'_','\_')||'%' ESCAPE '\')
  AND NOT EXISTS (
   SELECT 1 FROM jsonb_each_text(coalesce(p_filters,'{}'::jsonb)) kv
   CROSS JOIN LATERAL (SELECT f.payload #>> string_to_array(public.austa_feed_filter_path(p_category,kv.key),'.') AS actual) value_row
   WHERE CASE
    WHEN kv.key ~ '(_min|_max)$' OR kv.key IN ('year','mileage','engine_volume','horsepower') THEN
     CASE WHEN kv.value ~ '^-?[0-9]+(\.[0-9]+)?$' AND value_row.actual ~ '^-?[0-9]+(\.[0-9]+)?$'
       THEN CASE WHEN kv.key ~ '_max$' THEN value_row.actual::numeric<=kv.value::numeric ELSE value_row.actual::numeric>=kv.value::numeric END
       ELSE false END
    ELSE coalesce(value_row.actual ILIKE '%'||replace(replace(replace(kv.value,'\','\\'),'%','\%'),'_','\_')||'%' ESCAPE '\',false)
   END IS NOT TRUE
  )
  AND (
   coalesce(p_price_bounds,'{}'::jsonb)='{}'::jsonb OR EXISTS (
    SELECT 1 FROM jsonb_each(coalesce(p_price_bounds,'{}'::jsonb)) bounds(currency,range_value)
    CROSS JOIN LATERAL (SELECT f.payload #>> ARRAY[p_price_field] AS amount) price_row
    WHERE upper(bounds.currency)=upper(coalesce(f.payload->>'currency','AZN'))
     AND price_row.amount ~ '^-?[0-9]+(\.[0-9]+)?$'
     AND (NOT (bounds.range_value ? 'min') OR price_row.amount::numeric >= (bounds.range_value->>'min')::numeric)
     AND (NOT (bounds.range_value ? 'max') OR price_row.amount::numeric <= (bounds.range_value->>'max')::numeric)
   )
  )
  AND (
   p_after_bucket IS NULL OR f.sort_bucket>p_after_bucket OR
   (f.sort_bucket=p_after_bucket AND f.sort_at<p_after_at) OR
   (f.sort_bucket=p_after_bucket AND f.sort_at=p_after_at AND f.source>p_after_source) OR
   (f.sort_bucket=p_after_bucket AND f.sort_at=p_after_at AND f.source=p_after_source AND f.id<p_after_id)
  )
 ORDER BY f.sort_bucket ASC,f.sort_at DESC,f.source ASC,f.id DESC
 LIMIT greatest(1,least(coalesce(p_page_size,40),100))+1;
END
$$;
REVOKE ALL ON FUNCTION public.austa_public_listing_page(text,integer,timestamptz,text,uuid,integer,text,jsonb,text,jsonb,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.austa_public_listing_page(text,integer,timestamptz,text,uuid,integer,text,jsonb,text,jsonb,boolean) TO anon,authenticated;


CREATE OR REPLACE FUNCTION public.austa_get_owned_vehicle_listing_vin(p_listing_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path=''
AS $$
  SELECT l.vin
  FROM public.vehicle_listings AS l
  WHERE l.id=p_listing_id
    AND l.owner_id=(SELECT auth.uid())
$$;
REVOKE ALL ON FUNCTION public.austa_get_owned_vehicle_listing_vin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.austa_get_owned_vehicle_listing_vin(uuid) TO authenticated;

COMMIT;
