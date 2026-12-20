-- V4.36: order-scoped, consent-based live GPS. No public/provider discovery data.
-- Deploy only after TEST verification; no production/hosted application in this PR.
BEGIN;
CREATE TABLE austa_private.service_tracking_positions (
  assignment_id uuid NOT NULL REFERENCES public.service_order_assignments(id) ON DELETE CASCADE,
  actor_role text NOT NULL CHECK (actor_role IN ('customer','provider')),
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  accuracy double precision CHECK (accuracy BETWEEN 0 AND 10000),
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (assignment_id,actor_role)
);
ALTER TABLE austa_private.service_tracking_positions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE austa_private.service_tracking_positions FROM PUBLIC,anon,authenticated,service_role;

-- The exposed RPC is the sole client boundary. It derives the role and assignment
-- from the locked active order, never from client-provided identities.
CREATE FUNCTION public.austa_service_tracking(
  p_order_id uuid, p_action text DEFAULT 'read',
  p_latitude double precision DEFAULT NULL, p_longitude double precision DEFAULT NULL,
  p_accuracy double precision DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $fn$
DECLARE
  actor uuid := auth.uid();
  o public.service_orders%ROWTYPE;
  a public.service_order_assignments%ROWTYPE;
  role_name text;
  stamp timestamptz;
  positions jsonb;
BEGIN
  IF actor IS NULL OR p_order_id IS NULL THEN
    RAISE EXCEPTION 'Tracking unavailable' USING ERRCODE='42501';
  END IF;
  IF p_action IS NULL OR p_action NOT IN ('read','share','stop') OR
    (p_action='share' AND (p_latitude IS NULL OR p_longitude IS NULL OR
      NOT (p_latitude BETWEEN -90 AND 90 AND p_longitude BETWEEN -180 AND 180) OR
      (p_accuracy IS NOT NULL AND NOT (p_accuracy BETWEEN 0 AND 10000)))) OR
    (p_action<>'share' AND (p_latitude IS NOT NULL OR p_longitude IS NOT NULL OR p_accuracy IS NOT NULL)) THEN
    RAISE EXCEPTION 'Invalid tracking request' USING ERRCODE='22023';
  END IF;

  SELECT * INTO o FROM public.service_orders
   WHERE id=p_order_id AND status IN ('accepted','in_progress')
     AND service_category IN ('mechanic_service','tow_service','cargo_service')
     AND (customer_id=actor OR EXISTS (
       SELECT 1 FROM public.service_order_assignments s
       WHERE s.order_id=p_order_id AND s.provider_id=actor AND s.status IN ('accepted','in_progress')
     )) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Tracking unavailable' USING ERRCODE='42501'; END IF;
  BEGIN
    SELECT * INTO STRICT a FROM public.service_order_assignments
     WHERE order_id=o.id AND status IN ('accepted','in_progress') FOR SHARE NOWAIT;
  EXCEPTION WHEN no_data_found OR too_many_rows THEN
    RAISE EXCEPTION 'Tracking unavailable' USING ERRCODE='42501';
  END;
  IF a.status<>o.status OR a.provider_id=o.customer_id OR
     (actor<>o.customer_id AND actor<>a.provider_id) THEN
    RAISE EXCEPTION 'Tracking unavailable' USING ERRCODE='42501';
  END IF;
  role_name := CASE WHEN actor=o.customer_id THEN 'customer' ELSE 'provider' END;
  stamp := clock_timestamp();
  DELETE FROM austa_private.service_tracking_positions
    WHERE assignment_id=a.id AND updated_at <= stamp-interval '90 seconds';
  IF p_action='stop' THEN
    DELETE FROM austa_private.service_tracking_positions WHERE assignment_id=a.id AND actor_role=role_name;
  ELSIF p_action='share' THEN
    INSERT INTO austa_private.service_tracking_positions AS p
      (assignment_id,actor_role,latitude,longitude,accuracy,updated_at)
    VALUES (a.id,role_name,p_latitude,p_longitude,p_accuracy,stamp)
    ON CONFLICT (assignment_id,actor_role) DO UPDATE SET
      latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,accuracy=EXCLUDED.accuracy,updated_at=EXCLUDED.updated_at
      WHERE p.updated_at <= stamp-interval '5 seconds';
  END IF;
  SELECT coalesce(jsonb_object_agg(p.actor_role,jsonb_build_object(
    'latitude',p.latitude,'longitude',p.longitude,'accuracy',p.accuracy,'updated_at',p.updated_at,
    'fresh_for_ms',greatest(0,floor(extract(epoch FROM (p.updated_at+interval '90 seconds'-stamp))*1000)))), '{}'::jsonb)
  INTO positions FROM austa_private.service_tracking_positions p WHERE p.assignment_id=a.id;
  RETURN jsonb_build_object('role',role_name,'stage',o.provider_stage,'status',o.status,
    'pickup',CASE WHEN o.latitude BETWEEN -90 AND 90 AND o.longitude BETWEEN -180 AND 180
      THEN jsonb_build_object('latitude',o.latitude,'longitude',o.longitude) ELSE NULL END,
    'customer',positions->'customer','provider',positions->'provider');
END;
$fn$;
REVOKE ALL ON FUNCTION public.austa_service_tracking(uuid,text,double precision,double precision,double precision) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.austa_service_tracking(uuid,text,double precision,double precision,double precision) TO authenticated;

-- Remove last known points when the order or assignment ceases to be eligible.
CREATE FUNCTION austa_private.clear_service_tracking_order() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
  IF NEW.status NOT IN ('accepted','in_progress') OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.service_category IS DISTINCT FROM OLD.service_category THEN
    DELETE FROM austa_private.service_tracking_positions p
      USING public.service_order_assignments a WHERE p.assignment_id=a.id AND a.order_id=NEW.id;
  END IF;
  RETURN NEW;
END;
$fn$;
CREATE FUNCTION austa_private.clear_service_tracking_assignment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
  IF NEW.status NOT IN ('accepted','in_progress') OR NEW.provider_id IS DISTINCT FROM OLD.provider_id
     OR NEW.order_id IS DISTINCT FROM OLD.order_id THEN
    DELETE FROM austa_private.service_tracking_positions WHERE assignment_id=NEW.id;
  END IF;
  RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION austa_private.clear_service_tracking_order(),austa_private.clear_service_tracking_assignment()
  FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER v436_clear_order_tracking AFTER UPDATE OF status,customer_id,service_category ON public.service_orders
  FOR EACH ROW EXECUTE FUNCTION austa_private.clear_service_tracking_order();
CREATE TRIGGER v436_clear_assignment_tracking AFTER UPDATE OF status,provider_id,order_id ON public.service_order_assignments
  FOR EACH ROW EXECUTE FUNCTION austa_private.clear_service_tracking_assignment();
COMMIT;
