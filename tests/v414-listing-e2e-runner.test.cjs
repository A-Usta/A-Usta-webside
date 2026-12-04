const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const runner = require('../backend/a-usta56/tools/v414-listing-e2e.mjs');

const root = path.resolve(__dirname, '..');
const ps = fs.readFileSync(path.join(root, 'backend/a-usta56/tools/v414-listing-e2e.ps1'), 'utf8');
const js = fs.readFileSync(path.join(root, 'backend/a-usta56/tools/v414-listing-e2e.mjs'), 'utf8');
const now = Math.floor(Date.now() / 1000) + 3600;
function jwt(claims) {
  return `header.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.signature`;
}
function env({ ref = runner.TEST_REF, role = 'anon', serviceRole = 'service_role', url = runner.TEST_URL, render = runner.TEST_RENDER, exp = now } = {}) {
  return {
    AUSTA_V414_TEST_SUPABASE_URL: url,
    AUSTA_V414_TEST_RENDER_URL: render,
    AUSTA_V414_TEST_ANON_KEY: jwt({ iss: 'supabase', ref, role, exp }),
    AUSTA_V414_TEST_SERVICE_KEY: jwt({ iss: 'supabase', ref, role: serviceRole, exp }),
  };
}

test('plan covers exactly the 17 supported listing category keys and fixed table mappings', () => {
  assert.equal(runner.CATEGORY_PLAN.length, 17);
  assert.equal(runner.SAMPLES_PER_CATEGORY, 5);
  assert.equal(runner.EXPECTED_SAMPLE_COUNT, 85);
  assert.equal(new Set(runner.CATEGORY_PLAN).size, 17);
  assert.deepEqual(Object.keys(runner.SOURCES).sort(), [...runner.CATEGORY_PLAN].sort());
  assert.ok(runner.CATEGORY_PLAN.every(category => ['vehicle_listings', 'marketplace_listings', 'service_provider_listings', 'auto_dealer_listings'].includes(runner.SOURCES[category])));
});

test('search filter fixtures resolve persisted top-level and JSON details values without fabricated defaults', () => {
  const cases = [
    ['cars', { brand: 'Toyota', details: {} }, { key: 'brand', value: 'Toyota' }],
    ['dealer', { dealer_name: 'Salon', details: {} }, { key: 'dealer_name', value: 'Salon' }],
    ['parts', { title: 'Filter', details: {} }, { key: 'title', value: 'Filter' }],
    ['moto', { region: 'Bakı', details: {} }, { key: 'region', value: 'Bakı' }],
    ['plate', { details: JSON.stringify({ plate_number: '10-AA-100' }) }, { key: 'plate_number', value: '10-AA-100' }],
    ['service', { specialty: 'Usta', details: {} }, { key: 'specialty', value: 'Usta' }],
    ['leasing', { details: { company_name: 'TEST şirkəti' } }, { key: 'company_name', value: 'TEST şirkəti' }],
  ];
  for (const [category, record, expected] of cases) assert.deepEqual(runner.resolveSearchFilterFixture(record, category), expected, category);
  assert.throws(() => runner.resolveSearchFilterFixture({ details: {} }, 'parts'), /SEARCH_FILTER_FIXTURE_VALUE_MISSING_parts_title/);
  assert.throws(() => runner.resolveSearchFilterFixture({}, 'unknown'), /SEARCH_FILTER_CATEGORY_UNMAPPED_unknown/);
});

test('staged runner defaults to one cars listing and caps work at the selected stage', () => {
  assert.equal(runner.parseStage([]), 'A');
  assert.deepEqual(runner.STAGES.A, [{ category: 'cars', samples: 1 }]);
  assert.equal(runner.STAGES.B.length, 17);
  assert.ok(runner.STAGES.B.every(item => item.samples === 1));
  assert.equal(runner.STAGES.C.length, 17);
  assert.equal(runner.STAGES.C.reduce((sum, item) => sum + item.samples, 0), 85);
  assert.equal(runner.parseStage(['--stage', 'B']), 'B');
  assert.throws(() => runner.parseStage(['--stage', 'D']), /STAGE_INVALID/);
});

test('accepts only unexpired TEST anon and service-role JWTs with exact fixed endpoints', () => {
  const config = runner.validateTestCredentials(env());
  assert.equal(config.url, runner.TEST_URL);
  assert.equal(config.render, runner.TEST_RENDER);
  for (const bad of [
    env({ url: 'https://yafpnqcoyvoclmxdlxxc.supabase.co' }),
    env({ render: 'https://a-usta-webside.onrender.com' }),
    env({ ref: 'yafpnqcoyvoclmxdlxxc' }),
    env({ role: 'service_role' }),
    env({ serviceRole: 'anon' }),
    env({ exp: 1 }),
  ]) assert.throws(() => runner.validateTestCredentials(bad));
});

