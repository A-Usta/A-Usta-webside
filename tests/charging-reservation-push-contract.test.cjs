const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261208120000_charging_reservation_push_notifications.sql'), 'utf8');
const appLayout = fs.readFileSync(path.join(root, 'mobile/src/app/_layout.tsx'), 'utf8');
const account = fs.readFileSync(path.join(root, 'mobile/src/components/AccountScreens.tsx'), 'utf8');
const charging = fs.readFileSync(path.join(root, 'mobile/src/components/ChargingScreen.tsx'), 'utf8');

test('charging reservation lifecycle enqueues idempotent customer and operator notifications', () => {
  assert.match(migration, /AFTER INSERT OR UPDATE OF status ON public\.charging_reservations/);
  assert.match(migration, /austa_private\.enqueue_notification\(/);
  assert.match(migration, /charging-reservation:' \|\| NEW\.id::text \|\| ':created:customer/);
  assert.match(migration, /charging-reservation:' \|\| NEW\.id::text \|\| ':created:operator/);
  assert.match(migration, /customer, 'charging-reservation:/);
  assert.match(migration, /operator_owner, 'charging-reservation:/);
  assert.match(migration, /NEW\.status IS NOT DISTINCT FROM OLD\.status/);
  assert.match(migration, /REVOKE ALL ON FUNCTION austa_private\.notify_charging_reservation_event\(\) FROM PUBLIC,anon,authenticated/);
});

test('charging notification deep links accept only a reservation UUID and open reservation history', () => {
  assert.ok(migration.includes("target_path ~ '^/charging\\?reservation_id=[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'"));
  assert.ok(appLayout.includes('const chargingReservation = target.match(/^\\/charging\\?reservation_id='));
  assert.match(account, /path\.startsWith\('\/charging\?reservation_id='\)/);
  assert.match(charging, /setMode\('reservations'\)/);
});

test('rental reservation and handover status changes notify both participants with a scoped route', () => {
  assert.match(migration, /AFTER INSERT OR UPDATE OF status ON public\.rental_bookings/);
  assert.match(migration, /NEW\.customer_id, 'rental-booking:/);
  assert.match(migration, /NEW\.owner_id, 'rental-booking:/);
  assert.match(migration, /'active' THEN 'götürülmə mərhələsi başladı'/);
  assert.match(migration, /'completed' THEN 'təhvil-təslim tamamlandı'/);
  assert.ok(migration.includes("target_path ~ '^/rentals\\?booking_id="));
  assert.ok(appLayout.includes('const rentalBooking = target.match(/^\\/rentals\\?booking_id='));
  assert.match(account, /rental_id\?:string/);
  assert.match(account, /focusBookingId=\{params\.rental_id\}/);
});
