# A-USTA V4.7.15 local Android build — Windows PowerShell 5.1 / PowerShell 7
# No production deploys or git pushes. Dedicated detached worktree; keeps D:\A untouched.
$ErrorActionPreference = 'Stop'
$ExpectedHead = $env:AUSTA_EXPECTED_HEAD
if ($ExpectedHead -notmatch '^[0-9a-f]{40}
$Repo = 'D:\A'
$Worktree = 'D:\AUSTA-Android\Build\V4715-' + $ExpectedHead.Substring(0,8)
$AndroidSdk = 'D:\AUSTA-Android\Sdk'
$GradleHome = 'D:\AUSTA-Android\Gradle'
$JavaHome = 'D:\AUSTA-Android\Java\jdk-17.0.21.1+2'
$Output = 'D:\AUSTA-Android\Output'
$KeyStore = 'D:\AUSTA-Android\Signing\@austa-az__a-usta-mobile-fo0dl5bou9jy0p3h7snjv.jks'
$KeyAlias = '976dfcb6765d04a596f9673562634afd'
$ExpectedCert = 'c747b8cbfebebd5fa1439cbfff40ddbcd3ad631a4fbaa78cde25e78b6574447d'
$ExpectedFirebaseProject = 'a-usta-test-push'
$ExpectedFirebaseSender = '302848839836'
$Package = 'az.austa.mobile'
$ExpectedExpoId = '1b6dc2f0-e7df-4a1f-bc85-05c6a144101c'

function Invoke-Native([string]$Exe, [string[]]$Arguments) {
  & $Exe @Arguments
  if ($LASTEXITCODE -ne 0) { throw "Komanda xetasi: $Exe (exit=$LASTEXITCODE)" }
}
function Set-Secret([string]$Name, [string]$Prompt) {
  $secured = Read-Host $Prompt -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secured)
  try { [Environment]::SetEnvironmentVariable($Name,[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr),'Process') }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
function Get-BuildTool([string]$Filename) {
  $items = @(Get-ChildItem (Join-Path $AndroidSdk 'build-tools') -Directory -ErrorAction Stop | Where-Object { Test-Path (Join-Path $_.FullName $Filename) })
  if (-not $items) { throw "Android build-tools tapilmadi: $Filename" }
  $latest = $items | Sort-Object { try { [version]$_.Name } catch { [version]'0.0' } } -Descending | Select-Object -First 1
  return (Join-Path $latest.FullName $Filename)
}
function Get-SigningDigest([string]$ApkPath,[string]$Signer) {
  $lines = & $Signer verify --print-certs $ApkPath 2>&1 | Out-String
  if ($LASTEXITCODE -ne 0) { throw 'APK imza yoxlamasi ugursuzdur.' }
  $match = [regex]::Match($lines, '(?im)Signer #1 certificate SHA-256 digest:\s*([a-fA-F0-9:]{64,95})')
  if (-not $match.Success) { throw 'APK imza SHA-256 oxunmadi.' }
  return $match.Groups[1].Value.Replace(':','').ToLowerInvariant()
}

$OldVars = @{}
$SecretVars = @('EXPO_PUBLIC_SUPABASE_ANON_KEY','GOOGLE_MAPS_ANDROID_API_KEY','AUSTA_STORE_PASSWORD','AUSTA_KEY_PASSWORD')
foreach ($n in $SecretVars) { $OldVars[$n] = [Environment]::GetEnvironmentVariable($n,'Process') }
try {
  Write-Host 'A-USTA TEST lokal APK build — Production ve main deyismir.' -ForegroundColor Cyan
  foreach ($p in @($Repo,$AndroidSdk,$JavaHome,$KeyStore)) {
    if (-not (Test-Path $p)) { throw "Teleb olunan yol yoxdur: $p" }
  }
  New-Item -ItemType Directory -Force -Path (Split-Path $Worktree),$Output,$GradleHome | Out-Null
  Set-Location $Repo
  Invoke-Native 'git.exe' @('fetch','origin','feat/v41-mobile-marketplace-tools')
  $remote = (& git.exe rev-parse 'origin/feat/v41-mobile-marketplace-tools').Trim()
  if ($LASTEXITCODE -ne 0 -or $remote -ne $ExpectedHead) {
    throw "Remote HEAD deyisib ($remote); CI ile uygun yeni HEAD teleb olunur."
  }
  if (Test-Path $Worktree) { throw "Ayrica build qovlugu artiq movcuddur: $Worktree. Silme, evvel audit et." }
  Invoke-Native 'git.exe' @('worktree','add','--detach',$Worktree,$ExpectedHead)
  Set-Location (Join-Path $Worktree 'mobile')

  $env:JAVA_HOME = $JavaHome
  $env:PATH = (Join-Path $JavaHome 'bin') + ';' + (Join-Path $AndroidSdk 'platform-tools') + ';' + $env:PATH
  $env:ANDROID_HOME = $AndroidSdk
  $env:ANDROID_SDK_ROOT = $AndroidSdk
  $env:GRADLE_USER_HOME = $GradleHome
  $env:EXPO_PUBLIC_APP_ENV = 'test'
  $env:EXPO_PUBLIC_SUPABASE_URL = 'https://xnhxneziasqthkhhntkv.supabase.co'
  $env:EXPO_PUBLIC_SERVICE_API_URL = 'https://austa-v40-m7-test-api.onrender.com'
  $env:EAS_BUILD_PLATFORM = 'android'
  $env:NODE_ENV = 'production'

  $configPath = Join-Path (Get-Location).Path 'firebase\test\google-services.json'
  if (-not (Test-Path $configPath)) { throw 'TEST google-services.json tapilmadi.' }
  $f = Get-Content $configPath -Raw | ConvertFrom-Json
  if ($f.project_info.project_id -ne $ExpectedFirebaseProject -or
      [string]$f.project_info.project_number -ne $ExpectedFirebaseSender -or
      -not @($f.client | Where-Object { $_.client_info.android_client_info.package_name -eq $Package }).Count) {
    throw 'Firebase project / Sender ID / Android package xetasi.'
  }
  if (@($f.PSObject.Properties.Name) -contains 'private_key') { throw 'Firebase private key client config-da olmamalidir.' }

  $appJson = Get-Content (Join-Path (Get-Location).Path 'app.json') -Raw | ConvertFrom-Json
  $notificationPlugin = @($appJson.expo.plugins | Where-Object { $_ -is [array] -and $_[0] -eq 'expo-notifications' }) | Select-Object -First 1
  if (-not $notificationPlugin -or -not @($notificationPlugin[1].sounds | Where-Object { $_ -eq './assets/austa_order.wav' }).Count) {
    throw 'Expo Notifications TEST səs konfiqurasiyası austa_order.wav ilə uyğun deyil.'
  }
  if (-not (Test-Path (Join-Path (Get-Location).Path 'assets\austa_order.wav'))) {
    throw 'A-USTA sifariş səsi asset-i tapılmadı.'
  }

  if (-not $env:EXPO_PUBLIC_SUPABASE_ANON_KEY) { Set-Secret 'EXPO_PUBLIC_SUPABASE_ANON_KEY' 'Yalniz TEST Supabase PUBLIC anon JWT daxil edin' }
  if (-not $env:GOOGLE_MAPS_ANDROID_API_KEY) { Set-Secret 'GOOGLE_MAPS_ANDROID_API_KEY' 'TEST Google Maps Android API key daxil edin' }

  # Abort before any release compilation if local config is invalid.
  Invoke-Native 'node.exe' @('.\scripts\require-android-maps-key.cjs')
  Write-Host 'Node dependencies yuklenir...' -ForegroundColor Cyan
  Invoke-Native 'npm.cmd' @('ci','--include=dev','--no-audit','--no-fund')
  $configJson = & npx.cmd --no-install expo config --json | Out-String
  if ($LASTEXITCODE -ne 0) { throw 'Expo config ugursuzdur.' }
  $cfg = $configJson | ConvertFrom-Json
  if ($cfg.android.package -ne $Package -or
      $cfg.android.googleServicesFile -ne './firebase/test/google-services.json' -or
      $cfg.extra.eas.projectId -ne $ExpectedExpoId) {
    throw 'Expo Firebase / package / projectId xetasi.'
  }
  Invoke-Native 'npx.cmd' @('--no-install','expo','prebuild','--platform','android','--no-install')
  if (-not (Test-Path (Join-Path (Get-Location).Path 'android\app\src\main\res\raw\austa_order.wav'))) { throw 'Expo prebuild android/app/src/main/res/raw/austa_order.wav yaratmadı.' }
  Invoke-Native 'node.exe' @('.\scripts\check-android-maps-build.cjs')
  Set-Location (Join-Path (Get-Location).Path 'android')
  Invoke-Native '.\gradlew.bat' @(':app:assembleRelease','--no-daemon','--max-workers=2','--console=plain')
  $rawApk = Join-Path (Get-Location).Path 'app\build\outputs\apk\release\app-release.apk'
  if (-not (Test-Path $rawApk)) { throw "Release APK yoxdur: $rawApk" }
  $aligner = Get-BuildTool 'zipalign.exe'
  $signer = Get-BuildTool 'apksigner.bat'
  $aligned = Join-Path (Get-Location).Path 'app\build\outputs\apk\release\austa-aligned-unsigned.apk'
  $signed = Join-Path $Output "A-USTA-TEST-V4715-$($ExpectedHead.Substring(0,8)).apk"
  if (Test-Path $signed) { throw "Output fayli artiq var: $signed" }

  $alreadySigned = $false
  try {
    $existing = Get-SigningDigest $rawApk $signer
    if ($existing -ne $ExpectedCert) { throw "APK basqa sertifikatla imzalanib ($existing). Bu APK istifade olunmayacaq." }
    $alreadySigned = $true
  } catch {
    # Distinguish unsigned APK from a signed APK carrying the wrong certificate.
    $verify = & $signer verify --print-certs $rawApk 2>&1 | Out-String
    if ($LASTEXITCODE -eq 0) { throw "APK imzalidir amma teleb olunan SHA-256 ile uygun deyil. $verify" }
  }
  if ($alreadySigned) {
    Copy-Item -LiteralPath $rawApk -Destination $signed -ErrorAction Stop
  } else {
    Invoke-Native $aligner @('-P','16','-f','-v','4',$rawApk,$aligned)
    Set-Secret 'AUSTA_STORE_PASSWORD' 'Movcud JKS STORE parolunu daxil edin'
    Set-Secret 'AUSTA_KEY_PASSWORD' 'Movcud JKS KEY parolunu daxil edin'
    Invoke-Native $signer @('sign','--ks',$KeyStore,'--ks-key-alias',$KeyAlias,
      '--ks-pass','env:AUSTA_STORE_PASSWORD','--key-pass','env:AUSTA_KEY_PASSWORD',
      '--out',$signed,$aligned)
  }
  $cert = Get-SigningDigest $signed $signer
  if ($cert -ne $ExpectedCert) {
    Remove-Item -LiteralPath $signed -Force -ErrorAction SilentlyContinue
    throw "APK sertifikati sehvdir: $cert"
  }
  $libEntries = & (Join-Path $JavaHome 'bin\jar.exe') tf $signed | Select-String '^lib/armeabi-v7a/'
  if ($LASTEXITCODE -ne 0 -or -not $libEntries) {
    throw 'Galaxy A10 ucun armeabi-v7a native kitabxanalari APK daxilinde tapilmadi.'
  }
  $apkSha = (Get-FileHash -Algorithm SHA256 -LiteralPath $signed).Hash.ToLowerInvariant()
  $size = (Get-Item -LiteralPath $signed).Length
  Write-Host '==== APK UĞURLA HAZIRLANDI ====' -ForegroundColor Green
  Write-Host "APK: $signed"
  Write-Host "APK bytes: $size"
  Write-Host "APK SHA-256: $apkSha"
  Write-Host "Signer SHA-256: $cert"
  Write-Host 'Galaxy A10-a qurasdirmadan once push ve native ABI yoxlamasi ayrica aparilmalidir.'
} finally {
  foreach ($n in $SecretVars) {
    [Environment]::SetEnvironmentVariable($n,$OldVars[$n],'Process')
  }
}
) { throw 'AUSTA_EXPECTED_HEAD env dəyişəninə yeni CI təsdiqli 40 simvolluq HEAD verin.' }
$Repo = 'D:\A'
$Worktree = 'D:\AUSTA-Android\Build\V4715-' + $ExpectedHead.Substring(0,8)
$AndroidSdk = 'D:\AUSTA-Android\Sdk'
$GradleHome = 'D:\AUSTA-Android\Gradle'
$JavaHome = 'D:\AUSTA-Android\Java\jdk-17.0.21.1+2'
$Output = 'D:\AUSTA-Android\Output'
$KeyStore = 'D:\AUSTA-Android\Signing\@austa-az__a-usta-mobile-fo0dl5bou9jy0p3h7snjv.jks'
$KeyAlias = '976dfcb6765d04a596f9673562634afd'
$ExpectedCert = 'c747b8cbfebebd5fa1439cbfff40ddbcd3ad631a4fbaa78cde25e78b6574447d'
$ExpectedFirebaseProject = 'a-usta-test-push'
$ExpectedFirebaseSender = '302848839836'
$Package = 'az.austa.mobile'
$ExpectedExpoId = '1b6dc2f0-e7df-4a1f-bc85-05c6a144101c'

