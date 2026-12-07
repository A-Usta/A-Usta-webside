# Unified Windows PowerShell 5.1 / PowerShell 7 TEST workflow. Production is hard-blocked.
[CmdletBinding()]
param(
  [switch]$SelfTest,
  [switch]$FullE2E,
  [switch]$LiveE2E,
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
$readOnlyE2ePath = Join-Path $PSScriptRoot 'v4224-functional-e2e.mjs'
$e2ePath = Join-Path $PSScriptRoot 'v4225-live-e2e.mjs'
$loadSqlPath = Join-Path $PSScriptRoot 'v4224-load-test.sql'
$apkScript = Join-Path $repoRoot 'tools/windows/A-USTA-V4225-Local-APK.ps1'
if ($FullE2E -and $LiveE2E) { throw 'Choose either -FullE2E (read-only ownership checks) or -LiveE2E (creates retained TEST orders/bookings/media), not both.' }

if ($SelfTest) {
  foreach ($file in @($bootstrapPath, $readOnlyE2ePath, $e2ePath, $loadSqlPath, $apkScript)) { if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw "Required TEST module is missing: $(Split-Path $file -Leaf)" } }
  $bootstrap = [IO.File]::ReadAllText($bootstrapPath)
  $readOnlyE2e = [IO.File]::ReadAllText($readOnlyE2ePath)
  $e2e = [IO.File]::ReadAllText($e2ePath)
  foreach ($actor in @('customer','mechanic','renter','rental_owner')) { if ($bootstrap -notmatch [regex]::Escape("`"$actor`"")) { throw "TEST actor is missing: $actor" } }
  if ($bootstrap -notmatch 'xnhxneziasqthkhhntkv' -or $e2e -notmatch 'xnhxneziasqthkhhntkv') { throw 'Allowlisted TEST project is missing.' }
  if ($readOnlyE2e -notmatch 'no writes or deletes' -or $readOnlyE2e -match '(?im)\.(insert|update|upsert|delete)\s*\(') { throw 'Legacy FullE2E read-only mode has lost its no-write guarantee.' }
  if ($e2e -notmatch 'AUSTA_TEST_E2E_QUOTE_ONE' -or $e2e -notmatch 'AUSTA_TEST_RENTAL_LISTING_ID' -or $e2e -notmatch 'austa_rental_signoff') { throw 'Operational service/rental E2E stages or explicit TEST fixture gates are missing.' }
  if ($e2e -notmatch 'xnhxneziasqthkhhntkv' -or $e2e -notmatch 'austa-v40-m7-test-api.onrender.com' -or $e2e -notmatch 'Created TEST rows/media are retained') { throw 'TEST-only target guard or no-delete guarantee is missing.' }
  Write-Host 'V4.22.5 TEST runner self-test PASS (offline; no credentials or data changed).'
  exit 0
}

$credentialRoot = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'AUSTA-TEST-Credentials'
$reportRoot = Join-Path ([Environment]::GetFolderPath('Desktop')) 'A-USTA-V4225-E2E-Reports'
New-Item -ItemType Directory -Path $credentialRoot -Force | Out-Null
$env:AUSTA_TEST_CREDENTIAL_ROOT = $credentialRoot
$env:AUSTA_TEST_SUPABASE_URL = 'https://xnhxneziasqthkhhntkv.supabase.co'
$env:AUSTA_TEST_REPORT_DIR = $reportRoot

$secret = $null; $anonSecret = $null; $servicePlain = $null; $anonPlain = $null; $ptr = [IntPtr]::Zero; $anonPtr = [IntPtr]::Zero; $liveActorFile = $null
try {
  # Restrict the local credential root to the current Windows account.
  $acl = New-Object System.Security.AccessControl.DirectorySecurity
  $owner = [Security.Principal.WindowsIdentity]::GetCurrent().User
  $acl.SetAccessRuleProtection($true,$false); $acl.SetOwner($owner)
  $rule = New-Object System.Security.AccessControl.FileSystemAccessRule($owner,'FullControl','ContainerInherit,ObjectInherit','None','Allow')
  $acl.SetAccessRule($rule); Set-Acl -LiteralPath $credentialRoot -AclObject $acl

  if ($LiveE2E) {
    # These are existing TEST identities. Never create accounts and never assign or approve app roles here.
    $actorDirectory = Join-Path $credentialRoot 'austa-v4222-xnhxneziasqthkhhntkv'
    New-Item -ItemType Directory -Path $actorDirectory -Force | Out-Null
    $liveActorFile = Join-Path $actorDirectory 'actors-live-e2e.json'
    $actorRows = @()
    foreach ($actor in @('customer','mechanic','renter','rental_owner')) {
      $email = Read-Host "$actor TEST hesabının e-poçtu"
      if ([string]::IsNullOrWhiteSpace($email)) { throw "$actor TEST e-poçtu boş ola bilməz." }
      $passwordSecure = Read-Host "$actor TEST hesabının şifrəsi (gizli giriş)" -AsSecureString
      $passwordPtr = [IntPtr]::Zero; $passwordPlain = $null
      try {
        $passwordPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($passwordSecure)
        $passwordPlain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPtr)
        if ([string]::IsNullOrEmpty($passwordPlain)) { throw "$actor TEST şifrəsi boş ola bilməz." }
        $actorRows += [ordered]@{ actor=$actor; email=$email.Trim(); password=$passwordPlain }
      } finally {
        $passwordPlain = $null
        if ($passwordPtr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPtr) }
        if ($passwordSecure) { $passwordSecure.Dispose() }
      }
    }
    $manifest = [ordered]@{ version=1; project_ref='xnhxneziasqthkhhntkv'; users=$actorRows }
    [IO.File]::WriteAllText($liveActorFile,($manifest | ConvertTo-Json -Depth 5),[Text.UTF8Encoding]::new($false))
    $fileAcl = New-Object System.Security.AccessControl.FileSecurity
    $fileAcl.SetAccessRuleProtection($true,$false); $fileAcl.SetOwner($owner)
    $fileRule = New-Object System.Security.AccessControl.FileSystemAccessRule($owner,'FullControl','Allow')
    $fileAcl.AddAccessRule($fileRule); Set-Acl -LiteralPath $liveActorFile -AclObject $fileAcl
    $env:AUSTA_TEST_LIVE_ACTOR_FILE = $liveActorFile
  } else {
    $secret = Read-Host 'A-USTA TEST service-role JWT (yalnız Auth actor bootstrap üçün; gizli giriş)' -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
    $servicePlain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    $env:AUSTA_TEST_SUPABASE_SERVICE_ROLE_KEY = $servicePlain
    Push-Location $repoRoot
    try {
      & $node.Source $bootstrapPath
      if ($LASTEXITCODE -ne 0) { throw 'TEST actor bootstrap failed; secret values were not printed.' }
    } finally { Pop-Location }
    $env:AUSTA_TEST_SUPABASE_SERVICE_ROLE_KEY = $null
    $servicePlain = $null
    if ($ptr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $ptr = [IntPtr]::Zero }
    if ($secret) { $secret.Dispose(); $secret = $null }
  }

  if ($FullE2E -or $LiveE2E) {
    $anonSecret = Read-Host 'A-USTA TEST anon/publishable JWT (service-role açarı daxil etməyin)' -AsSecureString
    $anonPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($anonSecret)
    $anonPlain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($anonPtr)
    $env:AUSTA_TEST_ANON_KEY = $anonPlain
    $env:AUSTA_TEST_API_URL = 'https://austa-v40-m7-test-api.onrender.com'
    if ($LiveE2E) {
      Write-Host 'LIVE E2E TEST məlumatı və media yaradacaq, heç nə silinməyəcək. Yalnız təsdiqlənmiş TEST hesabları/fixture-ləri istifadə edin.' -ForegroundColor Yellow
      $env:AUSTA_TEST_E2E_PHOTO_DIR = Read-Host 'Lokal foto qovluğu: problem.jpg, problem-2.jpg, problem-3.jpg, before.jpg, after.jpg və 10 Rent a Car şəkli'
      $env:AUSTA_TEST_SERVICE_VEHICLE_ID = Read-Host 'Müştərinin mövcud avtomobil UUID-si (yoxdursa boş saxla; ayrıca V4.22.5 TEST avtomobili yaradılacaq)'
      if ([string]::IsNullOrWhiteSpace($env:AUSTA_TEST_SERVICE_VEHICLE_ID)) {
        $env:AUSTA_TEST_VEHICLE_MAKE = Read-Host 'TEST avtomobilinin real marka adı'
        $env:AUSTA_TEST_VEHICLE_MODEL = Read-Host 'TEST avtomobilinin real model adı'
        $env:AUSTA_TEST_VEHICLE_YEAR = Read-Host 'TEST avtomobilinin istehsal ili'
        $env:AUSTA_TEST_VEHICLE_FUEL = Read-Host 'TEST avtomobilinin yanacaq növü'
        $env:AUSTA_TEST_VEHICLE_MILEAGE = Read-Host 'TEST avtomobilinin cari yürüşü (km)'
      }
      $env:AUSTA_TEST_RENTAL_LISTING_ID = Read-Host 'Sahib TEST hesabına aid aktiv Rent a Car elan UUID-si (dəqiq bir aktiv elan varsa boş saxla)'
      $env:AUSTA_TEST_E2E_QUOTE_ONE = Read-Host 'Ustanın ilk TEST qiymət təklifi (AZN, provider quote; A-USTA hesablaması deyil)'
      $env:AUSTA_TEST_E2E_QUOTE_TWO = Read-Host 'Ustanın ikinci TEST qiymət təklifi (AZN, provider quote; A-USTA hesablaması deyil)'
    }
    Push-Location $repoRoot
    try {
      $selectedE2e = if ($LiveE2E) { $e2ePath } else { $readOnlyE2ePath }
      & $node.Source $selectedE2e
      if ($LASTEXITCODE -ne 0) { throw 'Authenticated TEST mode reported FAIL/BLOCKED. See the private report path.' }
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
    if (-not (Test-Path -LiteralPath $apkScript -PathType Leaf)) { throw 'V4.22.5 local signing script is missing.' }
    & $apkScript -ExpectedHead $head
    if ($LASTEXITCODE -ne 0) { throw 'V4.22.5 TEST APK build/signing failed; existing keystore was not replaced.' }
  }

  if (-not $FullE2E -and -not $LiveE2E -and -not $BuildApk -and -not $RunLocalLoadTest) { Write-Host 'TEST actor bootstrap/reuse completed. No role was fabricated.' }
} finally {
  $env:AUSTA_TEST_SUPABASE_SERVICE_ROLE_KEY = $null; $env:AUSTA_TEST_LIVE_ACTOR_FILE = $null; $env:AUSTA_TEST_ANON_KEY = $null
  $env:AUSTA_TEST_SUPABASE_URL = $null; $env:AUSTA_TEST_CREDENTIAL_ROOT = $null; $env:AUSTA_TEST_REPORT_DIR = $null; $env:AUSTA_TEST_API_URL = $null; $env:AUSTA_TEST_E2E_PHOTO_DIR = $null; $env:AUSTA_TEST_SERVICE_VEHICLE_ID = $null; $env:AUSTA_TEST_RENTAL_LISTING_ID = $null; $env:AUSTA_TEST_E2E_QUOTE_ONE = $null; $env:AUSTA_TEST_E2E_QUOTE_TWO = $null; $env:EXPO_PUBLIC_APP_ENV = $null
  $env:AUSTA_TEST_VEHICLE_MAKE = $null; $env:AUSTA_TEST_VEHICLE_MODEL = $null; $env:AUSTA_TEST_VEHICLE_YEAR = $null; $env:AUSTA_TEST_VEHICLE_FUEL = $null; $env:AUSTA_TEST_VEHICLE_MILEAGE = $null
  if ($liveActorFile -and (Test-Path -LiteralPath $liveActorFile)) { Remove-Item -LiteralPath $liveActorFile -Force -ErrorAction SilentlyContinue }
  $servicePlain = $null; $anonPlain = $null
  if ($ptr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
  if ($anonPtr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($anonPtr) }
  if ($secret) { $secret.Dispose() }; if ($anonSecret) { $anonSecret.Dispose() }
}
