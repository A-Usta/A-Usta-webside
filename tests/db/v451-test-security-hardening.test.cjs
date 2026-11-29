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
  const statements=sql.split('\n').filter(line=>line.startsWith('ALTER FUNCTION public.'));
  assert.equal(statements.length,3);
  for(const name of fixedPath){
    assert.ok(statements.includes('ALTER FUNCTION public.'+name+'() SET search_path = pg_catalog, pg_temp;'),name);
  }
});

test('V4.5.1 removes direct API execution only from trigger-only routines',()=>{
  const statements=sql.split('\n').filter(line=>line.startsWith('REVOKE EXECUTE ON FUNCTION public.'));
  assert.equal(statements.length,triggerOnly.length);
  for(const name of triggerOnly){
    assert.ok(statements.includes('REVOKE EXECUTE ON FUNCTION public.'+name+'() FROM PUBLIC, anon, authenticated;'),name);
  }
  assert.equal(sql.toLowerCase().includes('grant execute'),false);
});

test('V4.5.1 does not alter tables, RLS policies or stored data',()=>{
  for(const forbidden of ['DROP POLICY','DELETE FROM','TRUNCATE','UPDATE ','INSERT INTO','ALTER TABLE','CREATE POLICY']){
    assert.equal(sql.toUpperCase().includes(forbidden),false,forbidden);
  }
});
