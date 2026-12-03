-- Owner-scoped charging station and connector management.
-- Direct table writes remain revoked; these allowlisted RPCs preserve the
-- existing owner checks without exposing moderation or billing columns.
create or replace function public.update_charging_station(
  p_station_id uuid,
  p_station jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_company_id uuid;
  v_before jsonb;
  v_after jsonb;
begin
  if v_uid is null then
    raise exception 'Giriş tələb olunur.';
  end if;
  if p_station is null or jsonb_typeof(p_station) is distinct from 'object'
     or (p_station - array['station_name','city','district','address','latitude','longitude','max_power_kw','price_per_kwh','contact_phone','temporarily_closed']) <> '{}'::jsonb then
    raise exception 'Məntəqə məlumatları yoxlanılmadı.';
  end if;

  select s.company_id,
         jsonb_build_object(
           'station_name',s.station_name,'city',s.city,'district',s.district,
           'address',s.address,'latitude',s.latitude,'longitude',s.longitude,
           'max_power_kw',s.max_power_kw,'price_per_kwh',s.price_per_kwh,
           'contact_phone',s.contact_phone,
           'temporarily_closed',s.temporarily_closed
         )
    into v_company_id,v_before
    from public.charging_stations s
    join public.charging_companies c on c.id=s.company_id
   where s.id=p_station_id and c.owner_id=v_uid and c.is_active
   for update of s;
  if not found then
    raise exception 'Məntəqə sahiblik icazəsi yoxlanmadı.';
  end if;

  update public.charging_stations s
     set station_name=case when p_station ? 'station_name' then btrim(p_station->>'station_name') else s.station_name end,
         city=case when p_station ? 'city' then btrim(p_station->>'city') else s.city end,
         district=case when p_station ? 'district' then coalesce(btrim(p_station->>'district'),'') else s.district end,
         address=case when p_station ? 'address' then btrim(p_station->>'address') else s.address end,
         latitude=case when p_station ? 'latitude' then (p_station->>'latitude')::numeric else s.latitude end,
         longitude=case when p_station ? 'longitude' then (p_station->>'longitude')::numeric else s.longitude end,
         max_power_kw=case when p_station ? 'max_power_kw' then (p_station->>'max_power_kw')::numeric else s.max_power_kw end,
         price_per_kwh=case when p_station ? 'price_per_kwh' then nullif(p_station->>'price_per_kwh','')::numeric else s.price_per_kwh end,
         contact_phone=case when p_station ? 'contact_phone' then btrim(p_station->>'contact_phone') else s.contact_phone end,
         temporarily_closed=case when p_station ? 'temporarily_closed' then (p_station->>'temporarily_closed')::boolean else s.temporarily_closed end,
         updated_at=now()
   where s.id=p_station_id
   returning jsonb_build_object(
     'station_name',s.station_name,'city',s.city,'district',s.district,
     'address',s.address,'latitude',s.latitude,'longitude',s.longitude,
     'max_power_kw',s.max_power_kw,'price_per_kwh',s.price_per_kwh,
     'contact_phone',s.contact_phone,
     'temporarily_closed',s.temporarily_closed
   ) into v_after;

  insert into public.charging_audit_log(actor_id,company_id,entity_type,entity_id,action,before_data,after_data)
  values(v_uid,v_company_id,'station',p_station_id,'owner_updated',v_before,v_after);
end;
$$;
revoke all on function public.update_charging_station(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.update_charging_station(uuid,jsonb) to authenticated;

create or replace function public.save_charging_connector(
  p_station_id uuid,
  p_device_id uuid,
  p_connector_id uuid,
  p_device_name text,
  p_device_power_kw numeric,
  p_connector_type text,
  p_connector_power_kw numeric,
  p_reservation_enabled boolean,
  p_is_active boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_company_id uuid;
  v_device_id uuid;
  v_connector_id uuid;
  v_before jsonb := '{}'::jsonb;
  v_after jsonb;
begin
  if v_uid is null then
    raise exception 'Giriş tələb olunur.';
  end if;
  if length(btrim(coalesce(p_device_name,''))) not between 1 and 120
     or p_device_power_kw is null or p_device_power_kw <= 0 or p_device_power_kw > 2000
     or p_connector_power_kw is null or p_connector_power_kw <= 0 or p_connector_power_kw > p_device_power_kw
     or p_connector_type is null or p_connector_type not in ('CCS2','Type 2','CHAdeMO','GB/T','Type 1','Tesla','Other') then
    raise exception 'Cihaz və konnektor göstəricilərini yoxlayın.';
  end if;

  select c.id into v_company_id
    from public.charging_stations s
    join public.charging_companies c on c.id=s.company_id
   where s.id=p_station_id and c.owner_id=v_uid and c.is_active and c.status in ('pending_verification','verified')
   for update of s;
  if not found then
    raise exception 'Məntəqə sahiblik icazəsi yoxlanmadı.';
  end if;

  if p_device_id is null then
    insert into public.charging_devices(station_id,device_name,max_power_kw)
    values(p_station_id,btrim(p_device_name),p_device_power_kw)
    returning id into v_device_id;
  else
    select d.id into v_device_id
      from public.charging_devices d
     where d.id=p_device_id and d.station_id=p_station_id
     for update;
    if not found then
      raise exception 'Cihaz məntəqəyə aid deyil.';
    end if;
    if exists(select 1 from public.charging_connectors c where c.device_id=v_device_id and c.id is distinct from p_connector_id and c.rated_power_kw>p_device_power_kw) then
      raise exception 'Cihaz gücü mövcud konnektor gücündən aşağı ola bilməz.';
    end if;
    update public.charging_devices set device_name=btrim(p_device_name),max_power_kw=p_device_power_kw,updated_at=now() where id=v_device_id;
  end if;

  if p_connector_id is null then
    insert into public.charging_connectors(device_id,connector_type,rated_power_kw,reservation_enabled,is_active)
    values(v_device_id,p_connector_type,p_connector_power_kw,coalesce(p_reservation_enabled,false),coalesce(p_is_active,true))
    returning id into v_connector_id;
  else
    select jsonb_build_object('connector_type',c.connector_type,'rated_power_kw',c.rated_power_kw,'reservation_enabled',c.reservation_enabled,'is_active',c.is_active)
      into v_before from public.charging_connectors c where c.id=p_connector_id and c.device_id=v_device_id for update;
    if not found then
      raise exception 'Konnektor seçilmiş cihaza aid deyil.';
    end if;
    if not coalesce(p_is_active,true) and exists(select 1 from public.charging_reservations r where r.connector_id=p_connector_id and r.status in ('pending','confirmed') and r.ends_at>now()) then
      raise exception 'Gələcək rezervasiyası olan konnektoru deaktiv etmək olmaz.';
    end if;
    update public.charging_connectors
       set connector_type=p_connector_type,rated_power_kw=p_connector_power_kw,
           reservation_enabled=coalesce(p_reservation_enabled,false),is_active=coalesce(p_is_active,true),updated_at=now()
     where id=p_connector_id returning id into v_connector_id;
  end if;

  update public.charging_stations s
     set supports_reservation=exists(
       select 1 from public.charging_devices d
       join public.charging_connectors c on c.device_id=d.id
       where d.station_id=p_station_id and d.is_active and c.is_active and c.reservation_enabled
     ),updated_at=now()
   where s.id=p_station_id;

  select jsonb_build_object('device_id',d.id,'device_name',d.device_name,'device_power_kw',d.max_power_kw,'connector_type',c.connector_type,'connector_power_kw',c.rated_power_kw,'reservation_enabled',c.reservation_enabled,'is_active',c.is_active)
    into v_after from public.charging_connectors c join public.charging_devices d on d.id=c.device_id where c.id=v_connector_id;
  insert into public.charging_audit_log(actor_id,company_id,entity_type,entity_id,action,before_data,after_data)
  values(v_uid,v_company_id,'connector',v_connector_id,case when p_connector_id is null then 'owner_created' else 'owner_updated' end,v_before,v_after);
  return v_connector_id;
end;
$$;
revoke all on function public.save_charging_connector(uuid,uuid,uuid,text,numeric,text,numeric,boolean,boolean) from public,anon,authenticated;
grant execute on function public.save_charging_connector(uuid,uuid,uuid,text,numeric,text,numeric,boolean,boolean) to authenticated;
