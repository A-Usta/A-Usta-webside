const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('charging DB foundation contains exact approved company tariffs, trial and no fake payment path',()=>{
  const sql=read('supabase/migrations/20261129103000_v441_ev_charging_subscriptions.sql');
  for(const exact of ["('START','START',1990,1,3,30,0", "('BUSINESS','BİZNES',4990,4,10,30,0", "('NETWORK','ŞƏBƏKƏ',9990,11,null,30,0", "('trial','provider','admin_sandbox')", "reservation_commission_bps between 0 and 10000", "price_changes_locked_until"]){assert(sql.includes(exact),`missing ${exact}`);}
  assert.match(sql,/legal_document_path text not null/);
  assert.match(sql,/tax_id text not null unique/);
  assert.match(sql,/set status='verified',verified_at=now\(\),verified_by=v_admin[\s\S]*trial_claimed_at=now\(\)/);
  assert.match(sql,/create_charging_reservation[\s\S]*for update[\s\S]*connector/i);
  assert.match(sql,/austa-charging-expiry-notices/);
  assert.match(sql,/charging_public_stations[\s\S]*security_barrier=true,security_invoker=false/);
  const schemaOnly=sql.replace(/^--.*$/gm,'').replace(/^comment on (?:table|view) .*;$/gmi,'');
  assert.doesNotMatch(schemaOnly,/\b(?:card_number|cvv|service_role_key)\b/i);
  assert.match(sql,/revoke all on public\.charging_subscription_plans[\s\S]*from public,anon,authenticated/);
  assert.match(sql,/grant select on public\.charging_subscription_plans to anon,authenticated/);
});