test('rejects malformed/missing credentials before network calls', () => {
  assert.throws(() => runner.validateTestCredentials({}), /TEST_TARGET_MISMATCH/);
  const bad = env();
  bad.AUSTA_V414_TEST_SERVICE_KEY = 'not-a-jwt';
  assert.throws(() => runner.validateTestCredentials(bad), /JWT_FORMAT/);
});

test('sanitizes errors to bounded reason codes', () => {
  for (const secret of ['eyJhbGciOiJIUzI1NiJ9.private.secret', 'Bearer super-secret-token', 'password=do-not-print']) {
    assert.doesNotMatch(runner.safeCategoryError(new Error(secret)), /private|super-secret|do-not-print/i);
  }
  assert.equal(runner.safeCategoryError(Object.assign(new Error('RLS denied'), { code: '42501' })), 'SELLER_OR_RLS_POLICY');
  assert.equal(runner.safeCategoryError(new Error('FORM_QUESTION_NOT_FILLED_year_price_description')), 'FORM_QUESTION_NOT_FILLED_YEAR_PRICE_DESCRIPTION');
  assert.equal(runner.safeCategoryError(new Error('FORM_CONTROL_FILL_FAILED_phone')), 'FORM_CONTROL_FILL_FAILED_PHONE');
});

test('PowerShell launcher accepts hidden secrets and enforces target claims', () => {
  assert.match(ps, /Read-Host .* -AsSecureString/);
  assert.match(ps, /SecureStringToBSTR/);
  assert.match(ps, /\$expectedRef = 'xnhxneziasqthkhhntkv'/);
  assert.match(ps, /\$expectedUrl = 'https:\/\/xnhxneziasqthkhhntkv\.supabase\.co'/);
  assert.match(ps, /\$expectedRender = 'https:\/\/austa-v40-m7-test-api\.onrender\.com'/);
  assert.match(ps, /\$anonClaims\.role -ne 'anon'/);
  assert.match(ps, /\$serviceClaims\.role -ne 'service_role'/);
  assert.match(ps, /\$env:AUSTA_V414_TEST_SERVICE_KEY = \$null/);
  assert.match(ps, /PowerShell 5\.1 and 7/);
  assert.match(ps, /Mərhələ \$Stage/);
  assert.match(ps, /\[string\]\$Stage = 'A'/);
  assert.match(ps, /--stage \$Stage/);
  assert.match(ps, /DIAGNOSTIC və REPORT_DIR/);
  assert.match(ps, /System\.Text\.UTF8Encoding/);
});

