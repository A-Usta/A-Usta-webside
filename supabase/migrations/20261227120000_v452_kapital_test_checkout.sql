-- Sandbox receipts are deliberately separate from live entitlements, balances and subscriptions.
BEGIN;
CREATE TABLE austa_private.kapital_test_checkouts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 kind text NOT NULL CHECK(kind IN ('promotion','wallet','charging')),
 subject_id uuid NOT NULL,
 amount_minor integer NOT NULL CHECK(amount_minor BETWEEN 1 AND 100000000),
 state text NOT NULL DEFAULT 'creating' CHECK(state IN ('creating','pending','paid','failed')),
 bank_id text UNIQUE CHECK(bank_id ~ '^[1-9][0-9]{0,14}$'),
 checkout_url text,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 verified_at timestamptz,
 UNIQUE(owner_id,kind,subject_id),
 CHECK((state='creating')=(bank_id IS NULL)),
 CHECK((bank_id IS NULL)=(checkout_url IS NULL))
);
ALTER TABLE austa_private.kapital_test_checkouts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON austa_private.kapital_test_checkouts FROM PUBLIC,anon,authenticated,service_role;

-- Functions are restricted service-role entry points, not user RPCs.
-- Only the backend may choose actor from the verified Supabase JWT.
CREATE FUNCTION public.austa_kapital_test_claim(p_actor uuid,p_kind text,p_subject uuid,p_wallet_minor integer,p_expected_minor integer)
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
 ELSIF p_kind='wallet' THEN
  IF p_wallet_minor BETWEEN 100 AND 100000000 AND EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=p_actor AND p.is_active AND p.role IN ('mechanic','tow','cargo','shop')) THEN a:=p_wallet_minor; END IF;
 ELSIF p_kind='charging' THEN
  SELECT p.monthly_price_minor INTO a FROM public.charging_subscription_requests req
  JOIN public.charging_companies c ON c.id=req.company_id
  JOIN public.charging_subscription_plans p ON p.plan_code=req.requested_plan_code
  WHERE req.id=p_subject AND req.requested_by=p_actor AND c.owner_id=p_actor AND c.status='verified' AND c.is_active AND req.status='pending' AND p.is_active;
 END IF;
 IF a IS NULL OR a<1 THEN RAISE EXCEPTION 'Payment subject not available' USING ERRCODE='42501'; END IF;
 IF a IS DISTINCT FROM p_expected_minor THEN RAISE EXCEPTION 'Amount changed' USING ERRCODE='22023'; END IF;
 INSERT INTO austa_private.kapital_test_checkouts(owner_id,kind,subject_id,amount_minor)
 VALUES(p_actor,p_kind,p_subject,a) ON CONFLICT(owner_id,kind,subject_id) DO NOTHING RETURNING id INTO fresh;
 SELECT * INTO r FROM austa_private.kapital_test_checkouts WHERE owner_id=p_actor AND kind=p_kind AND subject_id=p_subject;
 IF r.amount_minor<>a THEN RAISE EXCEPTION 'Amount changed' USING ERRCODE='22023'; END IF;
 RETURN jsonb_build_object('id',r.id,'amount_minor',r.amount_minor,'state',r.state,'checkout_url',CASE WHEN r.state='pending' THEN r.checkout_url END,'fresh',fresh IS NOT NULL);
END;
$$;

CREATE FUNCTION public.austa_kapital_test_attach(p_id uuid,p_actor uuid,p_bank_id text,p_url text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE austa_private.kapital_test_checkouts SET bank_id=p_bank_id,checkout_url=p_url,state='pending'
 WHERE id=p_id AND owner_id=p_actor AND state='creating' AND p_bank_id ~ '^[1-9][0-9]{0,14}$' AND p_url LIKE 'https://txpgtst.kapitalbank.az/flex?%';
 RETURN FOUND;
END;
$$;

CREATE FUNCTION public.austa_kapital_test_read(p_id uuid,p_actor uuid,p_bank_id text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('id',id,'amount_minor',amount_minor,'state',state,'bank_id',bank_id)
 FROM austa_private.kapital_test_checkouts WHERE id=p_id AND
 ((p_actor IS NOT NULL AND owner_id=p_actor) OR (p_actor IS NULL AND p_bank_id IS NOT NULL AND bank_id=p_bank_id));
$$;
CREATE FUNCTION public.austa_kapital_test_confirm(p_id uuid,p_bank_id text,p_amount_minor integer,p_state text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s text;
BEGIN
 IF p_state IS NULL OR p_state NOT IN ('pending','paid','failed') THEN RAISE EXCEPTION 'Invalid bank status'; END IF;
 UPDATE austa_private.kapital_test_checkouts SET state=CASE WHEN state='paid' THEN 'paid' ELSE p_state END,verified_at=clock_timestamp()
 WHERE id=p_id AND bank_id=p_bank_id AND amount_minor=p_amount_minor AND state<>'creating' RETURNING state INTO s;
 IF NOT FOUND THEN RAISE EXCEPTION 'Order mismatch' USING ERRCODE='22023'; END IF;
 RETURN s;
END;
$$;
REVOKE ALL ON FUNCTION public.austa_kapital_test_claim(uuid,text,uuid,integer,integer),public.austa_kapital_test_attach(uuid,uuid,text,text),public.austa_kapital_test_read(uuid,uuid,text),public.austa_kapital_test_confirm(uuid,text,integer,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.austa_kapital_test_claim(uuid,text,uuid,integer,integer),public.austa_kapital_test_attach(uuid,uuid,text,text),public.austa_kapital_test_read(uuid,uuid,text),public.austa_kapital_test_confirm(uuid,text,integer,text) TO service_role;
COMMIT;
