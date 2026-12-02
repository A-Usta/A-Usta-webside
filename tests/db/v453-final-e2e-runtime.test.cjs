const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const scriptPath = path.resolve(__dirname, '../../backend/a-usta56/tools/v453-final-e2e.ps1');
const bytes = fs.readFileSync(scriptPath);
const source = bytes.toString('utf8').replace(/^\uFEFF/, '');
const cleanupMigrationPath = path.resolve(__dirname, '../../supabase/migrations/20261129203439_v455_e2e_conversation_cleanup.sql');
const cleanupMigration = fs.readFileSync(cleanupMigrationPath, 'utf8');
const chargingPlansMigrationPath = path.resolve(__dirname, '../../supabase/migrations/20261130094041_v459_charging_plan_public_anon_read.sql');
const chargingPlansMigration = fs.readFileSync(chargingPlansMigrationPath, 'utf8');

test('V453 PowerShell file is UTF-8 BOM encoded and configures UTF-8 console streams', () => {
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  assert.match(source, /\[System\.Text\.UTF8Encoding\]::new\(\$false\)/);
  assert.match(source, /\[Console\]::OutputEncoding\s*=\s*\$script:Utf8NoBom/);
  assert.match(source, /\[Console\]::InputEncoding\s*=\s*\$script:Utf8NoBom/);
  assert.match(source, /\$OutputEncoding\s*=\s*\$script:Utf8NoBom/);
});

