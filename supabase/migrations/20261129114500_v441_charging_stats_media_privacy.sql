-- Company-only charging statistics and private, review-gated station media.
-- Public image URLs are issued only for approved media attached to a currently
-- public station. Pending uploads stay private until moderation.

create index if not exists charging_reservations_station_status_created_idx
  on public.charging_reservations(station_id,status,created_at desc);

create or replace function public.get_charging_company_stats(p_company_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null or not exists (
    select 1 from public.charging_companies c
    where c.id=p_company_id and (
      c.owner_id=v_uid or exists(
        select 1 from public.profiles p
        where p.id=v_uid and p.role='admin' and p.is_active
      )
    )
  ) then
    raise exception 'Şirkət statistikası üçün icazə yoxdur.';
  end if;

  select jsonb_build_object(
    'stations_total',(select count(*) from public.charging_stations s where s.company_id=p_company_id),
    'stations_approved',(select count(*) from public.charging_stations s where s.company_id=p_company_id and s.moderation_status='approved'),
    'reservations_total',(select count(*) from public.charging_reservations r join public.charging_stations s on s.id=r.station_id where s.company_id=p_company_id),
    'reservations_last_30_days',(select count(*) from public.charging_reservations r join public.charging_stations s on s.id=r.station_id where s.company_id=p_company_id and r.created_at>=now()-interval '30 days'),
    'customers_total',(select count(distinct r.customer_id) from public.charging_reservations r join public.charging_stations s on s.id=r.station_id where s.company_id=p_company_id),
    'pending',(select count(*) from public.charging_reservations r join public.charging_stations s on s.id=r.station_id where s.company_id=p_company_id and r.status='pending'),
    'confirmed',(select count(*) from public.charging_reservations r join public.charging_stations s on s.id=r.station_id where s.company_id=p_company_id and r.status='confirmed'),
    'completed',(select count(*) from public.charging_reservations r join public.charging_stations s on s.id=r.station_id where s.company_id=p_company_id and r.status='completed'),
    'cancelled',(select count(*) from public.charging_reservations r join public.charging_stations s on s.id=r.station_id where s.company_id=p_company_id and r.status in ('cancelled','expired'))
  ) into v_result;
  return v_result;
end;
$$;
revoke all on function public.get_charging_company_stats(uuid) from public,anon;
grant execute on function public.get_charging_company_stats(uuid) to authenticated;

create or replace function austa_private.can_read_charging_media(p_object_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists(
    select 1
    from public.charging_station_media m
    join public.charging_stations s on s.id=m.station_id
    join public.charging_companies c on c.id=s.company_id
    join public.charging_subscriptions sub on sub.company_id=c.id
    where m.object_path=p_object_path
      and m.review_status='approved'
      and s.moderation_status='approved'
      and c.status='verified' and c.is_active
      and sub.status in ('active','past_due') and sub.period_end>now()
      and (sub.station_limit is null or (select count(*) from public.charging_stations ranked where ranked.company_id=c.id and (ranked.approved_at,ranked.created_at,ranked.id)<=(s.approved_at,s.created_at,s.id) and ranked.moderation_status='approved')<=sub.station_limit)
  ) or exists(
    select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active
  );
$$;
revoke all on function austa_private.can_read_charging_media(text) from public;
grant usage on schema austa_private to anon,authenticated;
grant execute on function austa_private.can_read_charging_media(text) to anon,authenticated;

update storage.buckets set public=false where id='charging-public-media';
drop policy if exists charging_media_public_read on storage.objects;
drop policy if exists charging_media_approved_read on storage.objects;
create policy charging_media_approved_read on storage.objects for select to anon,authenticated
  using (bucket_id='charging-public-media' and (
    austa_private.can_read_charging_media(name)
    or (select auth.uid())::text=(storage.foldername(name))[1]
  ));

comment on function public.get_charging_company_stats(uuid) is 'Owner/admin-only aggregate station and reservation counts; contains no customer identifiers.';
comment on function austa_private.can_read_charging_media(text) is 'Allows signed URL reads only for approved media on currently public charging stations, or authorized owner/admin review.';
