create or replace function public.admin_get_charging_platform_settings()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_admin uuid:=auth.uid(); v_settings public.charging_platform_settings%rowtype;
begin
  if v_admin is null or not exists(select 1 from public.profiles p where p.id=v_admin and p.role='admin' and p.is_active) then
    raise exception 'Admin icazəsi yoxdur.';
  end if;
  select * into v_settings from public.charging_platform_settings where singleton;
  return jsonb_build_object('launched_at',v_settings.launched_at,'price_changes_locked_until',v_settings.price_changes_locked_until,'default_trial_days',v_settings.default_trial_days,'default_reservation_commission_bps',v_settings.default_reservation_commission_bps);
end;
$$;
revoke all on function public.admin_get_charging_platform_settings() from public,anon;
grant execute on function public.admin_get_charging_platform_settings() to authenticated;
