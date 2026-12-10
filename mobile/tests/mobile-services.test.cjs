const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const app = read('App.tsx');
const screens = read('src/components/ServiceScreens.tsx');
const api = read('src/lib/service-orders.ts');
const config = read('app.config.js');

test('drawer keeps all five service destinations and CarCareKiosk stays external', () => {
  for (const key of ['mechanic_service','tow_service','cargo_service','locations','carcare']) assert.match(app, new RegExp(`key: '${key}'`));
  assert.match(app, /https:\/\/www\.carcarekiosk\.com\//);
  assert.match(app, /Linking\.openURL\(CARCARE_URL\)\.catch/);
  assert.match(app, /M4ServiceScreen/);
  assert.match(app, /M4ServiceLocationsScreen/);
});

test('service orders use the owner-authenticated API and existing idempotency field', () => {
  for (const route of ['/service-orders','/service-order-assignments','/price-offer','/evidence/${stage}','/price/${action}']) assert.ok(api.includes(route), route);
  assert.match(api, /work-report/);
  assert.match(api, /Authorization: `Bearer \$\{token\}`/);
  assert.match(api, /client_order_id/);
  assert.match(api, /EXPO_PUBLIC_SERVICE_API_URL/);
  assert.doesNotMatch(api, /service_role|SUPABASE_SERVICE_ROLE_KEY/i);
  assert.match(screens, /reconcileOrder\(client,clientId\)/);
  assert.match(screens, /Təkrar göndərilmədi/);
  assert.match(screens, /signInWithPassword/);
  assert.match(screens, /auth\.signUp/);
  assert.match(screens, /secureTextEntry/);
  assert.match(screens, /key==='tow_service'&&!clean\(destination\)/);
  assert.match(screens, /clean\(cargoType\)/);
  assert.match(screens, /evidence_files:files/);
  assert.match(screens, /Təsdiqlə/);
  assert.match(screens, /price_status==='offered'/);
  assert.doesNotMatch(screens, /loadApprovedProviderTariffs|estimateProviderTariff|selectedRate|parsedRateQuantity/);
  assert.doesNotMatch(api, /\/provider-service-tariffs\/catalog|pricing_service_code|provider_listing_id/);
  assert.match(screens, /estimated_price_min:null,estimated_price_max:null/);
  assert.match(screens, /price_status:'unknown' as const/);
  assert.match(screens, /dispatchServiceOrder\(client,created\.id\)/);
  assert.match(screens, /customerPriceAction\(client,orderId,action\)/);
  assert.match(screens, /providerPriceOffer\(client,assignment\.id,Number\(amount\)\)/);
  assert.doesNotMatch(screens, /Təxmini minimum \(AZN\)|Təxmini maksimum \(AZN\)/);
  assert.match(screens, /saveServiceWorkReport/);
  assert.match(screens, /İş hesabatını saxla/);
  assert.match(screens, /Dəyişdirilən hissələr/);
  assert.match(screens, /price_status==='confirmed'/);
  assert.match(screens, /təsdiqlənmiş məbləği saxlayır/);
  assert.doesNotMatch(screens, /setFinalPrices|finalPrices\[a\.id\]/);
  assert.match(screens, /values=\{\[\["card","Bank kartı"\],\["cash","Nağd"\]\]\}/);
  assert.match(screens, /payment_method:paymentMethod/);
  assert.match(screens, /Kartdan pul tutulmur/);
  assert.match(api, /payment_method: 'card' \| 'cash'/);
  assert.doesNotMatch(screens, /card_number|cvv|cvc/i);
  assert.match(screens, /BEFORE|AFTER/);
});

test('public nearby search uses the bounded provider RPC and native permission config', () => {
  assert.match(screens, /rpc\('discover_public_providers'/);
  assert.match(screens, /result_offset:next/);
  assert.match(screens, /const latRadius=radiusKm\/111,lonRadius=radiusKm\/\(111\*Math\.max\(\.2,Math\.cos\(region\.latitude\*Math\.PI\/180\)\)\)/);
  assert.match(screens, /requestForegroundPermissionsAsync/);
  assert.match(screens, /Marşrut qur/);
  assert.match(screens, /google\.com\/maps\/dir/);
  assert.match(screens, /austa_get_public_seller_avatar|discover_public_providers/);
  assert.doesNotMatch(screens, /geoapify\.com|api\.geoapify/i);
  assert.match(config, /expo-location/);
  assert.match(config, /react-native-maps/);
});
