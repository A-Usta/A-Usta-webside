import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const TEST_REF = 'xnhxneziasqthkhhntkv';
export const TEST_URL = `https://${TEST_REF}.supabase.co`;
export const TEST_RENDER = 'https://austa-v40-m7-test-api.onrender.com';
export const CATEGORY_PLAN = Object.freeze([
  'cars', 'rent', 'dealer', 'parts', 'accessories', 'moto', 'special', 'bus',
  'water', 'caravan', 'trailer', 'plate', 'service', 'usta', 'leasing',
  'insurance', 'sober_driver',
]);
export const SOURCES = Object.freeze({
  cars: 'vehicle_listings', rent: 'vehicle_listings',
  dealer: 'auto_dealer_listings',
  parts: 'marketplace_listings', accessories: 'marketplace_listings',
  moto: 'marketplace_listings', special: 'marketplace_listings',
  bus: 'marketplace_listings', water: 'marketplace_listings',
  caravan: 'marketplace_listings', trailer: 'marketplace_listings',
  plate: 'marketplace_listings',
  service: 'service_provider_listings', usta: 'service_provider_listings',
  leasing: 'service_provider_listings', insurance: 'service_provider_listings',
  sober_driver: 'service_provider_listings',
});
const MEDIA = Object.freeze({
  vehicle_listings: { table: 'listing_media', bucket: 'listing-media' },
  marketplace_listings: { table: 'marketplace_listing_media', bucket: 'marketplace-media' },
  service_provider_listings: { table: 'service_provider_media', bucket: 'provider-media' },
  auto_dealer_listings: { table: 'auto_dealer_media', bucket: 'auto-dealer-media' },
});
const PRODUCTION_REFS = new Set(['yafpnqcoyvoclmxdlxxc']);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const RUN_ID = randomUUID();
const results = [];
const createdUsers = [];
const createdListings = new Map();
let browser;
let contextA;
let contextB;
let localServer;
let fixtureDir;

