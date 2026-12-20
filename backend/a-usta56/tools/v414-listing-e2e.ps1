# V4.14 real TEST listing E2E launcher. PowerShell 5.1 and 7.
# Secrets are entered as SecureString and passed only to this local child process.
[CmdletBinding()]
param(
  [ValidateSet('A', 'B', 'C')]
  [string]$Stage = 'A'
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$expectedBranch = 'feat/v414-tap-style-listing-form'
$expectedRef = 'xnhxneziasqthkhhntkv'
$expectedUrl = 'https://xnhxneziasqthkhhntkv.supabase.co'
$expectedRender = 'https://austa-v40-m7-test-api.onrender.com'

function Convert-SecureToPlain([Security.SecureString]$Value) {
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
function Get-JwtClaims([string]$Token) {
  $parts = $Token.Split('.')
  if ($parts.Count -ne 3) { throw 'Açar formatı uyğun deyil.' }
  $payload = $parts[1].Replace('-', '+').Replace('_', '/')
  switch ($payload.Length % 4) { 2 { $payload += '==' } 3 { $payload += '=' } }
  try { [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)) | ConvertFrom-Json }
  catch { throw 'Açar JWT formatında deyil.' }
}

$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$branch = (& git -C $repo branch --show-current).Trim()
if ($branch -cne $expectedBranch) { throw "Runner yalnız $expectedBranch branch-də işləyir." }
if (-not (Test-Path (Join-Path $repo 'index.html'))) { throw 'Repo kökü təsdiqlənmədi.' }
if (-not (Test-Path (Join-Path $repo 'tests\node_modules\playwright\package.json'))) {
  throw 'Playwright tapılmadı. Əvvəl: npm ci --prefix tests; sonra: npm exec --prefix tests -- playwright install chromium'
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js tapılmadı.' }

$stageCounts = @{ A = 1; B = 17; C = 85 }
$stageCount = $stageCounts[$Stage]
$confirm = Read-Host "A-USTA-TEST-də Mərhələ $Stage üçün maksimum $stageCount TEST elan/media saxlanacaq; təkrar icra dublikat yaratmayacaq. Davam üçün YES TEST yazın"
if ($confirm -cne 'YES TEST') { throw 'TEST icrası təsdiqlənmədi.' }
$anonSecure = Read-Host 'Supabase TEST anon JWT (gizli daxil edin; service/secret açarını daxil etməyin)' -AsSecureString
$serviceSecure = Read-Host 'Supabase TEST service-role JWT (gizli daxil edin; yalnız lokal test hesabı yaratma/təmizləmə üçün)' -AsSecureString
$anon = $null; $service = $null
$oldOutputEncoding = $null
try {
  $anon = Convert-SecureToPlain $anonSecure
  $service = Convert-SecureToPlain $serviceSecure
  $anonClaims = Get-JwtClaims $anon
  $serviceClaims = Get-JwtClaims $service
  $now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
  if ($anonClaims.iss -ne 'supabase' -or $anonClaims.ref -ne $expectedRef -or $anonClaims.role -ne 'anon' -or [long]$anonClaims.exp -le $now) { throw 'Anon açarı A-USTA-TEST layihəsinə aid deyil və ya vaxtı bitib.' }
  if ($serviceClaims.iss -ne 'supabase' -or $serviceClaims.ref -ne $expectedRef -or $serviceClaims.role -ne 'service_role' -or [long]$serviceClaims.exp -le $now) { throw 'Service-role açarı A-USTA-TEST layihəsinə aid deyil və ya vaxtı bitib.' }
  $env:AUSTA_V414_TEST_SUPABASE_URL = $expectedUrl
  $env:AUSTA_V414_TEST_RENDER_URL = $expectedRender
  $env:AUSTA_V414_TEST_ANON_KEY = $anon
  $env:AUSTA_V414_TEST_SERVICE_KEY = $service
  if (-not $env:AUSTA_V414_REPORT_DIR) {
    $env:AUSTA_V414_REPORT_DIR = Join-Path ([Environment]::GetFolderPath('Desktop')) 'A-USTA-V414-E2E-Reports'
  }
  Write-Host "Mərhələ: $Stage; diaqnostika: $env:AUSTA_V414_REPORT_DIR"
  $nodeScript = Join-Path $PSScriptRoot 'v414-listing-e2e.mjs'
  $oldOutputEncoding = [Console]::OutputEncoding
  [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
  & node $nodeScript --stage $Stage
  if ($LASTEXITCODE -ne 0) { throw "V4.14 TEST E2E mərhələ $Stage uğursuz oldu (exit $LASTEXITCODE). DIAGNOSTIC və REPORT_DIR sətirlərinə baxın." }
}
finally {
  if ($oldOutputEncoding) { [Console]::OutputEncoding = $oldOutputEncoding }
  $env:AUSTA_V414_TEST_ANON_KEY = $null
  $env:AUSTA_V414_TEST_SERVICE_KEY = $null
  $env:AUSTA_V414_REPORT_DIR = $null
  $anon = $null; $service = $null
  if ($anonSecure) { $anonSecure.Dispose() }
  if ($serviceSecure) { $serviceSecure.Dispose() }
}
