'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const js = read('assets/marketplace/listing-detail-v36.js');
const css = read('assets/marketplace/listing-detail-v36.css');
const html = read('index.html');
const cards = read('assets/marketplace/listing-cards.js');

test('V4.26 is consolidated into the already-loaded V3.6 assets without new HTML imports', () => {
  assert.equal((html.match(/assets\/marketplace\/listing-detail-v36\.js/g) || []).length, 1);
  assert.equal((html.match(/assets\/marketplace\/listing-detail-v36\.css/g) || []).length, 1);
  assert.doesNotMatch(html, /listing-detail-v426\.(?:js|css)/);
  assert.equal(fs.existsSync(path.join(root, 'assets/marketplace/listing-detail-v426.js')), false);
  assert.equal(fs.existsSync(path.join(root, 'assets/marketplace/listing-detail-v426.css')), false);
  assert.match(js, /\/\* V4\.26 integration start \*\//);
  assert.match(js, /searchParams\.get\('austa_detail'\)\s*===\s*'1'/);
  assert.match(js, /austaMainHeader/);
  assert.match(js, /austaV351TopAd/);
  assert.match(css, /#austaFinalListingPage\.austa-v426-detail/);
  assert.match(cards, /target="_blank"/);
  assert.match(cards, /rel="noopener"/);
  assert.match(cards, /searchParams\.set\('austa_detail','1'\)/);
});

test('V4.26 reuses the existing detail, favorite, phone, report, price-history and seller-message contracts', () => {
  assert.match(html, /AUSTA_LISTING_DETAIL\.install/);
  assert.match(js, /austa-v426-detail/);
  assert.match(html, /austa_get_listing_detail_metadata/);
  assert.match(html, /austa_get_listing_seller_registered_at/);
  assert.match(html, /austa_get_public_seller_avatar/);
  assert.match(html, /data-favorite-source/);
  assert.match(html, /data-austa-phone/);
  assert.match(html, /data-v36-report/);
  assert.match(html, /data-v36-price-history/);
  assert.match(html, /austa_open_listing_conversation/);
  assert.doesNotMatch(js, /\.insert\s*\(/);
  assert.doesNotMatch(js, /\.update\s*\(/);
});

test('V4.26 layout stays responsive and seller sidebar becomes non-sticky below desktop width', () => {
  assert.match(css, /@media\s*\(max-width:900px\)[\s\S]*?\.austa-final-side-sticky\{position:static!important/);
  assert.match(css, /\.austa-v36-spec-row\{grid-template-columns:1fr!important/);
  assert.match(css, /austa-final-wrap/);
  assert.match(css, /austa-v36-heading-row/);
});

test('V4.26 title facts remain server-backed, source-driven and safely de-duplicated', () => {
  assert.match(js, /\^\d\{4\}\$/);
  assert.match(js, /austa-v38-title-facts/);
  assert.doesNotMatch(js, /Date\.now\(\).*title/i);
});

test('V4.26 restores the shared A-USTA header and late-created top advertisement', () => {
  assert.match(js, /restoreRemovedPages/);
  assert.match(js, /state\.header\.parent\.insertBefore/);
  assert.match(js, /moveAdIntoPage/);
  assert.match(js, /austaV351TopAd/);
});

test('V4.26 breadcrumb uses real category data and the existing marketplace filter route', () => {
  assert.match(js, /AUSTA_V151_MARKETPLACE/);
  assert.match(js, /openCategory\(type, filters\)/);
  assert.match(js, /const brandValue = typeof item\.brand/);
  assert.match(js, /source === 'vehicle'.*item\.listing_type === 'rent'/);
  assert.match(js, /source === 'marketplace'.*item\.category/);
  assert.match(js, /source === 'service_provider'.*item\.provider_type/);
  assert.match(js, /source === 'auto_dealer'.*'dealer'/);
  assert.match(css, /austa-v426-breadcrumb/);
});

test('V4.26 presentation observer is inert in the browserless V3.6 catalog test environment', () => {
  const start = js.indexOf('/* Category-specific optional equipment for V3.6 listing create/edit forms. */');
  assert.notEqual(start, -1);
  const context = { window: {} };
  assert.doesNotThrow(() => vm.runInNewContext(js.slice(start), context));
  assert.ok(context.window.AUSTA_LISTING_EQUIPMENT_V36);
});
