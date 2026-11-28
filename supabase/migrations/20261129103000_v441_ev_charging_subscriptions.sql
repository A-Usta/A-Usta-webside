-- V4.4.1: company-scoped EV charging subscriptions, directory, and reservations.
-- Additive TEST-first foundation. No card fields or payment-success path exist.

create table public.charging_subscription_plans (
  plan_code text primary key check (plan_code in ('START','BUSINESS','NETWORK')),
  display_name text not null,
  monthly_price_minor integer not null check (monthly_price_minor >= 0),
  min_stations integer not null check (min_stations > 0),
  max_stations integer check (max_stations is null or max_stations >= min_stations),
  trial_days integer not null default 30 check (trial_days between 0 and 90),
  reservation_commission_bps integer not null default 0 check (reservation_commission_bps between 0 and 10000),
  included_features jsonb not null default '[]'::jsonb check (jsonb_typeof(included_features) = 'array'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.charging_subscription_plans
  (plan_code, display_name, monthly_price_minor, min_stations, max_stations, trial_days, reservation_commission_bps, included_features)
values
  ('START','START',1990,1,3,30,0,'["operator_dashboard","public_directory","station_management","reservations","statistics","editing"]'),
  ('BUSINESS','BİZNES',4990,4,10,30,0,'["operator_dashboard","public_directory","station_management","reservations","statistics","editing"]'),
  ('NETWORK','ŞƏBƏKƏ',9990,11,null,30,0,'["operator_dashboard","public_directory","station_management","reservations","statistics","editing"]')
on conflict (plan_code) do nothing;

create table public.charging_platform_settings (
  singleton boolean primary key default true check (singleton),
  launched_at timestamptz not null default now(),
  price_changes_locked_until timestamptz not null default (now() + interval '6 months'),
  default_trial_days integer not null default 30 check (default_trial_days between 0 and 90),
  default_reservation_commission_bps integer not null default 0 check (default_reservation_commission_bps between 0 and 10000),
  updated_at timestamptz not null default now()
);
insert into public.charging_platform_settings(singleton) values (true) on conflict (singleton) do nothing;

create table public.charging_companies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete restrict,
  legal_name text not null check (length(btrim(legal_name)) between 2 and 200),
  tax_id text not null unique check (tax_id ~ '^[0-9]{10}$'),
  brand_name text not null check (length(btrim(brand_name)) between 2 and 120),
  contact_person text not null check (length(btrim(contact_person)) between 2 and 120),
  work_phone text not null check (length(btrim(work_phone)) between 7 and 32),
  contact_email text not null check (length(btrim(contact_email)) between 5 and 254),
  logo_path text,
  about text not null default '' check (length(about) <= 4000),
  legal_document_path text not null,
  terms_accepted_at timestamptz not null,
  status text not null default 'pending_verification' check (status in ('draft','pending_verification','verified','rejected','suspended')),
  requested_plan_code text not null references public.charging_subscription_plans(plan_code),
  trial_claimed_at timestamptz,
  verified_at timestamptz,
  verified_by uuid references auth.users(id) on delete restrict,
  rejection_reason text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (legal_document_path like owner_id::text || '/%'),
  check (logo_path is null or logo_path like owner_id::text || '/%')
);
create index charging_companies_owner_status_idx on public.charging_companies(owner_id,status);

create table public.charging_subscriptions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.charging_companies(id) on delete restrict,
  plan_code text not null references public.charging_subscription_plans(plan_code),
  status text not null check (status in ('pending','active','past_due','expired','cancelled')),
  source text not null check (source in ('trial','provider','admin_sandbox')),
  monthly_price_minor integer not null check (monthly_price_minor >= 0),
  station_limit integer check (station_limit is null or station_limit > 0),
  reservation_commission_bps integer not null default 0 check (reservation_commission_bps between 0 and 10000),
  trial_started_at timestamptz,
  starts_at timestamptz not null,
  period_end timestamptz not null,
  next_payment_at timestamptz,
  cancelled_at timestamptz,
  provider_name text,
  provider_event_id text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (period_end > starts_at),
  check ((source = 'trial' and trial_started_at is not null) or source <> 'trial'),
  unique(provider_name,provider_event_id)
);
create unique index charging_one_current_subscription_per_company
  on public.charging_subscriptions(company_id) where status in ('pending','active','past_due');
create index charging_subscriptions_expiry_idx on public.charging_subscriptions(status,period_end);
create index charging_subscriptions_company_idx on public.charging_subscriptions(company_id,created_at desc);

create table public.charging_subscription_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.charging_companies(id) on delete restrict,
  requested_by uuid not null references auth.users(id) on delete restrict,
  request_type text not null check (request_type in ('change_plan','renew')),
  requested_plan_code text not null references public.charging_subscription_plans(plan_code),
  status text not null default 'pending' check (status in ('pending','approved','rejected','cancelled')),
  note text not null default '' check (length(note) <= 1000),
  reviewed_by uuid references auth.users(id) on delete restrict,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index charging_one_pending_plan_request on public.charging_subscription_requests(company_id)
  where status='pending';

create table public.charging_stations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.charging_companies(id) on delete restrict,
  station_name text not null check (length(btrim(station_name)) between 2 and 180),
  city text not null check (length(btrim(city)) between 2 and 100),
  district text not null default '' check (length(district) <= 100),
  address text not null check (length(btrim(address)) between 4 and 500),
  latitude numeric(9,6) not null check (latitude between -90 and 90),
  longitude numeric(9,6) not null check (longitude between -180 and 180),
  max_power_kw numeric(8,2) not null check (max_power_kw > 0 and max_power_kw <= 2000),
  price_per_kwh numeric(12,4) check (price_per_kwh is null or price_per_kwh >= 0),
  price_currency text not null default 'AZN' check (price_currency = 'AZN'),
  price_unit text not null default 'AZN/kWh' check (price_unit = 'AZN/kWh'),
  contact_phone text not null check (length(btrim(contact_phone)) between 7 and 32),
  supports_reservation boolean not null default false,
  cancellation_policy text not null default '' check (length(cancellation_policy) <= 2000),
  temporarily_closed boolean not null default false,
  moderation_status text not null default 'draft' check (moderation_status in ('draft','pending','approved','rejected','suspended','archived')),
  moderation_reason text,
  approved_at timestamptz,
  approved_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index charging_station_address_dedup on public.charging_stations(company_id, lower(city), lower(address));
