const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const account = fs.readFileSync(path.join(root, 'src/components/AccountScreens.tsx'), 'utf8');
const rootLayout = fs.readFileSync(path.join(root, 'src/app/_layout.tsx'), 'utf8');
const supabase = fs.readFileSync(path.join(root, 'src/lib/supabase.ts'), 'utf8');
const schema = fs.readFileSync(path.resolve(root, '../supabase/migrations/20261111235300_v33d2_personal_vehicle_history.sql'), 'utf8');
const idempotency = fs.readFileSync(path.resolve(root, '../supabase/migrations/20261112112645_v33d2_record_idempotency_hardening.sql'), 'utf8');
const messaging = fs.readFileSync(path.resolve(root, '../supabase/migrations/20261120120000_v38_seller_messaging.sql'), 'utf8');
const ownedListings = fs.readFileSync(path.join(root, 'src/lib/owned-listings.ts'), 'utf8');
const pushNotifications = fs.readFileSync(path.join(root, 'src/lib/push-notifications.ts'), 'utf8');
const outbox = fs.readFileSync(path.resolve(root, '../supabase/migrations/20261201100000_v474_notification_outbox_realtime.sql'), 'utf8');
const pushWorker = fs.readFileSync(path.resolve(root, '../backend/a-usta56/src/notifications/push-worker.ts'), 'utf8');
const marketplace = fs.readFileSync(path.join(root, 'src/components/MarketplaceScreens.tsx'), 'utf8');

test('M5 account uses existing email auth and secure persisted Supabase session', () => {
  assert.match(supabase, /expo-secure-store/);
  assert.match(supabase, /persistSession:\s*true/);
  assert.match(account, /signInWithPassword/);
  assert.match(account, /signUp/);
  assert.match(account, /resetPasswordForEmail/);
  assert.match(account, /auth\.signOut/);
  assert.match(account, /getSession\(\)/);
  assert.doesNotMatch(supabase, /service[_-]?role|SUPABASE_SECRET/i);
});

test('mobile signup collects profile details, password confirmation and explicit legal-document acknowledgment',()=>{
  assert.match(account,/Field label="Ad və soyad"/);
  assert.match(account,/Field label="Mobil nömrə \(\+994\)"/);
  assert.match(account,/passwordConfirm/);
  assert.match(account,/setLegalConsent\(value=>!value\)/);
  assert.match(account,/legal_document_version:'draft-2026-12-10'/);
  assert.match(account,/resetPasswordForEmail/);
  assert.match(account,/signInWithOAuth\(\{provider:'google'/);
  assert.match(account,/austa:\/\/auth\/callback/);
  assert.match(supabase,/