-- TEST-only checkout subjects. No real fulfillment, settlement, tariff or public ad
-- publication is enabled. Apply only after the V4.52 sandbox receipt migration.
BEGIN;
ALTER TABLE austa_private.kapital_test_checkouts DROP CONSTRAINT kapital_test_checkouts_kind_check;
ALTER TABLE austa_private.kapital_test_checkouts ADD CONSTRAINT kapital_test_checkouts_kind_check
 CHECK(kind IN ('promotion','wallet','charging','service','ad','charging_session','card'));

CREATE TABLE austa_private.v453_payment_quotes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 kind text NOT NULL CHECK(kind IN ('ad','charging_session')),
 request_id uuid NOT NULL,
 description text NOT NULL CHECK(length(description) BETWEEN 3 AND 1000),
 placement text CHECK(placement IN ('top','left','right')),
 days integer CHECK(days BETWEEN 1 AND 90),
 reservation_id uuid UNIQUE REFERENCES public.charging_reservations(id) ON DELETE RESTRICT,
 amount_minor integer CHECK(amount_minor BETWEEN 1 AND 100000000),
 verified_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
 evidence_reference text CHECK(length(evidence_reference) BETWEEN 3 AND 160),
 verified_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(owner_id,request_id),
 CHECK((kind='ad' AND placement IS NOT NULL AND days IS NOT NULL AND reservation_id IS NULL)
 OR (kind='charging_session' AND placement IS NULL AND days IS NULL AND reservation_id IS NOT NULL AND amount_minor IS NOT NULL)),
 CHECK((amount_minor IS NULL AND verified_by IS NULL AND verified_at IS NULL AND evidence_reference IS NULL)
 OR (amount_minor IS NOT NULL AND verified_by IS NOT NULL AND verified_at IS NOT NULL AND evidence_reference IS NOT NULL))
);
ALTER TABLE austa_private.v453_payment_quotes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.v453_payment_quotes FROM PUBLIC,anon,authenticated,service_role;

-- Only a completed card order with a customer-accepted final amount may be tested.
-- No estimate, rent, unaccepted offer, cash order or already live-paid order.
CREATE FUNCTION austa_private.v453_payment_subjects(p_actor uuid)
RETURNS TABLE(kind text,subject_id uuid,description text,amount_minor integer,reference_subject_id uuid)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT 'service'::text,o.id,
  CASE o.service_category WHEN 'mechanic_service' THEN 'Usta çağır' WHEN 'tow_service' THEN 'Evakuator' ELSE 'Yükdaşıma' END,
  CASE WHEN o.final_price BETWEEN 0.01 AND 1000000 AND o.final_price*100=trunc(o.final_price*100)
    THEN (o.final_price*100)::integer END,o.id
 FROM public.service_orders o WHERE o.customer_id=p_actor
 AND o.service_category IN ('mechanic_service','tow_service','cargo_service')
 AND o.status='completed' AND o.payment_method='card'
 AND o.payment_status IN ('unconfigured','pending')
 AND o.price_status='final' AND o.price_responded_at IS NOT NULL AND o.final_price=o.proposed_price
 AND o.final_price BETWEEN 0.01 AND 1000000 AND o.final_price*100=trunc(o.final_price*100)
 UNION ALL
 SELECT q.kind,q.id,CASE WHEN q.kind='ad' THEN q.description||' · '||CASE q.placement WHEN 'top' THEN 'Üst' WHEN 'left' THEN 'Sol' ELSE 'Sağ' END||' · '||q.days::text||' gün' ELSE q.description END,q.amount_minor,coalesce(q.reservation_id,q.id) FROM austa_private.v453_payment_quotes q
 WHERE q.owner_id=p_actor AND q.amount_minor IS NOT NULL
 AND (q.kind='ad' OR EXISTS(SELECT 1 FROM public.charging_reservations r WHERE r.id=q.reservation_id AND r.customer_id=p_actor AND r.status='completed'));
