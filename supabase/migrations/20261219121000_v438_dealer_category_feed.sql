-- Separate canonical dealer category page; the Home dealer stream stays unchanged.
-- Invoker/RLS and canonical source/id preserved, no duplicated vehicle rows.
BEGIN;
CREATE OR REPLACE FUNCTION public.austa_public_dealer_listing_page(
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
 IF p_category IS DISTINCT FROM 'dealer' THEN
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
 LEFT JOIN public.seller_profiles s ON s.id::text=f.payload->>'seller_profile_id' AND s.status='active' AND s.verification_status='verified' AND s.business_type='dealer'
 WHERE (f.category='dealer' OR (f.category='cars' AND s.id IS NOT NULL))
  AND (NOT coalesce(p_promotions_only,false) OR f.sort_bucket<3)
  AND (nullif(btrim(p_search),'') IS NULL OR (f.payload::text||' '||coalesce(s.display_name,'')) ILIKE '%'||replace(replace(replace(btrim(p_search),'\','\\'),'%','\%'),'_','\_')||'%' ESCAPE '\')
  AND NOT EXISTS (
   SELECT 1 FROM jsonb_each_text(coalesce(p_filters,'{}'::jsonb)) kv
   CROSS JOIN LATERAL (SELECT CASE WHEN f.category='cars' THEN CASE kv.key WHEN 'dealer_name' THEN s.display_name WHEN 'brands' THEN f.payload->>'brand' WHEN 'order_type' THEN CASE WHEN strpos(coalesce(f.payload->>'description',''),E'\n\nA-USTA xüsusiyyətləri (v1):\n')>0 AND (f.payload->>'description') ~ E'(?n)^Satış növü: Sifarişlə$' THEN 'order' ELSE 'sale' END ELSE f.payload #>> string_to_array(public.austa_feed_filter_path(p_category,kv.key),'.') END ELSE f.payload #>> string_to_array(public.austa_feed_filter_path(p_category,kv.key),'.') END AS actual) value_row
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
REVOKE ALL ON FUNCTION public.austa_public_dealer_listing_page(text,integer,timestamptz,text,uuid,integer,text,jsonb,text,jsonb,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.austa_public_dealer_listing_page(text,integer,timestamptz,text,uuid,integer,text,jsonb,text,jsonb,boolean) TO anon,authenticated;
COMMIT;
