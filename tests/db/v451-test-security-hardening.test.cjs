const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const sql=fs.readFileSync(path.resolve(__dirname,'../../supabase/migrations/20261129170000_v451_test_security_hardening.sql'),'utf8');
const triggerOnly=[
  'austa_force_standard_promotion_on_insert',
  'austa_handle_new_auth_user',
  'austa_protect_listing_promotion',
  'austa_validate_auto_dealer_seller_profile',
  'austa_validate_marketplace_seller_profile',
  'austa_validate_service_seller_profile',
  'austa_validate_vehicle_seller_profile',
  'handle_new_user',
];
const fixedPath=[
  'set_updated_at',
  'austa_vehicle_listings_updated_at',
  'austa_listing_comments_updated_at',
];

test('V4.5.1 pins the three timestamp trigger functions to builtin-only search_path',()=>{
  for(const name of fixedPath){
    assert.match(sql,new RegExp('ALTER FUNCTION public\\.'+name+'\\(\\) SET search_path = pg_catalog, pg_temp;'));
  }
  assert.equal((sql.match(/ALTER FUNCTION public\\./g)||[]).length,3);
});

test('V4.5.1 removes direct API execution only from trigger-only routines',()=>{
  for(const name of triggerOnly){
    assert.match(sql,new RegExp('REVOKE EXECUTE ON FUNCTION public\\.'+name+'\\(\\) FROM PUBLIC, anon, authenticated;'));
  }
  assert.equal((sql.match(/REVOKE EXECUTE ON FUNCTION public\\./g)||[]).length,triggerOnly.length);
  assert.doesNotMatch(sql,/\\bGRANT\\s+EXECUTE\\b/i);
});

test('V4.5.1 is additive security hardening and does not alter tables, RLS policies or stored data',()=>{
  assert.doesNotMatch(sql,/\\b(?:DROP|DELETE|TRUNCATE|UPDATE|INSERT|CREATE POLICY|DROP POLICY|DISABLE ROW LEVEL SECURITY)\\b/i);
});
