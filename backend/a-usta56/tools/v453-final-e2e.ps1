# V4.5.3 disposable TEST-only authenticated E2E.
# Run from an ordinary Windows PowerShell 5.1+ session; secrets are read as SecureString and never printed.
param([switch]$SelfTest)
$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSVersion.Major -lt 5) { throw 'Windows PowerShell 5.1 or newer is required.' }
Add-Type -AssemblyName System.Net.Http
$script:Utf8NoBom = [System.Text.UTF8Encoding]::new($false)
try { [Console]::OutputEncoding = $script:Utf8NoBom; [Console]::InputEncoding = $script:Utf8NoBom } catch { }
$OutputEncoding = $script:Utf8NoBom

$script:SupabaseUrl = 'https://xnhxneziasqthkhhntkv.supabase.co'
$script:RenderUrl = 'https://austa-v40-m7-test-api.onrender.com'
$script:ProjectRef = 'xnhxneziasqthkhhntkv'
$script:Http = [System.Net.Http.HttpClient]::new()
$script:Http.Timeout = [TimeSpan]::FromSeconds(35)
$script:CreatedUsers = [System.Collections.Generic.List[object]]::new()
$script:CreatedListings = [System.Collections.Generic.List[object]]::new()
$script:CreatedOrders = [System.Collections.Generic.List[object]]::new()
$script:CreatedCompanies = [System.Collections.Generic.List[object]]::new()
$script:StorageObjects = [System.Collections.Generic.List[object]]::new()
$script:Failures = [System.Collections.Generic.List[string]]::new()
$script:CleanupFailures = [System.Collections.Generic.List[string]]::new()
$script:PrimaryFailure = $null
$script:Passed = 0
$script:RunId = [guid]::NewGuid().ToString()
$script:AnonKey = $null
$script:ServiceKey = $null

