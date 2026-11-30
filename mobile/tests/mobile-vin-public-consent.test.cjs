const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const migration=fs.readFileSync(path.join(root,'../supabase/migrations/20261130135800_v461_vehicle_vin_public_consent.sql'),'utf8');
const ownerMigration=fs.readFileSync(path.join(root,'../supabase/migrations/20261130140414_v461_owner_private_vin_rpc.sql'),'utf8');
const marketplace=fs.readFileSync(path.join(root,'src/lib/marketplace.ts'),'utf8');
const screens=fs.readFileSync(path.join(root,'src/components/MarketplaceScreens.tsx'),'utf8');
test('VIN consent is opt-in, owner-scoped and public DTO filters active sale VIN only',()=>{
 assert.match(migration,/ADD COLUMN IF NOT EXISTS vin_public boolean NOT NULL DEFAULT false/);
 assert.match(migration,/GRANT INSERT \(vin_public\), UPDATE \(vin_public\) ON public\.vehicle_listings TO authenticated/);
 assert.doesNotMatch(migration,/GRANT\s+(?:SELECT|INSERT|UPDATE)\s+ON\s+public\.vehicle_listings\s+TO\s+(?:anon|authenticated)/i);
 assert.match(migration,/l\.status='active' AND l\.expires_at>statement_timestamp\(\)/);
 assert.match(migration,/'vin',public\.austa_public_consented_vehicle_vin\(l\.id\)/);
 assert.match(migration,/AND l\.status='active'[\s\S]*AND l\.expires_at>statement_timestamp\(\)[\s\S]*AND l\.listing_type='sale'[\s\S]*AND l\.vin_public IS TRUE/);
 assert.match(migration,/ADD CONSTRAINT vehicle_listings_public_vin_requires_sale/);
 assert.match(marketplace,/vin_public,rental_type/);
 assert.doesNotMatch(marketplace,/seller_profile_id,vin,vin_public/);
 assert.match(marketplace,/austa_get_owned_vehicle_listing_vin/);
 assert.match(ownerMigration,/l\.owner_id=\(SELECT auth\.uid\(\)\)/);
 assert.match(screens,/vin_public:category\.key==='cars'/);
 assert.match(screens,/VIN tarixçəsini yoxla/);
});
test('public DTO remains a fixed allowlist and does not expose unconsented VIN',()=>{
 assert.match(migration,/jsonb_strip_nulls\(jsonb_build_object\([\s\S]*?'vin',public\.austa_public_consented_vehicle_vin\(l\.id\)/);
 assert.match(screens,/values\.vin_public==='true'/);
 assert.match(screens,/owner_id/);
});
