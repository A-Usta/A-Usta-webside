-- V4.76: admin-only aggregate analytics. No individual identifiers or financial settlement.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE INDEX v476_profiles_created_idx ON public.profiles(created_at);
CREATE INDEX v476_sellers_created_idx ON public.seller_profiles(created_at);
CREATE INDEX v476_orders_created_idx ON public.service_orders(created_at);
CREATE INDEX v476_vehicle_first_published_idx ON public.vehicle_listings(first_published_at) WHERE first_published_at IS NOT NULL;
CREATE INDEX v476_market_first_published_idx ON public.marketplace_listings(first_published_at) WHERE first_published_at IS NOT NULL;
CREATE INDEX v476_provider_first_published_idx ON public.service_provider_listings(first_published_at) WHERE first_published_at IS NOT NULL;
CREATE INDEX v476_dealer_first_published_idx ON public.auto_dealer_listings(first_published_at) WHERE first_published_at IS NOT NULL;
CREATE INDEX v476_promotion_paid_idx ON austa_private.promotion_payment_intents(paid_at) WHERE status='paid' AND currency='AZN' AND paid_at IS NOT NULL;

CREATE FUNCTION public.austa_admin_business_analytics(p_days integer DEFAULT 30)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE d_today date; d_start date; t_start timestamptz; t_end timestamptz; days jsonb; totals jsonb; businesses jsonb; listings jsonb;
BEGIN
 PERFORM austa_private.require_listing_review_admin(auth.uid());
 IF p_days IS NULL OR p_days NOT IN (7,30,90) THEN RAISE EXCEPTION 'Invalid period' USING ERRCODE='22023'; END IF;
 d_today := (now() AT TIME ZONE 'Asia/Baku')::date;
 d_start := d_today-(p_days-1);
 t_start := d_start::timestamp AT TIME ZONE 'Asia/Baku';
 t_end := now();
 WITH accounts AS (
  SELECT (created_at AT TIME ZONE 'Asia/Baku')::date d,count(*) n
  FROM public.profiles WHERE created_at>=t_start AND created_at<=t_end GROUP BY 1
 ), orders AS (
  SELECT (created_at AT TIME ZONE 'Asia/Baku')::date d,count(*) n,
    count(*) FILTER(WHERE status='completed') completed,count(*) FILTER(WHERE status='cancelled') cancelled
  FROM public.service_orders WHERE created_at>=t_start AND created_at<=t_end GROUP BY 1
 ), listing_events AS (
  SELECT first_published_at ts FROM public.vehicle_listings WHERE first_published_at BETWEEN t_start AND t_end
  UNION ALL SELECT first_published_at FROM public.marketplace_listings WHERE first_published_at BETWEEN t_start AND t_end
  UNION ALL SELECT first_published_at FROM public.service_provider_listings WHERE first_published_at BETWEEN t_start AND t_end
  UNION ALL SELECT first_published_at FROM public.auto_dealer_listings WHERE first_published_at BETWEEN t_start AND t_end
 ), listing_days AS (SELECT (ts AT TIME ZONE 'Asia/Baku')::date d,count(*) n FROM listing_events GROUP BY 1),
 sellers AS (
  SELECT (created_at AT TIME ZONE 'Asia/Baku')::date d,count(*) n,
   count(*) FILTER(WHERE status='active' AND verification_status='verified') verified
  FROM public.seller_profiles WHERE created_at BETWEEN t_start AND t_end GROUP BY 1
 ), promo AS (
  SELECT (paid_at AT TIME ZONE 'Asia/Baku')::date d,count(*) n,sum(amount_minor::numeric) minor
  FROM austa_private.promotion_payment_intents WHERE status='paid' AND currency='AZN' AND paid_at BETWEEN t_start AND t_end GROUP BY 1
 ), sandbox AS (
  SELECT (created_at AT TIME ZONE 'Asia/Baku')::date d,count(*) n
  FROM austa_private.kapital_test_checkouts WHERE created_at BETWEEN t_start AND t_end GROUP BY 1
 ), daily AS (
  SELECT (d_start+i)::date AS day,coalesce(a.n,0) accounts,coalesce(o.n,0) orders,
   coalesce(o.completed,0) completed_orders,coalesce(o.cancelled,0) cancelled_orders,
   coalesce(l.n,0) listings,coalesce(s.n,0) sellers,coalesce(s.verified,0) verified_sellers,
   coalesce(p.n,0) paid_promotions,coalesce(p.minor,0) promotion_minor,coalesce(b.n,0) sandbox_checkouts
  FROM generate_series(0,p_days-1) i
  LEFT JOIN accounts a ON a.d=d_start+i LEFT JOIN orders o ON o.d=d_start+i
  LEFT JOIN listing_days l ON l.d=d_start+i LEFT JOIN sellers s ON s.d=d_start+i
  LEFT JOIN promo p ON p.d=d_start+i LEFT JOIN sandbox b ON b.d=d_start+i
 )
 SELECT jsonb_agg(to_jsonb(d) ORDER BY d.day),jsonb_build_object(
  'accounts',sum(d.accounts),'orders',sum(d.orders),'completed_orders',sum(d.completed_orders),'cancelled_orders',sum(d.cancelled_orders),
  'listings',sum(d.listings),'sellers',sum(d.sellers),'verified_sellers',sum(d.verified_sellers),
  'paid_promotions',sum(d.paid_promotions),'promotion_minor',sum(d.promotion_minor),'sandbox_checkouts',sum(d.sandbox_checkouts))
 INTO days,totals FROM daily d;
 SELECT coalesce(jsonb_object_agg(k,n),'{}'::jsonb) INTO businesses FROM (
  SELECT business_type k,count(*) n FROM public.seller_profiles WHERE created_at BETWEEN t_start AND t_end GROUP BY business_type
 ) x;
 SELECT jsonb_build_object(
  'vehicle',(SELECT count(*) FROM public.vehicle_listings WHERE first_published_at BETWEEN t_start AND t_end),
  'marketplace',(SELECT count(*) FROM public.marketplace_listings WHERE first_published_at BETWEEN t_start AND t_end),
  'service_provider',(SELECT count(*) FROM public.service_provider_listings WHERE first_published_at BETWEEN t_start AND t_end),
  'auto_dealer',(SELECT count(*) FROM public.auto_dealer_listings WHERE first_published_at BETWEEN t_start AND t_end)
 ) INTO listings;
 RETURN jsonb_build_object('period_days',p_days,'timezone','Asia/Baku','as_of',t_end,'daily',days,'totals',totals,'business_types',businesses,'listing_sources',listings);
END $$;
REVOKE ALL ON FUNCTION public.austa_admin_business_analytics(integer) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.austa_admin_business_analytics(integer) TO authenticated;
COMMIT;