export function parseJwtClaims(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw new Error('JWT_FORMAT');
  try { return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')); }
  catch { throw new Error('JWT_FORMAT'); }
}
export function validateTestCredentials(env) {
  const url = env.AUSTA_V414_TEST_SUPABASE_URL;
  const render = env.AUSTA_V414_TEST_RENDER_URL;
  if (url !== TEST_URL || render !== TEST_RENDER) throw new Error('TEST_TARGET_MISMATCH');
  const anon = parseJwtClaims(env.AUSTA_V414_TEST_ANON_KEY);
  const service = parseJwtClaims(env.AUSTA_V414_TEST_SERVICE_KEY);
  const now = Math.floor(Date.now() / 1000);
  if (PRODUCTION_REFS.has(anon.ref) || PRODUCTION_REFS.has(service.ref)) throw new Error('PRODUCTION_BLOCKED');
  if (anon.ref !== TEST_REF || anon.role !== 'anon' || anon.iss !== 'supabase' || !Number.isFinite(anon.exp) || anon.exp <= now) throw new Error('ANON_KEY_REJECTED');
  if (service.ref !== TEST_REF || service.role !== 'service_role' || service.iss !== 'supabase' || !Number.isFinite(service.exp) || service.exp <= now) throw new Error('SERVICE_KEY_REJECTED');
  return Object.freeze({ url, render, anonKey: env.AUSTA_V414_TEST_ANON_KEY, serviceKey: env.AUSTA_V414_TEST_SERVICE_KEY });
}
export function safeCategoryError(error) {
  const code = String(error?.code || error?.message || 'E2E_STEP_FAILED').toUpperCase();
  if (/JWT|TOKEN|SECRET|PASSWORD|AUTHORIZATION|APIKEY|BEARER/.test(code)) return 'AUTH_OR_SECRET_REDACTED';
  if (/SELLER|VERIF|PROFILE|PERMISSION|42501|401|403/.test(code)) return 'SELLER_OR_RLS_POLICY';
  if (/MEDIA|STORAGE|BUCKET|VIDEO|IMAGE/.test(code)) return 'MEDIA_PIPELINE';
  if (/TIMEOUT|NAVIGATION|BROWSER/.test(code)) return 'BROWSER_OR_TIMEOUT';
  if (/^[A-Z0-9_ -]{1,72}$/.test(code)) return code.replace(/\s+/g, '_');
  return 'E2E_STEP_FAILED';
}
function assertSafeTargets(config) {
  if (config.url !== TEST_URL || config.render !== TEST_RENDER) throw new Error('TEST_TARGET_MISMATCH');
  if (new URL(config.url).hostname.split('.')[0] !== TEST_REF) throw new Error('PRODUCTION_BLOCKED');
}
function authAdminHeaders(key) {
  return { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
}
async function adminCreate(config, actor) {
  const email = `v414.${RUN_ID}.${actor}@example.invalid`;
  const password = randomBytes(36).toString('base64url');
  const response = await fetch(`${config.url}/auth/v1/admin/users`, {
    method: 'POST', headers: authAdminHeaders(config.serviceKey),
    body: JSON.stringify({ email, password, email_confirm: true,
      user_metadata: { austa_v414_run_id: RUN_ID, austa_v414_actor: actor } }),
    redirect: 'error',
  });
  if (!response.ok) throw new Error(`AUTH_CREATE_${response.status}`);
  const payload = await response.json();
  if (!payload?.id || payload.email !== email) throw new Error('AUTH_CREATE_CONTRACT');
  const user = { id: payload.id, email, password, actor };
  createdUsers.push(user);
  return user;
}
async function adminDelete(config, user) {
  const response = await fetch(`${config.url}/auth/v1/admin/users/${encodeURIComponent(user.id)}`, {
    method: 'DELETE', headers: authAdminHeaders(config.serviceKey), redirect: 'error',
  });
  if (![200, 204, 404].includes(response.status)) throw new Error(`AUTH_DELETE_${response.status}`);
  user.password = null;
  user.email = null;
}
async function login(page, user) {
  const response = await page.evaluate(async ({ email, password }) => {
    if (!window.AUSTA_SUPABASE || window.AUSTA_RUNTIME_ENV !== 'test') return { ok: false, code: 'TEST_CLIENT_MISSING' };
    const { data, error } = await window.AUSTA_SUPABASE.auth.signInWithPassword({ email, password });
    if (error || !data?.session?.user?.id) return { ok: false, code: error?.status ? `AUTH_${error.status}` : 'AUTH_LOGIN_FAILED' };
    return { ok: true, id: data.session.user.id };
  }, { email: user.email, password: user.password });
  if (!response.ok || response.id !== user.id) throw new Error(response.code || 'AUTH_SUBJECT_MISMATCH');
  return response.id;
}
const MIME = Object.freeze({
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.mp4': 'video/mp4', '.woff2': 'font/woff2',
});
async function startStaticServer() {
  localServer = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      const relative = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
      const file = path.resolve(ROOT, `.${relative}`);
      if (!file.startsWith(`${ROOT}${path.sep}`) && file !== path.join(ROOT, 'index.html')) throw new Error('PATH');
      const body = await readFile(file);
      response.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
      response.end(body);
    } catch { response.writeHead(404); response.end(); }
  });
  await new Promise((resolve, reject) => {
    localServer.once('error', reject);
    localServer.listen(0, '127.0.0.1', resolve);
  });
  return `http://127.0.0.1:${localServer.address().port}/?austa_env=test`;
}
async function configurePage(context, config, home) {
  await context.addInitScript(({ anon }) => sessionStorage.setItem('austa:test:anon-key:v1', anon), { anon: config.anonKey });
  await context.route('https://yafpnqcoyvoclmxdlxxc.supabase.co/**', route => route.abort());
  await context.route('https://a-usta-webside.onrender.com/**', route => route.abort());
  const page = await context.newPage();
  const prodCalls = [];
  const listingInserts = [];
  page.on('request', request => {
    const host = new URL(request.url()).hostname;
    if (host === 'yafpnqcoyvoclmxdlxxc.supabase.co' || host === 'a-usta-webside.onrender.com') prodCalls.push(host);
  });
  page.on('response', async response => {
    try {
      const request = response.request();
      const url = new URL(response.url());
      const source = url.pathname.match(/^\/rest\/v1\/(vehicle_listings|marketplace_listings|service_provider_listings|auto_dealer_listings)$/)?.[1];
      if (source && request.method() === 'POST' && response.ok()) {
        const rows = await response.json();
        for (const row of Array.isArray(rows) ? rows : [rows]) {
          const owner = row?.owner_id || page.__austaTestOwner;
          if (row?.id && owner) listingInserts.push({ source, id: row.id, owner, status: row.status });
        }
      }
    } catch {}
  });
  await page.goto(home, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.AUSTA_RUNTIME_ENV === 'test' && window.AUSTA_V153C?.categories && window.AUSTA_SERVICE_COMPANY_V37, { timeout: 60000 });
  if (prodCalls.length) throw new Error('PRODUCTION_REQUEST_BLOCKED');
  return { page, prodCalls, listingInserts };
}
async function renderHealth(config) {
  assertSafeTargets(config);
  const response = await fetch(`${config.render}/health`, { redirect: 'error', signal: AbortSignal.timeout(25000) });
  if (!response.ok) throw new Error(`RENDER_HEALTH_${response.status}`);
  const body = await response.json();
  if (body.status !== 'ok') throw new Error('RENDER_HEALTH_CONTRACT');
}
function mediaSource(source) { return MEDIA[source]; }
async function queryOwned(page, source, owner, marker, type) {
  return page.evaluate(async ({ source, owner, marker, type }) => {
    const client = window.AUSTA_SUPABASE;
    const columns = source === 'vehicle_listings'
      ? 'id,owner_id,status,description,listing_type,brand,model,year,mileage,body_type,fuel_type,transmission,engine,color,price,daily_price,deposit,region,district,address,phone,contact_name,details,engine_volume,horsepower,drivetrain,vehicle_condition,seats,damage_condition,market,barter_available,credit_available,vin_public,has_video'
      : '*';
    const { data, error } = await client.from(source).select(columns).eq('owner_id', owner).limit(1000);
    if (error || !Array.isArray(data)) throw new Error('OWNER_READ_FAILED');
    if (source === 'vehicle_listings') return data.find(row => type === 'cars'
      ? row.description === marker : row.description === marker && row.listing_type === 'rent') || null;
    if (source === 'marketplace_listings') return data.find(row => row.description === marker && row.category === type) || null;
    if (source === 'service_provider_listings') return data.find(row => (row.about === marker || row.description === marker)
      && (row.details?.service_category === type || row.provider_type === type || type === 'service' && row.provider_type === 'service')) || null;
    return data.find(row => row.about === marker || row.dealer_name === marker) || null;
  }, { source, owner, marker, type });
}
async function fillForm(page, type, marker) {
  await page.evaluate(type => window.AUSTA_V153C.open(type), type);
  await page.locator('#austaV153CFields').waitFor({ state: 'visible', timeout: 15000 });
  await page.waitForFunction(type => document.querySelector('#austaV153CCategory')?.value === type
    && document.querySelectorAll('#austaV153CFields [data-v153c-key]').length > 0, type, { timeout: 15000 });
  if (type === 'cars' || type === 'rent') {
    const pair = await page.evaluate(() => {
      const catalog = window.AUSTA_VEHICLE_CATALOG;
      if (!catalog?.brands || !catalog?.models) return null;
      for (const brand of catalog.brands) {
        const actual = catalog.resolveBrand?.(brand) || brand;
        const models = catalog.models[actual];
        if (Array.isArray(models) && models.length) return { brand, model: models[0] };
      }
      return null;
    });
    if (!pair) throw new Error('VEHICLE_CATALOG_PAIR_MISSING');
    const brand = page.locator('#austaV153CFields [data-v153c-key="brand"]');
    await brand.click();
    await page.locator('.austa-v169-dialog .austa-v169-search').fill(pair.brand);
    await page.locator('.austa-v169-dialog .austa-v169-option').filter({ hasText: pair.brand }).first().click();
    await page.locator('.austa-v169-dialog .austa-v169-search').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('.austa-v169-dialog .austa-v169-search').fill(pair.model);
    await page.locator('.austa-v169-dialog .austa-v169-option').filter({ hasText: pair.model }).first().click();
  }
  if (type === 'cars') {
    await page.locator('#austaV153CFields [data-sale-attribute="barter_available"]').check();
    await page.locator('#austaV153CFields [data-sale-attribute="credit_available"]').check();
    await page.locator('#austaV153CFields [data-austa-vin-public]').check();
  }
  const fields = await page.evaluate(type => window.AUSTA_V153C.categories[type].fields.map(field => ({ key: field[0], kind: field[2] })), type);
  const missingControls = [];
  for (const field of fields) {
    const selector = `#austaV153CFields [data-v153c-key="${field.key}"]`;
    const control = page.locator(selector).first();
    if (!(await control.count())) { missingControls.push(field.key); continue; }
    const tag = await control.evaluate(node => node.tagName.toLowerCase());
    if (tag === 'select') {
      const options = await control.locator('option').evaluateAll(nodes => nodes.map(node => node.value).filter(Boolean));
      if (options.length) await control.selectOption(options[0]);
      continue;
    }
    if (field.kind === 'checklist') {
      const first = page.locator(`#austaV153CFields [data-v37-choice="${field.key}"]`).first();
      if (await first.count()) await first.check();
      continue;
    }
    if (['brand', 'model'].includes(field.key) && (type === 'cars' || type === 'rent')) continue;
    const inputType = await control.getAttribute('type');
    if (inputType === 'checkbox') {
      if (field.key === 'vin_public' || field.key === 'credit_available' || field.key === 'barter_available') await control.check().catch(() => {});
      continue;
    }
    if (await control.getAttribute('readonly') !== null) continue;
    let value = marker;
    if (inputType === 'number') value = field.key === 'year' ? '2020' : field.key.includes('term') || field.key.includes('month') ? '12' : '1';
    if (inputType === 'email') value = 'v414@example.invalid';
    if (inputType === 'url') value = 'https://example.invalid';
    if (inputType === 'tel' || field.key === 'phone' || field.key === 'message_contact') value = '+994501234567';
    if (field.key === 'vin') value = '1HGCM82633A004352';
    if (['name', 'company_name', 'dealer_name', 'service_name', 'service_name'].includes(field.key)) value = marker;
    if (['city', 'region', 'region_address', 'service_area', 'address', 'district'].includes(field.key)) value = 'Bakı';
    await control.fill(value).catch(() => {});
  }
  if (missingControls.length) throw new Error('FORM_FIELD_MISSING');
  // Existing vehicle technical selectors and car-only barter/credit fields.
  for (const control of await page.locator('#austaV153CFields input[type="number"], #austaV153CFields textarea').all()) {
    const value = await control.inputValue().catch(() => '');
    if (!value) await control.fill('1').catch(() => {});
  }
  const emptyFields = await page.evaluate(type => window.AUSTA_V153C.categories[type].fields
    .filter(([, , kind]) => kind !== 'checklist')
    .filter(([key]) => {
      const node = document.querySelector(`#austaV153CFields [data-v153c-key="${CSS.escape(key)}"]`);
      return !node || !String(node.value || '').trim();
    }).map(([key]) => key), type);
  if (emptyFields.length) throw new Error('FORM_QUESTION_NOT_FILLED');
  const equipment = page.locator('#austaV153CFields [data-v36-equipment-choice]').first();
  if (await equipment.count()) await equipment.check();
  const imageInput = page.locator('#austaV153DImages');
  if (await imageInput.count()) await imageInput.setInputFiles(path.join(fixtureDir, 'pixel.png'));
  const videoInput = page.locator('#austaV153DVideo');
  if (type !== 'plate' && await videoInput.count()) await videoInput.setInputFiles(path.join(ROOT, 'assets/homepage/austa-usa-order-wide.mp4'));
}
async function publishThroughUI(page) {
  await page.locator('#austaV153CSave').click();
  await page.getByRole('dialog', { name: 'Elana ön baxış' }).waitFor({ state: 'visible', timeout: 20000 });
  await page.getByRole('button', { name: 'Elanı yayımla', exact: true }).click();
  await page.waitForFunction(() => !document.getElementById('austaV153COverlay'), { timeout: 60000 });
}
async function verifyEditAndPersist(page, record, type, marker, source) {
  const editItem = { ...record, __austa_table: source };
  const edited = `${marker}-EDITED`;
  await page.evaluate(item => window.AUSTA_V153C.edit(item), editItem);
  await page.locator('#austaV153CFields').waitFor({ state: 'visible', timeout: 20000 });
  const editKey = source === 'service_provider_listings' && ['leasing', 'insurance', 'sober_driver'].includes(type)
    ? 'description' : source === 'auto_dealer_listings' || ['service', 'usta'].includes(type) ? 'about' : 'description';
  const input = page.locator(`#austaV153CFields [data-v153c-key="${editKey}"]`).first();
  if (await input.count()) await input.fill(edited);
  // Media edit actions use the product media manager, with real TEST Storage and RLS.
  await page.locator('#austaV153CMediaBox').waitFor({ state: 'visible', timeout: 30000 });
  const imageInput = page.locator('#austaV153DImages');
  if (await imageInput.count()) {
    await imageInput.setInputFiles([path.join(fixtureDir, 'pixel.png'), path.join(fixtureDir, 'pixel-2.png')]);
    const upload = page.getByRole('button', { name: 'Yeni medianı yüklə', exact: true });
    if (await upload.isEnabled()) {
      await upload.click();
      await page.getByText('Media dəyişiklikləri saxlanıldı.').waitFor({ timeout: 60000 });
    }
  }
  await page.locator('#austaV153CSave').click();
  await page.waitForFunction(() => !document.getElementById('austaV153COverlay'), { timeout: 60000 });
  const reread = await queryOwned(page, source, record.owner_id, edited, type);
  if (!reread) throw new Error('EDIT_READBACK_FAILED');
  const media = mediaSource(source);
  const rows = await page.evaluate(async ({ table, id }) => {
    const { data, error } = await window.AUSTA_SUPABASE.from(table).select('*').eq('listing_id', id).order('sort_order');
    if (error || !Array.isArray(data)) throw new Error('MEDIA_READ_FAILED');
    return data;
  }, { table: media.table, id: record.id });
  const images = rows.filter(row => row.media_type === 'image');
  const videos = rows.filter(row => row.media_type === 'video');
  if (images.length < 2) throw new Error('MULTI_IMAGE_READBACK_FAILED');
  if (type !== 'plate' && videos.length < 1) throw new Error('VIDEO_READBACK_FAILED');
  if (images.length >= 2) {
    const cards = page.locator('#austaV153CMediaBox .austa-media-manager-card');
    const secondImageIndex = await cards.evaluateAll(nodes => nodes.findIndex(node => node.textContent.includes('Şəkil') && !node.textContent.includes('Video')));
    const secondImage = cards.nth(secondImageIndex);
    const coverButton = secondImage.getByRole('button', { name: 'Əsas şəkil et', exact: true });
    if (await coverButton.count()) {
      await coverButton.click();
      await page.getByText('Media dəyişiklikləri saxlanıldı.').waitFor({ timeout: 30000 });
    }
    const videoCard = cards.filter({ hasText: 'Video' }).first();
    const earlier = videoCard.getByRole('button', { name: '← Əvvələ', exact: true });
    if (await earlier.count() && await earlier.isEnabled()) {
      await earlier.click();
      await page.getByText('Media dəyişiklikləri saxlanıldı.').waitFor({ timeout: 30000 });
    }
  }
  const finalMedia = await page.evaluate(async ({ table, id }) => {
    const { data, error } = await window.AUSTA_SUPABASE.from(table).select('*').eq('listing_id', id).order('sort_order');
    if (error || !Array.isArray(data)) throw new Error('MEDIA_FINAL_READ_FAILED');
    return data;
  }, { table: media.table, id: record.id });
  const chosenCover = images.find((row, index) => index === 1)?.id;
  if (!chosenCover || !finalMedia.some(row => row.media_type === 'image' && row.is_cover && row.id === chosenCover)) throw new Error('COVER_READBACK_FAILED');
  if (type !== 'plate' && finalMedia[0]?.media_type !== 'video') throw new Error('MEDIA_ORDER_ACTION_NOT_CONFIRMED');
  if (finalMedia.some((row, index) => index && row.sort_order < finalMedia[index - 1].sort_order)) throw new Error('MEDIA_ORDER_READBACK_FAILED');
  return { record: reread, media: finalMedia };
}
async function assertOtherUserBlocked(pageA, pageB, record, type, source, expectedValue) {
  const result = await pageB.evaluate(async ({ source, id, type }) => {
    const column = source === 'vehicle_listings' || source === 'marketplace_listings' ? 'description' : 'about';
    const { data, error } = await window.AUSTA_SUPABASE.from(source).update({ [column]: 'AUSTA-V414-UNAUTHORIZED' }).eq('id', id).select('id');
    return { denied: Boolean(error) || !Array.isArray(data) || data.length === 0 };
  }, { source, id: record.id, type });
  if (!result.denied) throw new Error('CROSS_USER_WRITE_NOT_BLOCKED');
  const unchanged = await pageA.evaluate(async ({ source, id, expectedValue }) => {
    const column = source === 'vehicle_listings' || source === 'marketplace_listings' ? 'description' : 'about';
    const { data, error } = await window.AUSTA_SUPABASE.from(source).select(column).eq('id', id).single();
    return !error && data?.[column] === expectedValue;
  }, { source, id: record.id, expectedValue });
  if (!unchanged) throw new Error('CROSS_USER_MUTATION_CHANGED_ROW');
  return result;
}
async function deleteListingThroughProduct(page, listing) {
  const result = await page.evaluate(async ({ source, id }) => {
    const ok = await window.AUSTA_LISTING_MEDIA.deleteOwnedListing(source, id);
    return ok === true;
  }, listing);
  if (!result) throw new Error('LISTING_CLEANUP_FAILED');
}
async function collectOwnedListings(page, ownerId) {
  const found = await page.evaluate(async owner => {
    const sources = ['vehicle_listings', 'marketplace_listings', 'service_provider_listings', 'auto_dealer_listings'];
    const rows = [];
    for (const source of sources) {
      const { data, error } = await window.AUSTA_SUPABASE.from(source).select('id,owner_id').eq('owner_id', owner).limit(1000);
      if (error || !Array.isArray(data)) throw new Error('OWNER_CLEANUP_ENUMERATION_FAILED');
      rows.push(...data.map(row => ({ source, id: row.id, owner_id: row.owner_id })));
    }
    return rows;
  }, ownerId);
  for (const row of found) {
    if (row.owner_id !== ownerId || !row.id || !MEDIA[row.source]) throw new Error('CLEANUP_SCOPE_MISMATCH');
    createdListings.set(row.id, { source: row.source, id: row.id });
  }
}
async function cleanup(config, pageA, ownerId) {
  const failures = [];
  if (pageA) {
    if (ownerId) {
      try { await collectOwnedListings(pageA, ownerId); }
      catch { failures.push('owner-scoped-listing-enumeration'); }
    }
    for (const listing of [...createdListings.values()].reverse()) {
      try { await deleteListingThroughProduct(pageA, listing); }
      catch { failures.push('listing/media'); }
    }
  } else if (createdListings.size) failures.push('listing/media/no-authenticated-session');
  for (const user of [...createdUsers].reverse()) {
    try { await adminDelete(config, user); }
    catch { failures.push('test-auth-user'); }
  }
  return failures;
}
async function prepareFixtures() {
  fixtureDir = await mkdtemp(path.join(tmpdir(), 'austa-v414-fixtures-'));
  // Valid 1x1 PNG fixture; generated only in the OS temp folder.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2ioAAAAASUVORK5CYII=', 'base64');
  await writeFile(path.join(fixtureDir, 'pixel.png'), png, { flag: 'wx' });
  await writeFile(path.join(fixtureDir, 'pixel-2.png'), png, { flag: 'wx' });
}
async function main() {
  let config;
  let pageA;
  let pageB;
  let testOwnerId;
  let cleanupFailures = [];
  const fatal = [];
  try {
    config = validateTestCredentials(process.env);
    assertSafeTargets(config);
    await renderHealth(config);
    await prepareFixtures();
    const require = createRequire(path.join(ROOT, 'tests', 'package.json'));
    const { chromium } = require('playwright');
    browser = await chromium.launch({ headless: true });
    contextA = await browser.newContext();
    contextB = await browser.newContext();
    const [userA, userB] = await Promise.all([adminCreate(config, 'owner'), adminCreate(config, 'other')]);
    const home = await startStaticServer();
    const configuredA = await configurePage(contextA, config, home);
    pageA = configuredA.page;
    const configuredB = await configurePage(contextB, config, home);
    pageB = configuredB.page;
    if (configuredA.prodCalls.length || configuredB.prodCalls.length) throw new Error('PRODUCTION_REQUEST_BLOCKED');
    const ownerId = await login(pageA, userA);
    pageA.__austaTestOwner = ownerId;
    testOwnerId = ownerId;
    const otherId = await login(pageB, userB);
    if (ownerId !== userA.id || otherId !== userB.id) throw new Error('AUTH_SUBJECT_MISMATCH');
    await pageA.evaluate(async owner => {
      for (const source of ['vehicle_listings', 'marketplace_listings', 'service_provider_listings', 'auto_dealer_listings']) {
        const { data, error } = await window.AUSTA_SUPABASE.from(source).select('id').eq('owner_id', owner).limit(1);
        if (error || !Array.isArray(data) || data.length) throw new Error('TEST_OWNER_BASELINE_NOT_EMPTY');
      }
    }, ownerId);
    const runtime = await pageA.evaluate(() => ({ env: window.AUSTA_RUNTIME_ENV, categories: Object.keys(window.AUSTA_V153C.categories), api: window.AUSTA_ENVIRONMENT.apiBase() }));
    if (runtime.env !== 'test' || runtime.api !== TEST_RENDER || runtime.categories.length !== CATEGORY_PLAN.length || CATEGORY_PLAN.some(type => !runtime.categories.includes(type))) throw new Error('CATEGORY_OR_TEST_RUNTIME_MISMATCH');
    for (const type of CATEGORY_PLAN) {
      const source = SOURCES[type];
      const marker = `AUSTA-V414-${RUN_ID}-${type}`;
      try {
        await fillForm(pageA, type, marker);
        await publishThroughUI(pageA);
        const record = await queryOwned(pageA, source, ownerId, marker, type);
        if (!record?.id || record.owner_id !== ownerId || record.status !== 'active') throw new Error('PUBLISH_READBACK_FAILED');
        if (type === 'cars') {
          const carProof = await pageA.evaluate(async id => {
            const { data, error } = await window.AUSTA_SUPABASE.rpc('austa_get_owned_vehicle_listing_vin', { p_listing_id: id });
            return { vin: data, error: Boolean(error) };
          }, record.id);
          if (carProof.error || carProof.vin !== '1HGCM82633A004352' || record.barter_available !== true || record.credit_available !== true || record.vin_public !== true) throw new Error('VIN_BARTER_CREDIT_READBACK_FAILED');
        }
        createdListings.set(record.id, { source, id: record.id });
        const insert = configuredA.listingInserts.find(row => row.id === record.id && row.owner === ownerId && row.source === source);
        const expectedStaging = source === 'vehicle_listings' ? 'draft' : 'inactive';
        if (!insert || insert.status !== expectedStaging) throw new Error('STAGING_STATUS_NOT_CONFIRMED');
        const result = await verifyEditAndPersist(pageA, record, type, marker, source);
        await assertOtherUserBlocked(pageA, pageB, result.record, type, source, `${marker}-EDITED`);
        results.push({ type, status: 'PASS', final: 'staging/published/read/edit/media/rls' });
        console.log(`CATEGORY ${type}: PASS`);
      } catch (error) {
        try {
          const partial = await queryOwned(pageA, source, userA.id, marker, type);
          if (partial?.id && partial.owner_id === userA.id) createdListings.set(partial.id, { source, id: partial.id });
        } catch {}
        const safe = safeCategoryError(error);
        results.push({ type, status: /SELLER_OR_RLS_POLICY/.test(safe) ? 'BLOCKED' : 'FAIL', reason: safe });
        console.log(`CATEGORY ${type}: ${/SELLER_OR_RLS_POLICY/.test(safe) ? 'BLOCKED' : 'FAIL'} (${safe})`);
        // A form/API error may leave the UI open; reset it before the next category.
        await pageA.evaluate(() => { window.AUSTA_LISTING_PREVIEW?.cancel(); window.AUSTA_V153C?.close(); }).catch(() => {});
      }
    }
  } catch (error) {
    fatal.push(safeCategoryError(error));
    console.log(`RUNNER: BLOCKED (${fatal[0]})`);
  } finally {
    cleanupFailures = await cleanup(config, pageA, testOwnerId).catch(() => ['cleanup/top-level']);
    if (pageB) await pageB.close().catch(() => {});
    if (contextA) await contextA.close().catch(() => {});
    if (contextB) await contextB.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    if (localServer) await new Promise(resolve => localServer.close(resolve)).catch(() => {});
    if (fixtureDir) await rm(fixtureDir, { recursive: true, force: true }).catch(() => cleanupFailures.push('temporary-fixtures'));
    for (const user of createdUsers) { user.password = null; user.email = null; }
    console.log(`SUMMARY: ${results.filter(x => x.status === 'PASS').length}/17 PASS; ${results.filter(x => x.status === 'FAIL').length} FAIL; ${results.filter(x => x.status === 'BLOCKED').length + fatal.length} BLOCKED; CLEANUP ${cleanupFailures.length ? 'FAIL' : 'PASS'}`);
    if (cleanupFailures.length) console.log(`CLEANUP: FAIL (${cleanupFailures.join(',')})`);
    else console.log('CLEANUP: PASS');
  }
  if (fatal.length || cleanupFailures.length || results.length !== CATEGORY_PLAN.length || results.some(x => x.status !== 'PASS')) process.exitCode = 1;
}

const entry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (import.meta.url === entry) void main();