function Invoke-Native([string]$Exe, [string[]]$Arguments) {
  & $Exe @Arguments
  if ($LASTEXITCODE -ne 0) { throw "Komanda xetasi: $Exe (exit=$LASTEXITCODE)" }
}
function Set-Secret([string]$Name, [string]$Prompt) {
  $secured = Read-Host $Prompt -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secured)
  try { [Environment]::SetEnvironmentVariable($Name,[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr),'Process') }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
function Get-BuildTool([string]$Filename) {
  $items = @(Get-ChildItem (Join-Path $AndroidSdk 'build-tools') -Directory -ErrorAction Stop | Where-Object { Test-Path (Join-Path $_.FullName $Filename) })
  if (-not $items) { throw "Android build-tools tapilmadi: $Filename" }
  $latest = $items | Sort-Object { try { [version]$_.Name } catch { [version]'0.0' } } -Descending | Select-Object -First 1
  return (Join-Path $latest.FullName $Filename)
}
function Get-SigningDigest([string]$ApkPath,[string]$Signer) {
  $lines = & $Signer verify --print-certs $ApkPath 2>&1 | Out-String
  if ($LASTEXITCODE -ne 0) { throw 'APK imza yoxlamasi ugursuzdur.' }
  $match = [regex]::Match($lines, '(?im)Signer #1 certificate SHA-256 digest:\s*([a-fA-F0-9:]{64,95})')
  if (-not $match.Success) { throw 'APK imza SHA-256 oxunmadi.' }
  return $match.Groups[1].Value.Replace(':','').ToLowerInvariant()
}

