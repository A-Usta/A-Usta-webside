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
  assert.match(supabase,/expo-secure-store/);
});

test('A-USTA mobile support opens the existing official WhatsApp contact directly',()=>{
  assert.match(account,/A-USTA WhatsApp dəstəyi/);
  assert.match(account,/Linking\.openURL\('https:\/\/wa\.me\/994992342762'\)/);
  assert.match(account,/const sendPhoneCode=async/);
  assert.match(account,/functions\/v1\/whatsapp-send-sms/);
});

test('personal garage stays separate and every vehicle write is owner scoped', () => {
  assert.match(account, /from\('vehicles'\)/);
  assert.match(account, /eq\('user_id',ownerId\)/);
  assert.match(account, /eq\('user_id',user\.id\)/);
  assert.match(account, /fetchOwnedListings\(sb,owner\.id\)/);
  assert.match(schema, /CREATE POLICY v33d2_vehicle_owner_guard ON public\.vehicles AS RESTRICTIVE/);
  assert.match(schema, /user_id=\(SELECT auth\.uid\(\)\)/);
});

test('owned marketplace listings read the TEST schema with owner isolation and category-level failure handling', () => {
  assert.match(ownedListings, /category\.source === 'service_provider' \? 'service_provider_listings' : category\.table/);
  assert.match(ownedListings, /OWNER_LISTING_SELECT\[category\.source\]/);
  assert.doesNotMatch(ownedListings.match(/service_provider:\s*'([^']+)'/)?.[1] || '', /price/);
  assert.match(ownedListings, /\.eq\('owner_id', ownerId\)/);
  assert.match(ownedListings, /if \(row\.owner_id !== ownerId\) continue/);
  assert.match(ownedListings, /errors\.push/);
  assert.match(account, /ownedListingErrors\.length>0/);
});