create index charging_stations_geo_idx on public.charging_stations(moderation_status, city, id);
create index charging_stations_company_idx on public.charging_stations(company_id,moderation_status,created_at);

create table public.charging_devices (
  id uuid primary key default gen_random_uuid(),
  station_id uuid not null references public.charging_stations(id) on delete restrict,
  device_name text not null check (length(btrim(device_name)) between 1 and 120),
  max_power_kw numeric(8,2) not null check (max_power_kw > 0 and max_power_kw <= 2000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(station_id,device_name)
);
create index charging_devices_station_idx on public.charging_devices(station_id,is_active);

create table public.charging_connectors (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.charging_devices(id) on delete restrict,
  connector_type text not null check (connector_type in ('CCS2','Type 2','CHAdeMO','GB/T','Type 1','Tesla','Other')),
  rated_power_kw numeric(8,2) not null check (rated_power_kw > 0 and rated_power_kw <= 2000),
  is_active boolean not null default true,
  reservation_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index charging_connectors_device_idx on public.charging_connectors(device_id,is_active,reservation_enabled);

create table public.charging_station_hours (
  id uuid primary key default gen_random_uuid(),
  station_id uuid not null references public.charging_stations(id) on delete restrict,
  weekday smallint not null check (weekday between 0 and 6),
  opens_at time,
  closes_at time,
  is_closed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(station_id,weekday),
  check ((is_closed and opens_at is null and closes_at is null) or (not is_closed and opens_at is not null and closes_at is not null and closes_at > opens_at))
);

create table public.charging_station_media (
  id uuid primary key default gen_random_uuid(),
  station_id uuid not null references public.charging_stations(id) on delete restrict,
  object_path text not null unique,
  media_type text not null check (media_type in ('image/jpeg','image/png','image/webp')),
  display_order smallint not null default 0 check (display_order between 0 and 20),
  review_status text not null default 'pending' check (review_status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete restrict,
  check (object_path !~ '(^/|\.\.|\\\\)')
);
create index charging_station_media_order_idx on public.charging_station_media(station_id,review_status,display_order);

create table public.charging_reservations (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null,
  customer_id uuid not null references auth.users(id) on delete restrict,
  station_id uuid not null references public.charging_stations(id) on delete restrict,
  device_id uuid not null references public.charging_devices(id) on delete restrict,
  connector_id uuid not null references public.charging_connectors(id) on delete restrict,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled','completed','expired')),
  customer_note text not null default '' check (length(customer_note) <= 1000),
  cancellation_reason text not null default '' check (length(cancellation_reason) <= 1000),
  operator_note text not null default '' check (length(operator_note) <= 1000),
  confirmed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(customer_id,request_id),
  check (ends_at > starts_at),
  check (ends_at - starts_at <= interval '12 hours')
);
create index charging_reservations_connector_time_idx on public.charging_reservations(connector_id,starts_at,ends_at) where status in ('pending','confirmed');
create index charging_reservations_customer_idx on public.charging_reservations(customer_id,created_at desc);
create index charging_reservations_station_idx on public.charging_reservations(station_id,starts_at desc);

create table public.charging_subscription_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.charging_companies(id) on delete restrict,
  subscription_id uuid references public.charging_subscriptions(id) on delete restrict,
  event_type text not null check (event_type in ('trial_started','renewal_requested','plan_change_requested','cancelled','expired','admin_review','plan_updated','payment_provider_unavailable')),
  event_data jsonb not null default '{}'::jsonb check (jsonb_typeof(event_data)='object'),
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index charging_subscription_events_company_idx on public.charging_subscription_events(company_id,created_at desc);

create table public.charging_notifications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.charging_companies(id) on delete restrict,
  subscription_id uuid not null references public.charging_subscriptions(id) on delete restrict,
  notification_type text not null check (notification_type in ('expiry_7d','expiry_3d','expiry_1d','expired')),
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  unique(subscription_id,notification_type)
);
create index charging_notifications_company_idx on public.charging_notifications(company_id,created_at desc);

create table public.charging_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  company_id uuid references public.charging_companies(id) on delete restrict,
  entity_type text not null,
  entity_id uuid,
  action text not null,
  before_data jsonb not null default '{}'::jsonb,
  after_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index charging_audit_log_company_idx on public.charging_audit_log(company_id,created_at desc);

alter table public.charging_subscription_plans enable row level security;
alter table public.charging_platform_settings enable row level security;
alter table public.charging_companies enable row level security;
alter table public.charging_subscriptions enable row level security;
alter table public.charging_subscription_requests enable row level security;
alter table public.charging_stations enable row level security;
alter table public.charging_devices enable row level security;
alter table public.charging_connectors enable row level security;
alter table public.charging_station_hours enable row level security;
alter table public.charging_station_media enable row level security;
alter table public.charging_reservations enable row level security;
alter table public.charging_subscription_events enable row level security;
alter table public.charging_notifications enable row level security;
alter table public.charging_audit_log enable row level security;

revoke all on public.charging_subscription_plans,public.charging_platform_settings,public.charging_companies,public.charging_subscriptions,public.charging_subscription_requests,public.charging_stations,public.charging_devices,public.charging_connectors,public.charging_station_hours,public.charging_station_media,public.charging_reservations,public.charging_subscription_events,public.charging_notifications,public.charging_audit_log from public,anon,authenticated;
grant select on public.charging_subscription_plans to anon,authenticated;
grant select on public.charging_companies,public.charging_subscriptions,public.charging_subscription_requests,public.charging_stations,public.charging_devices,public.charging_connectors,public.charging_station_hours,public.charging_station_media,public.charging_reservations,public.charging_subscription_events,public.charging_notifications to authenticated;
grant update (brand_name,contact_person,work_phone,contact_email,logo_path,about,legal_document_path,requested_plan_code) on public.charging_companies to authenticated;
grant update (station_name,city,district,address,latitude,longitude,max_power_kw,price_per_kwh,contact_phone,supports_reservation,cancellation_policy,temporarily_closed) on public.charging_stations to authenticated;
grant insert (station_id,device_name,max_power_kw,is_active) on public.charging_devices to authenticated;
grant update (device_name,max_power_kw,is_active) on public.charging_devices to authenticated;
grant delete on public.charging_devices to authenticated;
grant insert (device_id,connector_type,rated_power_kw,is_active,reservation_enabled) on public.charging_connectors to authenticated;
grant update (connector_type,rated_power_kw,is_active,reservation_enabled) on public.charging_connectors to authenticated;
grant delete on public.charging_connectors to authenticated;
grant insert (station_id,weekday,opens_at,closes_at,is_closed) on public.charging_station_hours to authenticated;
grant update (weekday,opens_at,closes_at,is_closed) on public.charging_station_hours to authenticated;
grant delete on public.charging_station_hours to authenticated;
grant insert (station_id,object_path,media_type,display_order) on public.charging_station_media to authenticated;
grant update (display_order) on public.charging_station_media to authenticated;
grant delete on public.charging_station_media to authenticated;
grant update (is_read) on public.charging_notifications to authenticated;

create policy charging_plans_public_read on public.charging_subscription_plans for select to anon,authenticated using (is_active or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active));
create policy charging_company_owner_read on public.charging_companies for select to authenticated using (owner_id=(select auth.uid()) or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active));
create policy charging_company_owner_edit on public.charging_companies for update to authenticated using (owner_id=(select auth.uid()) and status in ('draft','rejected')) with check (owner_id=(select auth.uid()) and status in ('draft','rejected'));
create policy charging_company_admin_edit on public.charging_companies for update to authenticated using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active)) with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active));
create policy charging_subscription_owner_read on public.charging_subscriptions for select to authenticated using (exists(select 1 from public.charging_companies c where c.id=company_id and c.owner_id=(select auth.uid())) or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active));
create policy charging_subscription_request_owner_read on public.charging_subscription_requests for select to authenticated using (exists(select 1 from public.charging_companies c where c.id=company_id and c.owner_id=(select auth.uid())) or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active));
create policy charging_station_owner_read on public.charging_stations for select to authenticated using (exists(select 1 from public.charging_companies c where c.id=company_id and (c.owner_id=(select auth.uid()) or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active))));
create policy charging_station_owner_edit on public.charging_stations for update to authenticated using (exists(select 1 from public.charging_companies c where c.id=company_id and c.owner_id=(select auth.uid()))) with check (exists(select 1 from public.charging_companies c where c.id=company_id and c.owner_id=(select auth.uid())));
create policy charging_device_owner_access on public.charging_devices for all to authenticated using (exists(select 1 from public.charging_stations s join public.charging_companies c on c.id=s.company_id where s.id=station_id and c.owner_id=(select auth.uid()))) with check (exists(select 1 from public.charging_stations s join public.charging_companies c on c.id=s.company_id where s.id=station_id and c.owner_id=(select auth.uid())));
create policy charging_connector_owner_access on public.charging_connectors for all to authenticated using (exists(select 1 from public.charging_devices d join public.charging_stations s on s.id=d.station_id join public.charging_companies c on c.id=s.company_id where d.id=device_id and c.owner_id=(select auth.uid()))) with check (exists(select 1 from public.charging_devices d join public.charging_stations s on s.id=d.station_id join public.charging_companies c on c.id=s.company_id where d.id=device_id and c.owner_id=(select auth.uid())));
create policy charging_hours_owner_access on public.charging_station_hours for all to authenticated using (exists(select 1 from public.charging_stations s join public.charging_companies c on c.id=s.company_id where s.id=station_id and c.owner_id=(select auth.uid()))) with check (exists(select 1 from public.charging_stations s join public.charging_companies c on c.id=s.company_id where s.id=station_id and c.owner_id=(select auth.uid())));
create policy charging_media_owner_read on public.charging_station_media for select to authenticated using (exists(select 1 from public.charging_stations s join public.charging_companies c on c.id=s.company_id where s.id=station_id and (c.owner_id=(select auth.uid()) or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active))));
create policy charging_media_owner_insert on public.charging_station_media for insert to authenticated with check ((storage.foldername(object_path))[1]=(select auth.uid())::text and exists(select 1 from public.charging_stations s join public.charging_companies c on c.id=s.company_id where s.id=station_id and c.owner_id=(select auth.uid())));
create policy charging_media_owner_update on public.charging_station_media for update to authenticated using (exists(select 1 from public.charging_stations s join public.charging_companies c on c.id=s.company_id where s.id=station_id and c.owner_id=(select auth.uid()))) with check ((storage.foldername(object_path))[1]=(select auth.uid())::text and exists(select 1 from public.charging_stations s join public.charging_companies c on c.id=s.company_id where s.id=station_id and c.owner_id=(select auth.uid())));
create policy charging_media_owner_delete on public.charging_station_media for delete to authenticated using (exists(select 1 from public.charging_stations s join public.charging_companies c on c.id=s.company_id where s.id=station_id and c.owner_id=(select auth.uid())));
create policy charging_reservation_customer_read on public.charging_reservations for select to authenticated using (customer_id=(select auth.uid()));
create policy charging_reservation_operator_read on public.charging_reservations for select to authenticated using (exists(select 1 from public.charging_stations s join public.charging_companies c on c.id=s.company_id where s.id=station_id and c.owner_id=(select auth.uid())));
create policy charging_subscription_event_owner_read on public.charging_subscription_events for select to authenticated using (exists(select 1 from public.charging_companies c where c.id=company_id and (c.owner_id=(select auth.uid()) or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active))));
create policy charging_notification_owner_read on public.charging_notifications for select to authenticated using (exists(select 1 from public.charging_companies c where c.id=company_id and c.owner_id=(select auth.uid())));
create policy charging_notification_owner_update on public.charging_notifications for update to authenticated using (exists(select 1 from public.charging_companies c where c.id=company_id and c.owner_id=(select auth.uid()))) with check (exists(select 1 from public.charging_companies c where c.id=company_id and c.owner_id=(select auth.uid())));
create policy charging_audit_admin_read on public.charging_audit_log for select to authenticated using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active));

