BEGIN;
-- V4.40: limited availability access; existing owner RLS remains in force.
-- No role changes, no grants to anon or raw provider data.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_class WHERE oid='public.provider_services'::regclass AND relrowsecurity) THEN RAISE EXCEPTION 'Provider services RLS required'; END IF;
END $$;
GRANT SELECT(provider_id,service_type,is_active,service_radius_km) ON public.provider_services TO authenticated;
GRANT INSERT(provider_id,service_type,is_active) ON public.provider_services TO authenticated;
GRANT UPDATE(provider_id,service_type,is_active) ON public.provider_services TO authenticated;
DO $policy$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='provider_services' AND policyname='austa_v440_approved_service_insert') THEN
  CREATE POLICY austa_v440_approved_service_insert ON public.provider_services AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (provider_id=(select auth.uid()) AND public.can_manage_provider_service(provider_id,service_type) AND EXISTS (SELECT 1 FROM public.provider_profiles k WHERE k.user_id=provider_services.provider_id AND k.kyc_status='approved' AND k.requested_role=CASE provider_services.service_type WHEN 'mechanic_mobile' THEN 'mechanic' WHEN 'mechanic_shop' THEN 'shop' WHEN 'tow' THEN 'tow' WHEN 'cargo' THEN 'cargo' ELSE NULL END));
 END IF;
END $policy$;
DO $policy$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='provider_services' AND policyname='austa_v440_approved_service_update') THEN
  CREATE POLICY austa_v440_approved_service_update ON public.provider_services AS RESTRICTIVE FOR UPDATE TO authenticated USING (provider_id=(select auth.uid()) AND public.can_manage_provider_service(provider_id,service_type) AND EXISTS (SELECT 1 FROM public.provider_profiles k WHERE k.user_id=provider_services.provider_id AND k.kyc_status='approved' AND k.requested_role=CASE provider_services.service_type WHEN 'mechanic_mobile' THEN 'mechanic' WHEN 'mechanic_shop' THEN 'shop' WHEN 'tow' THEN 'tow' WHEN 'cargo' THEN 'cargo' ELSE NULL END)) WITH CHECK (provider_id=(select auth.uid()) AND public.can_manage_provider_service(provider_id,service_type) AND EXISTS (SELECT 1 FROM public.provider_profiles k WHERE k.user_id=provider_services.provider_id AND k.kyc_status='approved' AND k.requested_role=CASE provider_services.service_type WHEN 'mechanic_mobile' THEN 'mechanic' WHEN 'mechanic_shop' THEN 'shop' WHEN 'tow' THEN 'tow' WHEN 'cargo' THEN 'cargo' ELSE NULL END));
 END IF;
END $policy$;
DO $policy$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='provider_services' AND policyname='austa_v440_owner_service_read') THEN
  CREATE POLICY austa_v440_owner_service_read ON public.provider_services AS RESTRICTIVE FOR SELECT TO authenticated USING (provider_id=(select auth.uid()));
 END IF;
END $policy$;
COMMIT;
