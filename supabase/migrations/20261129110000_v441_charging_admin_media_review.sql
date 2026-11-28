create or replace function public.admin_review_charging_station_media(
  p_media_id uuid,
  p_decision text,
  p_reason text default ''
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
  v_media public.charging_station_media%rowtype;
  v_company uuid;
  v_status text;
begin
  if v_admin is null or not exists (
    select 1 from public.profiles p
    where p.id=v_admin and p.role='admin' and p.is_active
  ) then raise exception 'Admin icazəsi yoxdur.'; end if;
  if p_decision not in ('approve','reject') then raise exception 'Qərar düzgün deyil.'; end if;
  select m.* into v_media from public.charging_station_media m where m.id=p_media_id for update;
  if not found then raise exception 'Məntəqə şəkli tapılmadı.'; end if;
  select s.company_id into v_company from public.charging_stations s where s.id=v_media.station_id;
  v_status := case when p_decision='approve' then 'approved' else 'rejected' end;
  update public.charging_station_media
  set review_status=v_status,reviewed_at=now(),reviewed_by=v_admin
  where id=p_media_id;
  insert into public.charging_audit_log(actor_id,company_id,entity_type,entity_id,action,before_data,after_data)
  values(v_admin,v_company,'station_media',p_media_id,'media_'||p_decision,
    jsonb_build_object('review_status',v_media.review_status),
    jsonb_build_object('review_status',v_status,'reason',left(coalesce(p_reason,''),1000)));
  return jsonb_build_object('media_id',p_media_id,'review_status',v_status);
end;
$$;
revoke all on function public.admin_review_charging_station_media(uuid,text,text) from public,anon;
grant execute on function public.admin_review_charging_station_media(uuid,text,text) to authenticated;