create or replace function public.register_charging_company(
  p_legal_name text,p_tax_id text,p_brand_name text,p_contact_person text,p_work_phone text,
  p_contact_email text,p_logo_path text,p_about text,p_legal_document_path text,p_plan_code text,p_accept_terms boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid:=auth.uid(); v_tax text:=regexp_replace(coalesce(p_tax_id,''),'[^0-9]','','g'); v_id uuid;
begin
  if v_uid is null then raise exception 'Giriş tələb olunur.'; end if;
  if p_accept_terms is distinct from true then raise exception 'İstifadə şərtlərinə razılıq tələb olunur.'; end if;
  if v_tax !~ '^[0-9]{10}$' then raise exception 'VÖEN 10 rəqəm olmalıdır.'; end if;
  if p_legal_document_path is null or p_legal_document_path not like v_uid::text||'/%' then raise exception 'Hüquqi sənədi şəxsi sənəd qovluğuna yükləyin.'; end if;
  if p_logo_path is not null and p_logo_path not like v_uid::text||'/%' then raise exception 'Loqo yolu istifadəçi qovluğuna uyğun deyil.'; end if;
  if not exists(select 1 from public.charging_subscription_plans p where p.plan_code=p_plan_code and p.is_active) then raise exception 'Aktiv abunə paketi seçin.'; end if;
  select id into v_id from public.charging_companies where owner_id=v_uid for update;
  if found then
    if not exists(select 1 from public.charging_companies where id=v_id and status in ('draft','rejected')) then raise exception 'Şirkət müraciəti artıq göndərilib və ya təsdiqlənib.'; end if;
    update public.charging_companies set legal_name=btrim(p_legal_name),tax_id=v_tax,brand_name=btrim(p_brand_name),contact_person=btrim(p_contact_person),work_phone=btrim(p_work_phone),contact_email=lower(btrim(p_contact_email)),logo_path=p_logo_path,about=coalesce(p_about,''),legal_document_path=p_legal_document_path,terms_accepted_at=now(),requested_plan_code=p_plan_code,status='pending_verification',rejection_reason=null,updated_at=now() where id=v_id;
  else
    insert into public.charging_companies(owner_id,legal_name,tax_id,brand_name,contact_person,work_phone,contact_email,logo_path,about,legal_document_path,terms_accepted_at,requested_plan_code,status)
    values(v_uid,btrim(p_legal_name),v_tax,btrim(p_brand_name),btrim(p_contact_person),btrim(p_work_phone),lower(btrim(p_contact_email)),p_logo_path,coalesce(p_about,''),p_legal_document_path,now(),p_plan_code,'pending_verification') returning id into v_id;
  end if;
  return v_id;
end $$;
revoke all on function public.register_charging_company(text,text,text,text,text,text,text,text,text,text,boolean) from public,anon;
grant execute on function public.register_charging_company(text,text,text,text,text,text,text,text,text,text,boolean) to authenticated;

create or replace function public.admin_review_charging_company(p_company_id uuid,p_decision text,p_reason text default '') returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_admin uuid:=auth.uid(); v_company public.charging_companies%rowtype; v_plan public.charging_subscription_plans%rowtype; v_sub uuid;
begin
  if v_admin is null or not exists(select 1 from public.profiles p where p.id=v_admin and p.role='admin' and p.is_active) then raise exception 'Admin icazəsi yoxdur.'; end if;
  if p_decision not in ('approve','reject','suspend') then raise exception 'Qərar düzgün deyil.'; end if;
  select * into v_company from public.charging_companies where id=p_company_id for update;
  if not found then raise exception 'Şirkət tapılmadı.'; end if;
  if p_decision='approve' then
    if v_company.status not in ('pending_verification','rejected') then raise exception 'Yalnız yoxlama gözləyən və ya rədd edilmiş müraciət təsdiqlənə bilər.'; end if;
    select * into v_plan from public.charging_subscription_plans where plan_code=v_company.requested_plan_code and is_active for update;
    if not found then raise exception 'Seçilmiş tarif aktiv deyil.'; end if;
    if v_plan.trial_days>0 then
      if v_company.trial_claimed_at is not null then raise exception 'Bu hüquqi şirkət pulsuz sınaqdan artıq istifadə edib.'; end if;
      update public.charging_companies set status='verified',verified_at=now(),verified_by=v_admin,rejection_reason=null,trial_claimed_at=now(),is_active=true,updated_at=now() where id=p_company_id;
      insert into public.charging_subscriptions(company_id,plan_code,status,source,monthly_price_minor,station_limit,reservation_commission_bps,trial_started_at,starts_at,period_end,next_payment_at,created_by)
      values(p_company_id,v_plan.plan_code,'active','trial',v_plan.monthly_price_minor,v_plan.max_stations,v_plan.reservation_commission_bps,now(),now(),now()+make_interval(days=>v_plan.trial_days),now()+make_interval(days=>v_plan.trial_days),v_admin) returning id into v_sub;
      insert into public.charging_subscription_events(company_id,subscription_id,event_type,event_data,actor_id) values(p_company_id,v_sub,'trial_started',jsonb_build_object('plan',v_plan.plan_code,'trial_days',v_plan.trial_days,'monthly_price_minor',v_plan.monthly_price_minor),v_admin);
    else
      update public.charging_companies set status='verified',verified_at=now(),verified_by=v_admin,rejection_reason=null,is_active=true,updated_at=now() where id=p_company_id;
      v_sub:=null;
    end if;
  elsif p_decision='reject' then
    update public.charging_companies set status='rejected',rejection_reason=left(btrim(coalesce(p_reason,'')),1000),updated_at=now() where id=p_company_id;
    v_sub:=null;
  else
    update public.charging_companies set status='suspended',is_active=false,rejection_reason=left(btrim(coalesce(p_reason,'')),1000),updated_at=now() where id=p_company_id;
    update public.charging_subscriptions set status='cancelled',cancelled_at=now(),updated_at=now() where company_id=p_company_id and status in ('active','pending','past_due');
    v_sub:=null;
  end if;
  insert into public.charging_audit_log(actor_id,company_id,entity_type,entity_id,action,before_data,after_data)
  values(v_admin,p_company_id,'company',p_company_id,'company_'||p_decision,jsonb_build_object('status',v_company.status),jsonb_build_object('status',case when p_decision='approve' then 'verified' when p_decision='reject' then 'rejected' else 'suspended' end,'subscription_id',v_sub,'reason',left(coalesce(p_reason,''),1000)));
  return jsonb_build_object('company_id',p_company_id,'status',case when p_decision='approve' then 'verified' else case when p_decision='reject' then 'rejected' else 'suspended' end end,'subscription_id',v_sub);
end $$;
revoke all on function public.admin_review_charging_company(uuid,text,text) from public,anon;
grant execute on function public.admin_review_charging_company(uuid,text,text) to authenticated;

create or replace function public.admin_update_charging_plan(p_plan_code text,p_display_name text,p_monthly_price_minor integer,p_min_stations integer,p_max_stations integer,p_trial_days integer,p_is_active boolean,p_reservation_commission_bps integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_admin uuid:=auth.uid(); v_before jsonb; v_after jsonb; v_freeze timestamptz;
begin
  if v_admin is null or not exists(select 1 from public.profiles p where p.id=v_admin and p.role='admin' and p.is_active) then raise exception 'Admin icazəsi yoxdur.'; end if;
  if p_monthly_price_minor<0 or p_min_stations<1 or (p_max_stations is not null and p_max_stations<p_min_stations) or p_trial_days not between 0 and 90 or p_reservation_commission_bps not between 0 and 10000 then raise exception 'Tarif dəyərləri yanlışdır.'; end if;
  select price_changes_locked_until into v_freeze from public.charging_platform_settings where singleton;
  select to_jsonb(p) into v_before from public.charging_subscription_plans p where plan_code=p_plan_code for update;
  if v_before is null then raise exception 'Tarif tapılmadı.'; end if;
  if now()<v_freeze and (p_monthly_price_minor<>(v_before->>'monthly_price_minor')::integer or p_reservation_commission_bps<>(v_before->>'reservation_commission_bps')::integer) then raise exception 'Təsdiqlənmiş başlanğıc qiyməti və 0%% komissiya ilk 6 ay dəyişdirilə bilməz.'; end if;
  update public.charging_subscription_plans set display_name=btrim(p_display_name),monthly_price_minor=p_monthly_price_minor,min_stations=p_min_stations,max_stations=p_max_stations,trial_days=p_trial_days,is_active=p_is_active,reservation_commission_bps=p_reservation_commission_bps,updated_at=now() where plan_code=p_plan_code returning to_jsonb(charging_subscription_plans) into v_after;
  insert into public.charging_audit_log(actor_id,entity_type,action,before_data,after_data) values(v_admin,'subscription_plan','plan_updated',v_before,v_after);
  return v_after;
end $$;
revoke all on function public.admin_update_charging_plan(text,text,integer,integer,integer,integer,boolean,integer) from public,anon;
grant execute on function public.admin_update_charging_plan(text,text,integer,integer,integer,integer,boolean,integer) to authenticated;

create or replace function public.admin_review_charging_station(p_station_id uuid,p_decision text,p_reason text default '') returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_admin uuid:=auth.uid(); v_station public.charging_stations%rowtype; v_company uuid; v_count integer; v_limit integer;
begin
  if v_admin is null or not exists(select 1 from public.profiles p where p.id=v_admin and p.role='admin' and p.is_active) then raise exception 'Admin icazəsi yoxdur.'; end if;
  if p_decision not in ('approve','reject','suspend') then raise exception 'Qərar düzgün deyil.'; end if;
  select s.* into v_station from public.charging_stations s where s.id=p_station_id for update;
  if not found then raise exception 'Məntəqə tapılmadı.'; end if;
  v_company:=v_station.company_id;
  if p_decision='approve' then
    if not exists(select 1 from public.charging_companies c where c.id=v_company and c.status='verified' and c.is_active) then raise exception 'Təsdiqlənmiş operator tələb olunur.'; end if;
    perform 1 from public.charging_companies where id=v_company for update;
    select max(station_limit) into v_limit from public.charging_subscriptions where company_id=v_company and status='active' and period_end>now();
    select count(*) into v_count from public.charging_stations where company_id=v_company and moderation_status='approved' and id<>p_station_id;
    if v_limit is null or (v_limit>0 and v_count>=v_limit) then raise exception 'Aktiv tarif üzrə yayımlana bilən məntəqə limiti tamamlanıb.'; end if;
    update public.charging_stations set moderation_status='approved',approved_at=now(),approved_by=v_admin,moderation_reason=null,updated_at=now() where id=p_station_id;
  else
    update public.charging_stations set moderation_status=case when p_decision='reject' then 'rejected' else 'suspended' end,moderation_reason=left(btrim(coalesce(p_reason,'')),1000),updated_at=now() where id=p_station_id;
  end if;
  insert into public.charging_audit_log(actor_id,company_id,entity_type,entity_id,action,before_data,after_data) values(v_admin,v_company,'station',p_station_id,'station_'||p_decision,jsonb_build_object('status',v_station.moderation_status),jsonb_build_object('status',case when p_decision='approve' then 'approved' else p_decision end,'reason',left(coalesce(p_reason,''),1000)));
  return jsonb_build_object('station_id',p_station_id,'status',case when p_decision='approve' then 'approved' else p_decision end);
end $$;
revoke all on function public.admin_review_charging_station(uuid,text,text) from public,anon;
grant execute on function public.admin_review_charging_station(uuid,text,text) to authenticated;

create or replace function public.request_charging_plan_change(p_company_id uuid,p_plan_code text,p_request_type text default 'change_plan') returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid:=auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'Giriş tələb olunur.'; end if;
  if p_request_type not in ('change_plan','renew') then raise exception 'Sorğu növü yanlışdır.'; end if;
  if not exists(select 1 from public.charging_companies c where c.id=p_company_id and c.owner_id=v_uid and c.status='verified') then raise exception 'Şirkət sahibinin icazəsi yoxlanmadı.'; end if;
  if not exists(select 1 from public.charging_subscription_plans p where p.plan_code=p_plan_code and p.is_active) then raise exception 'Aktiv paket seçin.'; end if;
  insert into public.charging_subscription_requests(company_id,requested_by,request_type,requested_plan_code)
  values(p_company_id,v_uid,p_request_type,p_plan_code) returning id into v_id;
  insert into public.charging_subscription_events(company_id,event_type,event_data,actor_id) values(p_company_id,case when p_request_type='renew' then 'renewal_requested' else 'plan_change_requested' end,jsonb_build_object('request_id',v_id,'plan',p_plan_code,'payment_provider_ready',false),v_uid);
  return v_id;
end $$;
revoke all on function public.request_charging_plan_change(uuid,text,text) from public,anon;
grant execute on function public.request_charging_plan_change(uuid,text,text) to authenticated;

create or replace function public.cancel_charging_subscription(p_company_id uuid,p_subscription_id uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare v_uid uuid:=auth.uid(); v_row public.charging_subscriptions%rowtype;
begin
  select s.* into v_row from public.charging_subscriptions s join public.charging_companies c on c.id=s.company_id where s.id=p_subscription_id and s.company_id=p_company_id and c.owner_id=v_uid for update of s;
  if not found then raise exception 'Abunə üçün sahiblik təsdiqlənmədi.'; end if;
  if v_row.status not in ('active','pending','past_due') then return false; end if;
  update public.charging_subscriptions set status='cancelled',cancelled_at=now(),updated_at=now() where id=p_subscription_id;
  insert into public.charging_subscription_events(company_id,subscription_id,event_type,event_data,actor_id) values(p_company_id,p_subscription_id,'cancelled','{"provider_payment":false}'::jsonb,v_uid);
  insert into public.charging_audit_log(actor_id,company_id,entity_type,entity_id,action,before_data,after_data) values(v_uid,p_company_id,'subscription',p_subscription_id,'owner_cancelled',jsonb_build_object('status',v_row.status),jsonb_build_object('status','cancelled'));
  return true;
end $$;
revoke all on function public.cancel_charging_subscription(uuid,uuid) from public,anon;
grant execute on function public.cancel_charging_subscription(uuid,uuid) to authenticated;

create or replace function public.create_charging_station(p_company_id uuid,p_station jsonb,p_device_name text,p_connector_types text[]) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid:=auth.uid(); v_station uuid; v_device uuid; v_type text; v_power numeric;
begin
  if v_uid is null or not exists(select 1 from public.charging_companies c where c.id=p_company_id and c.owner_id=v_uid and c.status in ('pending_verification','verified')) then raise exception 'Operator icazəsi yoxlanmadı.'; end if;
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

create or replace function public.create_charging_reservation(p_connector_id uuid,p_starts_at timestamptz,p_ends_at timestamptz,p_request_id uuid,p_customer_note text default '') returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid:=auth.uid(); v_connector public.charging_connectors%rowtype; v_device public.charging_devices%rowtype; v_station public.charging_stations%rowtype; v_company public.charging_companies%rowtype; v_existing public.charging_reservations%rowtype; v_local_start timestamp; v_local_end timestamp; v_weekday integer;
begin
  if v_uid is null then raise exception 'Rezervasiya üçün hesaba daxil olun.'; end if;
  if p_request_id is null then raise exception 'Təkrar sorğu açarı tələb olunur.'; end if;
  if p_starts_at<now()+interval '10 minutes' or p_ends_at<=p_starts_at or p_ends_at-p_starts_at>interval '12 hours' then raise exception 'Tarix və müddəti yoxlayın.'; end if;
  select * into v_existing from public.charging_reservations where customer_id=v_uid and request_id=p_request_id;
  if found then
    if v_existing.connector_id<>p_connector_id or v_existing.starts_at<>p_starts_at or v_existing.ends_at<>p_ends_at then raise exception 'Eyni sorğu açarı başqa rezervasiya məlumatı ilə istifadə edilib.'; end if;
    return v_existing.id;
  end if;
  select * into v_connector from public.charging_connectors where id=p_connector_id for update;
  if not found or not v_connector.is_active or not v_connector.reservation_enabled then raise exception 'Bu konnektorda rezervasiya aktiv deyil.'; end if;
  select * into v_existing from public.charging_reservations where customer_id=v_uid and request_id=p_request_id;
  if found then
    if v_existing.connector_id<>p_connector_id or v_existing.starts_at<>p_starts_at or v_existing.ends_at<>p_ends_at then raise exception 'Eyni sorğu açarı başqa rezervasiya məlumatı ilə istifadə edilib.'; end if;
    return v_existing.id;
  end if;
  select * into v_device from public.charging_devices where id=v_connector.device_id and is_active;
  select * into v_station from public.charging_stations where id=v_device.station_id and supports_reservation and not temporarily_closed and moderation_status='approved';
  if not found then raise exception 'Məntəqə rezervasiya üçün hazır deyil.'; end if;
  select * into v_company from public.charging_companies where id=v_station.company_id and status='verified' and is_active;
  if not found or not exists(select 1 from public.charging_subscriptions s where s.company_id=v_station.company_id and s.status='active' and s.period_end>now()) then raise exception 'Məntəqənin yayımlanması və rezervasiya xidməti hazırda aktiv deyil.'; end if;
  v_local_start:=p_starts_at at time zone 'Asia/Baku'; v_local_end:=p_ends_at at time zone 'Asia/Baku'; v_weekday:=extract(dow from v_local_start)::integer;
  if v_local_start::date<>v_local_end::date then raise exception 'Rezervasiya bir yerli təqvim günü daxilində olmalıdır.'; end if;
  if not exists(select 1 from public.charging_station_hours h where h.station_id=v_station.id and h.weekday=v_weekday and not h.is_closed and h.opens_at<=v_local_start::time and h.closes_at>=v_local_end::time) then raise exception 'Seçilmiş saat operatorun iş cədvəlinə uyğun deyil.'; end if;
  if exists(select 1 from public.charging_reservations r where r.connector_id=p_connector_id and r.status in ('pending','confirmed') and r.starts_at<p_ends_at and r.ends_at>p_starts_at) then raise exception 'Bu konnektor həmin vaxt üçün artıq rezerv edilib.'; end if;
  insert into public.charging_reservations(request_id,customer_id,station_id,device_id,connector_id,starts_at,ends_at,customer_note)
  values(p_request_id,v_uid,v_station.id,v_device.id,p_connector_id,p_starts_at,p_ends_at,left(coalesce(p_customer_note,''),1000)) returning id into v_existing.id;
  return v_existing.id;
end $$;
revoke all on function public.create_charging_reservation(uuid,timestamptz,timestamptz,uuid,text) from public,anon;
grant execute on function public.create_charging_reservation(uuid,timestamptz,timestamptz,uuid,text) to authenticated;

create or replace function public.manage_charging_reservation(p_reservation_id uuid,p_action text,p_reason text default '') returns text language plpgsql security definer set search_path = '' as $$
declare v_uid uuid:=auth.uid(); v_row public.charging_reservations%rowtype; v_owner uuid;
begin
  if v_uid is null then raise exception 'Giriş tələb olunur.'; end if;
  select r.* into v_row from public.charging_reservations r where r.id=p_reservation_id for update;
  if not found then raise exception 'Rezervasiya tapılmadı.'; end if;
  select c.owner_id into v_owner from public.charging_stations s join public.charging_companies c on c.id=s.company_id where s.id=v_row.station_id;
  if p_action='cancel' and (v_uid=v_row.customer_id or v_uid=v_owner) and v_row.status in ('pending','confirmed') then
    update public.charging_reservations set status='cancelled',cancellation_reason=left(coalesce(p_reason,''),1000),cancelled_at=now(),updated_at=now() where id=p_reservation_id;
    return 'cancelled';
  end if;
  if p_action='confirm' and v_uid=v_owner and v_row.status='pending' then
    if exists(select 1 from public.charging_reservations other where other.connector_id=v_row.connector_id and other.id<>v_row.id and other.status='confirmed' and other.starts_at<v_row.ends_at and other.ends_at>v_row.starts_at) then raise exception 'Bu vaxt üçün təsdiqlənmiş başqa rezervasiya mövcuddur.'; end if;
    update public.charging_reservations set status='confirmed',confirmed_at=now(),updated_at=now() where id=p_reservation_id;
    return 'confirmed';
  end if;
  if p_action='complete' and v_uid=v_owner and v_row.status='confirmed' and v_row.ends_at<=now() then update public.charging_reservations set status='completed',updated_at=now() where id=p_reservation_id; return 'completed'; end if;
  raise exception 'Bu status üçün əməliyyata icazə yoxdur.';
end $$;
revoke all on function public.manage_charging_reservation(uuid,text,text) from public,anon;
grant execute on function public.manage_charging_reservation(uuid,text,text) to authenticated;

create or replace function austa_private.process_charging_subscription_notices() returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer:=0;
begin
  with notices as (
    select s.id subscription_id,s.company_id,s.period_end,d.days_before,
      case d.days_before when 7 then 'expiry_7d' when 3 then 'expiry_3d' when 1 then 'expiry_1d' else 'expired' end notification_type
    from public.charging_subscriptions s cross join (values(7),(3),(1),(0)) d(days_before)
    where s.status in ('active','past_due') and ((d.days_before=0 and s.period_end<=now()) or (d.days_before>0 and s.period_end>now() and s.period_end<=now()+make_interval(days=>d.days_before)))
  ), inserted as (
    insert into public.charging_notifications(company_id,subscription_id,notification_type,title,message)
    select company_id,subscription_id,notification_type,
      case notification_type when 'expired' then 'Abunə müddəti bitdi' else 'Abunə müddəti yaxınlaşır' end,
      case notification_type when 'expired' then 'Elektrik doldurma məntəqələrinin ictimai yayımlanması dayandırılıb. Məlumatlar kabinetdə saxlanılır.' else 'Abunənin bitməsinə '||days_before||' gün qalıb. Yenilənmə üçün kabinetdən sorğu göndərin.' end
    from notices on conflict(subscription_id,notification_type) do nothing returning id
  ) select count(*) into v_count from inserted;
  with expired as (update public.charging_subscriptions set status='expired',updated_at=now() where status in ('active','past_due') and period_end<=now() returning id,company_id)
  insert into public.charging_subscription_events(company_id,subscription_id,event_type,event_data) select company_id,id,'expired','{"publication_disabled":true}'::jsonb from expired;
  return v_count;
end $$;
revoke all on function austa_private.process_charging_subscription_notices() from public,anon,authenticated;

create or replace view public.charging_public_stations with (security_barrier=true,security_invoker=false) as
with eligible as (
  select s.id,s.company_id,c.brand_name,c.logo_path,c.about,s.station_name,s.city,s.district,s.address,s.latitude,s.longitude,s.max_power_kw,s.price_per_kwh,s.price_currency,s.price_unit,s.contact_phone,s.supports_reservation,s.cancellation_policy,s.temporarily_closed,sub.station_limit,s.approved_at,
    row_number() over(partition by s.company_id order by s.approved_at asc nulls last,s.created_at,s.id) as public_rank
  from public.charging_stations s
  join public.charging_companies c on c.id=s.company_id and c.status='verified' and c.is_active
  join lateral(select x.station_limit from public.charging_subscriptions x where x.company_id=c.id and x.status in ('active','past_due') and x.period_end>now() order by x.period_end desc,x.created_at desc limit 1) sub on true
  where s.moderation_status='approved'
)
select e.id,e.company_id,e.brand_name,e.logo_path,e.about,e.station_name,e.city,e.district,e.address,e.latitude,e.longitude,e.max_power_kw,e.price_per_kwh,e.price_currency,e.price_unit,e.contact_phone,e.supports_reservation,e.cancellation_policy,
  case when e.temporarily_closed then 'temporarily_closed' else 'open_schedule_only' end as availability_label,
  coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'device_id',d.id,'connector_type',c.connector_type,'rated_power_kw',c.rated_power_kw,'reservation_enabled',c.reservation_enabled) order by c.connector_type) from public.charging_devices d join public.charging_connectors c on c.device_id=d.id where d.station_id=e.id and d.is_active and c.is_active),'[]'::jsonb) as connectors,
  coalesce((select jsonb_agg(jsonb_build_object('weekday',h.weekday,'opens_at',h.opens_at,'closes_at',h.closes_at,'is_closed',h.is_closed) order by h.weekday) from public.charging_station_hours h where h.station_id=e.id),'[]'::jsonb) as opening_hours,
  coalesce((select jsonb_agg(m.object_path order by m.display_order,m.id) from public.charging_station_media m where m.station_id=e.id and m.review_status='approved'),'[]'::jsonb) as approved_image_paths,
  e.approved_at