$OldVars = @{}
$SecretVars = @('EXPO_PUBLIC_SUPABASE_ANON_KEY','GOOGLE_MAPS_ANDROID_API_KEY','AUSTA_STORE_PASSWORD','AUSTA_KEY_PASSWORD')
foreach ($n in $SecretVars) { $OldVars[$n] = [Environment]::GetEnvironmentVariable($n,'Process') }
try {
  Write-Host 'A-USTA TEST lokal APK build — Production ve main deyismir.' -ForegroundColor Cyan
  foreach ($p in @($Repo,$AndroidSdk,$JavaHome,$KeyStore)) {
    if (-not (Test-Path $p)) { throw "Teleb olunan yol yoxdur: $p" }
  }
  New-Item -ItemType Directory -Force -Path (Split-Path $Worktree),$Output,$GradleHome | Out-Null
  Set-Location $Repo
  Invoke-Native 'git.exe' @('fetch','origin','feat/v41-mobile-marketplace-tools')
  $remote = (& git.exe rev-parse 'origin/feat/v41-mobile-marketplace-tools').Trim()
  if ($LASTEXITCODE -ne 0 -or $remote -ne $ExpectedHead) {
    throw "Remote HEAD deyisib ($remote); CI ile uygun yeni HEAD teleb olunur."
  }
  if (Test-Path $Worktree) { throw "Ayrica build qovlugu artiq movcuddur: $Worktree. Silme, evvel audit et." }
  Invoke-Native 'git.exe' @('worktree','add','--detach',$Worktree,$ExpectedHead)
  Set-Location (Join-Path $Worktree 'mobile')

  $env:JAVA_HOME = $JavaHome
  $env:PATH = (Join-Path $JavaHome 'bin') + ';' + (Join-Path $AndroidSdk 'platform-tools') + ';' + $env:PATH
  $env:ANDROID_HOME = $AndroidSdk
  $env:ANDROID_SDK_ROOT = $AndroidSdk
  $env:GRADLE_USER_HOME = $GradleHome
  $env:EXPO_PUBLIC_APP_ENV = 'test'
  $env:EXPO_PUBLIC_SUPABASE_URL = 'https://xnhxneziasqthkhhntkv.supabase.co'
  $env:EXPO_PUBLIC_SERVICE_API_URL = 'https://austa-v40-m7-test-api.onrender.com'
  $env:EAS_BUILD_PLATFORM = 'android'
  $env:NODE_ENV = 'production'

  $configPath = Join-Path (Get-Location).Path 'firebase\test\google-services.json'
  if (-not (Test-Path $configPath)) { throw 'TEST google-services.json tapilmadi.' }
  $f = Get-Content $configPath -Raw | ConvertFrom-Json
  if ($f.project_info.project_id -ne $ExpectedFirebaseProject -or
      [string]$f.project_info.project_number -ne $ExpectedFirebaseSender -or
      -not @($f.client | Where-Object { $_.client_info.android_client_info.package_name -eq $Package }).Count) {
    throw 'Firebase project / Sender ID / Android package xetasi.'
  }
  if (@($f.PSObject.Properties.Name) -contains 'private_key') { throw 'Firebase private key client config-da olmamalidir.' }

  if (-not $env:EXPO_PUBLIC_SUPABASE_ANON_KEY) { Set-Secret 'EXPO_PUBLIC_SUPABASE_ANON_KEY' 'Yalniz TEST Supabase PUBLIC anon JWT daxil edin' }
  if (-not $env:GOOGLE_MAPS_ANDROID_API_KEY) { Set-Secret 'GOOGLE_MAPS_ANDROID_API_KEY' 'TEST Google Maps Android API key daxil edin' }

  # Abort before any release compilation if local config is invalid.
  Invoke-Native 'node.exe' @('.\scripts\require-android-maps-key.cjs')
  Write-Host 'Node dependencies yuklenir...' -ForegroundColor Cyan
  Invoke-Native 'npm.cmd' @('ci','--include=dev','--no-audit','--no-fund')
  $configJson = & npx.cmd --no-install expo config --json | Out-String
  if ($LASTEXITCODE -ne 0) { throw 'Expo config ugursuzdur.' }
  $cfg = $configJson | ConvertFrom-Json
  if ($cfg.android.package -ne $Package -or
      $cfg.android.googleServicesFile -ne './firebase/test/google-services.json' -or
      $cfg.extra.eas.projectId -ne $ExpectedExpoId) {
    throw 'Expo Firebase / package / projectId xetasi.'
  }
  Invoke-Native 'npx.cmd' @('--no-install','expo','prebuild','--platform','android','--no-install')
  Invoke-Native 'node.exe' @('.\scripts\check-android-maps-build.cjs')
  Set-Location (Join-Path (Get-Location).Path 'android')
  Invoke-Native '.\gradlew.bat' @(':app:assembleRelease','--no-daemon','--max-workers=2','--console=plain')
  $rawApk = Join-Path (Get-Location).Path 'app\build\outputs\apk\release\app-release.apk'
  if (-not (Test-Path $rawApk)) { throw "Release APK yoxdur: $rawApk" }
  $aligner = Get-BuildTool 'zipalign.exe'
  $signer = Get-BuildTool 'apksigner.bat'
  $aligned = Join-Path (Get-Location).Path 'app\build\outputs\apk\release\austa-aligned-unsigned.apk'
  $signed = Join-Path $Output "A-USTA-TEST-V4715-$($ExpectedHead.Substring(0,8)).apk"
  if (Test-Path $signed) { throw "Output fayli artiq var: $signed" }

  $alreadySigned = $false
  try {
    $existing = Get-SigningDigest $rawApk $signer
    if ($existing -ne $ExpectedCert) { throw "APK basqa sertifikatla imzalanib ($existing). Bu APK istifade olunmayacaq." }
    $alreadySigned = $true
  } catch {
    # Distinguish unsigned APK from a signed APK carrying the wrong certificate.
    $verify = & $signer verify --print-certs $rawApk 2>&1 | Out-String
    if ($LASTEXITCODE -eq 0) { throw "APK imzalidir amma teleb olunan SHA-256 ile uygun deyil. $verify" }
  }
  if ($alreadySigned) {
    Copy-Item -LiteralPath $rawApk -Destination $signed -ErrorAction Stop
  } else {
    Invoke-Native $aligner @('-P','16','-f','-v','4',$rawApk,$aligned)
    Set-Secret 'AUSTA_STORE_PASSWORD' 'Movcud JKS STORE parolunu daxil edin'
    Set-Secret 'AUSTA_KEY_PASSWORD' 'Movcud JKS KEY parolunu daxil edin'
    Invoke-Native $signer @('sign','--ks',$KeyStore,'--ks-key-alias',$KeyAlias,
      '--ks-pass','env:AUSTA_STORE_PASSWORD','--key-pass','env:AUSTA_KEY_PASSWORD',
      '--out',$signed,$aligned)
  }
  $cert = Get-SigningDigest $signed $signer
  if ($cert -ne $ExpectedCert) {
    Remove-Item -LiteralPath $signed -Force -ErrorAction SilentlyContinue
    throw "APK sertifikati sehvdir: $cert"
  }
  $libEntries = & (Join-Path $JavaHome 'bin\jar.exe') tf $signed | Select-String '^lib/armeabi-v7a/'
  if ($LASTEXITCODE -ne 0 -or -not $libEntries) {
    throw 'Galaxy A10 ucun armeabi-v7a native kitabxanalari APK daxilinde tapilmadi.'
  }
  $apkSha = (Get-FileHash -Algorithm SHA256 -LiteralPath $signed).Hash.ToLowerInvariant()
  $size = (Get-Item -LiteralPath $signed).Length
  Write-Host '==== APK UĞURLA HAZIRLANDI ====' -ForegroundColor Green
  Write-Host "APK: $signed"
  Write-Host "APK bytes: $size"
  Write-Host "APK SHA-256: $apkSha"
  Write-Host "Signer SHA-256: $cert"
  Write-Host 'Galaxy A10-a qurasdirmadan once push ve native ABI yoxlamasi ayrica aparilmalidir.'
} finally {
  foreach ($n in $SecretVars) {
    [Environment]::SetEnvironmentVariable($n,$OldVars[$n],'Process')
  }
}
