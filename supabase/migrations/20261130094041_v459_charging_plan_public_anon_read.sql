-- V4.5.9: anon tariff reads must not evaluate private profile authorization.
-- Keep authenticated administrator access to inactive plans without involving anon.
DROP POLICY IF EXISTS charging_plans_public_read ON public.charging_subscription_plans;
CREATE POLICY charging_plans_public_active_anon_read
  ON public.charging_subscription_plans
  FOR SELECT TO anon
  USING (is_active);
CREATE POLICY charging_plans_authenticated_read
  ON public.charging_subscription_plans
  FOR SELECT TO authenticated
  USING (
    is_active
    OR EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.id = (SELECT auth.uid())
        AND p.role = 'admin'
        AND p.is_active
    )
  );
