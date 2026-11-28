-- Consolidate equivalent SELECT/UPDATE branches into one policy per action.
-- Policy conditions preserve the existing owner/admin and customer/operator scopes.

drop policy if exists charging_company_owner_edit on public.charging_companies;
drop policy if exists charging_company_admin_edit on public.charging_companies;
create policy charging_company_owner_or_admin_edit on public.charging_companies
for update to authenticated
using (
  (owner_id=(select auth.uid()) and status in ('draft','rejected'))
  or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active)
)
with check (
  (owner_id=(select auth.uid()) and status in ('draft','rejected'))
  or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active)
);

drop policy if exists charging_reservation_customer_read on public.charging_reservations;
drop policy if exists charging_reservation_operator_read on public.charging_reservations;
create policy charging_reservation_customer_or_operator_read on public.charging_reservations
for select to authenticated
using (
  customer_id=(select auth.uid())
  or exists(
    select 1 from public.charging_stations s
    join public.charging_companies c on c.id=s.company_id
    where s.id=station_id and c.owner_id=(select auth.uid())
  )
);