test('PowerShell 5.1 compatible syntax and local no-network cleanup self-test are present', () => {
  assert.match(source, /\$PSVersionTable\.PSVersion\.Major\s+-lt\s+5/);
  assert.doesNotMatch(source, /Select-Object\s+-Reverse|ForEach-Object\s+-Parallel|\butf8NoBOM\b|\?\?|\?\./);
  assert.match(source, /param\(\[switch\]\$SelfTest\)/);
  assert.match(source, /if \(\$SelfTest\)\s*\{/);
  assert.match(source, /\$script:SelfTestOrder\s*-join\s*','\)\s*-ne\s*'third,second,first'/);
  assert.match(source, /Cleanup failure continuation self-test failed/);
  assert.match(source, /Primary error preservation self-test failed/);
  assert.match(source, /Message ordering timestamp\/UUID tie-break self-test failed/);
  assert.match(source, /created_at ASC and equal-timestamp UUID ASC tie-break/);
  assert.match(source, /function Assert-MessageRuntimeCheck\(\[string\]\$Name,\[bool\]\$Passed\)/);
  assert.match(source, /Message JSON response runtime self-test failed: '\s*\+\s*\$Name/);
  assert.match(source, /function Read-MessageJson\(\[string\]\$Text\)/);
  assert.match(source, /function Read-JsonRows\(\[string\]\$Text\)/);
  assert.match(source, /Rows=\[object\[\]\]\$rows\.ToArray\(\)/);
  assert.match(source, /function Test-ValidUuid\(\[string\]\$Value\)/);
  assert.match(source, /function Test-MessageNestedArray\(\[string\]\$Text\)/);
  assert.match(source, /Rows=\[object\[\]\]\$rows\.ToArray\(\)/);
  assert.match(source, /two flat JSON rows returned/);
  assert.match(source, /message IDs match expected order/);
  assert.match(source, /sender IDs match expected users/);
  assert.match(source, /message timestamps match expected values/);
  assert.match(source, /duplicate retry row is rejected/);
  assert.ok(source.indexOf('if ($SelfTest) {') < source.indexOf("$confirm = Read-Host"), 'self-test must exit before interactive/network E2E');
});

test('cleanup is reversed, logs each operation, continues after failures and keeps primary E2E error', () => {
  assert.match(source, /function Invoke-ReverseCleanup[\s\S]*?for \(\$i = \$Items\.Count - 1; \$i -ge 0; \$i--\)/);
  assert.match(source, /function Invoke-CleanupAction[\s\S]*?\$script:CleanupFailures\.Add\([\s\S]*?CLEANUP FAIL/);
  assert.match(source, /catch \{\s*\$safe = Get-SafeErrorMessage[\s\S]*?\$script:CleanupFailures\.Add/);
  assert.match(source, /\$script:PrimaryFailure = \$safe/);
  assert.match(source, /if \(\$script:Failures\.Count -gt 0 -or \$script:CleanupFailures\.Count -gt 0\) \{ exit 1 \}/);
  assert.doesNotMatch(source, /Write-Error\s+\$safe/);
  assert.match(source, /CLEANUP PASS/);
});

test('owner listing PATCH matches the approved app return projection and verifies persisted state', () => {
  assert.match(source, /owner_id=eq\.\'\+\$user\.Id\+\'&status=eq\.draft&select=id/);
  assert.match(source, /\$patch = Rest[\s\S]*?\$patchRow=Parse-Json \$patch\.Text/);
  assert.match(source, /Elan redaktəsinin DB-də saxlanması/);
  assert.match(source, /\$persisted\[0\]\.owner_id -ne \$user\.Id/);
  assert.match(source, /\$persisted\[0\]\.description -ne \$editedDescription/);
  assert.match(source, /Cross-user elan redaktəsi[\s\S]*?\$afterDenied[\s\S]*?\$unchanged\[0\]\.description -ne \$editedDescription/);
  assert.match(source, /function Get-SafeHttpError[\s\S]*?@\('code','message','details','hint'\)/);
  assert.match(source, /\$diagnostic = Get-SafeHttpError \$Result\.Text/);
  assert.match(source, /'PATCH' @\{description=\$editedDescription\}/);
  assert.match(source, /'PATCH' @\{description='cross-user-must-not-write'\}/);
  assert.match(source, /Anon draft elan oxuya bilmir/);
  assert.match(source, /owner_id=\$other\.Id/);
  assert.match(source, /promotion_type='premium'/);
  assert.match(source, /seller_profile_id=\[guid\]::NewGuid\(\)\.ToString\(\)/);
  assert.match(source, /Cross-user elan silməsi/);
  assert.match(source, /'&status=eq\.draft&select=id'\) \$user\.Token 'DELETE'/);
  assert.match(source, /function Assert-DeniedMutation[\s\S]*?\$Result\.Status -eq 200[\s\S]*?\$script:Passed\+\+/);
});

test('active E2E fixtures use the reviewed draft-to-publish contract and server lifecycle fields', () => {
  const start = source.indexOf('function New-ActiveTestListing');
  const end = source.indexOf('\nfunction Rpc(', start);
  assert.ok(start >= 0 && end > start, 'shared active-listing fixture helper exists');
  const helper = source.slice(start, end);
  const insert = helper.slice(helper.indexOf('$draft = Rest'), helper.indexOf("Assert-Http ($Label+' — draft yaradılması')"));
  assert.match(insert, /vehicle_listings\?select=id,owner_id,status/);
  assert.match(insert, /status='draft'/);
  assert.doesNotMatch(insert, /status='active'|published_at|expires_at/);
  assert.match(helper, /Rest \('vehicle_listings\?id=eq\.'\+\$row\.id\+'&owner_id=eq\.'\+\$Owner\.Id\+'&status=eq\.draft&select=id,status'\) \$Owner\.Token 'PATCH' @\{status='active'\}/);
  assert.match(helper, /published_at,expires_at/);
  assert.match(helper, /server tərəfindən yaradılıb/);
  assert.equal((source.match(/New-ActiveTestListing \$/g) || []).length, 4, 'messaging, metric, batch, and multi-listing fixtures share the helper');
  assert.doesNotMatch(source, /published_at=\[DateTimeOffset\]|expires_at=\$activeExpiry|expires_at=\$metricExpiry/);
});

test('messaging contract checks persisted IDs/content, idempotency, SQL ordering and participant denial', () => {
  assert.match(source, /austa_open_listing_conversation' \$b\.Token @\{p_source='vehicle';p_listing_id=\$activeRow\.id\}/);
  assert.match(source, /austa_send_listing_message' \$b\.Token @\{p_conversation_id=\$conversationId;p_client_message_id=\$messageId;p_body=\$buyerMessageBody\}/);
  assert.match(source, /idempotent təkrar göndərir/);
  assert.match(source, /client_message_id təkrarı ikinci və ya fərqli mesaj yaratdı/);
  assert.match(source, /ownerMessages\[0\]\.message_id -ne \$buyerStored\.message_id/);
  assert.match(source, /replyRows\[0\]\.sender_id -ne \$a\.Id/);
  assert.match(source, /replyRows\[0\]\.body -ne \$ownerReplyBody/);
  assert.match(source, /function Compare-MessageOrder/);
  assert.match(source, /ORDER BY created_at ASC, message_id ASC kontraktına uyğun deyil/);
  assert.match(source, /expectedMessageKeys/);
  assert.match(source, /afterRows\.Count -ne 2/);
  assert.match(source, /Anon istifadəçi söhbət yarada bilmir/);
  assert.match(source, /Anon istifadəçi söhbət mesajlarını oxuya bilmir/);
  assert.match(source, /Anon istifadəçi söhbətə mesaj yaza bilmir/);
  assert.match(source, /Üçüncü TEST istifadəçisi söhbəti oxuya bilmir/);
  assert.match(source, /Üçüncü TEST istifadəçisi söhbətə yaza bilmir/);
  assert.match(source, /saxlanmış iki mesajı dəyişib/);
  const sql=fs.readFileSync(path.resolve(__dirname,'../../supabase/migrations/20261120120000_v38_seller_messaging.sql'),'utf8');
  assert.match(sql,/RETURNS TABLE\(message_id uuid,\s*sender_id uuid,\s*body text,\s*created_at timestamptz,\s*read_at timestamptz\)/i);
  assert.match(sql,/UNIQUE \(conversation_id,sender_id,client_message_id\)/);
  assert.match(sql,/ORDER BY m\.created_at,m\.id/);
});
test('service-order E2E matches authenticated customer route and excludes dispatch/payment', () => {
  assert.match(source, /Invoke-TestApi 'POST' \(\$script:RenderUrl\+'\/service-orders'\) \$script:AnonKey \$a\.Token \$orderRequest/);
  assert.match(source, /service_category='mechanic_service'/);
  assert.match(source, /payment_method='cash'/);
  assert.match(source, /customer_id -ne \$a\.Id/);
  assert.match(source, /client_order_id -ne \$orderRequest\.client_order_id/);
  assert.match(source, /Başqa TEST istifadəçisi service order-i ləğv edə bilmir/);
  assert.match(source, /status -eq 'pending'/);
  assert.match(source, /PATCH' \(\$script:RenderUrl\+'\/service-orders\/'\+\$orderData\.id\+'\/cancel'\)/);
  assert.match(source, /cancelData\.order\.status -ne 'cancelled'/);
  assert.doesNotMatch(source, /\/service-orders\/[^\n]*\/dispatch|\/dispatch['"]/);
  assert.doesNotMatch(source, /payment_intent|capture_payment|charge_customer|create_payment/);
});

test('charging E2E keeps company/station owner scope, public allowlists and payment fail-closed', () => {
  assert.match(source, /register_charging_company' \$a\.Token/);
  assert.match(source, /create_charging_station' \$a\.Token/);
  assert.match(source, /Charging şirkəti owner-scope oxunur/);
  assert.match(source, /Başqa TEST istifadəçisi charging şirkətini görə bilmir/);
  assert.match(source, /Başqa TEST istifadəçisi charging station yarada bilmir/);
  assert.match(source, /charging_public_stations məxfilik/);
  assert.match(source, /provider listing məxfilik/);
  assert.match(source, /Charging plan public sütun allowlist-i/);
  assert.match(source, /request_charging_plan_change' \$a\.Token/);
  assert.match(source, /TEST registration subscription\/payment yaratdı/);
  assert.doesNotMatch(source, /request_charging_plan_change' \$script:AnonKey/);
});

test('visitor identity abuse probes include server-bound anonymous identity, rotation, concurrency and owner exclusion', () => {
  assert.match(source, /austa_record_listing_detail_view/);
  assert.match(source, /cf-connecting-ip/);
  assert.match(source, /visitor rotation ilə saxta gateway header #2/);
  assert.match(source, /Cloudflare edge sorğunu PostgREST-ə çatdırmadan rədd etdi/);
  assert.match(source, /Headers\.Contains\('cf-ray'\)/);
  assert.match(source, /Anon metric baseline — read-only metadata RPC/);
  assert.match(source, /austa_get_listing_detail_metadata/);
  assert.match(source, /Blocked spoof #1/);
  assert.match(source, /Blocked spoof #2/);
  assert.match(source, /Normal anonymous view/);
  assert.match(source, /TEST egress may legitimately use multiple Cloudflare source addresses/);
  assert.match(source, /Authenticated atomic dedup '\+\$batchCount\+' parallel requests, auth\.uid\(\)/);
  assert.match(source, /foreach\(\$batchCount in @\(2,10,24,50\)\)/);
  assert.match(source, /Visitor ID same identity\/different listings: PASS/);
  assert.doesNotMatch(source, /Anonymous parallel atomic dedup/);
  assert.match(source, /METRIC COUNTER/);
  assert.doesNotMatch(source, /TryAddWithoutValidation\('cf-connecting-ip',\('198\.51\.100\.'/);
  assert.match(source, /foreach\(\$batchCount in @\(2,10,24,50\)\)/);
  assert.match(source, /Authenticated B on shared IP uses auth.uid\(\)/);
  assert.match(source, /Authenticated A identity/);
  assert.match(source, /Ortaq gateway IP-də auth.uid\(\) fərqi/);
  assert.match(source, /Elan sahibinin öz baxışı counter-i artırmır/);
  assert.match(source, /Anon private quota helper denial/);
});

test('conversation cleanup migration deletes only the authenticated seller run-owned conversation', () => {
  assert.match(cleanupMigration, /CREATE OR REPLACE FUNCTION public\.austa_v455_cleanup_e2e_listing_conversation\(\s*p_listing_id uuid,\s*p_conversation_id uuid,\s*p_run_id uuid/s);
  assert.match(cleanupMigration, /SECURITY DEFINER[\s\S]*?SET search_path TO ''/);
  assert.match(cleanupMigration, /auth\.uid\(\)/);
  assert.match(cleanupMigration, /l\.owner_id = actor[\s\S]*?l\.details ->> 'austa_v453_test_run_id' = p_run_id::text/);
  assert.match(cleanupMigration, /c\.id = p_conversation_id[\s\S]*?c\.listing_source = 'vehicle'[\s\S]*?c\.seller_id = actor/);
  assert.match(cleanupMigration, /DELETE FROM austa_private\.listing_conversations AS c[\s\S]*?c\.id = p_conversation_id[\s\S]*?c\.listing_id = p_listing_id[\s\S]*?c\.seller_id = actor/);
  assert.match(cleanupMigration, /REVOKE ALL ON FUNCTION public\.austa_v455_cleanup_e2e_listing_conversation\(uuid, uuid, uuid\) FROM PUBLIC, anon/);
  assert.match(cleanupMigration, /GRANT EXECUTE ON FUNCTION public\.austa_v455_cleanup_e2e_listing_conversation\(uuid, uuid, uuid\) TO authenticated/);
  assert.doesNotMatch(cleanupMigration, /DELETE\s+FROM\s+public\.(?:vehicle_listings|charging_[a-z_]+|auth\.)/i);
  assert.match(source, /CreatedConversations\.Add\([\s\S]*?ListingId=\[string\]\$activeRow\.id[\s\S]*?Owner=\$a/);
  assert.match(source, /austa_v455_cleanup_e2e_listing_conversation/);
  assert.ok(source.indexOf("Invoke-ReverseCleanup 'Listing conversation'") < source.indexOf("Invoke-ReverseCleanup 'Vehicle listing'"), 'conversation must be removed before the tagged owner listing');
});

test('charging cleanup follows TEST-only foreign-key order and uses exact company/station/device scopes', () => {
  const start=source.indexOf('function Cleanup-ChargingCompany');
  const end=source.indexOf('\nfunction Cleanup {',start);
  assert.ok(start>=0&&end>start);
  const cleanup=source.slice(start,end);
  const reservation=cleanup.indexOf('charging_reservations?station_id=eq.');
  const connectors=cleanup.indexOf('charging_connectors?device_id=eq.');
  const devices=cleanup.indexOf('charging_devices?id=eq.');
  const station=cleanup.indexOf('charging_stations?id=eq.');
  const company=cleanup.indexOf('charging_companies?id=eq.');
  assert.ok(reservation<connectors&&connectors<devices&&devices<station&&station<company);
  assert.match(cleanup,/charging_audit_log/);
  assert.match(cleanup,/charging_subscription_requests/);
  assert.doesNotMatch(cleanup,/\?[^\n]*(?:\*|prefix=|like=|ilike=)/i);
});

test('TEST URL guards, secure credentials and exact-run-owned cleanup remain enforced', () => {
  assert.match(source, /https:\/\/xnhxneziasqthkhhntkv\.supabase\.co/);
  assert.match(source, /\$script:SupabaseUrl\s+-ne\s+'https:\/\/xnhxneziasqthkhhntkv\.supabase\.co'/);
  assert.match(source, /\$script:RenderUrl\s+-ne\s+'https:\/\/austa-v40-m7-test-api\.onrender\.com'/);
  assert.match(source, /Read-Host[^\n]*-AsSecureString/);
  assert.match(source, /austa_v453_run\s*=\s*\$script:RunId/);
  assert.match(source, /TEST E2E RUN ID:/);
  assert.match(source, /vehicle_listings\?id=eq\.\s*'\s*\+\s*\$listing\.Id\s*\+\s*'&owner_id=eq\.'/);
  assert.match(source, /service_orders\?id=eq\.\s*'\s*\+\s*\$order\.Id\s*\+\s*'&customer_id=eq\.'/);
  assert.match(source, /charging_companies\?id=eq\.\s*'\s*\+\s*\$item\.Id\s*\+\s*'&owner_id=eq\.'/);
  assert.match(source, /admin\/users\/\s*'\s*\+\s*\$user\.Id/);
  assert.match(source, /\$script:AnonKey\s*=\s*\$null/);
  assert.match(source, /\$script:ServiceKey\s*=\s*\$null/);
  assert.doesNotMatch(source, /DELETE[^\n]*(?:\*|prefix|ilike|like)/i);
  assert.doesNotMatch(source, /Write-Host[^\n]*(?:\$script:AnonKey|\$script:ServiceKey|\.Password|\.Token)/);
  assert.doesNotMatch(source, /payment_intent|capture_payment|charge_customer|create_payment/);
});


test('message response diagnostics and section isolation are present without weakening assertions', () => {
  assert.match(source, /function Get-MessageContractDiagnostics/);
  assert.match(source, /expected_count=.*actual_count=.*json_root=.*parsed_type=.*nested_array=.*fields=/);
  assert.match(source, /message_id_match=.*sender_id_match=.*body_match=.*timestamp_match=.*ordering_match=/);
  assert.match(source, /if \(\$buyerDiagnostics\.ActualCount -ne 2 -or \$buyerDiagnostics\.NestedArray\)/);
  assert.match(source, /ContractMatch=\(\$rows\.Length -eq 2/);
  for (const section of ['Messaging E2E','Service orders','Public views','Visitor ID','Charging']) {
    assert.ok(source.includes(`Register-SectionFailure '${section}'`));
    assert.match(source, new RegExp('SECTION PASS  ' + section));
  }
  assert.match(source, /foreach\(\$section in \$script:SectionResults\)/);
  assert.doesNotMatch(source, /MESSAGE DIAGNOSTIC[^\n]*\$buyerMessages\[[^\]]+\]\.body/);
});

const powershell = process.env.AUSTA_POWERSHELL_EXECUTABLE ||
  (process.platform === 'win32' ? 'powershell.exe' : 'pwsh');
const powershellProbe = spawnSync(powershell, ['-NoLogo','-NoProfile','-NonInteractive','-Command','$PSVersionTable.PSVersion.Major'], {encoding:'utf8'});
test('PowerShell runtime self-test (PS 5.1 or 7) when runtime is installed', {
  skip: powershellProbe.error ? 'PowerShell runtime is not installed on this runner' : false
}, () => {
  assert.equal(powershellProbe.status, 0, powershellProbe.stderr || 'PowerShell version probe failed');
  const major = Number((powershellProbe.stdout || '').trim().split(/[.\\s]/)[0]);
  assert.ok(major >= 5, 'PowerShell 5.1 or newer is required');
  const run = spawnSync(powershell, ['-NoLogo','-NoProfile','-NonInteractive','-File',scriptPath,'-SelfTest'], {encoding:'utf8',timeout:120000});
  assert.equal(run.status, 0, (run.stdout || '') + (run.stderr || ''));
  assert.match(run.stdout, /Message JSON runtime: empty, one, two, nested, equal timestamp, idempotent retry, wrong sender\/ID, extra rows/);
  assert.match(run.stdout, /Cleanup reverse order, failure continuation, primary-error preservation/);
});

test('only the reviewed V453 E2E PowerShell source is fingerprinted by the DB guard', () => {
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), '5378e74aacff518df1ab3c009682cb7cc50e21c10896e0e372271fabb6bc03d0');
});

test('V4.5.9 charging tariff RLS keeps anon on active public rows without profiles grants', () => {
  assert.match(chargingPlansMigration, /DROP POLICY IF EXISTS charging_plans_public_read/);
  assert.match(chargingPlansMigration, /FOR SELECT TO anon\s+USING \(is_active\)/);
  assert.match(chargingPlansMigration, /FOR SELECT TO authenticated[\s\S]*?is_active[\s\S]*?profiles AS p[\s\S]*?p\.role = 'admin'/);
  assert.doesNotMatch(chargingPlansMigration, /GRANT\s+SELECT[^;]*profiles|TO\s+anon[^;]*profiles/i);
  assert.match(source, /Charging aktiv planlar — public anon read/);
  assert.match(source, /Charging anon plan public sütun allowlist-i/);
});

test('V4.5.10 visitor counter reads are separate from mutations and assert deltas', () => {
  assert.match(source, /function Get-MetricCounter/);
  assert.match(source, /austa_get_listing_detail_metadata/);
  assert.match(source, /Anon metric baseline — read-only metadata RPC/);
  assert.match(source, /Blocked spoof #1/);
  assert.match(source, /Blocked spoof #2/);
  assert.match(source, /Normal anonymous view/);
  assert.match(source, /Anonymous visitor ID rotation\/idempotency/);
  assert.match(source, /TEST egress may legitimately use multiple Cloudflare source addresses/);
  assert.match(source, /Authenticated atomic dedup '\+\$batchCount\+' parallel requests, auth\.uid\(\)/);
  assert.match(source, /foreach\(\$batchCount in @\(2,10,24,50\)\)/);
  assert.match(source, /Visitor ID same identity\/different listings: PASS/);
  assert.doesNotMatch(source, /Anonymous parallel atomic dedup/);
  assert.match(source, /Authenticated B on shared IP uses auth.uid\(\)/);
  assert.match(source, /counter delta mismatch/);
});
test('V4.5.10 charging station, device, connector, reservation, subscription and document rows use typed parsing', () => {
  assert.match(source, /Charging station cross-user read contract pozuldu: rows=/);
  assert.match(source, /Charging device cross-user read contract pozuldu: rows=/);
  assert.match(source, /Charging connector cross-user read contract pozuldu: rows=/);
  assert.match(source, /Charging reservation cross-user scope pozuldu: rows=/);
  assert.match(source, /Charging subscription cross-user scope pozuldu: rows=/);
  assert.match(source, /Charging private document owner read/);
  assert.match(source, /Charging private document cross-user denial/);
});