test('charging TEST-only admin, expiry and trial guards are additive and scoped',()=>{
  const trial=read('supabase/migrations/20261129111500_v441_charging_trial_tier_enforcement.sql');
  const media=read('supabase/migrations/20261129110000_v441_charging_admin_media_review.sql');
  const settings=read('supabase/migrations/20261129113000_v441_charging_admin_settings_read.sql');
  assert.match(trial,/before insert on public\.charging_subscriptions/);
  assert.match(trial,/select \* into v_company[\s\S]*for update/);
  assert.match(trial,/v_count < v_plan\.min_stations/);
  assert.match(trial,/create_charging_station[\s\S]*for update/);
  assert.match(media,/p\.role='admin' and p\.is_active/);
  assert.match(settings,/price_changes_locked_until/);
  assert.match(media,/insert into public\.charging_audit_log/);
  const statsPrivacy=read('supabase/migrations/20261129114500_v441_charging_stats_media_privacy.sql');
  assert.match(statsPrivacy,/get_charging_company_stats[\s\S]*auth\.uid\(\)[\s\S]*owner_id=v_uid[\s\S]*role='admin'/);
  assert.match(statsPrivacy,/update storage\.buckets set public=false/);
  assert.match(statsPrivacy,/charging_media_approved_read/);
  assert.match(statsPrivacy,/review_status='approved'[\s\S]*period_end>now\(\)/);
  assert.match(statsPrivacy,/create index if not exists charging_reservations_station_status_created_idx/);
  const logoProfile=read('supabase/migrations/20261129121500_v441_charging_company_profile_logo.sql');
  assert.match(logoProfile,/update_charging_company_profile/);
  assert.match(logoProfile,/where id=p_company_id and owner_id=v_uid for update/);
  assert.match(logoProfile,/p_logo_path not like v_uid::text\|\|\'\/logo\/%\'/);
  assert.match(logoProfile,/can_read_charging_company_logo/);
  assert.match(logoProfile,/sub\.period_end>now\(\)/);
  const policyConsolidation=read('supabase/migrations/20261129120000_v441_charging_rls_policy_consolidation.sql');
  assert.match(policyConsolidation,/charging_company_owner_or_admin_edit/);
  assert.match(policyConsolidation,/charging_reservation_customer_or_operator_read/);
});

test('charging WEB station edits use owner-checked audited RPCs without broad table grants',()=>{
  const migration=read('supabase/migrations/20261203113154_v410_charging_station_management.sql');
  assert.match(migration,/create or replace function public\.update_charging_station\(\s*p_station_id uuid,\s*p_station jsonb\s*\)/i);
  assert.match(migration,/create or replace function public\.save_charging_connector\(/i);
  assert.match(migration,/v_uid uuid := auth\.uid\(\)/i);
  assert.match(migration,/c\.owner_id=v_uid/i);
  assert.match(migration,/p_station - array\['station_name','city','district','address','latitude','longitude','max_power_kw','price_per_kwh','contact_phone','temporarily_closed'\]/i);
  assert.match(migration,/insert into public\.charging_audit_log/i);
  assert.match(migration,/revoke all on function public\.update_charging_station\(uuid,jsonb\) from public,anon,authenticated/i);
  assert.match(migration,/grant execute on function public\.update_charging_station\(uuid,jsonb\) to authenticated/i);
  assert.match(migration,/revoke all on function public\.save_charging_connector\([\s\S]*from public,anon,authenticated/i);
  assert.match(migration,/grant execute on function public\.save_charging_connector\([\s\S]*to authenticated/i);
  assert.doesNotMatch(migration,/grant\s+(?:insert|update|delete|all)\s+on\s+public\.charging_(?:stations|devices|connectors)/i);
});

test('website charging CTA is an isolated add-on with no secrets or payment fields',()=>{
  const html=read('index.html'),js=read('assets/charging/charging.js');
  assert.match(html,/<link rel="stylesheet" href="assets\/charging\/charging\.css">/);
  assert.match(html,/<script src="assets\/charging\/charging\.js" defer><\/script>/);
  assert.match(js,/data-austa-charging-open/);
  assert.match(js,/charging_public_stations/);
  assert.match(js,/register_charging_company/);
  assert.match(js,/create_charging_reservation/);
  assert.match(js,/admin_review_charging_station_media/);
  assert.match(js,/get_charging_company_stats/);
  assert.match(js,/createSignedUrls\(publicPaths,3600\)/);
  assert.match(js,/charging-company-documents'\)\.createSignedUrls\(logoPaths,3600\)/);
  assert.match(js,/update_charging_company_profile/);
  assert.match(js,/update_charging_station/);
  assert.match(js,/save_charging_connector/);
  assert.match(js,/data-ac-filter/);
  assert.match(js,/function renderDirectoryMap\(/);
  assert.doesNotMatch(js,/value="40\.4093"|value="49\.8671"|value="22"/);
  assert.match(js,/name="logo" type="file" accept="image\/jpeg,image\/png"/);
  assert.match(js,/data-ac-form="station-edit"/);
  assert.match(js,/data-ac-form="plan"/);
  assert.match(js,/admin_update_charging_plan/);
  assert.match(js,/function stationHours\(/);
  assert.match(js,/charging-company-documents'\)\.upload\(logoPath,logo/);
  assert.match(js,/get_charging_company_stats/);
  assert.match(js,/function subscriptionPage\(\)/);
  assert.doesNotMatch(js,/service_role|card_number|cvv|AUSTA_CHARGING_PAYMENT_WEBHOOK_SECRET/);
  assert.doesNotMatch(js,/success.*payment|payment.*success/i);
  require('./helpers/homepage-baseline.cjs').verify();
});

test('mobile charging route stays attached to the existing shared account and does not claim payment or live charger state',()=>{
  const screen=read('mobile/src/components/ChargingScreen.tsx'),tools=read('mobile/src/components/MarketTools.tsx'),drawer=read('mobile/src/components/ServiceDrawer.tsx');
  assert.match(tools,/Elektrik doldurma/);assert.match(drawer,/key: 'charging'/);assert.match(screen,/create_charging_reservation/);
  assert.match(screen,/signInWithPassword/);assert.match(screen,/charging-company-documents/);assert.match(screen,/admin_review_charging_company/);
  assert.match(screen,/canlı şarj vəziyyəti bu xidmətdə ölçülmür/);
  assert.match(screen,/get_charging_company_stats/);
  assert.match(screen,/approved_image_urls/);
  assert.match(screen,/uploadCompanyLogo/);
  assert.match(screen,/update_charging_company_profile/);
  assert.match(screen,/logo_url/);
  assert.match(screen,/Koordinatı xəritədə seçmək üçün toxunun/);
  assert.match(screen,/İş saatları qeyd edilməyib/);
  assert.match(screen,/Abunəni yenilə/);
  assert.doesNotMatch(screen,/card_number|cvv|success.*payment|payment.*success/i);
});