$$;
REVOKE ALL ON FUNCTION austa_private.v453_payment_subjects(uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.austa_kapital_test_ad_request(p_actor uuid,p_request uuid,p_placement text,p_days integer,p_description text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE q austa_private.v453_payment_quotes%ROWTYPE;
BEGIN
 IF p_request IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND is_active IS TRUE) THEN RAISE EXCEPTION 'Invalid actor' USING ERRCODE='42501'; END IF;
 INSERT INTO austa_private.v453_payment_quotes(owner_id,kind,request_id,description,placement,days)
 VALUES(p_actor,'ad',p_request,btrim(p_description),p_placement,p_days)
 ON CONFLICT(owner_id,request_id) DO NOTHING;
 SELECT * INTO q FROM austa_private.v453_payment_quotes WHERE owner_id=p_actor AND request_id=p_request;
 IF q.kind<>'ad' OR q.description IS DISTINCT FROM btrim(p_description) OR q.placement IS DISTINCT FROM p_placement OR q.days IS DISTINCT FROM p_days THEN RAISE EXCEPTION 'Request conflict' USING ERRCODE='22023'; END IF;
 RETURN q.id;
END;
$$;

-- An active admin reviews an ad request or a completed charging reservation and
-- its external invoice before setting a single immutable TEST quote. A reservation
-- duration or kWh tariff alone is NOT proof of measured electricity consumption.
CREATE FUNCTION public.austa_kapital_test_quote(p_actor uuid,p_kind text,p_subject uuid,p_minor integer,p_reference text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result uuid; customer uuid;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND role='admin' AND is_active IS TRUE) THEN RAISE EXCEPTION 'Admin required' USING ERRCODE='42501'; END IF;
 IF p_minor IS NULL OR p_minor NOT BETWEEN 1 AND 100000000 OR length(btrim(coalesce(p_reference,''))) NOT BETWEEN 3 AND 160 OR p_subject IS NULL THEN RAISE EXCEPTION 'Invalid quote' USING ERRCODE='22023'; END IF;
 IF p_kind='ad' THEN
  UPDATE austa_private.v453_payment_quotes SET amount_minor=p_minor,verified_by=p_actor,verified_at=clock_timestamp(),evidence_reference=btrim(p_reference)
   WHERE id=p_subject AND kind='ad' AND amount_minor IS NULL RETURNING id INTO result;
 ELSIF p_kind='charging_session' THEN
  SELECT customer_id INTO customer FROM public.charging_reservations WHERE id=p_subject AND status='completed' FOR SHARE;
  IF customer IS NULL THEN RAISE EXCEPTION 'Completed reservation required' USING ERRCODE='42501'; END IF;
  INSERT INTO austa_private.v453_payment_quotes(owner_id,kind,request_id,description,reservation_id,amount_minor,verified_by,verified_at,evidence_reference)
   VALUES(customer,'charging_session',gen_random_uuid(),'Elektrik şarjı · yoxlanmış hesab',p_subject,p_minor,p_actor,clock_timestamp(),btrim(p_reference))
   ON CONFLICT(reservation_id) DO NOTHING RETURNING id INTO result;
 END IF;
 IF result IS NULL THEN RAISE EXCEPTION 'Quote already exists or subject unavailable' USING ERRCODE='22023'; END IF;
 RETURN result;
END;
$$;

CREATE FUNCTION public.austa_kapital_test_subjects(p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE is_admin boolean; payable jsonb; requests jsonb; queue jsonb;
BEGIN
 SELECT role='admin' INTO is_admin FROM public.profiles WHERE id=p_actor AND is_active IS TRUE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Invalid actor' USING ERRCODE='42501'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(s)||jsonb_build_object('receipt_id',c.id,'state',c.state)), '[]'::jsonb)
 INTO payable FROM (SELECT * FROM austa_private.v453_payment_subjects(p_actor) ORDER BY subject_id LIMIT 100) s
 LEFT JOIN austa_private.kapital_test_checkouts c ON c.owner_id=p_actor AND c.kind=s.kind AND c.subject_id=s.subject_id;
 SELECT coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) INTO requests FROM
 (SELECT id,description,placement,days,amount_minor FROM austa_private.v453_payment_quotes WHERE owner_id=p_actor AND kind='ad' ORDER BY created_at DESC LIMIT 100) q;
 IF is_admin THEN
  SELECT coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) INTO queue FROM
  (SELECT id,description,placement,days FROM austa_private.v453_payment_quotes WHERE kind='ad' AND amount_minor IS NULL ORDER BY created_at LIMIT 100) q;
 END IF;
 RETURN jsonb_build_object('payable',payable,'ad_requests',requests,'admin',coalesce(is_admin,false),'ad_queue',coalesce(queue,'[]'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.austa_kapital_test_claim(p_actor uuid,p_kind text,p_subject uuid,p_wallet_minor integer,p_expected_minor integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a integer; r austa_private.kapital_test_checkouts%ROWTYPE; fresh uuid;
BEGIN
 IF p_actor IS NULL OR p_subject IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND is_active IS TRUE) THEN
  RAISE EXCEPTION 'Invalid actor' USING ERRCODE='42501';
 END IF;
 IF p_kind='promotion' THEN
  SELECT i.amount_minor INTO a FROM austa_private.promotion_payment_intents i
  WHERE i.id=p_subject AND i.owner_id=p_actor AND i.status='pending'
  AND EXISTS(SELECT 1 FROM austa_private.v36_listing_exists(i.listing_source,i.listing_id,true) l WHERE l.owner_id=p_actor);
 ELSIF p_kind IN ('service','ad','charging_session') THEN
  SELECT amount_minor INTO a FROM austa_private.v453_payment_subjects(p_actor) WHERE kind=p_kind AND subject_id=p_subject;
 ELSIF p_kind='wallet' THEN
  IF p_wallet_minor BETWEEN 100 AND 100000000 THEN a:=p_wallet_minor; END IF;
 ELSIF p_kind='card' THEN
  a:=100;
 ELSIF p_kind='charging' THEN
  SELECT p.monthly_price_minor INTO a FROM public.charging_subscription_requests req
  JOIN public.charging_companies c ON c.id=req.company_id
  JOIN public.charging_subscription_plans p ON p.plan_code=req.requested_plan_code
  WHERE req.id=p_subject AND req.requested_by=p_actor AND c.owner_id=p_actor AND c.status='verified' AND c.is_active AND req.status='pending' AND p.is_active;
 END IF;
 IF a IS NULL OR a<1 THEN RAISE EXCEPTION 'Payment subject not available' USING ERRCODE='42501'; END IF;
 IF a IS DISTINCT FROM p_expected_minor THEN RAISE EXCEPTION 'Amount changed' USING ERRCODE='22023'; END IF;
 IF p_kind IN ('wallet','card') THEN
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text||':'||p_kind,0));
  IF EXISTS(SELECT 1 FROM austa_private.kapital_test_checkouts WHERE owner_id=p_actor AND kind=p_kind AND state IN ('creating','pending') AND subject_id<>p_subject) THEN
   RAISE EXCEPTION 'Previous TEST order unresolved' USING ERRCODE='22023';
  END IF;
 END IF;
 INSERT INTO austa_private.kapital_test_checkouts(owner_id,kind,subject_id,amount_minor)
 VALUES(p_actor,p_kind,p_subject,a) ON CONFLICT(owner_id,kind,subject_id) DO NOTHING RETURNING id INTO fresh;
 SELECT * INTO r FROM austa_private.kapital_test_checkouts WHERE owner_id=p_actor AND kind=p_kind AND subject_id=p_subject;
 IF r.amount_minor<>a THEN RAISE EXCEPTION 'Amount changed' USING ERRCODE='22023'; END IF;
 RETURN jsonb_build_object('id',r.id,'amount_minor',r.amount_minor,'state',r.state,'checkout_url',CASE WHEN r.state='pending' THEN r.checkout_url END,'fresh',fresh IS NOT NULL);
