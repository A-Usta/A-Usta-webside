const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const sql=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261231200000_v463_postgis_provider_matching.sql'),'utf8');
const code=sql.replace(/--[^\n]*/g,'');
test('V463 only optimizes existing service-role dispatch, without exposing GPS',()=>{
  assert.match(code,/CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions/i);
  assert.match(code,/CREATE INDEX v463_profiles_dispatch_geo_gist ON public\.profiles USING gist/i);
  assert.match(code,/STABLE SECURITY DEFINER SET search_path TO ''/i);
  assert.match(code,/has_function_privilege\('anon'/);
  assert.match(code,/has_function_privilege\('authenticated'/);
  assert.match(code,/has_function_privilege\('service_role'/);
  assert.doesNotMatch(code,/\b(?:GRANT|REVOKE|ALTER TABLE|CREATE POLICY|DROP POLICY|DROP TABLE|DELETE FROM|TRUNCATE|INSERT INTO|UPDATE public\.)\b/i);
  assert.match(code,/RETURNS TABLE\(provider_id uuid, provider_type text, service_type text,\s*distance_km double precision, service_radius_km double precision,\s*location_updated_at timestamptz\)/i);
});
test('V463 prefilter is padded, exact radius and service rules are retained',()=>{
  assert.match(code,/extensions\.st_dwithin\(/i);
  for (const [type,role,pad,cap] of [['mechanic_mobile','mechanic',51000,50],['mechanic_shop','shop',101000,100],['tow','tow',151000,150],['cargo','cargo',301000,300]]) {
    assert.ok(code.includes("ps.service_type = '"+type+"' AND p.role = '"+role+"'"));
    assert.ok(code.includes("WHEN '"+type+"' THEN "+pad+".0"));
    assert.ok(code.includes("WHEN '"+type+"' THEN "+cap+".0"));
  }
  assert.match(code,/6371\.0 \* acos/);
  assert.match(code,/interval '15 minutes'/);
  assert.match(code,/interval '30 minutes'/);
  assert.match(code,/c\.calculated_distance_km <= least\(c\.service_radius_km,/);
  assert.match(code,/LIMIT least\(greatest\(coalesce\(p_limit,10\),1\),20\)/);
  assert.match(code,/p_order_latitude BETWEEN -90 AND 90 AND p_order_longitude BETWEEN -180 AND 180/);
});
