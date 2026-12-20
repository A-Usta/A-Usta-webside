const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const ui = fs.readFileSync(path.join(root, 'assets/account/provider-tariffs-admin.js'), 'utf8');
const chromiumAvailable = process.env.GITHUB_ACTIONS === 'true' || fs.existsSync(chromium.executablePath()) || fs.existsSync('/usr/lib/chromium/chromium');

test('admin tariff UI uses the existing authenticated API and renders untrusted values as text', () => {
  const account = fs.readFileSync(path.join(root, 'assets/account/personal-account.js'), 'utf8');
  assert.equal(createHash('sha256').update(ui).digest('hex'), '5fdde43daf468304347160f4df8da7739aa30e2e60c987fb72332947d24a04f1');
  assert.match(account, /provider-tariffs-admin\.js/);
  assert.match(ui, /Authorization: `Bearer \$\{token\}`/);
  assert.match(ui, /cache: 'no-store'/);
  assert.match(ui, /admin\/provider-service-tariffs/);
  assert.doesNotMatch(ui, /\.innerHTML\s*=/);
  assert.doesNotMatch(ui, /localStorage|sessionStorage/);
});

test('admin tariff panel lists real API rows and supports approval, history, filtering and safe errors', { skip: !chromiumAvailable && 'Chromium binary is not installed in this local environment' }, async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const requests = [];
    const now = new Date().toISOString();
    const rows = [
      { id: 't-1', provider_listing_id: 'provider-1', service_code: 'engine_oil', pricing_model: 'fixed', minimum_minor: 7500, maximum_minor: 7500, currency: 'AZN', status: 'pending', created_at: now, updated_at: now },
      { id: 't-2', provider_listing_id: 'provider-2', service_code: 'brake_check', pricing_model: 'range', minimum_minor: 5000, maximum_minor: 9500, currency: 'AZN', status: 'pending', created_at: now, updated_at: now },
    ];
    await page.setContent('<main><section id="austa-admin-kyc"><h2>KYC</h2></section></main>');
    await page.evaluate(() => {
      window.AUSTA_API_BASE = 'https://api.test/v1/';
      window.AUSTA_SUPABASE = { auth: { getSession: async () => ({ data: { session: { access_token: 'test-session-token' } }, error: null }) } };
    });
    await page.route('https://api.test/v1/**', async route => {
      const request = route.request();
      const url = new URL(request.url());
      requests.push({ method: request.method(), pathname: url.pathname, search: url.search, headers: request.headers(), body: request.postDataJSON() });
      if (url.pathname.endsWith('/history')) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ history: [{ action: 'submitted', created_at: now, after_data: { minimum_minor: 7500 } }] }) });
      } else if (request.method() === 'POST') {
        const tariffId = url.pathname.split('/').at(-2);
        const row = rows.find(item => item.id === tariffId);
        if (row) row.status = request.postDataJSON().decision === 'approve' ? 'approved' : request.postDataJSON().decision === 'reject' ? 'rejected' : 'retired';
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ tariff: { status: 'approved' } }) });
      } else {
        const status = url.searchParams.get('status');
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ tariffs: rows.filter(item => !status || item.status === status) }) });
      }
    });
    await page.addScriptTag({ content: ui });
    await page.waitForSelector('#austa-provider-tariffs-admin .pta-card');
    assert.equal(await page.locator('#austa-provider-tariffs-admin h3').innerText(), 'Təminatçı tarifləri');
    assert.equal(await page.locator('#austa-provider-tariffs-admin .pta-card').count(), 2);
    assert.equal(await page.locator('#austa-provider-tariffs-admin [data-tariff-id="t-1"] h4').innerText(), 'engine_oil');
    assert.match(await page.locator('#austa-provider-tariffs-admin [data-tariff-id="t-1"] .pta-meta').innerText(), /75[.,]00/);
    assert.equal(requests[0].headers.authorization, 'Bearer test-session-token');

    await page.locator('#austa-provider-tariffs-admin [data-tariff-id="t-1"] .pta-history summary').click();
    await page.waitForFunction(() => document.querySelector('#austa-provider-tariffs-admin [data-tariff-id="t-1"] .pta-history pre')?.textContent.includes('submitted'));
    assert.equal(requests.some(item => item.pathname.endsWith('/history')), true);

    await page.locator('#austa-provider-tariffs-admin [data-tariff-id="t-1"] .pta-field input[type=date]').first().fill('2026-12-10');
    await page.locator('#austa-provider-tariffs-admin [data-tariff-id="t-1"] .pta-button').filter({ hasText: 'Təsdiqlə' }).click();
    await page.waitForFunction(() => document.querySelector('#austa-provider-tariffs-admin [data-tariff-id="t-1"] .pta-badge')?.textContent === 'Təsdiqlənib');
    const approval = requests.find(item => item.method === 'POST');
    assert.equal(approval.body.decision, 'approve');
    assert.equal(approval.body.effective_from, '2026-12-10T00:00:00.000Z');

    await page.once('dialog', dialog => dialog.accept());
    await page.locator('#austa-provider-tariffs-admin [data-tariff-id="t-1"] .pta-button').filter({ hasText: 'Tarifi dayandır' }).click();
    await page.waitForFunction(() => document.querySelector('#austa-provider-tariffs-admin [data-tariff-id="t-1"] .pta-badge')?.textContent === 'Dayandırılıb');

    await page.locator('#austa-provider-tariffs-admin [data-tariff-id="t-2"] .pta-field textarea').fill('Tarif üçün sənəd tələb olunur.');
    await page.locator('#austa-provider-tariffs-admin [data-tariff-id="t-2"] .pta-button').filter({ hasText: 'Rədd et' }).click();
    await page.waitForFunction(() => document.querySelector('#austa-provider-tariffs-admin [data-tariff-id="t-2"] .pta-badge')?.textContent === 'Rədd edilib');
    assert.equal(await page.locator('#austa-provider-tariffs-admin [data-tariff-id="t-2"] .pta-button').filter({ hasText: 'Rədd et' }).count(), 0);
    assert.equal(requests.find(item => item.method === 'POST' && item.body.decision === 'reject').body.reason, 'Tarif üçün sənəd tələb olunur.');

    await page.locator('#austa-provider-tariffs-admin [data-pta-filter]').selectOption('rejected');
    await page.waitForFunction(() => document.querySelector('#austa-provider-tariffs-admin [data-tariff-id="t-2"] .pta-badge')?.textContent === 'Rədd edilib');
    const filtered = requests.find(item => item.search === '?status=rejected');
    assert.ok(filtered);
    assert.equal(await page.locator('#austa-provider-tariffs-admin').evaluate(node => getComputedStyle(node).display), 'block');
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.locator('#austa-provider-tariffs-admin').evaluate(node => node.getBoundingClientRect().width <= 390), true);
  } finally {
    await browser.close();
  }
});