from eligible e where e.station_limit is null or e.public_rank<=e.station_limit;
revoke all on public.charging_public_stations from public,anon,authenticated;
grant select on public.charging_public_stations to anon,authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('charging-company-documents','charging-company-documents',false,12582912,array['application/pdf','image/jpeg','image/png']),
       ('charging-public-media','charging-public-media',true,10485760,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=excluded.public,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy charging_doc_owner_read on storage.objects for select to authenticated using (bucket_id='charging-company-documents' and ((storage.foldername(name))[1]=(select auth.uid())::text or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin' and p.is_active)));
create policy charging_doc_owner_insert on storage.objects for insert to authenticated with check (bucket_id='charging-company-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy charging_doc_owner_update on storage.objects for update to authenticated using (bucket_id='charging-company-documents' and (storage.foldername(name))[1]=(select auth.uid())::text) with check (bucket_id='charging-company-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy charging_doc_owner_delete on storage.objects for delete to authenticated using (bucket_id='charging-company-documents' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy charging_media_owner_insert on storage.objects for insert to authenticated with check (bucket_id='charging-public-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy charging_media_owner_update on storage.objects for update to authenticated using (bucket_id='charging-public-media' and (storage.foldername(name))[1]=(select auth.uid())::text) with check (bucket_id='charging-public-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy charging_media_owner_delete on storage.objects for delete to authenticated using (bucket_id='charging-public-media' and (storage.foldername(name))[1]=(select auth.uid())::text);

do $$ begin
  if to_regnamespace('cron') is not null then
    perform cron.unschedule(jobid) from cron.job where jobname='austa-charging-expiry-notices';
    perform cron.schedule('austa-charging-expiry-notices','15 * * * *','select austa_private.process_charging_subscription_notices();');
  end if;
end $$;

comment on view public.charging_public_stations is 'Explicit public EV charging DTO; excludes legal/tax/contact-person/subscription/audit fields.';
comment on table public.charging_companies is 'Private owner-scoped operator onboarding; tax and legal-document fields are never in the public directory.';
comment on table public.charging_subscriptions is 'Company-level plan snapshots in minor currency units; no customer card or CVV fields.';
comment on table public.charging_reservations is 'Operator-managed timetable only; no OCPP/OCPI or live charger-state claim.';
