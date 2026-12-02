create or replace function austa_private.validate_charging_trial_tier()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid;
  v_plan public.charging_subscription_plans%rowtype;
  v_count integer;
begin
  if new.source <> 'trial' then return new; end if;
  select c.id into v_company from public.charging_companies c where c.id=new.company_id for update;
  if v_company is null then raise exception 'Şirkət tapılmadı.'; end if;
  select * into v_plan from public.charging_subscription_plans p where p.plan_code=new.plan_code;
  if not found then raise exception 'Abunə tarifi tapılmadı.'; end if;
  select count(*) into v_count from public.charging_stations s where s.company_id=new.company_id and s.moderation_status in ('draft','pending','approved');
  if v_count < v_plan.min_stations or (v_plan.max_stations is not null and v_count > v_plan.max_stations) then
    raise exception 'Seçilmiş paket %–% məntəqə tələb edir; şirkət müraciətində uyğun sayda məntəqə qeyd edin.',v_plan.min_stations,coalesce(v_plan.max_stations::text,'limitsiz');
  end if;
  if new.station_limit is distinct from v_plan.max_stations or new.monthly_price_minor<>v_plan.monthly_price_minor or new.reservation_commission_bps<>v_plan.reservation_commission_bps then
    raise exception 'Sınaq abunəsinin serverdəki paket snapshot-u uyğun deyil.';
  end if;
  return new;
end;
$$;
revoke all on function austa_private.validate_charging_trial_tier() from public,anon,authenticated;
create trigger charging_trial_package_station_count
before insert on public.charging_subscriptions
for each row execute function austa_private.validate_charging_trial_tier();

create or replace function public.create_charging_station(p_company_id uuid,p_station jsonb,p_device_name text,p_connector_types text[]) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid:=auth.uid(); v_station uuid; v_device uuid; v_type text; v_power numeric; v_company public.charging_companies%rowtype;
begin
  if v_uid is null then raise exception 'Operator icazəsi yoxlanmadı.'; end if;
  select * into v_company from public.charging_companies c where c.id=p_company_id and c.owner_id=v_uid and c.status in ('pending_verification','verified') for update;
  if not found then raise exception 'Operator icazəsi yoxlanmadı.'; end if;
  if coalesce(array_length(p_connector_types,1),0)<1 or array_length(p_connector_types,1)>12 then raise exception 'Ən azı bir konnektor seçin.'; end if;
  v_power:=(p_station->>'max_power_kw')::numeric;
  insert into public.charging_stations(company_id,station_name,city,district,address,latitude,longitude,max_power_kw,price_per_kwh,contact_phone,supports_reservation,cancellation_policy)
  values(p_company_id,btrim(p_station->>'station_name'),btrim(p_station->>'city'),coalesce(p_station->>'district',''),btrim(p_station->>'address'),(p_station->>'latitude')::numeric,(p_station->>'longitude')::numeric,v_power,nullif(p_station->>'price_per_kwh','')::numeric,btrim(p_station->>'contact_phone'),coalesce((p_station->>'supports_reservation')::boolean,false),coalesce(p_station->>'cancellation_policy','')) returning id into v_station;
  insert into public.charging_devices(station_id,device_name,max_power_kw) values(v_station,coalesce(nullif(btrim(p_device_name),''),'Cihaz 1'),v_power) returning id into v_device;
  foreach v_type in array p_connector_types loop
    if v_type not in ('CCS2','Type 2','CHAdeMO','GB/T','Type 1','Tesla','Other') then raise exception 'Dəstəklənməyən konnektor növü.'; end if;
    insert into public.charging_connectors(device_id,connector_type,rated_power_kw,reservation_enabled) values(v_device,v_type,v_power,coalesce((p_station->>'supports_reservation')::boolean,false));
  end loop;
  return v_station;
end $$;
revoke all on function public.create_charging_station(uuid,jsonb,text,text[]) from public,anon;
grant execute on function public.create_charging_station(uuid,jsonb,text,text[]) to authenticated;
