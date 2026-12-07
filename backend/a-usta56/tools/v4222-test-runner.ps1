# Unified Windows PowerShell 5.1 / PowerShell 7 TEST workflow. Production is hard-blocked.
[CmdletBinding()]
param(
  [switch]$SelfTest,
  [switch]$FullE2E,
  [switch]$RunLocalLoadTest,
  [switch]$BuildApk
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if ($PSVersionTable.PSVersion.Major -lt 5) { throw 'Windows PowerShell 5.1 or PowerShell 7 is required.' }
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { throw 'Node.js is required.' }
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '../../../')).Path
$bootstrapPath = Join-Path $PSScriptRoot 'test-auth-bootstrap.mjs'
$e2ePath = Join-Path $PSScriptRoot 'v4224-functional-e2e.mjs'
$loadSqlPath = Join-Path $PSScriptRoot 'v4224-load-test.sql'

if ($SelfTest) {
  foreach ($file in @($bootstrapPath, $e2ePath, $loadSqlPath)) { if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Required TEST module is missing: $(Split-Path $file -Leaf)" } }
  $bootstrap = [IO.File]::ReadAllText($bootstrapPath)
  $e2e = [IO.File]::ReadAllText($e2ePath)
  foreach ($actor in @('customer','mechanic','renter','rental_owner')) { if ($bootstrap -notmatch [regex]::Escape("`"$actor`"")) { throw "TEST actor is missing: $actor" } }
  if ($bootstrap -notmatch 'xnhxneziasqthkhhntkv' -or $e2e -notmatch 'xnhxneziasqthkhhntkv') { throw 'Allowlisted TEST project is missing.' }
  if ($e2e -notmatch 'BLOCKED' -or $e2e -notmatch 'no writes or deletes') { throw 'Honest E2E blocking and non-mutating guarantees are missing.' }
  if ($e2e -match '(?im)\.(insert|update|upsert|delete)\s*\(') { throw 'Read-only preflight must not contain Supabase write operations.' }
  Write-Host 'V4.22.4 unified TEST runner self-test PASS (offline; no credentials or data changed).'
  exit 0
}

$credentialRoot = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'AUSTA-TEST-Credentials'
$reportRoot = Join-Path ([Environment]::GetFolderPath('Desktop')) 'A-USTA-V4224-E2E-Reports'
New-Item -ItemType Directory -Path $credentialRoot -Force | Out-Null
$env:AUSTA_TEST_CREDENTIAL_ROOT = $credentialRoot
$env:AUSTA_TEST_SUPABASE_URL = 'https://xnhxneziasqthkhhntkv.supabase.co'
$env:AUSTA_TEST_REPORT_DIR = $reportRoot

$secret = $null; $anonSecret = $null; $servicePlain = $null; $anonPlain = $null; $ptr = [IntPtr]::Zero; $anonPtr = [IntPtr]::Zero
try {
  $secret = Read-Host 'A-USTA TEST service-role JWT (yalnız Auth actor bootstrap üçün; gizli giriş)' -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
  $servicePlain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  $env:AUSTA_TEST_SUPABASE_SERVICE_ROLE_KEY = $servicePlain

  # Restrict the local credential root to the current Windows account.
  $acl = New-Object System.Security.AccessControl.DirectorySecurity
  $owner = [Security.Principal.WindowsIdentity]::GetCurrent().User
  $acl.SetAccessRuleProtection($true,$false); $acl.SetOwner($owner)
  $rule = New-Object System.Security.AccessControl.FileSystemAccessRule($owner,'FullControl','ContainerInherit,ObjectInherit','None','Allow')
  $acl.SetAccessRule($rule); Set-Acl -LiteralPath $credentialRoot -AclObject $acl

  Push-Location $repoRoot
  try {
    & $node.Source $bootstrapPath
    if ($LASTEXITCODE -ne 0) { throw 'TEST actor bootstrap failed; secret values were not printed.' }
  } finally { Pop-Location }
  $env:AUSTA_TEST_SUPABASE_SERVICE_ROLE_KEY = $null
  $servicePlain = $null
  if ($ptr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $ptr = [IntPtr]::Zero }
  if ($secret) { $secret.Dispose(); $secret = $null }

  if ($FullE2E) {
    $anonSecret = Read-Host 'A-USTA TEST anon/publishable JWT (service-role açarı daxil etməyin)' -AsSecureString
    $anonPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($anonSecret)
    $anonPlain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($anonPtr)
    $env:AUSTA_TEST_ANON_KEY = $anonPlain
    Push-Location $repoRoot
    try {
      & $node.Source $e2ePath
      if ($LASTEXITCODE -ne 0) { throw 'Authenticated TEST preflight found a failure or could not complete. See the private report path.' }
    } finally { Pop-Location }
  }

  if ($RunLocalLoadTest) {
    $psql = Get-Command psql -ErrorAction SilentlyContinue
    if (-not $psql) { throw 'PostgreSQL client is required for the isolated 100k load probe.' }
    Write-Host 'Running the isolated 100,000-row TEMP-table probe. Target must be local austa_load_test; SQL itself rejects remote databases.'
    & $psql.Source -X -v ON_ERROR_STOP=1 -d 'austa_load_test' -f $loadSqlPath
    if ($LASTEXITCODE -ne 0) { throw 'Isolated 100k probe failed or refused a non-local target.' }
  }

  if ($BuildApk) {
    $head = (& git -C $repoRoot rev-parse HEAD).Trim()
    if ($head -notmatch '^[0-9a-f]{40}$') { throw 'Git HEAD could not be verified.' }
    $headers = @{ 'User-Agent'='A-USTA-V4224-Test-Builder'; 'Accept'='application/vnd.github+json' }
    $runsUrl = "https://api.github.com/repos/A-Usta/A-Usta-webside/actions/runs?head_sha=$head&per_page=100"
    try { $runs = Invoke-RestMethod -Uri $runsUrl -Headers $headers -UseBasicParsing } catch { throw 'GitHub CI state could not be verified; TEST APK build is blocked.' }
    $regression = @($runs.workflow_runs | Where-Object { $_.name -eq 'A-USTA Full Regression CI' -and $_.head_sha -eq $head -and $_.event -eq 'pull_request' } | Sort-Object id -Descending | Select-Object -First 1)
    if ($regression.Count -ne 1 -or $regression[0].status -ne 'completed' -or $regression[0].conclusion -ne 'success') { throw 'Latest Full Regression CI for this exact HEAD is not PASS; APK build is blocked.' }

    $mobileRoot = Join-Path $repoRoot 'mobile'
    $app = Get-Content -LiteralPath (Join-Path $mobileRoot 'app.json') -Raw | ConvertFrom-Json
    if ($app.expo.android.package -cne 'az.austa.mobile' -or $app.expo.extra.eas.projectId -cne '1b6dc2f0-e7df-4a1f-bc85-05c6a144101c') { throw 'Android package or EAS project identity changed; build blocked.' }
    $eas = Get-Command eas -ErrorAction SilentlyContinue
    if (-not $eas) { $eas = Get-Command npx -ErrorAction SilentlyContinue; if (-not $eas) { throw 'EAS CLI/npx is unavailable.' } }
    $env:EXPO_PUBLIC_APP_ENV = 'test'
    Push-Location $mobileRoot
    try {
      if ($eas.Name -eq 'npx') { & $eas.Source --yes eas-cli build --profile test-android --platform android --non-interactive } else { & $eas.Source build --profile test-android --platform android --non-interactive }
      if ($LASTEXITCODE -ne 0) { throw 'TEST Android EAS build failed. No certificate was replaced.' }
    } finally { Pop-Location }
  }

  if (-not $FullE2E -and -not $BuildApk -and -not $RunLocalLoadTest) { Write-Host 'TEST actor bootstrap/reuse PASS. No role was fabricated and no application data was changed.' }
} finally {
  $env:AUSTA_TEST_SUPABASE_SERVICE_ROLE_KEY = $null; $env:AUSTA_TEST_ANON_KEY = $null
  $env:AUSTA_TEST_SUPABASE_URL = $null; $env:AUSTA_TEST_CREDENTIAL_ROOT = $null; $env:AUSTA_TEST_REPORT_DIR = $null; $env:EXPO_PUBLIC_APP_ENV = $null
  $servicePlain = $null; $anonPlain = $null
  if ($ptr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
  if ($anonPtr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($anonPtr) }
  if ($secret) { $secret.Dispose() }; if ($anonSecret) { $anonSecret.Dispose() }
}
