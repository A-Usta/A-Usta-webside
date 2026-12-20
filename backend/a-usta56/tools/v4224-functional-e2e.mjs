import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

const REF = 'xnhxneziasqthkhhntkv';
const URL = `https://${REF}.supabase.co`;
const EXPECTED_ACTORS = ['customer', 'mechanic', 'renter', 'rental_owner'];
const credentialRoot = process.env.AUSTA_TEST_CREDENTIAL_ROOT;
const anonKey = process.env.AUSTA_TEST_ANON_KEY;
const reportRoot = process.env.AUSTA_TEST_REPORT_DIR;

function assertTestOnly() {
  if (process.env.AUSTA_TEST_SUPABASE_URL !== URL || !anonKey || !credentialRoot || !reportRoot) {
    throw new Error('TEST URL, anonymous key, private credential root and report path are required.');
  }
  if (process.env.AUSTA_TEST_SUPABASE_URL.includes('prod') || REF !== 'xnhxneziasqthkhhntkv') {
    throw new Error('Non-TEST project rejected.');
  }
  const parts = anonKey.split('.');
  let claims;
  try { claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')); }
  catch { throw new Error('TEST anonymous JWT is invalid.'); }
  if (parts.length !== 3 || claims.iss !== 'supabase' || claims.ref !== REF || claims.role !== 'anon' || claims.exp <= Date.now() / 1000) {
    throw new Error('TEST anonymous JWT claims do not match the allowlisted project.');
  }
}

async function run() {
  assertTestOnly();
  const manifestPath = path.join(credentialRoot, `austa-v4222-${REF}`, 'actors.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  if (manifest.project_ref !== REF || !Array.isArray(manifest.users) || EXPECTED_ACTORS.some(actor => !manifest.users.some(user => user.actor === actor && user.id && user.email && user.password))) {
    throw new Error('Private four-actor TEST manifest is incomplete or belongs to another project.');
  }

  const checks = [];
  const actorRows = [];
  for (const actorName of EXPECTED_ACTORS) {
    const actor = manifest.users.find(item => item.actor === actorName);
    const client = createClient(URL, anonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    const { data: authData, error: authError } = await client.auth.signInWithPassword({ email: actor.email, password: actor.password });
    if (authError || authData?.user?.id !== actor.id) {
      checks.push({ name: `auth:${actorName}`, status: 'FAIL', reason: 'TEST actor sign-in did not resolve to the private manifest user.' });
      continue;
    }
    checks.push({ name: `auth:${actorName}`, status: 'PASS' });
    const userId = authData.user.id;
    const profile = await client.from('profiles').select('id').eq('id', userId).maybeSingle();
    checks.push(profile.error
      ? { name: `rls:profile:${actorName}`, status: 'FAIL', reason: 'Authenticated owner profile query failed.' }
      : { name: `rls:profile:${actorName}`, status: 'PASS', own_profile_visible: Boolean(profile.data) });

    const [orders, bookings] = await Promise.all([
      client.from('service_orders').select('id,status').limit(100),
      client.from('rental_bookings').select('id,status').limit(100),
    ]);
    checks.push(orders.error
      ? { name: `rls:orders:${actorName}`, status: 'FAIL', reason: 'Service-order read under this actor failed.' }
      : { name: `rls:orders:${actorName}`, status: 'PASS', visible_rows: orders.data?.length ?? 0 });
    checks.push(bookings.error
      ? { name: `rls:rental-bookings:${actorName}`, status: 'FAIL', reason: 'Rental read under this actor failed.' }
      : { name: `rls:rental-bookings:${actorName}`, status: 'PASS', visible_rows: bookings.data?.length ?? 0 });
    actorRows.push({ actor: actorName, user_id: userId, own_profile_visible: Boolean(profile.data), visible_orders: orders.data?.length ?? 0, visible_rental_bookings: bookings.data?.length ?? 0 });
    await client.auth.signOut();
  }

  // This suite deliberately never invents provider/rental roles, writes records,
  // uploads media, or deletes TEST data. Full lifecycle E2E requires real,
  // verified provider and rental listing fixtures selected by the owner.
  const providerReady = actorRows.some(row => row.actor === 'mechanic' && row.own_profile_visible);
  const ownerReady = actorRows.some(row => row.actor === 'rental_owner' && row.own_profile_visible);
  checks.push({ name: 'service-order-lifecycle', status: 'BLOCKED', reason: providerReady
    ? 'Mechanic actor has an owner profile, but a verified provider/service listing fixture and explicit lifecycle fixture are not established.'
    : 'No verified provider fixture was established; no app role was fabricated.' });
  checks.push({ name: 'rental-lifecycle', status: 'BLOCKED', reason: ownerReady
    ? 'Rental owner actor has an owner profile, but an active authorized rental listing fixture is not established.'
    : 'No active authorized rental listing fixture was established; no app role or listing was fabricated.' });
  checks.push({ name: 'listing-17x5-media-video-search-sort', status: 'BLOCKED', reason: 'This run does not create or delete listings/media. Use the existing staged listing E2E with its approved fixture set; the current actors do not own 85 category fixtures.' });
  checks.push({ name: 'web-mobile-sync', status: 'BLOCKED', reason: 'A real authenticated WEB session/device and linked account fixtures are required for two-platform mutation verification.' });

  const report = {
    schema_version: 1,
    project_ref: REF,
    generated_at: new Date().toISOString(),
    mode: 'read-only authenticated TEST preflight; no writes or deletes',
    actors: actorRows,
    checks,
    totals: Object.fromEntries(['PASS', 'FAIL', 'BLOCKED'].map(status => [status, checks.filter(check => check.status === status).length])),
  };
  await mkdir(reportRoot, { recursive: true });
  const output = path.join(reportRoot, `v4224-functional-e2e-${Date.now()}.json`);
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
  console.log(`V4.22.4 authenticated TEST preflight report saved: ${output}`);
  console.log(`Results: PASS=${report.totals.PASS}, FAIL=${report.totals.FAIL}, BLOCKED=${report.totals.BLOCKED}. No TEST records or media were changed.`);
  if (report.totals.FAIL > 0) process.exitCode = 1;
}

run().catch(error => {
  console.error(`V4.22.4 TEST runner stopped safely: ${error.message}`);
  process.exitCode = 1;
});
