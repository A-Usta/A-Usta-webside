-- V4.74 account/payment advisory review. Read-only; never settles, refunds or blocks.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';

CREATE INDEX v474_promo_recent_idx ON austa_private.promotion_payment_intents(created_at DESC,owner_id);
CREATE INDEX v474_topup_recent_idx ON austa_private.payment_topup_intents(created_at DESC,owner_id);
CREATE INDEX v474_checkout_recent_idx ON austa_private.kapital_test_checkouts(created_at DESC,owner_id);
CREATE INDEX v474_card_order_recent_idx ON public.service_orders(updated_at DESC,customer_id)
 WHERE payment_method='card' AND payment_status IN ('pending','paid','failed','cancelled','refunded');

CREATE FUNCTION public.austa_admin_fraud_overview(p_limit integer DEFAULT 25)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE account_rows jsonb; payment_rows jsonb; test_rows jsonb; listing_rows jsonb;
BEGIN
 PERFORM austa_private.require_listing_review_admin(auth.uid());
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'Invalid limit'; END IF;
 -- Session creation count, not failed-login count. No IP, device, email,
 -- identity payload, token, or phone number is read from Auth.
 WITH sessions AS (
   SELECT s.user_id,count(*) AS sessions_24h FROM auth.sessions s
   WHERE s.created_at>=now()-interval '24 hours' GROUP BY s.user_id
 ), candidates AS (
   SELECT p.id AS account_id,coalesce(s.sessions_24h,0) AS sessions_24h,
     coalesce(b.accepted_count,0) AS reports_current_window,
     (p.is_active IS NOT TRUE AND coalesce(s.sessions_24h,0)>0) AS inactive_recent_session
   FROM public.profiles p LEFT JOIN sessions s ON s.user_id=p.id
   LEFT JOIN austa_private.v474_report_budget b ON b.reporter_id=p.id AND b.window_start>now()-interval '1 hour'
   WHERE coalesce(s.sessions_24h,0)>=8 OR coalesce(b.accepted_count,0)>=15
      OR (p.is_active IS NOT TRUE AND coalesce(s.sessions_24h,0)>0)
 ), limited AS (
   SELECT * FROM candidates ORDER BY inactive_recent_session DESC,sessions_24h DESC,reports_current_window DESC,account_id LIMIT p_limit
 )
 SELECT coalesce(jsonb_agg(to_jsonb(l) ORDER BY l.inactive_recent_session DESC,l.sessions_24h DESC,l.reports_current_window DESC,l.account_id),'[]'::jsonb) INTO account_rows FROM limited l;

 -- Only application-owned payment metadata; compare reference equality
 -- across intent types without returning the bank reference itself.
 WITH activity AS (
   SELECT p.owner_id AS account_id,p.status,p.created_at,
    (nullif(btrim(p.provider_payment_id),'') IS NOT NULL AND nullif(btrim(p.provider),'') IS NOT NULL AND EXISTS(
     SELECT 1 FROM austa_private.payment_topup_intents t WHERE t.provider=p.provider AND t.provider_payment_id=p.provider_payment_id
    )) AS reference_collision
   FROM austa_private.promotion_payment_intents p WHERE p.created_at>=now()-interval '24 hours'
   UNION ALL
   SELECT t.owner_id,t.status,t.created_at,
    (nullif(btrim(t.provider_payment_id),'') IS NOT NULL AND nullif(btrim(t.provider),'') IS NOT NULL AND EXISTS(
     SELECT 1 FROM austa_private.promotion_payment_intents p WHERE p.provider=t.provider AND p.provider_payment_id=t.provider_payment_id
    ))
   FROM austa_private.payment_topup_intents t WHERE t.created_at>=now()-interval '24 hours'
   UNION ALL
   SELECT o.customer_id,o.payment_status,o.updated_at,false FROM public.service_orders o
   WHERE o.payment_method='card' AND o.payment_status IN ('pending','paid','failed','cancelled','refunded')
     AND o.updated_at>=now()-interval '24 hours'
 ), groups AS (
   SELECT a.account_id,count(*) AS records_24h,count(*) FILTER(WHERE a.status='failed') AS failed_24h,
    count(*) FILTER(WHERE a.status IN ('pending','pending_provider')) AS pending_24h,
    count(*) FILTER(WHERE a.status='refunded') AS refunded_24h,
    bool_or(a.reference_collision) AS reference_collision
   FROM activity a WHERE a.account_id IS NOT NULL GROUP BY a.account_id
 ), limited AS (
   SELECT * FROM groups WHERE records_24h>=12 OR failed_24h>=3 OR refunded_24h>=3 OR reference_collision
   ORDER BY reference_collision DESC,failed_24h DESC,records_24h DESC,account_id LIMIT p_limit
 )
 SELECT coalesce(jsonb_agg(to_jsonb(l) ORDER BY l.reference_collision DESC,l.failed_24h DESC,l.records_24h DESC,l.account_id),'[]'::jsonb) INTO payment_rows FROM limited l;

 -- The bank sandbox is never mixed with real intent/order metadata.
 WITH grouped AS (
   SELECT t.owner_id AS account_id,count(*) AS records_24h,count(*) FILTER(WHERE t.state='failed') AS failed_24h,
    count(*) FILTER(WHERE t.state IN ('creating','pending')) AS pending_24h
   FROM austa_private.kapital_test_checkouts t WHERE t.created_at>=now()-interval '24 hours'
   GROUP BY t.owner_id
 ), limited AS (
   SELECT * FROM grouped WHERE records_24h>=12 OR failed_24h>=3
   ORDER BY failed_24h DESC,records_24h DESC,account_id LIMIT p_limit
 )
 SELECT coalesce(jsonb_agg(to_jsonb(l) ORDER BY l.failed_24h DESC,l.records_24h DESC,l.account_id),'[]'::jsonb) INTO test_rows FROM limited l;

 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.suspected_report_count DESC,q.report_count DESC,q.last_report_at DESC,q.listing_source,q.listing_id),'[]'::jsonb)
 INTO listing_rows FROM public.austa_admin_fraud_queue(p_limit) q;
 RETURN jsonb_build_object('accounts',account_rows,'payments',payment_rows,'test_payments',test_rows,'listings',listing_rows);
END $$;
REVOKE ALL ON FUNCTION public.austa_admin_fraud_overview(integer) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.austa_admin_fraud_overview(integer) TO authenticated;
COMMIT;