function Convert-SecureToPlain([Security.SecureString]$Value) {
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
function Get-JwtClaims([string]$Token) {
  $parts = $Token.Split('.')
  if ($parts.Count -ne 3) { throw 'TEST service key is not a JWT.' }
  $payload = $parts[1].Replace('-', '+').Replace('_', '/')
  switch ($payload.Length % 4) { 2 { $payload += '==' } 3 { $payload += '=' } }
  [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)) | ConvertFrom-Json
}
function Invoke-TestApi {
  param([string]$Method,[string]$Url,[string]$ApiKey,[string]$Bearer,[object]$Body,[hashtable]$ExtraHeaders)
  $request = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::new($Method),$Url)
  [void]$request.Headers.TryAddWithoutValidation('apikey',$ApiKey)
  if ($Bearer) { [void]$request.Headers.TryAddWithoutValidation('Authorization',('Bearer ' + $Bearer)) }
  if ($ExtraHeaders) { foreach ($key in $ExtraHeaders.Keys) { [void]$request.Headers.TryAddWithoutValidation([string]$key,[string]$ExtraHeaders[$key]) } }
  if ($null -ne $Body) {
    $json = ConvertTo-Json -InputObject $Body -Depth 30 -Compress
    $request.Content = [System.Net.Http.StringContent]::new($json,[Text.Encoding]::UTF8,'application/json')
  }
  $response = $script:Http.SendAsync($request).GetAwaiter().GetResult()
  $text = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
  $result = [pscustomobject]@{ Status=[int]$response.StatusCode; Text=$text; Request=$request; Response=$response }
  return $result
}
function Invoke-RawApi {
  param([string]$Method,[string]$Url,[string]$ApiKey,[string]$Bearer,[byte[]]$Bytes,[string]$ContentType)
  $request = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::new($Method),$Url)
  [void]$request.Headers.TryAddWithoutValidation('apikey',$ApiKey)
  if ($Bearer) { [void]$request.Headers.TryAddWithoutValidation('Authorization',('Bearer '+$Bearer)) }
  $request.Content=[System.Net.Http.ByteArrayContent]::new($Bytes)
  $request.Content.Headers.ContentType=[System.Net.Http.Headers.MediaTypeHeaderValue]::Parse($ContentType)
  $response=$script:Http.SendAsync($request).GetAwaiter().GetResult()
  [pscustomobject]@{Status=[int]$response.StatusCode;Text=$response.Content.ReadAsStringAsync().GetAwaiter().GetResult()}
}
function Parse-Json([string]$Text) {
  if ([string]::IsNullOrWhiteSpace($Text)) { return $null }
  try { return ConvertFrom-Json -InputObject $Text } catch { return $Text }
}
function Get-SafeHttpError([string]$Text) {
  $parsed = Parse-Json $Text
  if ($null -eq $parsed -or $parsed -is [string]) { return 'body=' + (Get-SafeErrorMessage ([string]$Text)) }
  $parts = [System.Collections.Generic.List[string]]::new()
  foreach ($name in @('code','message','details','hint')) {
    $property = $parsed.PSObject.Properties[$name]
    if ($null -ne $property -and -not [string]::IsNullOrWhiteSpace([string]$property.Value)) {
      $value = [string]$property.Value
      $value = [regex]::Replace($value,'(?i)Bearer\s+\S+','Bearer [REDACTED]')
      $value = [regex]::Replace($value,'(?i)(eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)','[JWT REDACTED]')
      $value = [regex]::Replace($value,'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}','[EMAIL REDACTED]')
      $value = [regex]::Replace($value,'(?i)(password|token|secret|apikey|authorization)\s*[:=]\s*[^,;\s]+','$1=[REDACTED]')
      $value = [regex]::Replace($value,'[\r\n\t]+',' ')
      if ($value.Length -gt 320) { $value=$value.Substring(0,320)+'…' }
      $parts.Add($name+'='+$value)
    }
  }
  if ($parts.Count -eq 0) { return 'PostgREST error body boşdur və ya tanınmadı.' }
  return $parts -join '; '
}
function Assert-Http([string]$Label,$Result,[int[]]$Expected) {
  if ($Expected -notcontains $Result.Status) {
    $diagnostic = Get-SafeHttpError $Result.Text
    throw ($Label + ' gözlənilməyən HTTP status qaytardı: ' + $Result.Status + '; DB/PostgREST: ' + $diagnostic)
  }
  $script:Passed++
  Write-Host ('PASS  ' + $Label + ' [' + $Result.Status + ']')
}
function Assert-DeniedMutation([string]$Label,$Result,[int[]]$DeniedStatuses=@(200,400,401,403)) {
  if ($DeniedStatuses -notcontains $Result.Status) {
    throw ($Label + ' rədd edilmədi; HTTP ' + $Result.Status + '; DB/PostgREST: ' + (Get-SafeHttpError $Result.Text))
  }
  if ($Result.Status -eq 200 -and -not [string]::IsNullOrWhiteSpace($Result.Text)) {
    $rows=Parse-Json $Result.Text
    if (@($rows).Count -gt 0) { throw ($Label + ' rədd edilmədi; server dəyişdirilmiş sətri qaytardı.') }
  }
  $script:Passed++
  Write-Host ('PASS  ' + $Label + ' — dəyişiklik rədd edildi [' + $Result.Status + ']')
}
function Rest([string]$Path,[string]$Token,[string]$Method='GET',[object]$Body=$null,[string]$Key=$script:AnonKey,[hashtable]$Extra=$null) {
  Invoke-TestApi -Method $Method -Url ($script:SupabaseUrl + '/rest/v1/' + $Path) -ApiKey $Key -Bearer $(if($Token){$Token}else{$Key}) -Body $Body -ExtraHeaders $Extra
}
function Rpc([string]$Name,[string]$Token,[object]$Body,[string]$Key=$script:AnonKey,[hashtable]$Extra=$null) {
  Rest -Path ('rpc/' + $Name) -Token $Token -Method 'POST' -Body $Body -Key $Key -Extra $Extra
}
function Admin([string]$Path,[string]$Method,[object]$Body=$null) {
  Invoke-TestApi -Method $Method -Url ($script:SupabaseUrl + '/auth/v1/' + $Path) -ApiKey $script:AnonKey -Bearer $script:ServiceKey -Body $Body -ExtraHeaders $null
}
function Login([string]$Email,[string]$Password) {
  $result = Invoke-TestApi -Method 'POST' -Url ($script:SupabaseUrl + '/auth/v1/token?grant_type=password') -ApiKey $script:AnonKey -Bearer $script:AnonKey -Body @{email=$Email;password=$Password} -ExtraHeaders $null
  Assert-Http 'TEST istifadəçisi ilə şifrə girişi' $result @(200)
  Parse-Json $result.Text
}
function New-TestUser([string]$Actor) {
  $email = 'v453.' + $script:RunId + '.' + $Actor + '@example.invalid'
  $randomBytes=New-Object byte[] 36
  $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
  try {$rng.GetBytes($randomBytes);$password=[Convert]::ToBase64String($randomBytes).TrimEnd('=').Replace('+','x').Replace('/','y')} finally {$rng.Dispose();[Array]::Clear($randomBytes,0,$randomBytes.Length)}
  $body = @{email=$email;password=$password;email_confirm=$true;user_metadata=@{austa_v453_run=$script:RunId;actor=$Actor}}
  $response = Admin 'admin/users' 'POST' $body
  Assert-Http ('Yalnız TEST üçün müvəqqəti Auth hesabı: ' + $Actor) $response @(200,201)
  $user = Parse-Json $response.Text
  if (-not $user.id) { throw 'TEST Auth hesabı ID-si qaytarılmadı.' }
  $script:CreatedUsers.Add([pscustomobject]@{Id=$user.id;Email=$email;Password=$password;Actor=$Actor;Token=$null})
  $script:CreatedUsers[$script:CreatedUsers.Count-1]
}
function Assert-ViewFields([string]$Label,$Rows,[string[]]$Allowed) {
  foreach ($row in @($Rows)) {
    foreach ($property in $row.PSObject.Properties.Name) {
      if ($Allowed -notcontains [string]$property) { throw ($Label + ' gözlənilməyən public sütun qaytardı: ' + $property) }
    }
  }
  $script:Passed++
  Write-Host ('PASS  ' + $Label + ' — yalnız allowlist sütunları')
}
function Get-SafeErrorMessage([string]$Message) {
  if ($Message -match '(?i)eyJ|Bearer|password|token|service.?role|secret|apikey|authorization|sb_[a-z]+') {
    return 'Xəta baş verdi; məxfi məlumatlar logdan çıxarıldı.'
  }
  return $Message
}
function Invoke-CleanupAction([string]$Label,[scriptblock]$Action,[object[]]$ArgumentList=@(),[int[]]$ExpectedStatus=@(200,201,204,404)) {
  try {
    $result = & $Action @ArgumentList
    if ($null -ne $result -and $null -ne $result.PSObject.Properties['Status']) {
      if ($ExpectedStatus -notcontains [int]$result.Status) { throw ('HTTP status ' + [int]$result.Status) }
      Write-Host ('CLEANUP PASS  ' + $Label + ' [' + [int]$result.Status + ']')
    } else {
      Write-Host ('CLEANUP PASS  ' + $Label)
    }
    return $true
  } catch {
    $safe = Get-SafeErrorMessage $_.Exception.Message
    $script:CleanupFailures.Add($Label + ': ' + $safe)
    Write-Host ('CLEANUP FAIL  ' + $Label + ' — ' + $safe)
    return $false
  }
}
function Invoke-ReverseCleanup([string]$Label,[object[]]$Items,[scriptblock]$Action) {
  for ($i = $Items.Count - 1; $i -ge 0; $i--) {
    [void](Invoke-CleanupAction -Label ($Label + ' #' + ($i + 1)) -Action $Action -ArgumentList @($Items[$i]))
  }
}
function Cleanup {
  # Cleanup only by IDs recorded by this run. Service-role is never used as a user session.
  Invoke-ReverseCleanup 'Storage obyekti' @($script:StorageObjects.ToArray()) {
    param($object)
    $path = [Uri]::EscapeDataString($object.Path).Replace('%2F','/')
    Invoke-TestApi -Method 'DELETE' -Url ($script:SupabaseUrl+'/storage/v1/object/'+$object.Bucket+'/'+$path) -ApiKey $script:AnonKey -Bearer $object.Token -Body $null -ExtraHeaders $null
  }
  $companyItems=@($script:CreatedCompanies.ToArray())
  for ($i = $companyItems.Count - 1; $i -ge 0; $i--) {
    $company=$companyItems[$i]
    [void](Invoke-CleanupAction -Label ('Charging stations company '+$company.Id) -Action { param($item) Rest ('charging_stations?company_id=eq.'+$item.Id) $script:ServiceKey 'DELETE' $null $script:ServiceKey } -ArgumentList @($company))
    [void](Invoke-CleanupAction -Label ('Charging subscriptions company '+$company.Id) -Action { param($item) Rest ('charging_subscriptions?company_id=eq.'+$item.Id) $script:ServiceKey 'DELETE' $null $script:ServiceKey } -ArgumentList @($company))
    [void](Invoke-CleanupAction -Label ('Charging company '+$company.Id) -Action { param($item) Rest ('charging_companies?id=eq.'+$item.Id+'&owner_id=eq.'+$item.Owner) $script:ServiceKey 'DELETE' $null $script:ServiceKey } -ArgumentList @($company))
  }
  Invoke-ReverseCleanup 'Service order' @($script:CreatedOrders.ToArray()) {
    param($order)
    Rest ('service_orders?id=eq.'+$order.Id+'&customer_id=eq.'+$order.Owner) $script:ServiceKey 'DELETE' $null $script:ServiceKey
  }
  Invoke-ReverseCleanup 'Vehicle listing' @($script:CreatedListings.ToArray()) {
    param($listing)
    Rest ('vehicle_listings?id=eq.'+$listing.Id+'&owner_id=eq.'+$listing.Owner) $script:ServiceKey 'DELETE' $null $script:ServiceKey
  }
  Invoke-ReverseCleanup 'TEST Auth hesabı' @($script:CreatedUsers.ToArray()) {
    param($user)
    try { Admin ('admin/users/'+$user.Id) 'DELETE' $null }
    finally { $user.Password=$null; $user.Token=$null }
  }
  try { $script:Http.Dispose(); Write-Host 'CLEANUP PASS  HTTP client dispose' }
  catch { $script:CleanupFailures.Add('HTTP client dispose: '+(Get-SafeErrorMessage $_.Exception.Message)); Write-Host 'CLEANUP FAIL  HTTP client dispose' }
  finally { $script:ServiceKey=$null; $script:AnonKey=$null }
}