test('real listing writes go through the listing form; no direct table insert is used', () => {
  assert.match(js, /window\.AUSTA_V153C\.open\(type\)/);
  assert.match(js, /data-v354-category="\$\{type\}"/);
  assert.match(js, /CATEGORY_FORM_NOT_REVEALED/);
  assert.match(js, /getByRole\('button', \{ name: 'Elanı yayımla'/);
  assert.match(js, /window\.AUSTA_V153C\.edit\(item\)/);
  assert.equal(runner.editFieldSelector('description'), '#austaV153COverlay[data-v354-view="form"] [data-v153c-key="description"]:visible');
  assert.equal(runner.editFieldSelector('about'), '#austaV153COverlay[data-v354-view="form"] [data-v153c-key="about"]:visible');
  assert.throws(() => runner.editFieldSelector('description\\"][data-secret'), /EDIT_FIELD_KEY_INVALID/);
  assert.match(js, /EDIT_FIELD_NOT_VISIBLE_/);
  assert.match(js, /EDIT_FIELD_NOT_EDITABLE_/);
  assert.match(js, /EDIT_FIELD_VALUE_NOT_APPLIED_/);
  assert.match(js, /EXPECTED_SAMPLE_COUNT/);
  assert.match(js, /findShowcaseListing/);
  assert.match(js, /AUSTA V4\.14\.10 TEST/,'the corrected publish run has its own idempotency key and preserves the V4.14 stranded draft');
  assert.match(js, /if \(record && record\.status !== 'active'\) throw new Error\('EXISTING_TEST_LISTING_NOT_ACTIVE'\)/,'dedupe cannot report a draft as a published readback');
  assert.doesNotMatch(js, /\.select\(['"]\*['"]\)/, 'runner listing and media reads use explicit projections');
  assert.match(js, /verifyPublicDetail/);
  assert.match(js, /verifySearchFilter/);
  assert.match(js, /mark\('wait-publish-preview'/);
  assert.match(js, /mark\('publish-confirmed'/);
  assert.match(js, /mark\('wait-publish-completion'/);
  assert.match(js, /requestPhases\.set\(request/);
  assert.match(js, /requestPhases\.get\(request\)/);
  assert.match(js, /item\.httpPhase === diagnostic\.phase/);
  assert.match(js, /adminRestrict/);
  assert.match(js, /STAGE_HALTED_ON_FIRST_FAILURE/);
  assert.match(js, /saveFailureReport/);
  assert.match(js, /REPORT_DIR:/);
  assert.match(js, /httpStatus/);
  assert.match(js, /selector:/);
  assert.match(js, /failure\.png/);
  assert.doesNotMatch(js, /deleteOwnedListing|method:\s*'DELETE'|adminDelete/);
  assert.doesNotMatch(js, /\.from\(['"](?:vehicle_listings|marketplace_listings|service_provider_listings|auto_dealer_listings)['"]\)\s*\.insert\s*\(/);
  assert.match(js, /\/auth\/v1\/admin\/users/);
  assert.match(js, /redirect: 'error'/);
  assert.match(js, /\/health/);
});

test('vehicle dedupe uses an owner-scoped projection that cannot request private VIN', () => {
  assert.equal(runner.DEDUPE_COLUMNS.vehicle_listings, 'id,owner_id,status,description,listing_type');
  assert.doesNotMatch(runner.DEDUPE_COLUMNS.vehicle_listings, /\bvin\b|\*/i);
  assert.deepEqual(Object.keys(runner.DEDUPE_COLUMNS).sort(), ['auto_dealer_listings','marketplace_listings','service_provider_listings','vehicle_listings']);
  assert.deepEqual(Object.keys(runner.OWNER_COLUMNS).sort(), ['auto_dealer_listings','marketplace_listings','service_provider_listings','vehicle_listings']);
  for (const projection of [...Object.values(runner.DEDUPE_COLUMNS), ...Object.values(runner.OWNER_COLUMNS)]) {
    assert.doesNotMatch(projection, /\*/);
    assert.doesNotMatch(projection, /(^|,)\s*vin\s*(,|$)/i);
  }
  const dedupe = js.match(/async function findShowcaseListing\([\s\S]*?\n}\n/);
  assert.ok(dedupe, 'dedupe query function is present');
  assert.match(dedupe[0], /\.select\(columns\)\.eq\('owner_id', owner\)/);
  assert.match(dedupe[0], /DEDUPE_COLUMNS\[source\]/);
  assert.match(js, /OWNER_COLUMNS\[source\]/);
  assert.equal(runner.OWNER_COLUMNS.service_provider_listings.split(',').includes('expires_at'), false);
  const vinMigration = fs.readFileSync(path.join(root, 'supabase/migrations/20261130140414_v461_owner_private_vin_rpc.sql'), 'utf8');
  assert.match(vinMigration, /REVOKE SELECT \(vin\) ON public\.vehicle_listings FROM authenticated/);
  assert.match(vinMigration, /GRANT EXECUTE ON FUNCTION public\.austa_get_owned_vehicle_listing_vin\(uuid\) TO authenticated/);
});

test('publish HTTP diagnostics bind the request phase and expose only sanitized endpoint metadata', () => {
  const body = JSON.stringify({ owner_id: 'PRIVATE-OWNER', vin: 'PRIVATE-VIN', status: 'draft' });
  const trace = runner.safeRequestTrace('POST', `${runner.TEST_URL}/rest/v1/vehicle_listings?select=*&apikey=PRIVATE-KEY`, body);
  assert.deepEqual(trace, {
    httpMethod: 'POST', endpoint: '/rest/v1/vehicle_listings', relation: 'vehicle_listings',
    operation: 'INSERT', requestedColumns: ['owner_id', 'status', 'vin'],
  });
  assert.doesNotMatch(JSON.stringify(trace), /PRIVATE-OWNER|PRIVATE-VIN|PRIVATE-KEY|\?/);
  const storage = runner.safeRequestTrace('POST', `${runner.TEST_URL}/storage/v1/object/listing-media/user/listing/private-file.jpg`, body);
  assert.equal(storage.endpoint, '/storage/v1/object/listing-media/:object');
  assert.equal(storage.relation, 'storage.objects');
  assert.equal(storage.operation, 'STORAGE_INSERT');
  assert.doesNotMatch(storage.endpoint, /private-file|user\/listing/);
  assert.equal(runner.safeRequestTrace('POST', 'https://yafpnqcoyvoclmxdlxxc.supabase.co/rest/v1/vehicle_listings', body), null);
  assert.equal(runner.deniedColumn('permission denied for column "vin"'), 'vin');
  assert.equal(runner.deniedColumn('new row violates row-level security policy'), null);
  const selected = runner.safeRequestTrace('GET', `${runner.TEST_URL}/rest/v1/vehicle_listings?select=id%2Cstatus%2Cvin`, null);
  assert.deepEqual(selected.requestedColumns, ['id', 'status', 'vin']);
});

test('TEST static browser runtime blocks known production Supabase and Render origins', () => {
  assert.match(js, /sessionStorage\.setItem\('austa:test:anon-key:v1'/);
  assert.match(js, /yafpnqcoyvoclmxdlxxc\.supabase\.co/);
  assert.match(js, /a-usta-webside\.onrender\.com/);
  assert.match(js, /PRODUCTION_REQUEST_BLOCKED/);
  assert.match(js, /AUSTA_RUNTIME_ENV !== 'test'/);
});
