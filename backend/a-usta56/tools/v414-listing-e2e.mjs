import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, readFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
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
export const SAMPLES_PER_CATEGORY = 5;
export const EXPECTED_SAMPLE_COUNT = CATEGORY_PLAN.length * SAMPLES_PER_CATEGORY;
export const STAGES = Object.freeze({
  A: Object.freeze([{ category: 'cars', samples: 1 }]),
  B: Object.freeze(CATEGORY_PLAN.map(category => ({ category, samples: 1 }))),
  C: Object.freeze(CATEGORY_PLAN.map(category => ({ category, samples: SAMPLES_PER_CATEGORY }))),
});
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
// Keep both dedupe and owner readback to the fields their comparisons and edit
// flow consume. vehicle_listings deliberately withholds authenticated SELECT on VIN.
export const DEDUPE_COLUMNS = Object.freeze({
  vehicle_listings: 'id,owner_id,status,description,listing_type',
  marketplace_listings: 'id,owner_id,status,category,description,title,details',
  service_provider_listings: 'id,owner_id,status,provider_type,title,name,about,details',
  auto_dealer_listings: 'id,owner_id,status,dealer_name,about,details',
});
export const OWNER_COLUMNS = Object.freeze({
  vehicle_listings: 'id,owner_id,status,description,listing_type,brand,model,year,mileage,body_type,fuel_type,transmission,engine,color,price,daily_price,deposit,region,district,address,phone,contact_name,details,engine_volume,horsepower,drivetrain,vehicle_condition,seats,damage_condition,market,barter_available,credit_available,vin_public,has_video',
  marketplace_listings: 'id,owner_id,status,category,title,description,details,price,currency,brand,model,year,condition,region,district,address,phone,latitude,longitude,has_video,seller_profile_id,promotion_type,promotion_started_at,promotion_until,last_boosted_at,published_at,created_at,updated_at,expires_at',
  service_provider_listings: 'id,owner_id,status,provider_type,title,name,phone,message_contact,specialty,services,about,details,experience,working_hours,region,district,address,latitude,longitude,seller_profile_id,promotion_type,promotion_started_at,promotion_until,last_boosted_at,published_at,created_at,updated_at',
  auto_dealer_listings: 'id,owner_id,status,dealer_name,contact_name,phone,message_contact,region,district,address,working_hours,brands,vehicle_condition,credit_available,leasing_available,barter_available,delivery_available,about,details,seller_profile_id,promotion_type,promotion_started_at,promotion_until,last_boosted_at,published_at,created_at,updated_at,expires_at',
});
const MEDIA = Object.freeze({
  vehicle_listings: { table: 'listing_media', bucket: 'listing-media' },
  marketplace_listings: { table: 'marketplace_listing_media', bucket: 'marketplace-media' },
  service_provider_listings: { table: 'service_provider_media', bucket: 'provider-media' },
  auto_dealer_listings: { table: 'auto_dealer_media', bucket: 'auto-dealer-media' },
});
const PRODUCTION_REFS = new Set(['yafpnqcoyvoclmxdlxxc']);
const SAMPLE_TEXT = Object.freeze({
  parts: ['Yağ filtri', 'Ön əyləc bəndləri', 'Hava filtri', 'Far lampası', 'Ön amortizator'],
  accessories: ['Videoregistrator', 'Telefon tutacağı', 'Salon ayaqaltısı', 'Baqaj təşkilatçısı', 'Park sensoru'],
  special: ['Mini ekskavator', 'Avtokran', 'Yükləyici', 'Buldozer', 'Generator'],
  trailer: ['Yüngül qoşqu', 'Avtomobil daşıyan treyler', 'Soyuduculu qoşqu', 'Platformalı treyler', 'Yük qoşqusu'],
  service: ['Mühərrik diaqnostikası', 'Avtomatik sürətlər qutusu', 'Kuzov və rəngləmə', 'Elektrik və elektronika', 'Təkər və balans'],
  usta: ['Avtoelektrik', 'Mühərrik ustası', 'Kuzov ustası', 'Sürətlər qutusu ustası', 'Diaqnostika ustası'],
  dealer: ['Yeni sedan', 'Ailə üçün SUV', 'Şəhər hetçbeki', 'Biznes sedanı', 'Kompakt krossover'],
  leasing: ['Yeni avtomobil lizinqi', 'İşlənmiş avtomobil lizinqi', 'Fərdi sahibkar üçün lizinq', 'Korporativ avtopark lizinqi', 'Çevik ilkin ödənişli lizinq'],
  insurance: ['İcbari sığorta', 'KASKO sığortası', 'KASKO və icbari paket', 'Onlayn sığorta müraciəti', 'Korporativ avtopark sığortası'],
  sober_driver: ['Şəhərdaxili ayıq sürücü', 'Gecə ayıq sürücü xidməti', 'Şəhərlərarası sürücü', 'Əvvəlcədən sifarişli sürücü', 'Həftəsonu sürücü xidməti'],
});
const SAMPLE_REGIONS = Object.freeze(['Bakı', 'Sumqayıt', 'Gəncə', 'Şəki', 'Lənkəran']);
const SAMPLE_VEHICLES = Object.freeze({
  moto: ['Honda', 'CB 500'], special: ['Caterpillar', '320'], bus: ['Isuzu', 'Novo'],
  water: ['Yamaha', 'VX'], caravan: ['Fiat', 'Ducato'], trailer: ['Humbaur', 'HN'],
});
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const results = [];
const createdUsers = [];
let browser;
let contextA;
let contextB;
let localServer;
let fixtureDir;
let diagnosticPage;
let diagnostic = { phase: 'runner-startup', selector: null, category: null, sample: null, httpStatus: null, httpCode: null };
let reportDirectory;
const requestPhases = new WeakMap();
const failedResponses = [];
const responseBodyReads = new Set();

