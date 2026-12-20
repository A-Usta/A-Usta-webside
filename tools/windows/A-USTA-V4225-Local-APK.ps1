# V4.22.5 TEST Android release build, signed with the owner's existing local JKS.
[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$ExpectedHead)
$ErrorActionPreference='Stop'
if($PSVersionTable.PSVersion.Major -lt 5){throw 'Windows PowerShell 5.1 or PowerShell 7 is required.'}
if($ExpectedHead -notmatch '^[0-9a-f]{40}$'){throw 'A verified 40-character PR HEAD is required.'}
$Repo='D:\A';$Branch='fix/v421-account-freeze'
$Worktree="D:\AUSTA-Android\Build\V4225-$($ExpectedHead.Substring(0,8))"
$Sdk='D:\AUSTA-Android\Sdk';$GradleHome='D:\AUSTA-Android\Gradle';$JavaHome='D:\AUSTA-Android\Java\jdk-17.0.21.1+2'
$Output='D:\AUSTA-Android\Output';$KeyStore='D:\AUSTA-Android\Signing\@austa-az__a-usta-mobile-fo0dl5bou9jy0p3h7snjv.jks'
$Alias='976dfcb6765d04a596f9673562634afd';$ExpectedCert='c747b8cbfebebd5fa1439cbfff40ddbcd3ad631a4fbaa78cde25e78b6574447d'
$Package='az.austa.mobile';$ExpoId='1b6dc2f0-e7df-4a1f-bc85-05c6a144101c'
function Invoke-Native([string]$Exe,[string[]]$Args){& $Exe @Args;if($LASTEXITCODE -ne 0){throw "Build komanda uğursuz oldu (exit=$LASTEXITCODE): $Exe"}}
function Set-Secret([string]$Name,[string]$Prompt){$s=Read-Host $Prompt -AsSecureString;$p=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($s);try{[Environment]::SetEnvironmentVariable($Name,[Runtime.InteropServices.Marshal]::PtrToStringBSTR($p),'Process')}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p);$s.Dispose()}}
function Get-BuildTool([string]$Name){$found=@(Get-ChildItem (Join-Path $Sdk 'build-tools') -Directory | Where-Object{Test-Path (Join-Path $_.FullName $Name)}|Sort-Object{try{[version]$_.Name}catch{[version]'0.0'}} -Descending|Select-Object -First 1);if(-not $found){throw "Android build tool tapılmadı: $Name"};Join-Path $found[0].FullName $Name}
function Get-Cert([string]$Apk,[string]$Signer){$out=& $Signer verify --print-certs $Apk 2>&1|Out-String;if($LASTEXITCODE -ne 0){throw 'APK imza yoxlaması uğursuzdur.'};$m=[regex]::Match($out,'(?im)Signer #1 certificate SHA-256 digest:\s*([a-fA-F0-9:]{64,95})');if(-not $m.Success){throw 'APK sertifikat SHA-256 oxunmadı.'};$m.Groups[1].Value.Replace(':','').ToLowerInvariant()}
$secretNames=@('EXPO_PUBLIC_SUPABASE_ANON_KEY','GOOGLE_MAPS_ANDROID_API_KEY','AUSTA_STORE_PASSWORD','AUSTA_KEY_PASSWORD');$old=@{};foreach($n in $secretNames){$old[$n]=[Environment]::GetEnvironmentVariable($n,'Process')}
try{
  foreach($p in @($Repo,$Sdk,$JavaHome,$KeyStore)){if(-not(Test-Path $p)){throw "Təsdiqlənmiş lokal imzalama mühiti çatışmır: $p"}}
  New-Item -ItemType Directory -Force -Path (Split-Path $Worktree),$Output,$GradleHome|Out-Null
  $env:GIT_TERMINAL_PROMPT='0';Invoke-Native 'git.exe' @('-C',$Repo,'fetch','origin',$Branch)
  $remote=(& git.exe -C $Repo rev-parse "origin/$Branch").Trim();if($LASTEXITCODE -ne 0 -or $remote -ne $ExpectedHead){throw 'GitHub PR branch HEAD dəyişib və ya expected HEAD uyğun deyil.'}
  if(Test-Path $Worktree){throw "Ayrıca build worktree artıq mövcuddur; saxlanılır, silinməyəcək: $Worktree"}
  Invoke-Native 'git.exe' @('-C',$Repo,'worktree','add','--detach',$Worktree,$ExpectedHead)
  $runs=Invoke-RestMethod -Uri "https://api.github.com/repos/A-Usta/A-Usta-webside/actions/runs?head_sha=$ExpectedHead&per_page=100" -Headers @{ 'User-Agent'='A-USTA-V4225-APK';'Accept'='application/vnd.github+json' } -UseBasicParsing
  $ci=@($runs.workflow_runs|Where-Object{$_.name -eq 'A-USTA Full Regression CI' -and $_.head_sha -eq $ExpectedHead -and $_.event -eq 'pull_request'}|Sort-Object id -Descending|Select-Object -First 1)
  if($ci.Count -ne 1 -or $ci[0].status -ne 'completed' -or $ci[0].conclusion -ne 'success'){throw 'Dəqiq HEAD üçün Full Regression PASS yoxdur; build dayandırıldı.'}
  $Mobile=Join-Path $Worktree 'mobile';$env:JAVA_HOME=$JavaHome;$env:PATH=(Join-Path $JavaHome 'bin')+';'+(Join-Path $Sdk 'platform-tools')+';'+$env:PATH
  $env:ANDROID_HOME=$Sdk;$env:ANDROID_SDK_ROOT=$Sdk;$env:GRADLE_USER_HOME=$GradleHome;$env:EXPO_PUBLIC_APP_ENV='test'
  $env:EXPO_PUBLIC_SUPABASE_URL='https://xnhxneziasqthkhhntkv.supabase.co';$env:EXPO_PUBLIC_SERVICE_API_URL='https://austa-v40-m7-test-api.onrender.com';$env:EAS_BUILD_PLATFORM='android';$env:NODE_ENV='production'
  $firebase=Join-Path $Mobile 'firebase\test\google-services.json';if(-not(Test-Path $firebase)){throw 'Firebase TEST config tapılmadı.'};$f=Get-Content $firebase -Raw|ConvertFrom-Json
  if($f.project_info.project_id -ne 'a-usta-test-push' -or [string]$f.project_info.project_number -ne '302848839836' -or -not @($f.client|Where-Object{$_.client_info.android_client_info.package_name -eq $Package}).Count){throw 'Firebase TEST layihəsi/package uyğun gəlmir.'}
  $app=Get-Content (Join-Path $Mobile 'app.json') -Raw|ConvertFrom-Json;if($app.expo.android.package -ne $Package -or $app.expo.extra.eas.projectId -ne $ExpoId){throw 'Android application identity dəyişib; build bloklandı.'}
  if(-not $env:EXPO_PUBLIC_SUPABASE_ANON_KEY){Set-Secret 'EXPO_PUBLIC_SUPABASE_ANON_KEY' 'Yalnız TEST Supabase anon JWT daxil edin'}
  if(-not $env:GOOGLE_MAPS_ANDROID_API_KEY){Set-Secret 'GOOGLE_MAPS_ANDROID_API_KEY' 'TEST Google Maps Android API key daxil edin'}
  Push-Location $Mobile;try{
    Invoke-Native 'node.exe' @('.\scripts\require-android-maps-key.cjs');Invoke-Native 'npm.cmd' @('ci','--include=dev','--no-audit','--no-fund')
    $cfgText=& npx.cmd --no-install expo config --json|Out-String;if($LASTEXITCODE -ne 0){throw 'Expo config doğrulanmadı.'};$cfg=$cfgText|ConvertFrom-Json
    if($cfg.android.package -ne $Package -or $cfg.android.googleServicesFile -ne './firebase/test/google-services.json' -or $cfg.extra.eas.projectId -ne $ExpoId){throw 'TEST Expo config uyğunsuzdur.'}
    Invoke-Native 'npx.cmd' @('--no-install','expo','prebuild','--platform','android','--no-install');Invoke-Native 'node.exe' @('.\scripts\check-android-maps-build.cjs')
    Push-Location (Join-Path $Mobile 'android');try{Invoke-Native '.\gradlew.bat' @(':app:assembleRelease','--no-daemon','--max-workers=2','--console=plain')}finally{Pop-Location}
  }finally{Pop-Location}
  $raw=Join-Path $Mobile 'android\app\build\outputs\apk\release\app-release.apk';if(-not(Test-Path $raw)){throw 'Release APK çıxışı yoxdur.'}
  $signer=Get-BuildTool 'apksigner.bat';$aligner=Get-BuildTool 'zipalign.exe';$target=Join-Path $Output "A-USTA-TEST-V4225-$($ExpectedHead.Substring(0,8)).apk";if(Test-Path $target){throw "APK çıxışı artıq mövcuddur: $target"}
  $aligned=Join-Path $Mobile 'android\app\build\outputs\apk\release\austa-v4225-aligned-unsigned.apk';$existing=$null;try{$existing=Get-Cert $raw $signer}catch{}
  if($existing){if($existing -ne $ExpectedCert){throw 'APK mövcud olmayan/yanlış sertifikatla imzalanıb.'};Copy-Item $raw $target}
  else{Invoke-Native $aligner @('-P','16','-f','-v','4',$raw,$aligned);Set-Secret 'AUSTA_STORE_PASSWORD' 'Mövcud JKS STORE parolunu daxil edin';Set-Secret 'AUSTA_KEY_PASSWORD' 'Mövcud JKS KEY parolunu daxil edin';Invoke-Native $signer @('sign','--ks',$KeyStore,'--ks-key-alias',$Alias,'--ks-pass','env:AUSTA_STORE_PASSWORD','--key-pass','env:AUSTA_KEY_PASSWORD','--out',$target,$aligned)}
  $cert=Get-Cert $target $signer;if($cert -ne $ExpectedCert){throw 'İmzalanmış APK sertifikatı mövcud A-USTA sertifikatı ilə uyğun deyil.'}
  $jar=Join-Path $JavaHome 'bin\jar.exe';$abi=& $jar tf $target|Select-String '^lib/armeabi-v7a/';if($LASTEXITCODE -ne 0 -or -not $abi){throw 'Galaxy A10 üçün armeabi-v7a kitabxanaları tapılmadı.'}
  Write-Host "TEST APK hazırdır: $target";Write-Host "Sertifikat SHA-256: $cert";Write-Host "APK SHA-256: $((Get-FileHash $target -Algorithm SHA256).Hash.ToLowerInvariant())"
}finally{foreach($n in $secretNames){[Environment]::SetEnvironmentVariable($n,$old[$n],'Process')}}
