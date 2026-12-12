'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const js = read('assets/marketplace/listing-detail-v426.js');
const css = read('assets/marketplace/listing-detail-v426.css');
const html = read('index.html');
const cards = read('assets/marketplace/listing-cards.js');

test('V4.26 assets are imported once and activate only on an independent detail URL', () => {
  assert.equal((html.match(/listing-detail-v426\.js/g) || []).length, 1);
  assert.equal((html.match(/listing-detail-v426\.css/g) || []).length, 1);
  assert.match(js, /searchParams\.get\('austa_detail'\)\s*===\s*'1'/);
  assert.match(js, /austaMainHeader/);
  assert.match(js, /austaV351TopAd/);
  assert.match(css, /#austaFinalListingPage\.austa-v426-detail/);
  assert.match(cards, /target="_blank"/);
  assert.match(cards, /rel="noopener"/);
  assert.match(cards, /searchParams\.set\('austa_detail','1'\)/);
});

test('V4.26 reuses the existing real detail, favorite, phone, report, price-history and message contracts', () => {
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

test('V4.26 CSS keeps the detail layout responsive and sticky sidebar desktop-only', () => {
  assert.match(css, /@media\s*\(max-width:\s*900px\)[\s\S]*?austa-final-side-sticky\{position:static/);
  assert.match(css, /austa-v36-spec-row\{grid-template-columns:1fr/);
  assert.match(css, /austa-final-wrap/);
  assert.match(css, /austa-v36-heading-row/);
});

test('V4.26 title year formatting is correctly parsed and source-driven', () => {
  assert.match(js, /\^\d\{4\}\$/);
  assert.match(js, /austa-v38-title-facts/);
  assert.doesNotMatch(js, /Date\.now\(\).*title/i);
});

test('V4.26 restores the shared A-USTA header and late-created top advertisement when detail closes', () => {
  assert.match(js, /restoreRemovedPages/);
  assert.match(js, /state\.header\.parent\.insertBefore/);
  assert.match(js, /moveAdIntoPage/);
  assert.match(js, /austaV351TopAd/);
});

test('V4.26 breadcrumb uses real vehicle brand/model and existing category filter API', () => {
  assert.match(fs.readFileSync(path.join(root, 'assets/marketplace/listing-detail-v426.js'), 'utf8'), /AUSTA_V151_MARKETPLACE/);
  assert.match(fs.readFileSync(path.join(root, 'assets/marketplace/listing-detail-v426.js'), 'utf8'), /openCategory\(type, filters\)/);
  const source = fs.readFileSync(path.join(root, 'assets/marketplace/listing-detail-v426.js'), 'utf8');
  assert.match(source, /const brandValue = typeof item\.brand/);
  assert.match(source, /source === 'vehicle'.*item\.listing_type === 'rent'/);
  assert.match(source, /source === 'marketplace'.*item\.category/);
  assert.match(source, /source === 'service_provider'.*item\.provider_type/);
  assert.match(source, /source === 'auto_dealer'.*'dealer'/);
  assert.match(fs.readFileSync(path.join(root, 'assets/marketplace/listing-detail-v426.css'), 'utf8'), /austa-v426-breadcrumb/);
});