export function parseStage(args = []) {
  const index = args.indexOf('--stage');
  const stage = index < 0 ? 'A' : String(args[index + 1] || '').toUpperCase();
  if (!Object.hasOwn(STAGES, stage)) throw new Error('STAGE_INVALID');
  return stage;
}
function mark(phase, selector = null) {
  diagnostic = { ...diagnostic, phase, selector, httpStatus: null, httpCode: null,
    httpPhase: null, httpMethod: null, endpoint: null, relation: null, operation: null,
    column: null, requestedColumns: [] };
}

export function editFieldSelector(key) {
  const field = String(key || '');
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(field)) throw new Error('EDIT_FIELD_KEY_INVALID');
  return `#austaV153COverlay[data-v354-view="form"] [data-v153c-key="${field}"]:visible`;
}
function safeHttpCode(value) {
  const code = String(value || '').toUpperCase().match(/(?:PGRST\d{3}|SQLSTATE|[A-Z][A-Z0-9_]{2,40}|\d{5})/);
  return code?.[0] || null;
}
export function deniedColumn(message) {
  const match = String(message || '').match(/permission denied for column\s+["']?([a-z][a-z0-9_]*)["']?/i);
  return match?.[1] && /^[a-z][a-z0-9_]{0,62}$/i.test(match[1]) ? match[1] : null;
}
export function safeRequestTrace(method, requestUrl, postData = null) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  const host = url.hostname;
  if (host !== `${TEST_REF}.supabase.co` && host !== new URL(TEST_RENDER).hostname) return null;
  const verb = String(method || '').toUpperCase();
  const operationFor = value => ({ GET: 'SELECT', POST: 'INSERT', PATCH: 'UPDATE', PUT: 'UPDATE', DELETE: 'DELETE' })[value] || 'REQUEST';
  let endpoint = url.pathname;
  let relation = null;
  let operation = operationFor(verb);
  const rest = url.pathname.match(/^\/rest\/v1\/([a-z][a-z0-9_]*)(?:\/([a-z][a-z0-9_]*))?$/i);
  const storage = url.pathname.match(/^\/storage\/v1\/object(?:\/(sign|authenticated|public|upload|move|copy))?\/([^/]+)(?:\/.*)?$/i);
  const rpc = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z][a-z0-9_]*)$/i);
  if (rpc) {
    endpoint = `/rest/v1/rpc/${rpc[1]}`;
    relation = `rpc:${rpc[1]}`;
    operation = 'RPC';
  } else if (rest) {
    relation = rest[1];
    endpoint = `/rest/v1/${rest[1]}${rest[2] ? `/${rest[2]}` : ''}`;
  } else if (storage) {
    endpoint = `/storage/v1/object/${storage[2]}/:object`;
    relation = 'storage.objects';
    operation = storage[1] === 'sign' || storage[1] === 'authenticated' || storage[1] === 'public'
      ? 'STORAGE_READ' : verb === 'POST' ? 'STORAGE_INSERT' : verb === 'DELETE' ? 'STORAGE_DELETE' : operation;
  } else if (url.pathname.startsWith('/auth/v1/admin/users')) {
    endpoint = '/auth/v1/admin/users/:id';
    relation = 'auth.users';
    operation = verb === 'POST' ? 'AUTH_CREATE' : verb === 'PUT' ? 'AUTH_UPDATE' : operation;
  } else if (url.pathname === '/health') {
    endpoint = '/health';
    relation = 'render-health';
  } else {
    endpoint = url.pathname.split('/').slice(0, 4).join('/');
  }
  let requestedColumns = [];
  if (operation === 'SELECT') {
    const selected = url.searchParams.get('select');
    if (selected && selected !== '*') {
      requestedColumns = [...new Set(selected.split(',').map(value => value.trim())
        .map(value => value.match(/^(?:[a-z][a-z0-9_]*\.)?([a-z][a-z0-9_]*)$/i)?.[1])
        .filter(Boolean))].sort();
    }
  }
  if (postData && (operation === 'INSERT' || operation === 'UPDATE')) {
    try {
      const payload = JSON.parse(postData);
      const rows = Array.isArray(payload) ? payload : [payload];
      requestedColumns = [...new Set(rows.flatMap(row => row && typeof row === 'object' && !Array.isArray(row) ? Object.keys(row) : []))]
        .filter(key => /^[a-z][a-z0-9_]{0,62}$/i.test(key)).sort();
    } catch {}
  }
  return { httpMethod: verb, endpoint, relation, operation, requestedColumns };
}
function phaseKey(info) { return [info.stage || 'A', info.category || '', info.sample || 0, info.phase || ''].join('|'); }
function captureRequest(request) {
  const trace = safeRequestTrace(request.method(), request.url(), request.postData());
  if (trace) requestPhases.set(request, { ...diagnostic, ...trace });
}
function captureResponse(response) {
  const hostname = new URL(response.url()).hostname;
  if (hostname !== `${TEST_REF}.supabase.co` && hostname !== new URL(TEST_RENDER).hostname) return;
  if (response.ok()) return;
  const request = response.request();
  const context = requestPhases.get(request) || { ...diagnostic, ...safeRequestTrace(request.method(), request.url(), request.postData()) };
  const failure = { stage: context.stage || 'A', category: context.category, sample: context.sample,
    httpPhase: context.phase, selector: context.selector, ...safeRequestTrace(request.method(), request.url(), request.postData()),
    httpStatus: response.status(), httpCode: `HTTP_${response.status()}`, column: null, timestamp: Date.now() };
  failedResponses.push(failure);
  Object.assign(diagnostic, phaseKey(context) === phaseKey(diagnostic) ? failure : {});
  const read = response.json().then(body => {
    const code = safeHttpCode(body?.code || body?.error_code || body?.error?.code);
    if (code) failure.httpCode = code;
    failure.column = deniedColumn(body?.message || body?.error?.message);
    if (phaseKey(context) === phaseKey(diagnostic)) Object.assign(diagnostic, failure);
  }).catch(() => {});
  responseBodyReads.add(read);
  void read.finally(() => responseBodyReads.delete(read));
}
async function saveFailureReport(error) {
  if (responseBodyReads.size) await Promise.allSettled([...responseBodyReads]);
  const base = process.env.AUSTA_V414_REPORT_DIR || path.join(homedir(), 'Desktop', 'A-USTA-V414-E2E-Reports');
  const id = new Date().toISOString().replace(/[:.]/g, '-') + '-' + randomBytes(3).toString('hex');
  reportDirectory = path.join(base, `run-${id}`);
  await mkdir(reportDirectory, { recursive: true });
  let screenshot = null;
  if (diagnosticPage && !diagnosticPage.isClosed()) {
    screenshot = path.join(reportDirectory, 'failure.png');
    try {
      await diagnosticPage.evaluate(() => {
        document.querySelectorAll('input[type="password"],input[type="email"],input[autocomplete*="token" i]').forEach(node => { node.value = ''; });
      });
      await diagnosticPage.screenshot({ path: screenshot, fullPage: true, animations: 'disabled' });
    } catch { screenshot = null; }
  }
  const reason = safeCategoryError(error);
  const networkFailure = [...failedResponses].reverse().find(item => item.stage === (diagnostic.stage || 'A')
    && item.category === diagnostic.category && item.sample === diagnostic.sample && item.httpPhase === diagnostic.phase);
  const report = {
    stage: diagnostic.stage || 'A', category: diagnostic.category, sample: diagnostic.sample,
    phase: diagnostic.phase, reason,
    httpSelector: networkFailure?.selector || null,
    httpPhase: networkFailure?.httpPhase || diagnostic.httpPhase || null,
    httpStatus: networkFailure?.httpStatus || diagnostic.httpStatus,
    httpCode: networkFailure?.httpCode || diagnostic.httpCode,
    httpMethod: networkFailure?.httpMethod || diagnostic.httpMethod || null,
    endpoint: networkFailure?.endpoint || diagnostic.endpoint || null,
    relation: networkFailure?.relation || diagnostic.relation || null,
    operation: networkFailure?.operation || diagnostic.operation || null,
    column: networkFailure?.column || diagnostic.column || null,
    requestedColumns: networkFailure?.requestedColumns || diagnostic.requestedColumns || [],
    selector: diagnostic.selector, screenshot: screenshot ? path.resolve(screenshot) : null,
    // Raw Playwright errors and browser/network bodies are deliberately excluded.
  };
  await writeFile(path.join(reportDirectory, 'failure.json'), JSON.stringify(report, null, 2), { flag: 'wx' });
  console.error(`DIAGNOSTIC: stage=${report.stage}; category=${report.category || 'runner'}; sample=${report.sample || 0}; phase=${report.phase}; reason=${reason}; httpPhase=${report.httpPhase || 'n/a'}; method=${report.httpMethod || 'n/a'}; endpoint=${report.endpoint || 'n/a'}; relation=${report.relation || 'n/a'}; operation=${report.operation || 'n/a'}; column=${report.column || 'n/a'}; http=${report.httpStatus || 'n/a'}; code=${report.httpCode || 'n/a'}; selector=${report.selector || 'n/a'}`);
  console.error(`REPORT_DIR: ${path.resolve(reportDirectory)}`);
}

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
  const code = String(error?.code || error?.message || 'E2E_STEP_FAILED').split(/[\r\n]/, 1)[0].slice(0, 120).toUpperCase();
  const fieldFailure = code.match(/^(FORM_QUESTION_NOT_FILLED|FORM_CONTROL_FILL_FAILED|FORM_FIELD_MISSING)_([A-Z0-9_]+)/);
  if (fieldFailure) return `${fieldFailure[1]}_${fieldFailure[2].slice(0, 44)}`;
  if (/JWT|TOKEN|SECRET|PASSWORD|AUTHORIZATION|APIKEY|BEARER/.test(code)) return 'AUTH_OR_SECRET_REDACTED';
  if (/SELLER|VERIF|PROFILE|PERMISSION|42501|401|403/.test(code)) return 'SELLER_OR_RLS_POLICY';
  if (/MEDIA|STORAGE|BUCKET|VIDEO|IMAGE/.test(code)) return 'MEDIA_PIPELINE';
  if (/TIMEOUT|NAVIGATION|BROWSER/.test(code)) return 'BROWSER_OR_TIMEOUT';
  if (/LOCATOR|STRICT MODE|ELEMENT IS NOT|PLAYWRIGHT/.test(code)) return 'BROWSER_SELECTOR_FAILURE';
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
  const email = `austa-v414-showcase-${actor}@austa-test.invalid`;
  const password = randomBytes(36).toString('base64url');
  const list = await fetch(`${config.url}/auth/v1/admin/users?page=1&per_page=1000`, {
    headers: authAdminHeaders(config.serviceKey), redirect: 'error',
  });
  if (!list.ok) throw new Error(`AUTH_LIST_${list.status}`);
  const usersPayload = await list.json();
  const existing = (Array.isArray(usersPayload?.users) ? usersPayload.users : []).find(user => user.email === email);
  if (existing) {
    if (existing.user_metadata?.austa_v414_showcase !== 'v1' || existing.user_metadata?.austa_v414_actor !== actor) throw new Error('PERSISTENT_OWNER_IDENTITY_MISMATCH');
    const update = await fetch(`${config.url}/auth/v1/admin/users/${encodeURIComponent(existing.id)}`, {
      method: 'PUT', headers: authAdminHeaders(config.serviceKey),
      body: JSON.stringify({ password, ban_duration: 'none', user_metadata: { ...existing.user_metadata, austa_v414_access: 'enabled-for-test' } }),
      redirect: 'error',
    });
    if (!update.ok) throw new Error(`AUTH_REACTIVATE_${update.status}`);
    const user = { id: existing.id, email, password, actor, persistent: true };
    createdUsers.push(user);
    return user;
  }
  const response = await fetch(`${config.url}/auth/v1/admin/users`, {
    method: 'POST', headers: authAdminHeaders(config.serviceKey),
    body: JSON.stringify({ email, password, email_confirm: true,
      user_metadata: { austa_v414_showcase: 'v1', austa_v414_actor: actor } }),
    redirect: 'error',
  });
  if (!response.ok) throw new Error(`AUTH_CREATE_${response.status}`);
  const payload = await response.json();
  if (!payload?.id || payload.email !== email) throw new Error('AUTH_CREATE_CONTRACT');
  const user = { id: payload.id, email, password, actor, persistent: true };
  createdUsers.push(user);
  return user;
}
async function adminRestrict(config, user) {
  if (!user) return;
  const response = await fetch(`${config.url}/auth/v1/admin/users/${encodeURIComponent(user.id)}`, {
    method: 'PUT', headers: authAdminHeaders(config.serviceKey),
    body: JSON.stringify({ ban_duration: '876000h', user_metadata: { austa_v414_showcase: 'v1', austa_v414_actor: user.actor, austa_v414_access: 'restricted' } }),
    redirect: 'error',
  });
  if (!response.ok) throw new Error(`AUTH_RESTRICT_${response.status}`);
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
  if (!diagnosticPage) diagnosticPage = page;
  page.on('response', captureResponse);
  page.on('requestfailed', request => {
    const hostname = new URL(request.url()).hostname;
    if (hostname !== `${TEST_REF}.supabase.co` && hostname !== new URL(TEST_RENDER).hostname) return;
    const trace = safeRequestTrace(request.method(), request.url(), request.postData());
    if (!trace) return;
    const context = requestPhases.get(request) || { ...diagnostic, ...trace };
    const failure = {
      stage: context.stage || 'A', category: context.category, sample: context.sample,
      httpPhase: context.phase, selector: context.selector, ...trace,
      httpStatus: null, httpCode: safeHttpCode(request.failure()?.errorText) || 'REQUEST_FAILED',
      column: null, timestamp: Date.now(),
    };
    failedResponses.push(failure);
    if (phaseKey(context) === phaseKey(diagnostic)) Object.assign(diagnostic, failure);
  });
  const prodCalls = [];
  const listingInserts = [];
  page.on('request', request => {
    captureRequest(request);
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
  await page.waitForFunction(() => window.AUSTA_RUNTIME_ENV === 'test' && window.AUSTA_V153C?.categories && window.AUSTA_SERVICE_COMPANY_V37 && window.AUSTA_LISTING_EXPERIENCE?.version === '3.5.4', { timeout: 60000 });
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
  const columns = OWNER_COLUMNS[source];
  if (!columns) throw new Error('OWNER_READ_SOURCE_UNSUPPORTED');
  return page.evaluate(async ({ source, owner, marker, type, columns }) => {
    const client = window.AUSTA_SUPABASE;
    const { data, error } = await client.from(source).select(columns).eq('owner_id', owner).limit(1000);
    if (error || !Array.isArray(data)) throw new Error('OWNER_READ_FAILED');
    if (source === 'vehicle_listings') return data.find(row => type === 'cars'
      ? row.description?.includes(marker) && row.listing_type !== 'rent' : row.description?.includes(marker) && row.listing_type === 'rent') || null;
    if (source === 'marketplace_listings') return data.find(row => row.description?.includes(marker) && row.category === type) || null;
    if (source === 'service_provider_listings') return data.find(row => (row.about?.includes(marker) || row.description?.includes(marker))
      && (row.details?.service_category === type || row.provider_type === type || type === 'service' && row.provider_type === 'service')) || null;
    return data.find(row => row.about?.includes(marker) || row.dealer_name?.includes(marker)) || null;
  }, { source, owner, marker, type, columns });
}
async function findShowcaseListing(page, source, owner, marker, type) {
  const columns = DEDUPE_COLUMNS[source];
  if (!columns) throw new Error('DEDUPE_SOURCE_UNSUPPORTED');
  return page.evaluate(async ({ source, owner, marker, type, columns }) => {
    const { data, error } = await window.AUSTA_SUPABASE.from(source).select(columns).eq('owner_id', owner).limit(1000);
    if (error || !Array.isArray(data)) throw new Error('SHOWCASE_DEDUPE_READ_FAILED');
    return data.find(row => {
      const values = [row.description, row.about, row.dealer_name, row.title, row.name, row.details?.description].filter(value => typeof value === 'string');
      const belongs = values.some(value => value.includes(marker));
      if (!belongs) return false;
      if (source === 'vehicle_listings') return type === 'cars' ? row.listing_type !== 'rent' : row.listing_type === 'rent';
      if (source === 'marketplace_listings') return row.category === type;
      if (source === 'service_provider_listings') return row.provider_type === type || row.details?.service_category === type;
      return true;
    }) || null;
  }, { source, owner, marker, type, columns });
}
async function verifyPublicDetail(page, record, type, source) {
  const publicSource = ({ vehicle_listings: 'vehicle', marketplace_listings: 'marketplace', service_provider_listings: 'service_provider', auto_dealer_listings: 'auto_dealer' })[source];
  const opened = await page.evaluate(async ({ id, publicSource, type }) => {
    const { data: feed, error: feedError } = await window.AUSTA_SUPABASE.from('austa_public_listing_feed').select('id,status')
      .eq('source', publicSource).eq('id', id).eq('status', 'active').maybeSingle();
    if (feedError || feed?.id !== id) return { ok: false, page: false, unavailable: true, code: 'PUBLIC_FEED_READ_FAILED' };
    const ok = await window.AUSTA_LISTING_DETAIL?.open?.(String(id), publicSource, type);
    const page = document.getElementById('austaFinalListingPage');
    return { ok, page: Boolean(page), unavailable: Boolean(page?.querySelector('.austa-p16-unavailable')) };
  }, { id: record.id, publicSource, type });
  if (!opened.ok || !opened.page || opened.unavailable) throw new Error('PUBLIC_DETAIL_READ_FAILED');
  await page.locator('#austaFinalListingPage').waitFor({ state: 'visible', timeout: 15000 });
  await page.evaluate(() => window.AUSTA_LISTING_DETAIL.close());
}
async function verifySearchFilter(page, record, type, source, marker) {
  const { key, value } = resolveSearchFilterFixture(record, type);
  const result = await page.evaluate(async ({ source, type, key, value, id }) => {
    const client = window.AUSTA_SUPABASE;
    const filters = window.AUSTA_CATEGORY_FILTERS.normalize(type, { [key]: String(value) });
    const query = window.AUSTA_CATEGORY_FILTERS.applyQuery(client.from(source).select('id'), type, filters).eq('id', id);
    const { data, error } = await query.limit(1);
    return { found: !error && Array.isArray(data) && data.some(row => row.id === id), error: Boolean(error) };
  }, { source, type, key, value, id: record.id });
  if (!result.found) throw new Error('SEARCH_FILTER_READ_FAILED');
}

// Resolve the same persisted field the category filter queries. details is
// normally JSONB, but older TEST rows can be returned as serialized JSON by
// compatibility adapters; parse only an object and never invent a value.
export function resolveSearchFilterFixture(record, type) {
  const keyFor = {
    cars: 'brand', rent: 'brand', dealer: 'dealer_name', parts: 'title', accessories: 'title',
    moto: 'region', special: 'region', bus: 'region', water: 'region', caravan: 'region', trailer: 'region',
    plate: 'plate_number', service: 'specialty', usta: 'specialty', leasing: 'company_name',
    insurance: 'company_name', sober_driver: 'company_name',
  };
  const key = keyFor[type];
  if (!key) throw new Error(`SEARCH_FILTER_CATEGORY_UNMAPPED_${String(type || 'UNKNOWN')}`);
  let details = record?.details;
  if (typeof details === 'string') {
    try { details = JSON.parse(details); } catch { details = null; }
  }
  if (!details || typeof details !== 'object' || Array.isArray(details)) details = {};
  const value = key === 'company_name' || key === 'plate_number'
    ? details[key] ?? record?.[key]
    : record?.[key] ?? details[key];
  const normalized = typeof value === 'string' || typeof value === 'number'
    ? String(value).trim() : '';
  if (!normalized) throw new Error(`SEARCH_FILTER_FIXTURE_VALUE_MISSING_${type}_${key}`);
  return Object.freeze({ key, value: normalized });
}
async function fillForm(page, type, marker, variant = 0) {
  mark('open-listing-dialog', 'window.AUSTA_V153C.open(type)');
  await page.evaluate(type => window.AUSTA_V153C.open(type), type);
  mark('select-category', `#austaV153COverlay [data-v354-category="${type}"]`);
  const categoryCard = page.locator(`#austaV153COverlay [data-v354-category="${type}"]`);
  await categoryCard.waitFor({ state: 'visible', timeout: 20000 }).catch(() => { throw new Error('CATEGORY_CARD_NOT_READY'); });
  // V3.5.4 opens the real form at its category picker even when the legacy
  // controller has already preselected this category. Click that category's
  // actual card to reveal the shared fields before filling them.
  await categoryCard.click();
  mark('reveal-category-form', '#austaV153COverlay[data-v354-view="form"] #austaV153CFields');
  await page.waitForFunction(({ type }) => {
    const overlay = document.getElementById('austaV153COverlay');
    const select = document.getElementById('austaV153CCategory');
    const fields = document.getElementById('austaV153CFields');
    return overlay?.dataset.v354View === 'form' && select?.value === type && fields && !fields.hidden;
  }, { type }, { timeout: 15000 }).catch(() => { throw new Error('CATEGORY_FORM_NOT_REVEALED'); });
  await page.locator('#austaV153CFields').waitFor({ state: 'visible', timeout: 15000 });
  await page.waitForFunction(type => document.querySelector('#austaV153CCategory')?.value === type
    && document.querySelectorAll('#austaV153CFields [data-v153c-key]').length > 0, type, { timeout: 15000 });
  if (type === 'cars' || type === 'rent') {
    mark('resolve-vehicle-catalog', 'window.AUSTA_VEHICLE_CATALOG.brands/models');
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
    mark('open-brand-picker', '#austaV153CFields [data-v153c-key="brand"]');
    await brand.click();
    const brandSearch = page.locator('.austa-v169-dialog .austa-v169-search');
    await brandSearch.waitFor({ state: 'visible', timeout: 10000 }).catch(() => { throw new Error('BRAND_PICKER_NOT_OPEN'); });
    await brandSearch.fill(pair.brand);
    const brandOption = page.locator('.austa-v169-dialog .austa-v169-option').filter({ hasText: pair.brand }).first();
    await brandOption.waitFor({ state: 'visible', timeout: 10000 }).catch(() => { throw new Error('BRAND_OPTION_NOT_FOUND'); });
    await brandOption.click();
    if (await brandSearch.count()) await brandSearch.waitFor({ state: 'hidden', timeout: 10000 }).catch(() => {});
    const modelSearch = page.locator('.austa-v169-dialog .austa-v169-search');
    if (!(await modelSearch.isVisible().catch(() => false))) {
      const model = page.locator('#austaV153CFields [data-v153c-key="model"]');
      await model.click();
    }
    await modelSearch.waitFor({ state: 'visible', timeout: 10000 }).catch(() => { throw new Error('MODEL_PICKER_NOT_OPEN'); });
    await modelSearch.fill(pair.model);
    const modelOption = page.locator('.austa-v169-dialog .austa-v169-option').filter({ hasText: pair.model }).first();
    await modelOption.waitFor({ state: 'visible', timeout: 10000 }).catch(() => { throw new Error('MODEL_OPTION_NOT_FOUND'); });
    await modelOption.click();
    mark('vehicle-brand-model-selected', '#austaV153CFields [data-v153c-key="model"]');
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
    mark(`fill-question:${field.key}`, selector);
    const control = page.locator(selector).first();
    if (!(await control.count())) { missingControls.push(field.key); continue; }
    const tag = await control.evaluate(node => node.tagName.toLowerCase());
    if (tag === 'select') {
      const options = await control.locator('option').evaluateAll(nodes => nodes.map(node => node.value).filter(Boolean));
      if (options.length) await control.selectOption(options[Math.min(variant, options.length - 1)]);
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
    if (inputType === 'number') {
      const values = { year: 2018 + variant, price: 8500 + variant * 1750, daily_price: 25 + variant * 10, deposit: 100 + variant * 50, mileage: 45000 + variant * 12000, stock: 3 + variant, capacity: 12 + variant * 5, beds: 2 + variant, work_hours: 400 + variant * 100, load_capacity: 1000 + variant * 1000 };
      value = String(values[field.key] ?? (field.key.includes('term') || field.key.includes('month') ? 12 + variant : 1 + variant));
    }
    if (inputType === 'email') value = 'v414@example.invalid';
    if (inputType === 'url') value = 'https://example.invalid';
    if (inputType === 'tel' || field.key === 'phone' || field.key === 'message_contact') value = '+994501234567';
    if (field.key === 'vin') value = '1HGCM82633A004352';
    if (field.key === 'name') value = `TEST satıcı ${String(variant + 1).padStart(2, '0')}`;
    if (['company_name', 'dealer_name', 'service_name'].includes(field.key)) value = `${type === 'dealer' ? 'A-USTA TEST avtosalonu' : 'A-USTA TEST şirkəti'} ${String(variant + 1).padStart(2, '0')}`;
    if (['part_name', 'accessory_name', 'special_type', 'trailer_type', 'specialty'].includes(field.key)) value = SAMPLE_TEXT[type]?.[variant] || `${type} xidməti ${variant + 1}`;
    if (field.key === 'plate_number') value = `10-AA-${String(101 + variant)}`;
    if (field.key === 'plate_series') value = `10-AA-${String(101 + variant)}`;
    if (field.key === 'brand' && !['cars', 'rent'].includes(type)) value = SAMPLE_VEHICLES[type]?.[0] || 'Toyota';
    if (field.key === 'model' && !['cars', 'rent'].includes(type)) value = SAMPLE_VEHICLES[type]?.[1] || 'Corolla';
    if (field.key === 'engine') value = `${1.6 + variant * 0.2} L`;
    if (field.key === 'work_hours') value = String(400 + variant * 100);
    if (field.key === 'services') value = 'Diaqnostika, texniki xidmət və təmir';
    if (field.key === 'experience') value = `${5 + variant} il təcrübə`;
    if (field.key === 'working_hours') value = 'B.e.–Ş. 09:00–18:00';
    if (field.key === 'price_policy') value = 'Qiymət görüləcək işə əsasən razılaşdırılır.';
    if (['description', 'about'].includes(field.key)) value = `${marker} — A-USTA TEST nümunəsidir; real kommersiya təklifi deyil.`;
    if (['city', 'region', 'district'].includes(field.key)) value = SAMPLE_REGIONS[variant];
    if (['region_address', 'service_area', 'address'].includes(field.key)) value = `${SAMPLE_REGIONS[variant]}, mərkəz`;
    await control.fill(value).catch(() => { throw new Error(`FORM_CONTROL_FILL_FAILED_${field.key}`); });
  }
  if (missingControls.length) throw new Error(`FORM_FIELD_MISSING_${missingControls.slice(0, 6).join('_')}`);
  // Existing vehicle technical selectors and car-only barter/credit fields.
  for (const control of await page.locator('#austaV153CFields input[type="number"], #austaV153CFields textarea').all()) {
    const value = await control.inputValue().catch(() => '');
    if (!value) await control.fill('1').catch(() => {});
  }
  mark('validate-all-form-questions', '#austaV153CFields [data-v153c-key]');
  const emptyFields = await page.evaluate(type => window.AUSTA_V153C.categories[type].fields
    .filter(([, , kind]) => kind !== 'checklist')
    .filter(([key]) => {
      const node = document.querySelector(`#austaV153CFields [data-v153c-key="${CSS.escape(key)}"]`);
      return !node || !String(node.value || '').trim();
    }).map(([key]) => key), type);
  if (emptyFields.length) throw new Error(`FORM_QUESTION_NOT_FILLED_${emptyFields.slice(0, 6).join('_')}`);
  mark('equipment-selection', '#austaV153CFields [data-v36-equipment-choice]');
  const equipment = page.locator('#austaV153CFields [data-v36-equipment-choice]').first();
  if (await equipment.count()) await equipment.check();
  const imageInput = page.locator('#austaV153DImages');
  mark('image-upload', '#austaV153DImages');
  if (await imageInput.count()) await imageInput.setInputFiles(path.join(fixtureDir, 'pixel.png'));
  const videoInput = page.locator('#austaV153DVideo');
  mark('video-upload', '#austaV153DVideo');
  if (type !== 'plate' && await videoInput.count()) await videoInput.setInputFiles(path.join(ROOT, 'assets/homepage/austa-usa-order-wide.mp4'));
}
async function publishThroughUI(page) {
  mark('save-draft-preview', '#austaV153CSave');
  await page.locator('#austaV153CSave').click();
  mark('wait-publish-preview', 'dialog[aria-label="Elana ön baxış"]');
  await page.getByRole('dialog', { name: 'Elana ön baxış' }).waitFor({ state: 'visible', timeout: 20000 });
  mark('publish-confirmed', 'dialog[aria-label="Elana ön baxış"] button:has-text("Elanı yayımla")');
  await page.getByRole('button', { name: 'Elanı yayımla', exact: true }).click();
  mark('wait-publish-completion', '#austaV153COverlay');
  await page.waitForFunction(() => !document.getElementById('austaV153COverlay'), { timeout: 60000 });
}
async function verifyEditAndPersist(page, record, type, marker, source, addMedia = true) {
  mark('open-edit-form', 'window.AUSTA_V153C.edit(item)');
  const editItem = { ...record, __austa_table: source };
  const edited = `${marker}-EDITED`;
  await page.evaluate(item => window.AUSTA_V153C.edit(item), editItem);
  await page.locator('#austaV153CFields').waitFor({ state: 'visible', timeout: 20000 });
  const editKey = source === 'service_provider_listings' && ['leasing', 'insurance', 'sober_driver'].includes(type)
    ? 'description' : source === 'auto_dealer_listings' || ['service', 'usta'].includes(type) ? 'about' : 'description';
  const selector = editFieldSelector(editKey);
  mark('edit-listing-field', selector);
  const input = page.locator(selector).first();
  await input.waitFor({ state: 'visible', timeout: 12000 })
    .catch(() => { throw new Error(`EDIT_FIELD_NOT_VISIBLE_${editKey.toUpperCase()}`); });
  if (!(await input.isEditable())) throw new Error(`EDIT_FIELD_NOT_EDITABLE_${editKey.toUpperCase()}`);
  await input.fill(edited);
  if (await input.inputValue() !== edited) throw new Error(`EDIT_FIELD_VALUE_NOT_APPLIED_${editKey.toUpperCase()}`);
  // Media edit actions use the product media manager, with real TEST Storage and RLS.
  await page.locator('#austaV153CMediaBox').waitFor({ state: 'visible', timeout: 30000 });
  mark('edit-media', '#austaV153CMediaBox');
  const imageInput = page.locator('#austaV153DImages');
  if (addMedia && await imageInput.count()) {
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
    const { data, error } = await window.AUSTA_SUPABASE.from(table).select('id,listing_id,owner_id,storage_path,media_type,sort_order,is_cover').eq('listing_id', id).order('sort_order');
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
    const { data, error } = await window.AUSTA_SUPABASE.from(table).select('id,listing_id,owner_id,storage_path,media_type,sort_order,is_cover').eq('listing_id', id).order('sort_order');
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
async function cleanup(config) {
  const failures = [];
  for (const user of [...createdUsers].reverse()) {
    try { await adminRestrict(config, user); }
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
export async function main(args = process.argv.slice(2)) {
  let config;
  let pageA;
  let pageB;
  let persistedCount = 0;
  let cleanupFailures = [];
  let runnerBlocked = 0;
  const fatal = [];
  const stage = parseStage(args);
  const plan = STAGES[stage];
  const expectedCount = plan.reduce((sum, item) => sum + item.samples, 0);
  diagnostic = { ...diagnostic, stage, phase: 'validate-test-credentials' };
  try {
    config = validateTestCredentials(process.env);
    assertSafeTargets(config);
    mark('test-render-health', '/health');
    await renderHealth(config);
    mark('prepare-test-media-fixtures');
    await prepareFixtures();
    const require = createRequire(path.join(ROOT, 'tests', 'package.json'));
    const { chromium } = require('playwright');
    browser = await chromium.launch({ headless: true });
    contextA = await browser.newContext();
    contextB = await browser.newContext();
    mark('create-or-reactivate-test-accounts', '/auth/v1/admin/users');
    const [userA, userB] = await Promise.all([adminCreate(config, 'owner'), adminCreate(config, 'other')]);
    mark('start-local-web-app');
    const home = await startStaticServer();
    mark('load-test-web-runtime');
    const configuredA = await configurePage(contextA, config, home);
    pageA = configuredA.page;
    diagnosticPage = pageA;
    mark('load-second-test-web-runtime');
    const configuredB = await configurePage(contextB, config, home);
    pageB = configuredB.page;
    if (configuredA.prodCalls.length || configuredB.prodCalls.length) throw new Error('PRODUCTION_REQUEST_BLOCKED');
    mark('authenticate-owner-test-session', 'window.AUSTA_SUPABASE.auth.signInWithPassword');
    const ownerId = await login(pageA, userA);
    pageA.__austaTestOwner = ownerId;
    mark('authenticate-second-test-session', 'window.AUSTA_SUPABASE.auth.signInWithPassword');
    const otherId = await login(pageB, userB);
    if (ownerId !== userA.id || otherId !== userB.id) throw new Error('AUTH_SUBJECT_MISMATCH');
    const runtime = await pageA.evaluate(() => ({ env: window.AUSTA_RUNTIME_ENV, categories: Object.keys(window.AUSTA_V153C.categories), api: window.AUSTA_ENVIRONMENT.apiBase() }));
    if (runtime.env !== 'test' || runtime.api !== TEST_RENDER || runtime.categories.length !== CATEGORY_PLAN.length || CATEGORY_PLAN.some(type => !runtime.categories.includes(type))) throw new Error('CATEGORY_OR_TEST_RUNTIME_MISMATCH');
    for (const item of plan) {
      const { category: type, samples } = item;
      const source = SOURCES[type];
      let categoryPass = true;
      for (let variant = 0; variant < samples; variant++) {
      failedResponses.length = 0;
      // Version the idempotency marker once: V4.14 left a real staging draft
      // when its create response omitted owner_id. Preserve that row and let
      // this corrected publish contract create one V4.14.10 sample per key.
      const marker = `AUSTA V4.14.10 TEST | ${type} | nümunə ${String(variant + 1).padStart(2, '0')}`;
      diagnostic = { stage, category: type, sample: variant + 1, phase: 'dedupe-read', selector: null, httpStatus: null, httpCode: null };
      try {
        mark('dedupe-existing-test-listing', `AUSTA_SUPABASE.from(${source}).select`);
        let record = await findShowcaseListing(pageA, source, ownerId, marker, type);
        const existed = Boolean(record);
        if (record && record.status !== 'active') throw new Error('EXISTING_TEST_LISTING_NOT_ACTIVE');
        if (!record) {
          await fillForm(pageA, type, marker, variant);
          await publishThroughUI(pageA);
          mark('read-published-listing', `AUSTA_SUPABASE.from(${source}).select`);
          record = await queryOwned(pageA, source, ownerId, marker, type);
        }
        mark('verify-published-listing-state', `AUSTA_SUPABASE.from(${source}).eq(id)`);
        if (!record?.id || record.owner_id !== ownerId || record.status !== 'active') throw new Error('PUBLISH_READBACK_FAILED');
        mark('read-public-feed-and-detail', 'austa_public_listing_feed / AUSTA_LISTING_DETAIL.open');
        await verifyPublicDetail(pageB, record, type, source);
        mark('verify-category-search-filter', 'AUSTA_CATEGORY_FILTERS.applyQuery');
        await verifySearchFilter(pageA, record, type, source, marker);
        if (type === 'cars') {
          const carProof = await pageA.evaluate(async id => {
            const { data, error } = await window.AUSTA_SUPABASE.rpc('austa_get_owned_vehicle_listing_vin', { p_listing_id: id });
            return { vin: data, error: Boolean(error) };
          }, record.id);
          if (carProof.error || carProof.vin !== '1HGCM82633A004352' || record.barter_available !== true || record.credit_available !== true || record.vin_public !== true) throw new Error('VIN_BARTER_CREDIT_READBACK_FAILED');
        }
        if (!existed) {
          const insert = configuredA.listingInserts.find(row => row.id === record.id && row.owner === ownerId && row.source === source);
          const expectedStaging = source === 'vehicle_listings' ? 'draft' : 'inactive';
          if (!insert || insert.status !== expectedStaging) throw new Error('STAGING_STATUS_NOT_CONFIRMED');
        }
        mark('edit-save-and-media-readback');
        const result = await verifyEditAndPersist(pageA, record, type, marker, source, !existed);
        mark('verify-other-user-rls-denial');
        await assertOtherUserBlocked(pageA, pageB, result.record, type, source, `${marker}-EDITED`);
        persistedCount++;
        console.log(`SAMPLE ${type} ${variant + 1}/${samples}: PASS${existed ? ' (EXISTING)' : ' (CREATED)'}`);
      } catch (error) {
        const safe = safeCategoryError(error);
        categoryPass = false;
        results.push({ type, variant: variant + 1, status: /SELLER_OR_RLS_POLICY/.test(safe) ? 'BLOCKED' : 'FAIL', reason: safe });
        console.log(`SAMPLE ${type} ${variant + 1}/${samples}: ${/SELLER_OR_RLS_POLICY/.test(safe) ? 'BLOCKED' : 'FAIL'} (${safe})`);
        await saveFailureReport(error).catch(() => console.error('REPORT_SAVE: FAILED'));
        // Fail fast: do not create repeated failures or additional test listings after the first failure.
        fatal.push(`STAGE_${stage}_HALTED_${type}_${safe}`);
        throw Object.assign(new Error('STAGE_HALTED_ON_FIRST_FAILURE'), { code: 'STAGE_HALTED_ON_FIRST_FAILURE' });
      }
      }
      results.push({ type, status: categoryPass ? 'PASS' : 'FAIL', final: `${samples}/${samples} samples; persistent listing/read/detail/edit/media/rls` });
      console.log(`CATEGORY ${type}: ${categoryPass ? 'PASS' : 'FAIL'}`);
      await pageA.evaluate(() => window.AUSTA_CATEGORY_FILTERS?.normalize('cars', { price_min: '1', price_max: '9999999' })).catch(() => {});
    }
    if (persistedCount < expectedCount) fatal.push(`PERSISTED_SAMPLE_COUNT_${persistedCount}_OF_${expectedCount}`);
  } catch (error) {
    if (error?.code !== 'STAGE_HALTED_ON_FIRST_FAILURE') {
      const reason = safeCategoryError(error);
      fatal.push(reason);
      runnerBlocked = 1;
      if (!results.length) await saveFailureReport(error).catch(() => console.error('REPORT_SAVE: FAILED'));
      console.log(`RUNNER: BLOCKED (${reason}); phase=${diagnostic.phase}`);
    }
  } finally {
    cleanupFailures = await cleanup(config).catch(() => ['test-account-restriction']);
    if (pageB) await pageB.close().catch(() => {});
    if (contextA) await contextA.close().catch(() => {});
    if (contextB) await contextB.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    if (localServer) await new Promise(resolve => localServer.close(resolve)).catch(() => {});
    if (fixtureDir) await rm(fixtureDir, { recursive: true, force: true }).catch(() => cleanupFailures.push('temporary-fixtures'));
    for (const user of createdUsers) { user.password = null; user.email = null; }
    console.log(`SUMMARY: ${results.filter(row => row.status === 'PASS').length}/${plan.length} CATEGORIES PASS; ${persistedCount}/${expectedCount} SAMPLES VERIFIED; ${results.filter(x => x.status === 'FAIL').length} FAIL; ${results.filter(x => x.status === 'BLOCKED').length + runnerBlocked} BLOCKED; ACCOUNT ACCESS ${cleanupFailures.length ? 'RESTRICTION FAIL' : 'RESTRICTED'}`);
    if (cleanupFailures.length) console.log(`ACCOUNT_RESTRICTION: FAIL (${cleanupFailures.join(',')})`);
    else console.log('ACCOUNT_RESTRICTION: PASS');
  }
  if (fatal.length || cleanupFailures.length || plan.some(item => !results.some(row => row.type === item.category && row.status === 'PASS')) || results.some(x => x.status === 'FAIL' || x.status === 'BLOCKED')) process.exitCode = 1;
}

const entry = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (import.meta.url === entry) void main();