if ($SelfTest) {
  $script:CleanupFailures.Clear()
  $script:PrimaryFailure = 'PRIMARY_E2E_FAILURE_SENTINEL'
  $script:SelfTestOrder = [System.Collections.Generic.List[string]]::new()
  Invoke-ReverseCleanup 'self-test' @('first','second','third') {
    param($item)
    $script:SelfTestOrder.Add($item)
    if ($item -eq 'second') { throw 'simulated cleanup failure' }
  }
  if (($script:SelfTestOrder -join ',') -ne 'third,second,first') { throw 'Cleanup reverse order self-test failed.' }
  if ($script:CleanupFailures.Count -ne 1) { throw 'Cleanup failure continuation self-test failed.' }
  if ($script:PrimaryFailure -ne 'PRIMARY_E2E_FAILURE_SENTINEL') { throw 'Primary error preservation self-test failed.' }
  Write-Host ('PASS  Cleanup reverse order, failure continuation, primary-error preservation ('+$PSVersionTable.PSVersion+')')
  $script:Http.Dispose()
  exit 0
}

try {
  if ($script:SupabaseUrl -ne 'https://xnhxneziasqthkhhntkv.supabase.co' -or $script:ProjectRef -ne 'xnhxneziasqthkhhntkv') { throw 'Supabase TEST URL qoruması uğursuz oldu.' }
  if ($script:RenderUrl -ne 'https://austa-v40-m7-test-api.onrender.com') { throw 'Render TEST URL qoruması uğursuz oldu.' }
  $confirm = Read-Host 'Yalnız TEST-də müvəqqəti məlumat yaradılmasını təsdiqləmək üçün YES TEST yazın'
  if ($confirm -cne 'YES TEST') { throw 'İstifadəçi TEST icrasını təsdiqləmədi.' }
  Write-Host ('TEST E2E RUN ID: ' + $script:RunId)

  $secureAnon = Read-Host 'Supabase TEST legacy anon JWT (gizli daxil edin)' -AsSecureString
  $secureService = Read-Host 'Supabase TEST service-role JWT (gizli daxil edin; yalnız Auth bootstrap və dəqiq cleanup üçün)' -AsSecureString
  $script:AnonKey = Convert-SecureToPlain $secureAnon
  $script:ServiceKey = Convert-SecureToPlain $secureService
  $claims = Get-JwtClaims $script:ServiceKey
  if ($claims.ref -ne $script:ProjectRef -or $claims.role -ne 'service_role' -or $claims.iss -ne 'supabase' -or [long]$claims.exp -le [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()) { throw 'Service-role JWT TEST project/role/expiry guard-dan keçmədi.' }
  $anonClaims=Get-JwtClaims $script:AnonKey
  if ($anonClaims.ref -ne $script:ProjectRef -or $anonClaims.role -ne 'anon' -or [long]$anonClaims.exp -le [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()) { throw 'Anon JWT TEST project/role/expiry guard-dan keçmədi.' }
  $null = $secureAnon.Dispose(); $null = $secureService.Dispose()

  $health = Invoke-TestApi 'GET' ($script:RenderUrl+'/health') '' '' $null $null
  Assert-Http 'Render TEST /health' $health @(200)
  if ((Parse-Json $health.Text).status -ne 'ok') { throw 'Render TEST health payload düzgün deyil.' }

  $a = New-TestUser 'customer_a'
  $b = New-TestUser 'customer_b'
  $c = New-TestUser 'metric_owner_c'
  foreach ($user in @($a,$b,$c)) {
    $session = Login $user.Email $user.Password
    $user.Token = $session.access_token
    if (-not $user.Token -or $user.Token -eq $script:ServiceKey) { throw 'Auth istifadəçi tokeni qaytarılmadı və ya service-role ilə eynidir.' }
    $me = Invoke-TestApi 'GET' ($script:RenderUrl+'/auth/me') $script:AnonKey $user.Token $null $null
    Assert-Http ('Render /auth/me — '+$user.Actor) $me @(200)
    if ((Parse-Json $me.Text).user.id -ne $user.Id) { throw 'Render auth/me subject-i TEST istifadəçisinə uyğun deyil.' }
  }

  # Private TEST Storage proof: A uploads and reads; B cannot read; only this run's objects are deleted.
  $png=[Convert]::FromBase64String('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2ioAAAAASUVORK5CYII=')
  $storagePath=$a.Id+'/'+$script:RunId+'/private-probe.png'
  $upload=Invoke-RawApi 'POST' ($script:SupabaseUrl+'/storage/v1/object/charging-company-documents/'+$storagePath) $script:AnonKey $a.Token $png 'image/png'
  Assert-Http 'A private Storage upload' $upload @(200,201)
  $script:StorageObjects.Add([pscustomobject]@{Bucket='charging-company-documents';Path=$storagePath;Token=$a.Token})
  $download=Invoke-TestApi 'GET' ($script:SupabaseUrl+'/storage/v1/object/charging-company-documents/'+$storagePath) $script:AnonKey $a.Token $null $null
  Assert-Http 'Owner private Storage read' $download @(200)
  $foreignDownload=Invoke-TestApi 'GET' ($script:SupabaseUrl+'/storage/v1/object/charging-company-documents/'+$storagePath) $script:AnonKey $b.Token $null $null
  Assert-Http 'Digər TEST user private Storage oxuya bilmir' $foreignDownload @(400,401,403,404)

  # Owner-scoped draft CRUD and cross-user denial. Only rows returned by this run are recorded for cleanup.
  foreach ($user in @($a,$b)) {
    $insert = Rest 'vehicle_listings?select=id,owner_id,status,brand,model,year' $user.Token 'POST' @{
      owner_id=$user.Id;listing_type='sale';status='draft';brand='A-USTA QA';model=('V453-'+$user.Actor);year=2020;currency='AZN';price=1;description=('Disposable '+$script:RunId);details=@{}
    } $script:AnonKey @{Prefer='return=representation'}
    Assert-Http ('Elan draft INSERT — '+$user.Actor) $insert @(201)
    $row = (Parse-Json $insert.Text)[0]
    if ($row.owner_id -ne $user.Id -or $row.status -ne 'draft') { throw 'Yeni elan owner/status müqaviləsinə uyğun deyil.' }
    $script:CreatedListings.Add([pscustomobject]@{Id=$row.id;Owner=$user.Id})
    $read = Rest ('vehicle_listings?id=eq.'+$row.id+'&select=id,owner_id,status,description') $user.Token
    Assert-Http ('Elan sahibinin oxuması — '+$user.Actor) $read @(200)
    if (@((Parse-Json $read.Text)).Count -ne 1 -or (Parse-Json $read.Text)[0].owner_id -ne $user.Id) { throw 'Draft elan owner-scope oxunuşu düzgün deyil.' }
    $anonDraft = Rest ('vehicle_listings?id=eq.'+$row.id+'&select=id,owner_id,status,description') $script:AnonKey
    Assert-Http ('Anon draft elan oxuya bilmir — '+$user.Actor) $anonDraft @(200)
    if (@((Parse-Json $anonDraft.Text)).Count -gt 0) { throw 'Anon istifadəçiyə private draft elan açıldı.' }
    $editedDescription='Updated '+$script:RunId
    # Match the app's reviewed edit path: optimistic status guard and RETURNING id only.
    # Full-row RETURNING needs a table-level SELECT grant, which TEST deliberately does not give.
    $patch = Rest ('vehicle_listings?id=eq.'+$row.id+'&owner_id=eq.'+$user.Id+'&status=eq.draft&select=id') $user.Token 'PATCH' @{description=$editedDescription} $script:AnonKey @{Prefer='return=representation'}
    Assert-Http ('Elan sahibinin redaktəsi — '+$user.Actor) $patch @(200)
    $patchRow=Parse-Json $patch.Text
    if (@($patchRow).Count -ne 1 -or $patchRow[0].id -ne $row.id) { throw 'Sahib redaktəsinin qaytarılmış ID-si uyğun deyil.' }
    $verifiedEdit=Rest ('vehicle_listings?id=eq.'+$row.id+'&owner_id=eq.'+$user.Id+'&select=id,owner_id,status,description') $user.Token
    Assert-Http ('Elan redaktəsinin DB-də saxlanması — '+$user.Actor) $verifiedEdit @(200)
    $persisted=Parse-Json $verifiedEdit.Text
    if (@($persisted).Count -ne 1 -or $persisted[0].id -ne $row.id -or $persisted[0].owner_id -ne $user.Id -or $persisted[0].status -ne 'draft' -or $persisted[0].description -ne $editedDescription) { throw 'Elan redaktəsi DB-də gözlənilən owner/status/mətnlə saxlanmayıb.' }
    $other = if ($user.Id -eq $a.Id) {$b} else {$a}
    $denied = Rest ('vehicle_listings?id=eq.'+$row.id+'&owner_id=eq.'+$user.Id+'&status=eq.draft&select=id') $other.Token 'PATCH' @{description='cross-user-must-not-write'} $script:AnonKey @{Prefer='return=representation'}
    Assert-DeniedMutation ('Cross-user elan redaktəsi — '+$user.Actor) $denied @(200,401,403)
    $afterDenied=Rest ('vehicle_listings?id=eq.'+$row.id+'&owner_id=eq.'+$user.Id+'&select=id,owner_id,status,description') $user.Token
    Assert-Http ('Cross-user rəddindən sonra elan dəyişməz qalıb — '+$user.Actor) $afterDenied @(200)
    $unchanged=Parse-Json $afterDenied.Text
    if (@($unchanged).Count -ne 1 -or $unchanged[0].owner_id -ne $user.Id -or $unchanged[0].status -ne 'draft' -or $unchanged[0].description -ne $editedDescription) { throw 'Cross-user cəhdindən sonra sahibin elan məlumatı dəyişib.' }
    $ownerTamper = Rest ('vehicle_listings?id=eq.'+$row.id+'&owner_id=eq.'+$user.Id+'&status=eq.draft&select=id') $user.Token 'PATCH' @{owner_id=$other.Id} $script:AnonKey @{Prefer='return=representation'}
    Assert-DeniedMutation ('owner_id dəyişdirilməsi — '+$user.Actor) $ownerTamper @(200,400,403)
    $premiumTamper = Rest ('vehicle_listings?id=eq.'+$row.id+'&owner_id=eq.'+$user.Id+'&status=eq.draft&select=id') $user.Token 'PATCH' @{promotion_type='premium';promotion_until=[DateTimeOffset]::UtcNow.AddDays(30).ToString('o')} $script:AnonKey @{Prefer='return=representation'}
    Assert-DeniedMutation ('VIP/Premium sahələrinin icazəsiz dəyişdirilməsi — '+$user.Actor) $premiumTamper @(400,403)
    $sellerTamper = Rest ('vehicle_listings?id=eq.'+$row.id+'&owner_id=eq.'+$user.Id+'&status=eq.draft&select=id') $user.Token 'PATCH' @{seller_profile_id=[guid]::NewGuid().ToString()} $script:AnonKey @{Prefer='return=representation'}
    Assert-DeniedMutation ('Seller verification bypass — '+$user.Actor) $sellerTamper @(400,403)
    $afterSecurityProbes=Rest ('vehicle_listings?id=eq.'+$row.id+'&owner_id=eq.'+$user.Id+'&select=id,owner_id,status,description,promotion_type,promotion_until,seller_profile_id') $user.Token
    Assert-Http ('Təhlükəsizlik cəhdlərindən sonra draft məlumatı qorunur — '+$user.Actor) $afterSecurityProbes @(200)
    $secureState=Parse-Json $afterSecurityProbes.Text
    if (@($secureState).Count -ne 1 -or $secureState[0].owner_id -ne $user.Id -or $secureState[0].status -ne 'draft' -or $secureState[0].description -ne $editedDescription -or $secureState[0].promotion_type -ne 'standard' -or $null -ne $secureState[0].promotion_until -or $null -ne $secureState[0].seller_profile_id) { throw 'Təhlükəsizlik rəddlərindən sonra owner/status/promotion/seller state dəyişib.' }
    $foreignDelete = Rest ('vehicle_listings?id=eq.'+$row.id+'&owner_id=eq.'+$user.Id+'&status=eq.draft&select=id') $other.Token 'DELETE' $null $script:AnonKey @{Prefer='return=representation'}
    Assert-DeniedMutation ('Cross-user elan silməsi — '+$user.Actor) $foreignDelete @(200,401,403)
    $afterForeignDelete=Rest ('vehicle_listings?id=eq.'+$row.id+'&owner_id=eq.'+$user.Id+'&select=id,owner_id,status,description') $user.Token
    Assert-Http ('Cross-user silmə cəhdindən sonra elan saxlanıb — '+$user.Actor) $afterForeignDelete @(200)
    if (@((Parse-Json $afterForeignDelete.Text)).Count -ne 1) { throw 'Cross-user DELETE owner elanını sildi.' }
    $deleted = Rest ('vehicle_listings?id=eq.'+$row.id+'&owner_id=eq.'+$user.Id+'&status=eq.draft&select=id') $user.Token 'DELETE' $null $script:AnonKey @{Prefer='return=representation'}
    Assert-Http ('Elan sahibinin silməsi — '+$user.Actor) $deleted @(200)
    $deletedRow=Parse-Json $deleted.Text
    if (@($deletedRow).Count -ne 1 -or $deletedRow[0].id -ne $row.id) { throw 'Sahib draft elanı dəqiq ID ilə silə bilmədi.' }
    $script:CreatedListings.RemoveAt($script:CreatedListings.Count-1)
  }

  # Create one active A-owned disposable TEST listing for real A<->B messaging; only this row is cleaned.
  $activeExpiry=[DateTimeOffset]::UtcNow.AddDays(30).ToString('o')
  $activeListing=Rest 'vehicle_listings?select=id,owner_id,status' $a.Token 'POST' @{
    owner_id=$a.Id;listing_type='sale';status='active';brand='A-USTA QA';model=('V453-MSG-'+$script:RunId.Substring(0,8))
    year=2020;currency='AZN';price=1;description=('Disposable messaging listing '+$script:RunId);details=@{}
    published_at=[DateTimeOffset]::UtcNow.ToString('o');expires_at=$activeExpiry
  } $script:AnonKey @{Prefer='return=representation'}
  Assert-Http 'Disposable active listing for two-user messaging' $activeListing @(201)
  $activeRow=(Parse-Json $activeListing.Text)[0]
  if (-not $activeRow.id -or $activeRow.owner_id -ne $a.Id -or $activeRow.status -ne 'active') { throw 'Temporary public listing owner/status contract failed.' }
  $script:CreatedListings.Add([pscustomobject]@{Id=$activeRow.id;Owner=$a.Id})
  $metricExpiry=[DateTimeOffset]::UtcNow.AddDays(30).ToString('o')
  $metricListingResponse=Rest 'vehicle_listings?select=id,owner_id,status' $c.Token 'POST' @{
    owner_id=$c.Id;listing_type='sale';status='active';brand='A-USTA QA';model=('V453-METRIC-'+$script:RunId.Substring(0,8))
    year=2020;currency='AZN';price=1;description=('Disposable metric listing '+$script:RunId);details=@{}
    published_at=[DateTimeOffset]::UtcNow.ToString('o');expires_at=$metricExpiry
  } $script:AnonKey @{Prefer='return=representation'}
  Assert-Http 'Disposable TEST listing for visitor-ID abuse tests' $metricListingResponse @(201)
  $metricListingRow=(Parse-Json $metricListingResponse.Text)[0]
  if (-not $metricListingRow.id -or $metricListingRow.owner_id -ne $c.Id -or $metricListingRow.status -ne 'active') { throw 'Metric listing TEST owner/status guard failed.' }
  $script:CreatedListings.Add([pscustomobject]@{Id=$metricListingRow.id;Owner=$c.Id})

  # Real authenticated A-to-B conversation and reply on the disposable public listing.
  $conversation=Rpc 'austa_open_listing_conversation' $b.Token @{p_source='vehicle';p_listing_id=$activeRow.id}
  Assert-Http 'İstifadəçi B A-nın TEST elanında söhbət açır' $conversation @(200)
  $conversationId=Parse-Json $conversation.Text
  if ($conversationId -is [hashtable]) {$conversationId=$conversationId.id}
  if (-not $conversationId) { throw 'Messaging RPC conversation ID qaytarmadı.' }
  $messageId=[guid]::NewGuid().ToString()
  $sent=Rpc 'austa_send_listing_message' $b.Token @{p_conversation_id=$conversationId;p_client_message_id=$messageId;p_body=('V453 disposable '+$script:RunId)}
  Assert-Http 'B TEST mesajını göndərir' $sent @(200)
  $ownerRead=Rpc 'austa_get_listing_messages' $a.Token @{p_conversation_id=$conversationId}
  Assert-Http 'Elan sahibi A söhbəti oxuyur' $ownerRead @(200)
  $reply=Rpc 'austa_send_listing_message' $a.Token @{p_conversation_id=$conversationId;p_client_message_id=[guid]::NewGuid().ToString();p_body=('V453 reply '+$script:RunId)}
  Assert-Http 'A TEST cavabını göndərir' $reply @(200)
  $buyerRead=Rpc 'austa_get_listing_messages' $b.Token @{p_conversation_id=$conversationId}
  Assert-Http 'Alıcı B cavabı oxuyur' $buyerRead @(200)

  # Authenticated service-order lifecycle through Render TEST; no assignment/payment/provider is invoked.
  $orderRequest = @{
    service_category='mechanic_service';service_description=('V453 TEST-only service '+$script:RunId)
    urgency='normal';service_mode='shop';payment_method='cash';address='TEST only';region='Bakı'
    customer_note=('Disposable; do not dispatch '+$script:RunId);client_order_id=[guid]::NewGuid().ToString()
    form_version='v453-e2e';answers=@()
  }
  $createOrder = Invoke-TestApi 'POST' ($script:RenderUrl+'/service-orders') $script:AnonKey $a.Token $orderRequest $null
  Assert-Http 'TEST service order yaradılır' $createOrder @(200,201)
  $orderData = Parse-Json $createOrder.Text
  if ($orderData.order) {$orderData=$orderData.order}
  if (-not $orderData.id) { throw 'TEST service order ID qaytarılmadı.' }
  $script:CreatedOrders.Add([pscustomobject]@{Id=$orderData.id;Owner=$a.Id})
  $orders = Invoke-TestApi 'GET' ($script:RenderUrl+'/service-orders') $script:AnonKey $a.Token $null $null
  Assert-Http 'TEST service order oxunur' $orders @(200)
  $otherOrders = Invoke-TestApi 'GET' ($script:RenderUrl+'/service-orders') $script:AnonKey $b.Token $null $null
  Assert-Http 'Digər TEST istifadəçisinin order siyahısı izolə olunur' $otherOrders @(200)
  if ((Parse-Json $otherOrders.Text).orders.id -contains $orderData.id) { throw 'Cross-user service order sızması aşkarlandı.' }
  $cancel = Invoke-TestApi 'PATCH' ($script:RenderUrl+'/service-orders/'+$orderData.id+'/cancel') $script:AnonKey $a.Token @{reason='V453 disposable E2E cleanup'} $null
  Assert-Http 'TEST service order ləğv edilir; ödəniş edilmir' $cancel @(200,204)

  # Public charging data and view allowlist checks, anon and authenticated.
  $stationFields = @('id','company_id','brand_name','logo_path','about','station_name','city','district','address','latitude','longitude','max_power_kw','price_per_kwh','price_currency','price_unit','contact_phone','supports_reservation','cancellation_policy','availability_label','connectors','opening_hours','approved_image_paths','approved_at')
  foreach ($identity in @(@{Name='anon';Token=$script:AnonKey},@{Name='authenticated';Token=$a.Token})) {
    $stations = Rest 'charging_public_stations?select=*' $identity.Token
    Assert-Http ($identity.Name+' charging_public_stations view') $stations @(200)
    Assert-ViewFields ($identity.Name+' charging_public_stations məxfilik') (Parse-Json $stations.Text) $stationFields
    $providers = Rest 'public_service_provider_listings?select=*' $identity.Token
    Assert-Http ($identity.Name+' public_service_provider_listings view') $providers @(200)
    $providerFields = @('id','owner_id','provider_type','status','title','name','phone','message_contact','specialty','services','about','experience','working_hours','region','district','address','latitude','longitude','rating','reviews_count','promotion_type','promotion_started_at','promotion_until','last_boosted_at','created_at','updated_at','published_at','details','seller_profile_id')
    $providerRows=Parse-Json $providers.Text
    Assert-ViewFields ($identity.Name+' provider listing məxfilik') $providerRows $providerFields
    foreach ($providerRow in @($providerRows)) { if ($null -ne $providerRow.owner_id -or $null -ne $providerRow.message_contact -or $null -ne $providerRow.district) { throw ($identity.Name+' public provider view private owner fields leaked.') } }
  }

  # Public charging plans/stations are read-only here. Payment RPCs are never called.
  $plans = Rest 'charging_subscription_plans?is_active=eq.true&select=plan_code,display_name,monthly_price_minor,trial_days,min_stations,max_stations,reservation_commission_bps' $a.Token
  Assert-Http 'Charging abunə planları — authenticated read' $plans @(200)
  $anonPlans = Rest 'charging_subscription_plans?is_active=eq.true&select=plan_code' $script:AnonKey
  if ($anonPlans.Status -notin @(200,401,403,404)) { throw 'Anon plan/RPC icazəsi gözlənilməz status qaytardı.' }
  $script:Passed++; Write-Host ('PASS  Charging anon plan access policy ['+$anonPlans.Status+']')

  # Metric RPC probes use disposable/public listing only. Client IDs and forged header
  # values rotate; request body never contains a trusted identity.
  $metricListing=$metricListingRow.id
  $fake1=[guid]::NewGuid().ToString();$fake2=[guid]::NewGuid().ToString()
  $baseCount = [int](Parse-Json ((Rpc 'austa_record_listing_detail_view' $script:AnonKey @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=$fake1}).Text))
  $spoof1 = Rpc 'austa_record_listing_detail_view' $script:AnonKey @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=$fake1} $script:AnonKey @{ 'cf-connecting-ip'='198.51.100.111' }
  Assert-Http 'Anon metric RPC — spoofed gateway header #1' $spoof1 @(200)
  $firstCount = [int](Parse-Json $spoof1.Text)
  $spoof2 = Rpc 'austa_record_listing_detail_view' $script:AnonKey @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=$fake2} $script:AnonKey @{ 'cf-connecting-ip'='203.0.113.222' }
  Assert-Http 'Anon metric RPC — rotated visitor ID and spoofed header #2' $spoof2 @(200)
  if ([int](Parse-Json $spoof2.Text) -gt $firstCount) { throw 'Gateway spoofing/visitor rotation metric bypassı yaratdı.' }
  $script:Passed++

  $tasks = [System.Collections.Generic.List[System.Threading.Tasks.Task[System.Net.Http.HttpResponseMessage]]]::new()
  for($i=0;$i -lt 24;$i++) {
    $req = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::Post,($script:SupabaseUrl+'/rest/v1/rpc/austa_record_listing_detail_view'))
    [void]$req.Headers.TryAddWithoutValidation('apikey',$script:AnonKey)
    [void]$req.Headers.TryAddWithoutValidation('Authorization',('Bearer '+$script:AnonKey))
    [void]$req.Headers.TryAddWithoutValidation('cf-connecting-ip',('198.51.100.'+($i+1)))
    $json = ConvertTo-Json -Compress @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=[guid]::NewGuid().ToString()}
    $req.Content = [System.Net.Http.StringContent]::new($json,[Text.Encoding]::UTF8,'application/json')
    $tasks.Add($script:Http.SendAsync($req))
  }
  $parallelResponses=[System.Threading.Tasks.Task]::WhenAll($tasks).GetAwaiter().GetResult()
  if (@($parallelResponses).Count -ne 24 -or @($parallelResponses | Where-Object { [int]$_.StatusCode -ne 200 }).Count -gt 0) { throw 'Parallel anon RPC batch returned non-200 responses.' }
  $parallel = Rpc 'austa_record_listing_detail_view' $script:AnonKey @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=[guid]::NewGuid().ToString()}
  Assert-Http 'Anon metric parallel batch final read' $parallel @(200)
  if ([int](Parse-Json $parallel.Text) -gt $firstCount) { throw 'Paralel sorğular atomik dedup/kvotanı keçdi.' }
  $script:Passed++

  # Authenticated users sharing one gateway IP remain independently identified by auth.uid().
  $authOne=Rpc 'austa_record_listing_detail_view' $a.Token @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=$fake1}
  Assert-Http 'Authenticated A normal listing view' $authOne @(200)
  $authCount1=[int](Parse-Json $authOne.Text)
  $authTwo=Rpc 'austa_record_listing_detail_view' $b.Token @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=$fake2}
  Assert-Http 'Authenticated B normal listing view on same gateway IP' $authTwo @(200)
  $authCount2=[int](Parse-Json $authTwo.Text)
  if ($authCount2 -ne ($authCount1+1)) { throw 'Ortaq IP-də auth.uid() ayrı authenticated istifadəçi baxışlarını fərqləndirmədi.' }
  $authRotated=Rpc 'austa_record_listing_detail_view' $b.Token @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=[guid]::NewGuid().ToString()}
  Assert-Http 'Authenticated B visitor ID rotation regression' $authRotated @(200)
  if ([int](Parse-Json $authRotated.Text) -ne $authCount2) { throw 'Authenticated visitor ID rotasiyası sayğacı təkrar artırdı.' }
  $script:Passed++; Write-Host 'PASS  Ortaq gateway IP-də auth.uid() fərqi və visitor ID rotasiyasına davamlılıq'

  # TEST charging registration/station flow uses synthetic legal data and a private TEST document.
  # Registration is non-payment; the unverified company must be denied plan changes.
  $planRows=Parse-Json $plans.Text
  if (@($planRows).Count -eq 0) { throw 'Aktiv TEST charging plan tapılmadı.' }
  $planCode=[string]$planRows[0].plan_code
  $docPath=$a.Id+'/'+$script:RunId+'/charging-document.png'
  $docUpload=Invoke-RawApi 'POST' ($script:SupabaseUrl+'/storage/v1/object/charging-company-documents/'+$docPath) $script:AnonKey $a.Token $png 'image/png'
  Assert-Http 'TEST charging private document upload' $docUpload @(200,201)
  $script:StorageObjects.Add([pscustomobject]@{Bucket='charging-company-documents';Path=$docPath;Token=$a.Token})
  $taxId=([long](Get-Random -Minimum 1000000000 -Maximum 1999999999)).ToString()
  $register=Rpc 'register_charging_company' $a.Token @{
    p_legal_name=('V453 QA '+$script:RunId);p_tax_id=$taxId;p_brand_name=('V453 QA '+$script:RunId)
    p_contact_person='TEST QA';p_work_phone='+994000000000';p_contact_email=$a.Email
    p_logo_path=$null;p_about='Disposable TEST E2E only';p_legal_document_path=$docPath;p_plan_code=$planCode;p_accept_terms=$true
  }
  Assert-Http 'Charging TEST company registration (no payment)' $register @(200)
  $companyId=[string](Parse-Json $register.Text)
  if (-not $companyId) { throw 'Charging registration company ID qaytarmadı.' }
  $script:CreatedCompanies.Add([pscustomobject]@{Id=$companyId;Owner=$a.Id})
  $station=Rpc 'create_charging_station' $a.Token @{
    p_company_id=$companyId
    p_station=@{station_name=('V453 TEST '+$script:RunId);city='Bakı';district='TEST';address='TEST-only location';latitude=40.4093;longitude=49.8671;max_power_kw=22;price_per_kwh=0.1;contact_phone='+994000000000';supports_reservation=$false;cancellation_policy='TEST'}
    p_device_name='V453 TEST device';p_connector_types=@('Type 2')
  }
  Assert-Http 'Charging station TEST create (draft)' $station @(200)
  $stationId=[string](Parse-Json $station.Text)
  if (-not $stationId) { throw 'Charging station ID qaytarmadı.' }
  $stationRows=Rest ('charging_stations?id=eq.'+$stationId+'&company_id=eq.'+$companyId+'&select=id,company_id,station_name,moderation_status') $a.Token
  Assert-Http 'Charging station owner read' $stationRows @(200)
  $foreignStation=Rest ('charging_stations?id=eq.'+$stationId+'&select=id') $b.Token
  Assert-Http 'Başqa owner charging station görə bilmir' $foreignStation @(200)
  if (@(Parse-Json $foreignStation.Text).Count -gt 0) { throw 'Cross-user charging station sızması aşkarlandı.' }
  $planDenied=Rpc 'request_charging_plan_change' $a.Token @{p_company_id=$companyId;p_plan_code=$planCode;p_request_type='change_plan'}
  Assert-Http 'Təsdiqlənməmiş charging şirkətində ödənişsiz plan dəyişikliyi rədd edilir' $planDenied @(400,403)
  $subscriptions=Rest ('charging_subscriptions?company_id=eq.'+$companyId+'&select=id,status,source,monthly_price_minor') $a.Token
  Assert-Http 'Charging subscription owner-scope read' $subscriptions @(200)
  if (@(Parse-Json $subscriptions.Text).Count -gt 0) { throw 'TEST registration real subscription/payment yaratdı; gözlənilməyən billing state.' }
  $script:Passed++; Write-Host 'PASS  TEST charging flow-da real ödəniş/subscription yaranmadı'

  # The private quota helper must not be callable through public PostgREST.
  $helper = Rpc 'v453_consume_metric_quota' $script:AnonKey @{p_metric_kind='listing';p_identity_id=$fake1;p_limit=240}
  Assert-Http 'Anon private quota helper denial' $helper @(400,401,403,404)

  # RPC permission matrix: direct anon metric calls are intentionally compatible; charging writes
  # remain authenticated and owner-scoped; no real payment endpoint is called.
  Write-Host ('E2E test istifadəçiləri: ' + $script:CreatedUsers.Count + '; müvəqqəti hesablar sonda silinəcək.')
  Write-Host 'Heç bir parol, JWT, service-role açarı və ya request body loglanmır.'
}
catch {
  $safe = Get-SafeErrorMessage $_.Exception.Message
  $script:PrimaryFailure = $safe
  $script:Failures.Add($safe)
  Write-Host ('E2E FAIL  ' + $safe)
}
finally {
  try { Cleanup } catch {
    $cleanupSafe=Get-SafeErrorMessage $_.Exception.Message
    $script:CleanupFailures.Add('Cleanup top-level: '+$cleanupSafe)
    Write-Host ('CLEANUP FAIL  Top-level — '+$cleanupSafe)
    try { $script:Http.Dispose() } catch { }
    $script:ServiceKey=$null; $script:AnonKey=$null
  }
}
Write-Host ('Nəticə: ' + $script:Passed + ' PASS, ' + $script:Failures.Count + ' E2E FAIL, ' + $script:CleanupFailures.Count + ' CLEANUP FAIL')
if ($script:PrimaryFailure) { Write-Host ('Əsas E2E xətası: ' + $script:PrimaryFailure) }
foreach ($cleanupFailure in $script:CleanupFailures) { Write-Host ('Açıq qalan cleanup: ' + $cleanupFailure) }
if ($script:Failures.Count -gt 0 -or $script:CleanupFailures.Count -gt 0) { exit 1 }
