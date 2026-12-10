const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const web = read('index.html');
const mobile = read('mobile/src/components/ServiceScreens.tsx');
const mobileApi = read('mobile/src/lib/service-orders.ts');
const rentalWeb = read('assets/account/personal-account.js');
const rentalMobile = read('mobile/src/components/RentalReservations.tsx');
const orderApi = read('backend/a-usta56/src/routes/service-orders.ts');
const tariffApi = read('backend/a-usta56/src/routes/provider-service-tariffs.ts');

test('service-order forms keep the prior flow independent from tariff selection', () => {
  const webForm = web.slice(web.indexOf('function openProtected('), web.indexOf('function lockOldUstaUI('));
  assert.doesNotMatch(web, /requestProviderTariff|\/provider-service-tariffs\/catalog/);
  assert.doesNotMatch(webForm, /data-tariff|selectedTariff|selectedEstimate|pricing_service_code/);
  assert.doesNotMatch(mobile, /loadApprovedProviderTariffs|estimateProviderTariff|selectedRate/);
  assert.doesNotMatch(mobileApi, /provider-service-tariffs|pricing_tariff_id|pricing_service_code/);
  assert.match(orderApi, /const discovered = \(discoveredProviders \?\? \[\]\) as MatchingProvider\[\]/);
  assert.doesNotMatch(orderApi, /selectedProviderId/);
});

test('Rent a Car keeps daily booking and handover without an added duration price preview', () => {
  assert.match(rentalWeb, /austa_rental_create_booking/);
  assert.match(rentalWeb, /daily_price/);
  assert.match(rentalWeb, /rental_handover|handover/i);
  assert.doesNotMatch(rentalWeb, /updateRentalPreview|Elanın real günlük tarifi üzrə ilkin hesab/);
  assert.match(rentalMobile, /austa_rental_create_booking/);
  assert.match(rentalMobile, /daily_price/);
  assert.doesNotMatch(rentalMobile, /estimateRentalDailyTotal|günlük qiymət hesabı/);
});

test('provider tariff approval remains a separate verified admin workflow with no seeded real rates', () => {
  assert.match(tariffApi, /verification_status !== "verified"/);
  assert.match(tariffApi, /\/admin\/provider-service-tariffs/);
  assert.match(tariffApi, /decision === "approve"/);
  assert.match(tariffApi, /decision === "reject"/);
  assert.match(tariffApi, /decision === "retire"/);
  assert.match(tariffApi, /provider_service_tariff_history/);
  const tariffMigration = read('supabase/migrations/20261209120000_v424_provider_service_tariffs.sql');
  assert.doesNotMatch(tariffMigration, /INSERT\s+INTO\s+public\.provider_service_tariffs/i);
});