END;
$$;


REVOKE ALL ON FUNCTION public.austa_kapital_test_ad_request(uuid,uuid,text,integer,text),public.austa_kapital_test_quote(uuid,text,uuid,integer,text),public.austa_kapital_test_subjects(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.austa_kapital_test_ad_request(uuid,uuid,text,integer,text),public.austa_kapital_test_quote(uuid,text,uuid,integer,text),public.austa_kapital_test_subjects(uuid) TO service_role;
-- Only bank-verified sandbox tokens; never PAN, CVV or a live wallet entry.
CREATE TABLE austa_private.kapital_test_cards (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 checkout_id uuid NOT NULL UNIQUE REFERENCES austa_private.kapital_test_checkouts(id) ON DELETE RESTRICT,
 stored_id text NOT NULL UNIQUE CHECK(stored_id ~ '^[1-9][0-9]{0,14}$'),
 brand text NOT NULL CHECK(brand IN ('Visa','Mastercard','Maestro','Card')),
 last4 text NOT NULL CHECK(last4 ~ '^[0-9]{4}$'),
 exp_month integer NOT NULL CHECK(exp_month BETWEEN 1 AND 12),
 exp_year integer NOT NULL CHECK(exp_year BETWEEN 2000 AND 2099),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE austa_private.kapital_test_cards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.kapital_test_cards FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.austa_kapital_test_read(p_id uuid,p_actor uuid,p_bank_id text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('id',id,'amount_minor',amount_minor,'state',state,'bank_id',bank_id,'kind',kind)
 FROM austa_private.kapital_test_checkouts WHERE id=p_id AND
 ((p_actor IS NOT NULL AND owner_id=p_actor) OR (p_actor IS NULL AND p_bank_id IS NOT NULL AND bank_id=p_bank_id));
$$;
CREATE FUNCTION public.austa_kapital_test_save_card(p_id uuid,p_bank_id text,p_stored_id text,p_brand text,p_last4 text,p_month integer,p_year integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor uuid;
BEGIN
 SELECT owner_id INTO actor FROM austa_private.kapital_test_checkouts
 WHERE id=p_id AND bank_id=p_bank_id AND kind='card' AND state='paid' AND amount_minor=100;
 IF actor IS NULL THEN RETURN false; END IF;
 INSERT INTO austa_private.kapital_test_cards(owner_id,checkout_id,stored_id,brand,last4,exp_month,exp_year)
 VALUES(actor,p_id,p_stored_id,p_brand,p_last4,p_month,p_year) ON CONFLICT DO NOTHING;
 RETURN EXISTS(SELECT 1 FROM austa_private.kapital_test_cards WHERE owner_id=actor AND stored_id=p_stored_id AND last4=p_last4);
END;
$$;
CREATE FUNCTION public.austa_kapital_test_account(p_actor uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE balance bigint; history jsonb; cards jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND is_active IS TRUE) THEN RAISE EXCEPTION 'Invalid actor' USING ERRCODE='42501'; END IF;
 SELECT coalesce(sum(amount_minor),0) INTO balance FROM austa_private.kapital_test_checkouts WHERE owner_id=p_actor AND kind='wallet' AND state='paid';
 SELECT coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) INTO history FROM
 (SELECT id,subject_id,kind,state,amount_minor,created_at FROM austa_private.kapital_test_checkouts WHERE owner_id=p_actor AND kind IN ('wallet','card') ORDER BY created_at DESC,id DESC LIMIT 50) r;
 SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]'::jsonb) INTO cards FROM
 (SELECT id,brand,last4,exp_month,exp_year FROM austa_private.kapital_test_cards WHERE owner_id=p_actor ORDER BY created_at DESC,id DESC LIMIT 50) c;
 RETURN jsonb_build_object('balance_minor',balance,'receipts',history,'cards',cards,'test',true);
END;
$$;
REVOKE ALL ON FUNCTION public.austa_kapital_test_save_card(uuid,text,text,text,text,integer,integer),public.austa_kapital_test_account(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.austa_kapital_test_save_card(uuid,text,text,text,text,integer,integer),public.austa_kapital_test_account(uuid) TO service_role;
COMMIT;
