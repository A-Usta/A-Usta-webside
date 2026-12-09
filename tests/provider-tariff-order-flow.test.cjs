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
const chargingMobile = read('mobile/src/components/ChargingScreen.tsx');
const tariffApi = read('backend/a-usta56/src/routes/provider-service-tariffs.ts');
const orderApi = read('backend/a-usta56/src/routes/service-orders.ts');

test('WEB and MOBILE load authenticated active tariff options and server estimates', () => {
  assert.match(web, /requestProviderTariff\('\/provider-service-tariffs\/catalog\?service_code=mechanic_service'/);
  assert.match(web, /\/provider-service-tariffs\/\$\{encodeURIComponent\(selectedTariff\.provider_listing_id\)\}\/estimate/);
  assert.match(web, /pricing_service_code:selectedTariff\.service_code/);
  assert.match(web, /pricing_quantity:selectedQuantity/);
  assert.match(mobile, /loadApprovedProviderTariffs\(client,key\)/);
  assert.match(mobile, /estimateProviderTariff\(client,selectedRate,parsedRateQuantity\)/);
  assert.match(mobile, /provider_listing_id:selectedRate\.provider_listing_id/);
  assert.match(mobile, /pricing_service_code:selectedRate\.service_code/);
  assert.match(mobile, /pricing_quantity:quantity/);
  assert.match(mobileApi, /\/provider-service-tariffs\/catalog\?service_code=/);
  assert.match(mobileApi, /Authorization: `Bearer \$\{token\}`/);
});

test('tariff catalog and estimates require active verified providers; quote tariffs expose no price', () => {
  assert.match(tariffApi, /provider-service-tariffs\/catalog.*requireAuth/);
  assert.match(tariffApi, /provider-service-tariffs\/\:listingId\/estimate.*requireAuth/);
  assert.match(tariffApi, /verification_status !== "verified"/);
  assert.match(tariffApi, /row\.pricing_model === "quote"\) continue/);
  assert.match(tariffApi, /verifiedProviderListing\(row\.provider_listing_id\)/);
});

test('order creation recalculates selected rates server-side and dispatches only to that provider', () => {
  assert.match(orderApi, /body\.pricing_service_code !== serviceCategory/);
  assert.match(orderApi, /calculateTariffEstimate\(tariff as ProviderTariff, body\.pricing_quantity\)/);
  assert.match(orderApi, /pricing_tariff_id: tariffSnapshot\?\.id/);
  assert.match(orderApi, /verifiedProviderListing\(tariff\.provider_listing_id, tariff\.provider_owner_id\)/);
  assert.match(orderApi, /if \(selectedProviderId && provider\.provider_id !== selectedProviderId\) continue/);
});

test('rental daily duration preview uses the real listing rate and server remains authoritative', () => {
  assert.match(rentalWeb, /austa_rental_create_booking/);
  assert.match(rentalWeb, /const updateRentalPreview=\(\)=>/);
  assert.match(rentalWeb, /Number\(listing\?\.daily_price\)/);
  assert.match(rentalWeb, /Math\.ceil\(\(\+to-\+from\)\/86400000\)/);
  assert.match(rentalWeb, /Yekun məbləği server yenidən hesablayır/);
  assert.match(rentalMobile, /estimateRentalDailyTotal\(Number\(selectedListing\.daily_price\),from,to/);
  assert.match(rentalMobile, /austa_rental_create_booking/);
  assert.match(rentalMobile, /Yekun məbləği sifariş RPC-si yenidən hesablayır/);
  assert.match(chargingMobile, /station\.price_per_kwh/);
});

