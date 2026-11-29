const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const scriptPath = path.resolve(__dirname, '../../backend/a-usta56/tools/v453-final-e2e.ps1');
const bytes = fs.readFileSync(scriptPath);
const source = bytes.toString('utf8').replace(/^\uFEFF/, '');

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

test('only the reviewed V453 E2E PowerShell source is fingerprinted by the DB guard', () => {
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), 'e779f35c8a4b851f1953187ae8a5f36e60c6f6b8dc28d8dbdf3c402ba8d24e36');
});
