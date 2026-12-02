-- Owner-safe operator profile edits and narrowly public, subscription-gated logos.
create or replace function public.update_charging_company_profile(
  p_company_id uuid,
  p_brand_name text,
  p_contact_person text,
  p_work_phone text,
  p_contact_email text,
  p_about text,
  p_logo_path text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid:=auth.uid();
  v_before jsonb;
  v_after jsonb;
begin
  if v_uid is null then raise exception 'Giriş tələb olunur.'; end if;
  if length(btrim(coalesce(p_brand_name,''))) not between 2 and 120
     or length(btrim(coalesce(p_contact_person,''))) not between 2 and 120
     or length(btrim(coalesce(p_work_phone,''))) not between 7 and 32
     or length(btrim(coalesce(p_contact_email,''))) not between 5 and 254
     or length(coalesce(p_about,''))>4000 then
    raise exception 'Şirkət profil məlumatlarını yoxlayın.';
  end if;
  if p_logo_path is not null and p_logo_path not like v_uid::text||'/logo/%' then
    raise exception 'Loqo yolu şirkətin şəxsi qovluğuna uyğun deyil.';
  end if;
  select jsonb_build_object('brand_name',brand_name,'contact_person',contact_person,'work_phone',work_phone,'contact_email',contact_email,'about',about,'logo_path',logo_path)
    into v_before from public.charging_companies where id=p_company_id and owner_id=v_uid for update;
  if not found then raise exception 'Şirkət sahiblik icazəsi yoxlanmadı.'; end if;
  update public.charging_companies
    set brand_name=btrim(p_brand_name),contact_person=btrim(p_contact_person),work_phone=btrim(p_work_phone),contact_email=lower(btrim(p_contact_email)),about=coalesce(p_about,''),logo_path=p_logo_path,updated_at=now()
    where id=p_company_id and owner_id=v_uid
    returning jsonb_build_object('brand_name',brand_name,'contact_person',contact_person,'work_phone',work_phone,'contact_email',contact_email,'about',about,'logo_path',logo_path) into v_after;
  insert into public.charging_audit_log(actor_id,company_id,entity_type,entity_id,action,before_data,after_data)
    values(v_uid,p_company_id,'company',p_company_id,'company_profile_updated',v_before,v_after);
end;
$$;
revoke all on function public.update_charging_company_profile(uuid,text,text,text,text,text,text) from public,anon;
grant execute on function public.update_charging_company_profile(uuid,text,text,text,text,text,text) to authenticated;

create or replace function austa_private.can_read_charging_company_logo(p_object_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists(
    select 1 from public.charging_companies c
    join public.charging_subscriptions sub on sub.company_id=c.id
    where c.logo_path=p_object_path and c.status='verified' and c.is_active
      and sub.status in ('active','past_due') and sub.period_end>now()
  );
$$;
revoke all on function austa_private.can_read_charging_company_logo(text) from public;
grant usage on schema austa_private to anon,authenticated;
grant execute on function austa_private.can_read_charging_company_logo(text) to anon,authenticated;
drop policy if exists charging_doc_verified_logo_read on storage.objects;
create policy charging_doc_verified_logo_read on storage.objects for select to anon,authenticated
  using (bucket_id='charging-company-documents' and austa_private.can_read_charging_company_logo(name));