test('service history writes through idempotent RPC and edits only user entered records', () => {
  assert.match(account, /rpc\('create_vehicle_service_record'/);
  assert.match(account, /p_request_id:key/);
  assert.match(account, /SecureStore\.setItemAsync\(journalKey/);
  assert.match(account, /SecureStore\.deleteItemAsync/);
  assert.match(account, /eq\('source','user_entered'\)/);
  assert.match(idempotency, /CREATE FUNCTION public\.create_vehicle_service_record/);
  assert.match(idempotency, /pg_advisory_xact_lock/);
  assert.match(idempotency, /PRIMARY KEY\(owner_id,request_id\)/);
});

test('private service attachments validate owner, bucket and re-check the record before fetch', () => {
  assert.match(account, /vehicle_service_record_attachments/);
  assert.match(account, /owner_id',user\.id/);
  assert.match(account, /vehicle-service-evidence/);
  assert.match(account, /cacheNonce:uuid\(\)/);
  assert.match(account, /state','ready'/);
  assert.match(schema, /VALUES\('vehicle-service-evidence','vehicle-service-evidence',false/);
  assert.match(schema, /can_access_service_file\(name,'read'\)/);
});

test('PDF service attachments use the private backend contract and native preview flow', () => {
  assert.match(account, /expo-document-picker/);
  assert.match(account, /DocumentPicker\.getDocumentAsync\(\{type:'application\/pdf',copyToCacheDirectory:true/);
  assert.match(account, /\.eq\('owner_id',user\.id\)\.eq\('state','ready'\)/);
  assert.match(account, /new File\(Paths\.cache/);
  assert.match(account, /\.preview\(\{mimeType:'application\/pdf'/);
  assert.match(schema, /'application\/pdf'/);
});

test('messages and business profile use the existing participant and seller RPC contracts', () => {
  assert.match(account, /\(drawer\)\/\(tabs\)\/messages/);
  assert.match(account, /austa_get_my_business_cabinets/);
  assert.match(messaging, /austa_list_listing_conversations/);
  assert.match(messaging, /austa_get_listing_messages/);
  assert.match(messaging, /austa_mark_listing_messages_read/);
  assert.match(messaging, /austa_send_listing_message/);
  assert.match(messaging, /actor IN\(c\.buyer_id,c\.seller_id\)/);
});

test('push notifications use the private token registry, service-side outbox, and safe logout', () => {
  assert.match(pushNotifications, /getDevicePushTokenAsync/);
  assert.match(pushNotifications, /getExpoPushTokenAsync/);
  assert.match(pushNotifications, /devicePushToken: nativeToken/);
  assert.match(pushNotifications, /nativeToken\.type !== Platform\.OS/);
  assert.doesNotMatch(pushNotifications, /nativeToken\.type !== 'fcm'/);
  assert.match(pushNotifications, /MAX_REGISTRATION_ATTEMPTS = 5/);
  assert.match(pushNotifications, /registrationFlights/);
  assert.match(pushNotifications, /successfulRegistrations/);
  assert.match(pushNotifications, /RETRY_DELAYS_MS/);
  assert.match(pushNotifications, /scheduleRegistration\(nativeToken\)/);
  assert.match(pushNotifications, /PUSH_PERMISSION_GRANTED/);
  assert.match(pushNotifications, /FCM_TOKEN_SUCCESS/);
  assert.match(pushNotifications, /EXPO_TOKEN_SUCCESS/);
  assert.match(pushNotifications, /PUSH_DEVICE_REGISTER_SUCCESS/);
  assert.match(pushNotifications, /PUSH_DEVICE_REGISTER_FAILED/);
  assert.match(pushNotifications, /Crypto\.randomUUID\(\)/);
  assert.doesNotMatch(pushNotifications, /globalThis\.crypto\?\.randomUUID/);
  assert.match(pushNotifications, /TRANSIENT_CODES/);
  assert.match(pushNotifications, /addPushTokenListener/);
  assert.match(pushNotifications, /getSession\(\)/);
  assert.match(pushNotifications, /AppState\.addEventListener/);
  assert.match(pushNotifications, /EXPO_PUBLIC_APP_ENV/);
  assert.match(pushNotifications, /austa_register_push_device/);
  assert.match(pushNotifications, /austa_unregister_push_device/);
  assert.match(pushNotifications, /new_orders/);
  assert.match(pushNotifications, /austa_order\.wav/);
  assert.match(account, /registerPushDevice\(sb\)/);
  assert.match(account, /unregisterPushDevice\(sb\)/);
  assert.match(rootLayout, /startPushRegistrationLifecycle\(client\)/);
  assert.match(rootLayout, /getSupabaseClient\(\)/);
  assert.match(outbox, /notification_outbox/);
  assert.match(outbox, /UNIQUE\(event_key,push_device_id\)/);
  assert.match(outbox, /REVOKE ALL ON austa_private\.user_notifications,austa_private\.push_devices,austa_private\.notification_outbox FROM PUBLIC,anon,authenticated/);
  assert.match(pushWorker, /austa_claim_notification_push/);
  assert.match(pushWorker, /austa_finish_notification_receipt/);
  assert.doesNotMatch(pushWorker, /console\.(?:log|info|warn)\([^\n]*(?:expo_push_token|EXPO_ACCESS_TOKEN)/i);
});

test('message inbox refreshes over private Realtime and keeps a bounded polling fallback', () => {
  const screen = marketplace.slice(marketplace.indexOf('export function MarketplaceMessagesScreen'), marketplace.indexOf('export function MarketplaceCreateScreen'));
  assert.match(screen, /useIsFocused\(\)/);
  assert.match(screen, /channel\(`user-\$\{auth\.data\.user\.id\}`,[\s\S]*?event:'notifications'[\s\S]*?load\(\)/);
  assert.match(screen, /setInterval\(\(\)=>\{if\(active\)void load\(\);\},15000\)/);
  assert.match(screen, /austa_list_listing_conversations/);
  assert.match(screen, /austa_mark_listing_messages_read/);
});

test('Android service-record IDs use native Expo secure randomness rather than missing Hermes crypto', () => {
  assert.match(account, /import \* as Crypto from 'expo-crypto'/);
  assert.match(account, /const uuid=\(\)=>Crypto\.randomUUID\(\)/);
  assert.doesNotMatch(account, /globalThis\.crypto/);
  assert.match(account, /key=key\|\|uuid\(\);await SecureStore\.setItemAsync/);
  assert.match(account, /rpc\('create_vehicle_service_record',\{p_request_id:key,p_vehicle_id:vehicle.id,p_record:input\}/);
});

test('Production vanity URL requires the exact Production public client key and preserves TEST isolation', () => {
  const vm = require('node:vm');
  const start = supabase.indexOf('export function validSupabaseRuntime(');
  const end = supabase.indexOf('/** Uses only the public anon key', start);
  assert.ok(start >= 0 && end > start);
  // Isolate the actual function; remove only its known TypeScript annotations.
  const fn = supabase.slice(start, end).replace('export function', 'function')
    .replace('url: string, key: string', 'url, key')
    .replace('): boolean {', ') {')
    .replace(' as { ref?: string; role?: string; exp?: number }', '');
  const verified = vm.runInNewContext(
    fn + ';validSupabaseRuntime',
    { URL, atob, Date, process: { env: {} }, TEST_SUPABASE_URL: 'https://xnhxneziasqthkhhntkv.supabase.co' },
  );
  const key = (ref, role='anon', exp=4102444800) => 'e30.' + Buffer.from(JSON.stringify({ ref, role, exp })).toString('base64url') + '.signature';
  const vanity = 'https://a-usta.supabase.co';
  const canonical = 'https://yafpnqcoyvoclmxdlxxc.supabase.co';
  const testUrl = 'https://xnhxneziasqthkhhntkv.supabase.co';
  const production = key('yafpnqcoyvoclmxdlxxc');
  assert.equal(verified(vanity, production, 'production'), true);
  assert.equal(verified(vanity+'/', production, 'production'), true);
  assert.equal(verified(canonical, production, 'production'), true);
  assert.equal(verified(vanity, key('a-usta'), 'production'), false);
  assert.equal(verified(vanity, key('xnhxneziasqthkhhntkv'), 'production'), false);
  assert.equal(verified(vanity, key('yafpnqcoyvoclmxdlxxc', 'service_role'), 'production'), false);
  assert.equal(verified(vanity+'?bad=1', production, 'production'), false);
  assert.equal(verified(vanity+'/auth/v1', production, 'production'), false);
  assert.equal(verified(vanity, production, 'test'), false);
  assert.equal(verified(testUrl, key('xnhxneziasqthkhhntkv'), 'test'), true);
});
