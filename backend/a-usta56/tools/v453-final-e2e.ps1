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
$script:CreatedConversations = [System.Collections.Generic.List[object]]::new()
$script:CreatedOrders = [System.Collections.Generic.List[object]]::new()
$script:CreatedCompanies = [System.Collections.Generic.List[object]]::new()
$script:StorageObjects = [System.Collections.Generic.List[object]]::new()
$script:Failures = [System.Collections.Generic.List[string]]::new()
$script:SectionResults = [System.Collections.Generic.List[string]]::new()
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
function Read-JsonRows([string]$Text) {
  if ([string]::IsNullOrWhiteSpace($Text)) { throw 'JSON row response is empty.' }
  $trimmed=$Text.Trim()
  if (-not $trimmed.StartsWith('[')) { throw 'JSON row response root is not an array.' }
  $parsed=ConvertFrom-Json -InputObject $Text
  $rows=New-Object 'System.Collections.Generic.List[object]'
  if ($null -ne $parsed) {
    if ($parsed -is [System.Array]) { foreach($row in $parsed){[void]$rows.Add($row)} }
    else { [void]$rows.Add($parsed) }
  }
  [pscustomobject]@{RootType='Array';Rows=[object[]]$rows.ToArray();NestedArray=(Test-MessageNestedArray $Text)}
}
function Test-ValidUuid([string]$Value) {
  return ($Value -match '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$')
}
function Test-MessageNestedArray([string]$Text) {
  $arrayDepth=0;$objectDepth=0;$inString=$false;$escaped=$false
  foreach($character in $Text.ToCharArray()){
    if($inString){if($escaped){$escaped=$false;continue};if($character -eq [char]92){$escaped=$true;continue};if($character -eq [char]34){$inString=$false};continue}
    if($character -eq [char]34){$inString=$true;continue}
    if($character -eq '{'){$objectDepth++;continue}
    if($character -eq '}'){$objectDepth--;continue}
    if($character -eq '['){if($arrayDepth -eq 1 -and $objectDepth -eq 0){return $true};$arrayDepth++;continue}
    if($character -eq ']'){$arrayDepth--}
  }
  return $false
}
function Read-MessageJson([string]$Text) {
  $parsed=ConvertFrom-Json -InputObject $Text
  $rootType=if($null -eq $parsed){'null'}elseif($parsed -is [System.Array]){'Array'}else{'Object'}
  $nestedArray=Test-MessageNestedArray $Text
  $rows=New-Object 'System.Collections.Generic.List[object]'
  if($parsed -is [System.Array]){
    foreach($item in $parsed){[void]$rows.Add($item)}
  }elseif($null -ne $parsed){[void]$rows.Add($parsed)}
  [pscustomobject]@{RootType=$rootType;ParsedObjectType=$(if($null -eq $parsed){'null'}else{$parsed.GetType().FullName});Rows=[object[]]$rows.ToArray();NestedArray=$nestedArray}
}
function Compare-MessageOrder($Left,$Right) {
  $leftTicks=[DateTimeOffset]::Parse([string]$Left.created_at).UtcDateTime.Ticks
  $rightTicks=[DateTimeOffset]::Parse([string]$Right.created_at).UtcDateTime.Ticks
  if ($leftTicks -lt $rightTicks) { return -1 }
  if ($leftTicks -gt $rightTicks) { return 1 }
  return [string]::CompareOrdinal([string]$Left.message_id,[string]$Right.message_id)
}
function Get-MessageContractDiagnostics([string]$Text,$ExpectedFirst,$ExpectedSecond) {
  $trimmed=if($null -eq $Text){''}else{$Text.TrimStart()}
  if($trimmed.StartsWith('[')){$rootType='Array'}elseif($trimmed.StartsWith('{')){$rootType='Object'}else{$rootType='ScalarOrEmpty'}
  try{$json=Read-MessageJson $Text;$parsedType=$json.ParsedObjectType;$rows=$json.Rows;$nestedArray=$json.NestedArray;$rootType=$json.RootType}catch{$rows=@();$nestedArray=$false;$parsedType='parse-error'}
  $fieldNames=@()
  foreach($entry in $rows){if($null -ne $entry -and $entry -isnot [System.Array]){foreach($field in $entry.PSObject.Properties.Name){if($fieldNames -notcontains [string]$field){$fieldNames+=[string]$field}}}}
  [Array]::Sort($fieldNames,[StringComparer]::Ordinal)
  $expectedIds=@([string]$ExpectedFirst.message_id,[string]$ExpectedSecond.message_id)
  $actualIds=@($rows|ForEach-Object{if($null -ne $_ -and $null -ne $_.PSObject.Properties['message_id']){[string]$_.message_id}else{''}})
  $idMatch=($rows.Count -eq 2 -and ($actualIds -join ',') -eq ($expectedIds -join ','))
  $senderMatch=$false;$bodyMatch=$false;$timestampMatch=$false;$orderMatch=$false
  if($rows.Count -eq 2 -and -not $nestedArray){
    $senderMatch=($rows[0].sender_id -eq $ExpectedFirst.sender_id -and $rows[1].sender_id -eq $ExpectedSecond.sender_id)
    $bodyMatch=($rows[0].body -ceq $ExpectedFirst.body -and $rows[1].body -ceq $ExpectedSecond.body)
    $timestampMatch=($rows[0].created_at -eq $ExpectedFirst.created_at -and $rows[1].created_at -eq $ExpectedSecond.created_at)
    try{$orderMatch=(Compare-MessageOrder $rows[0] $rows[1]) -le 0}catch{$orderMatch=$false}
  }
  [pscustomobject]@{ExpectedCount=2;ActualCount=$rows.Length;JsonRootType=$rootType;ParsedObjectType=$parsedType;NestedArray=$nestedArray;FieldNames=($fieldNames -join ',');MessageIdMatch=$idMatch;SenderIdMatch=$senderMatch;BodyMatch=$bodyMatch;TimestampMatch=$timestampMatch;OrderingMatch=$orderMatch;ContractMatch=($rows.Length -eq 2 -and $rootType -eq 'Array' -and -not $nestedArray -and $idMatch -and $senderMatch -and $bodyMatch -and $timestampMatch -and $orderMatch)}
}
function Write-MessageContractDiagnostics($D) {
  Write-Host ('MESSAGE DIAGNOSTIC expected_count='+$D.ExpectedCount+' actual_count='+$D.ActualCount+' json_root='+$D.JsonRootType+' parsed_type='+$D.ParsedObjectType+' nested_array='+$D.NestedArray+' fields='+$D.FieldNames+' message_id_match='+$D.MessageIdMatch+' sender_id_match='+$D.SenderIdMatch+' body_match='+$D.BodyMatch+' timestamp_match='+$D.TimestampMatch+' ordering_match='+$D.OrderingMatch)
}
function Register-SectionFailure([string]$Name,$ErrorRecord,[string[]]$Blocked) {
  $safe=Get-SafeErrorMessage ([string]$ErrorRecord.Exception.Message);$full=$Name+': '+$safe
  $script:Failures.Add($full);if(-not $script:PrimaryFailure){$script:PrimaryFailure=$full}
  $script:SectionResults.Add($Name+': FAIL');Write-Host ('SECTION FAIL  '+$Name+' — '+$safe)
  foreach($item in $Blocked){Write-Host ('BLOCKED  '+$item+' — əvvəlki addım uğursuz oldu')}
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
function Assert-GatewaySpoofBlocked([string]$Label,$Result,[int]$BaselineCount) {
  $cloudflareEdge=$false
  try {
    $serverHeader=(@($Result.Response.Headers.Server) -join ' ')
    $cloudflareEdge=($serverHeader -match '(?i)cloudflare' -and $Result.Response.Headers.Contains('cf-ray'))
  } catch { }
  if ($Result.Status -eq 403 -and $Result.Text -match '(?i)1000' -and $cloudflareEdge) {
    $script:Passed++
    Write-Host ('PASS  '+$Label+' — Cloudflare edge sorğunu PostgREST-ə çatdırmadan rədd etdi [403 / 1000; cf-ray mövcuddur]')
    return
  }
  if ($Result.Status -eq 200) {
    $count=[int](Parse-Json $Result.Text)
    if ($count -gt $BaselineCount) { throw ($Label+' visitor/header manipulyasiyası ilə counter-i artırdı.') }
    $script:Passed++
    Write-Host ('PASS  '+$Label+' — gateway sorğunu qəbul etdi, counter dəyişmədi ['+$count+']')
    return
  }
  throw ($Label+' gözlənilən gateway block və ya dəyişməyən counter vermədi: HTTP '+$Result.Status+'; '+(Get-SafeHttpError $Result.Text))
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
function New-ActiveTestListing([object]$Owner,[string]$Model,[string]$Label) {
  # Match the production client contract: INSERT a draft, then activate only
  # status as its owner. Publication/expiry timestamps remain server-managed.
  $draft = Rest 'vehicle_listings?select=id,owner_id,status' $Owner.Token 'POST' @{
    owner_id=$Owner.Id;listing_type='sale';status='draft';brand='A-USTA QA';model=$Model
    year=2020;currency='AZN';price=1;description=('Disposable '+$Label+' '+$script:RunId);details=@{austa_v453_test_run_id=$script:RunId}
  } $script:AnonKey @{Prefer='return=representation'}
  Assert-Http ($Label+' — draft yaradılması') $draft @(201)
  $draftRows=@(Parse-Json $draft.Text)
  if ($draftRows.Count -ne 1) { throw ($Label+' draft insert bir sətri qaytarmadı.') }
  $row=$draftRows[0]
  # Record exact cleanup ownership before attempting activation.
  if (-not $row.id -or $row.owner_id -ne $Owner.Id -or $row.status -ne 'draft') { throw ($Label+' draft owner/status müqaviləsi yanlışdır.') }
  $script:CreatedListings.Add([pscustomobject]@{Id=$row.id;Owner=$Owner.Id})

  $publish=Rest ('vehicle_listings?id=eq.'+$row.id+'&owner_id=eq.'+$Owner.Id+'&status=eq.draft&select=id,status') $Owner.Token 'PATCH' @{status='active'} $script:AnonKey @{Prefer='return=representation'}
  Assert-Http ($Label+' — draft-dan aktivə publish') $publish @(200)
  $publishedRows=@(Parse-Json $publish.Text)
  if ($publishedRows.Count -ne 1 -or $publishedRows[0].id -ne $row.id -or $publishedRows[0].status -ne 'active') { throw ($Label+' publish cavabı aktiv statusu təsdiqləmədi.') }

  $state=Rest ('vehicle_listings?id=eq.'+$row.id+'&owner_id=eq.'+$Owner.Id+'&select=id,owner_id,status,published_at,expires_at') $Owner.Token
  Assert-Http ($Label+' — server lifecycle DB yoxlaması') $state @(200)
  $stateRows=@(Parse-Json $state.Text)
  if ($stateRows.Count -ne 1 -or $stateRows[0].id -ne $row.id -or $stateRows[0].owner_id -ne $Owner.Id -or $stateRows[0].status -ne 'active') { throw ($Label+' publish DB-də owner/status ilə saxlanmayıb.') }
  try {
    $publishedAt=[DateTimeOffset]::Parse([string]$stateRows[0].published_at).ToUniversalTime()
    $expiresAt=[DateTimeOffset]::Parse([string]$stateRows[0].expires_at).ToUniversalTime()
  } catch { throw ($Label+' server lifecycle published_at/expires_at dəyərlərini yaratmadı.') }
  if ($publishedAt -gt [DateTimeOffset]::UtcNow.AddMinutes(1) -or $expiresAt -le [DateTimeOffset]::UtcNow -or $expiresAt -le $publishedAt) { throw ($Label+' server lifecycle tarixləri məntiqli deyil.') }
  $script:Passed++
  Write-Host ('PASS  '+$Label+' — published_at və expires_at server tərəfindən yaradılıb')
  return $stateRows[0]
}
function Rpc([string]$Name,[string]$Token,[object]$Body,[string]$Key=$script:AnonKey,[hashtable]$Extra=$null) {
  Rest -Path ('rpc/' + $Name) -Token $Token -Method 'POST' -Body $Body -Key $Key -Extra $Extra
}
function Get-MetricCounter([string]$Label,[string]$Token,[string]$ListingId) {
  # STABLE metadata RPC returns a read-only count for publicly visible listings.
  $result=Rpc 'austa_get_listing_detail_metadata' $Token @{p_source='vehicle';p_listing_id=$ListingId}
  Assert-Http $Label $result @(200)
  $document=Read-JsonRows $result.Text
  if($document.NestedArray -or $document.Rows.Length -ne 1 -or $null -eq $document.Rows[0].PSObject.Properties['view_count']) {
    throw ($Label+' response contract yanlışdır: root='+$document.RootType+'; rows='+$document.Rows.Length+'; nested='+$document.NestedArray)
  }
  return [long]$document.Rows[0].view_count
}
function Get-MetricDelta([long]$Before,[long]$After) {
  return ($After-$Before)
}
function Assert-MetricCounterDelta([string]$Label,[long]$Before,[long]$After,[long]$ExpectedDelta) {
  $delta=Get-MetricDelta $Before $After
  Write-Host ('METRIC COUNTER '+$Label+' before='+$Before+' after='+$After+' delta='+$delta+' expected_delta='+$ExpectedDelta)
  if($delta -ne $ExpectedDelta){throw ($Label+' counter delta mismatch: before='+$Before+' after='+$After+' delta='+$delta+' expected='+$ExpectedDelta)}
  $script:Passed++
  Write-Host ('PASS  '+$Label+' counter delta')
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
function Read-CleanupRows([string]$Label,[string]$Path) {
  try {
    $result=Rest $Path $script:ServiceKey 'GET' $null $script:ServiceKey
    if ($result.Status -ne 200) { throw ('HTTP '+$result.Status) }
    $document=Read-JsonRows $result.Text
    if ($document.NestedArray) { throw 'nested JSON array is not a cleanup row list' }
    return $document
  } catch {
    $safe=Get-SafeErrorMessage $_.Exception.Message
    $script:CleanupFailures.Add($Label+': '+$safe)
    Write-Host ('CLEANUP FAIL  '+$Label+' — '+$safe)
    return [pscustomobject]@{RootType='Array';Rows=[object[]]@();NestedArray=$false}
  }
}
function Cleanup-ChargingCompany([object]$Company) {
  # FK order is exact to the unique company created by this run: reservations,
  # connector/device children, station support rows, station, then company rows.
  if (-not (Test-ValidUuid ([string]$Company.Id)) -or -not (Test-ValidUuid ([string]$Company.Owner))) {
    $script:CleanupFailures.Add('Charging company cleanup refused: invalid exact TEST UUID.')
    Write-Host 'CLEANUP FAIL  Charging company cleanup — etibarsız UUID; DELETE göndərilmədi.'
    return
  }
  $stationDocument=Read-CleanupRows ('Charging stations company '+$Company.Id) ('charging_stations?company_id=eq.'+$Company.Id+'&select=id')
  $stations=$stationDocument.Rows
  for($si=$stations.Length-1;$si -ge 0;$si--){
    $stationId=[string]$stations[$si].id
    if (-not (Test-ValidUuid $stationId)) {
      $script:CleanupFailures.Add('Charging station cleanup refused: invalid ID in exact owner-scoped response.')
      Write-Host 'CLEANUP FAIL  Charging station — etibarsız UUID; DELETE göndərilmədi.'
      continue
    }
    [void](Invoke-CleanupAction -Label ('Charging reservations station '+$stationId) -Action { param($item) Rest ('charging_reservations?station_id=eq.'+$item.Id) $script:ServiceKey 'DELETE' $null $script:ServiceKey } -ArgumentList @([pscustomobject]@{Id=$stationId}))
    [void](Invoke-CleanupAction -Label ('Charging station media '+$stationId) -Action { param($item) Rest ('charging_station_media?station_id=eq.'+$item.Id) $script:ServiceKey 'DELETE' $null $script:ServiceKey } -ArgumentList @([pscustomobject]@{Id=$stationId}))
    [void](Invoke-CleanupAction -Label ('Charging station hours '+$stationId) -Action { param($item) Rest ('charging_station_hours?station_id=eq.'+$item.Id) $script:ServiceKey 'DELETE' $null $script:ServiceKey } -ArgumentList @([pscustomobject]@{Id=$stationId}))
    $deviceDocument=Read-CleanupRows ('Charging devices station '+$stationId) ('charging_devices?station_id=eq.'+$stationId+'&select=id')
    $devices=$deviceDocument.Rows
    for($di=$devices.Length-1;$di -ge 0;$di--){
      $deviceId=[string]$devices[$di].id
      if (-not (Test-ValidUuid $deviceId)) {
        $script:CleanupFailures.Add('Charging device cleanup refused: invalid ID in exact station-scoped response.')
        Write-Host 'CLEANUP FAIL  Charging device — etibarsız UUID; DELETE göndərilmədi.'
        continue
      }
      [void](Invoke-CleanupAction -Label ('Charging connectors device '+$deviceId) -Action { param($item) Rest ('charging_connectors?device_id=eq.'+$item.Id) $script:ServiceKey 'DELETE' $null $script:ServiceKey } -ArgumentList @([pscustomobject]@{Id=$deviceId}))
      [void](Invoke-CleanupAction -Label ('Charging device '+$deviceId) -Action { param($item) Rest ('charging_devices?id=eq.'+$item.Id+'&station_id=eq.'+$item.StationId) $script:ServiceKey 'DELETE' $null $script:ServiceKey } -ArgumentList @([pscustomobject]@{Id=$deviceId;StationId=$stationId}))
    }
    [void](Invoke-CleanupAction -Label ('Charging station '+$stationId) -Action { param($item) Rest ('charging_stations?id=eq.'+$item.Id+'&company_id=eq.'+$item.CompanyId) $script:ServiceKey 'DELETE' $null $script:ServiceKey } -ArgumentList @([pscustomobject]@{Id=$stationId;CompanyId=$Company.Id}))
  }
  foreach($table in @('charging_notifications','charging_subscription_events','charging_subscription_requests','charging_subscriptions','charging_audit_log')){
    [void](Invoke-CleanupAction -Label ($table+' company '+$Company.Id) -Action { param($item) Rest ($item.Table+'?company_id=eq.'+$item.Id) $script:ServiceKey 'DELETE' $null $script:ServiceKey } -ArgumentList @([pscustomobject]@{Id=$Company.Id;Table=$table}))
  }
  [void](Invoke-CleanupAction -Label ('Charging company '+$Company.Id) -Action { param($item) Rest ('charging_companies?id=eq.'+$item.Id+'&owner_id=eq.'+$item.Owner) $script:ServiceKey 'DELETE' $null $script:ServiceKey } -ArgumentList @($Company))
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
    Cleanup-ChargingCompany $companyItems[$i]
  }
  Invoke-ReverseCleanup 'Service order' @($script:CreatedOrders.ToArray()) {
    param($order)
    Rest ('service_orders?id=eq.'+$order.Id+'&customer_id=eq.'+$order.Owner) $script:ServiceKey 'DELETE' $null $script:ServiceKey
  }
  Invoke-ReverseCleanup 'Listing conversation' @($script:CreatedConversations.ToArray()) {
    param($conversation)
    $result=Rpc 'austa_v455_cleanup_e2e_listing_conversation' $conversation.Owner.Token @{p_listing_id=$conversation.ListingId;p_conversation_id=$conversation.Id;p_run_id=$conversation.RunId}
    if ($result.Status -ne 200 -or (Parse-Json $result.Text) -ne $true) { throw ('HTTP '+$result.Status+'; conversation cleanup təsdiqlənmədi.') }
    $result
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
  $tieTime='2026-11-29T00:00:00.000000Z'
  $tieLow=[pscustomobject]@{message_id='00000000-0000-0000-0000-000000000001';created_at=$tieTime}
  $tieHigh=[pscustomobject]@{message_id='00000000-0000-0000-0000-000000000002';created_at=$tieTime}
  $earlier=[pscustomobject]@{message_id='ffffffff-ffff-ffff-ffff-ffffffffffff';created_at='2026-11-28T23:59:59.999999Z'}
  if ((Compare-MessageOrder $tieLow $tieHigh) -ge 0 -or (Compare-MessageOrder $tieHigh $tieLow) -le 0 -or (Compare-MessageOrder $earlier $tieHigh) -ge 0) { throw 'Message ordering timestamp/UUID tie-break self-test failed.' }
  $fixtureOne=[pscustomobject]@{message_id='00000000-0000-0000-0000-000000000001';sender_id='sender-a';body='synthetic-a';created_at=$tieTime}
  $fixtureTwo=[pscustomobject]@{message_id='00000000-0000-0000-0000-000000000002';sender_id='sender-b';body='synthetic-b';created_at=$tieTime}
  $flat=ConvertTo-Json -InputObject @($fixtureOne,$fixtureTwo) -Depth 8 -Compress
  $valid=Get-MessageContractDiagnostics $flat $fixtureOne $fixtureTwo
  $empty=Get-MessageContractDiagnostics '[]' $fixtureOne $fixtureTwo
  $one=Get-MessageContractDiagnostics (ConvertTo-Json -InputObject @($fixtureOne) -Depth 8 -Compress) $fixtureOne $fixtureTwo
  $nested=Get-MessageContractDiagnostics ('['+$flat+']') $fixtureOne $fixtureTwo
  $wrongSender=[pscustomobject]@{message_id=$fixtureTwo.message_id;sender_id='sender-c';body=$fixtureTwo.body;created_at=$fixtureTwo.created_at}
  $wrongId=[pscustomobject]@{message_id='00000000-0000-0000-0000-000000000003';sender_id=$fixtureTwo.sender_id;body=$fixtureTwo.body;created_at=$fixtureTwo.created_at}
  $extra=Get-MessageContractDiagnostics (ConvertTo-Json -InputObject @($fixtureOne,$fixtureTwo,$fixtureTwo) -Depth 8 -Compress) $fixtureOne $fixtureTwo
  $retryResponse=[pscustomobject]@{message_id=$fixtureOne.message_id;sender_id=$fixtureOne.sender_id;body=$fixtureOne.body;created_at=$fixtureOne.created_at}
  $afterRetry=Get-MessageContractDiagnostics $flat $fixtureOne $fixtureTwo
  $retrySame=[pscustomobject]@{message_id=$fixtureOne.message_id;sender_id=$fixtureOne.sender_id;body=$fixtureOne.body;created_at=$fixtureOne.created_at}
  $retryDuplicate=Get-MessageContractDiagnostics (ConvertTo-Json -InputObject @($fixtureOne,$retrySame) -Depth 8 -Compress) $fixtureOne $fixtureTwo
  function Assert-MessageRuntimeCheck([string]$Name,[bool]$Passed) {
    if (-not $Passed) { throw ('Message JSON response runtime self-test failed: ' + $Name) }
    Write-Host ('PASS  Message JSON assertion: ' + $Name)
  }
  Write-MessageContractDiagnostics $valid
  Assert-MessageRuntimeCheck 'two flat JSON rows returned' ([bool]($valid.ActualCount -eq 2 -and $valid.JsonRootType -eq 'Array' -and -not $valid.NestedArray))
  Assert-MessageRuntimeCheck 'message IDs match expected order' ([bool]$valid.MessageIdMatch)
  Assert-MessageRuntimeCheck 'sender IDs match expected users' ([bool]$valid.SenderIdMatch)
  Assert-MessageRuntimeCheck 'message bodies match expected synthetic values' ([bool]$valid.BodyMatch)
  Assert-MessageRuntimeCheck 'message timestamps match expected values' ([bool]$valid.TimestampMatch)
  Assert-MessageRuntimeCheck 'timestamp and UUID order is deterministic' ([bool]$valid.OrderingMatch)
  Assert-MessageRuntimeCheck 'two flat messages satisfy the complete response contract' ([bool]$valid.ContractMatch)
  Assert-MessageRuntimeCheck 'idempotent retry returns the original message ID' ([bool]($retryResponse.message_id -eq $fixtureOne.message_id))
  Assert-MessageRuntimeCheck 'retry leaves exactly the original two DB rows' ([bool]$afterRetry.ContractMatch)
  Assert-MessageRuntimeCheck 'empty JSON array has zero rows' ([bool]($empty.ActualCount -eq 0))
  Assert-MessageRuntimeCheck 'empty response cannot satisfy two-message contract' ([bool](-not $empty.ContractMatch))
  Assert-MessageRuntimeCheck 'single JSON object has one row' ([bool]($one.ActualCount -eq 1))
  Assert-MessageRuntimeCheck 'single response cannot satisfy two-message contract' ([bool](-not $one.ContractMatch))
  Assert-MessageRuntimeCheck 'nested JSON array is detected' ([bool]$nested.NestedArray)
  Assert-MessageRuntimeCheck 'nested JSON array cannot satisfy flat response contract' ([bool](-not $nested.ContractMatch))
  Assert-MessageRuntimeCheck 'wrong sender is rejected' ([bool](-not $wrongSender.ContractMatch))
  Assert-MessageRuntimeCheck 'wrong message ID is rejected' ([bool](-not $wrongId.ContractMatch))
  Assert-MessageRuntimeCheck 'extra message row is rejected' ([bool](-not $extra.ContractMatch))
  Assert-MessageRuntimeCheck 'duplicate retry row is rejected' ([bool](-not $retryDuplicate.ContractMatch))
  $cleanupEmptyRows=Read-JsonRows '[]'
  $cleanupSingleRows=Read-JsonRows '[{"id":"11111111-1111-4111-8111-111111111111"}]'
  $cleanupNestedRows=Read-JsonRows '[[{"id":"11111111-1111-4111-8111-111111111111"}]]'
  Assert-MessageRuntimeCheck 'empty cleanup JSON array has zero IDs' ([bool]($cleanupEmptyRows.Rows.Length -eq 0 -and -not $cleanupEmptyRows.NestedArray))
  Assert-MessageRuntimeCheck 'single cleanup JSON row preserves ID field' ([bool]($cleanupSingleRows.Rows.Length -eq 1 -and $cleanupSingleRows.Rows[0].id -eq '11111111-1111-4111-8111-111111111111'))
  Assert-MessageRuntimeCheck 'nested cleanup JSON is detected and rejected' ([bool]$cleanupNestedRows.NestedArray)
  Assert-MessageRuntimeCheck 'cleanup UUID gate accepts canonical UUID only' ([bool]((Test-ValidUuid '11111111-1111-4111-8111-111111111111') -and -not (Test-ValidUuid '')))
  Write-Host 'PASS  Cleanup JSON row shape: empty, one, nested; canonical UUID gate'
  Write-Host 'PASS  Message JSON runtime: empty, one, two, nested, equal timestamp, idempotent retry, wrong sender/ID, extra rows'
  if((Get-MetricDelta 41 41) -ne 0 -or (Get-MetricDelta 41 42) -ne 1 -or (Get-MetricDelta 42 42) -ne 0){throw 'Metric counter delta self-test failed.'}
  Write-Host 'PASS  Metric counter delta helper: blocked=0, normal=+1, idempotent retry=0'
  Write-Host 'PASS  Message RPC created_at ASC and equal-timestamp UUID ASC tie-break'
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

    try {
  # Both active fixtures follow the app's draft -> owner-scoped publish path.
    # The trigger, not this test client, supplies published_at and expires_at.
    $activeRow=New-ActiveTestListing $a ('V453-MSG-'+$script:RunId.Substring(0,8)) 'Messaging TEST elanı'

    # Real authenticated A-to-B conversation and reply on the disposable public listing.
    $conversation=Rpc 'austa_open_listing_conversation' $b.Token @{p_source='vehicle';p_listing_id=$activeRow.id}
    Assert-Http 'İstifadəçi B A-nın TEST elanında söhbət açır' $conversation @(200)
    $conversationId=Parse-Json $conversation.Text
    if ($conversationId -is [hashtable]) {$conversationId=$conversationId.id}
    if (-not $conversationId) { throw 'Messaging RPC conversation ID qaytarmadı.' }
    $script:CreatedConversations.Add([pscustomobject]@{Id=[string]$conversationId;ListingId=[string]$activeRow.id;RunId=$script:RunId;Owner=$a})
    $anonOpen=Rpc 'austa_open_listing_conversation' $script:AnonKey @{p_source='vehicle';p_listing_id=$activeRow.id}
    Assert-DeniedMutation 'Anon istifadəçi söhbət yarada bilmir' $anonOpen @(400,401,403,404)
    $messageId=[guid]::NewGuid().ToString()
    $buyerMessageBody='V453 disposable '+$script:RunId
    $sent=Rpc 'austa_send_listing_message' $b.Token @{p_conversation_id=$conversationId;p_client_message_id=$messageId;p_body=$buyerMessageBody}
    Assert-Http 'B TEST mesajını göndərir' $sent @(200)
    $sentRows=@(Parse-Json $sent.Text)
    if ($sentRows.Count -ne 1 -or $sentRows[0].sender_id -ne $b.Id -or $sentRows[0].body -ne $buyerMessageBody -or -not $sentRows[0].message_id -or -not $sentRows[0].created_at) { throw 'Mesaj RPC response ID/sender/body/timestamp müqaviləsi yanlışdır.' }
    $buyerStored=$sentRows[0]
    $messageIdText=[string]$buyerStored.message_id
    if ($messageIdText -notmatch '^[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$') { throw 'Mesaj RPC valid message_id qaytarmadı.' }
    [void][DateTimeOffset]::Parse([string]$buyerStored.created_at)
    $replay=Rpc 'austa_send_listing_message' $b.Token @{p_conversation_id=$conversationId;p_client_message_id=$messageId;p_body=$buyerMessageBody}
    Assert-Http 'B eyni client_message_id ilə idempotent təkrar göndərir' $replay @(200)
    $replayRows=@(Parse-Json $replay.Text)
    if ($replayRows.Count -ne 1 -or $replayRows[0].message_id -ne $buyerStored.message_id -or $replayRows[0].sender_id -ne $b.Id -or $replayRows[0].body -ne $buyerMessageBody) { throw 'client_message_id təkrarı ikinci və ya fərqli mesaj yaratdı.' }
    $ownerRead=Rpc 'austa_get_listing_messages' $a.Token @{p_conversation_id=$conversationId}
    Assert-Http 'Elan sahibi A söhbəti oxuyur' $ownerRead @(200)
    $ownerMessages=@(Parse-Json $ownerRead.Text)
    if ($ownerMessages.Count -ne 1 -or $ownerMessages[0].message_id -ne $buyerStored.message_id -or $ownerMessages[0].sender_id -ne $b.Id -or $ownerMessages[0].body -ne $buyerMessageBody -or $ownerMessages[0].created_at -ne $buyerStored.created_at) { throw 'Satıcının DB-dən mesaj oxunuşu ID/sender/mətn/timestamp müqaviləsinə uyğun deyil.' }
    $ownerReplyBody='V453 reply '+$script:RunId
    $replyClientMessageId=[guid]::NewGuid().ToString()
    $reply=Rpc 'austa_send_listing_message' $a.Token @{p_conversation_id=$conversationId;p_client_message_id=$replyClientMessageId;p_body=$ownerReplyBody}
    Assert-Http 'A TEST cavabını göndərir' $reply @(200)
    $replyRows=@(Parse-Json $reply.Text)
    if ($replyRows.Count -ne 1 -or $replyRows[0].sender_id -ne $a.Id -or $replyRows[0].body -ne $ownerReplyBody -or -not $replyRows[0].message_id -or -not $replyRows[0].created_at) { throw 'Satıcı mesaj RPC response ID/sender/body/timestamp müqaviləsi yanlışdır.' }
    $sellerStored=$replyRows[0]
    if ($sellerStored.message_id -eq $buyerStored.message_id) { throw 'Alıcı və satıcı mesajları eyni message_id istifadə etdi.' }
    [void][DateTimeOffset]::Parse([string]$sellerStored.created_at)
    $buyerRead=Rpc 'austa_get_listing_messages' $b.Token @{p_conversation_id=$conversationId}
    Assert-Http 'Alıcı B cavabı oxuyur' $buyerRead @(200)
    $expectedFirst=$buyerStored; $expectedSecond=$sellerStored
    if ((Compare-MessageOrder $expectedFirst $expectedSecond) -gt 0) { $swap=$expectedFirst; $expectedFirst=$expectedSecond; $expectedSecond=$swap }
    $buyerDiagnostics=Get-MessageContractDiagnostics $buyerRead.Text $expectedFirst $expectedSecond
    if ($buyerDiagnostics.ActualCount -ne 2 -or $buyerDiagnostics.NestedArray) { Write-MessageContractDiagnostics $buyerDiagnostics; throw 'Alıcı söhbətdə gözlənilən iki DB mesajını oxumadı.' }
    $buyerMessageResponse=Read-MessageJson $buyerRead.Text
    if($buyerMessageResponse.RootType -ne 'Array' -or $buyerMessageResponse.NestedArray){Write-MessageContractDiagnostics $buyerDiagnostics;throw 'Alıcı mesaj RPC flat JSON array qaytarmadı.'}
    $buyerMessages=$buyerMessageResponse.Rows
    $actualMessageKeys=@($buyerMessages | ForEach-Object { [string]$_.message_id })
    $expectedMessageKeys=@([string]$expectedFirst.message_id,[string]$expectedSecond.message_id)
    if (($actualMessageKeys -join ',') -ne ($expectedMessageKeys -join ',') -or
        $buyerMessages[0].sender_id -ne $expectedFirst.sender_id -or $buyerMessages[0].body -ne $expectedFirst.body -or $buyerMessages[0].created_at -ne $expectedFirst.created_at -or
        $buyerMessages[1].sender_id -ne $expectedSecond.sender_id -or $buyerMessages[1].body -ne $expectedSecond.body -or $buyerMessages[1].created_at -ne $expectedSecond.created_at) {
      Write-MessageContractDiagnostics $buyerDiagnostics
      throw 'Alıcının DB mesajları RPC ORDER BY created_at ASC, message_id ASC kontraktına uyğun deyil; məzmun və identifikatorlar loglanmadı.'
    }
    $thirdRead=Rpc 'austa_get_listing_messages' $c.Token @{p_conversation_id=$conversationId}
    Assert-DeniedMutation 'Üçüncü TEST istifadəçisi söhbəti oxuya bilmir' $thirdRead @(400,401,403)
    $thirdSend=Rpc 'austa_send_listing_message' $c.Token @{p_conversation_id=$conversationId;p_client_message_id=[guid]::NewGuid().ToString();p_body=('forbidden '+$script:RunId)}
    Assert-DeniedMutation 'Üçüncü TEST istifadəçisi söhbətə yaza bilmir' $thirdSend @(400,401,403)
    $anonRead=Rpc 'austa_get_listing_messages' $script:AnonKey @{p_conversation_id=$conversationId}
    Assert-DeniedMutation 'Anon istifadəçi söhbət mesajlarını oxuya bilmir' $anonRead @(400,401,403,404)
    $anonSend=Rpc 'austa_send_listing_message' $script:AnonKey @{p_conversation_id=$conversationId;p_client_message_id=[guid]::NewGuid().ToString();p_body=('anon forbidden '+$script:RunId)}
    Assert-DeniedMutation 'Anon istifadəçi söhbətə mesaj yaza bilmir' $anonSend @(400,401,403,404)
    $afterThirdParty=Rpc 'austa_get_listing_messages' $b.Token @{p_conversation_id=$conversationId}
    Assert-Http 'Üçüncü istifadəçi rəddindən sonra mesajlar dəyişməyib' $afterThirdParty @(200)
    $afterMessageResponse=Read-MessageJson $afterThirdParty.Text
    if($afterMessageResponse.RootType -ne 'Array' -or $afterMessageResponse.NestedArray){Write-MessageContractDiagnostics (Get-MessageContractDiagnostics $afterThirdParty.Text $expectedFirst $expectedSecond);throw 'Mesajların sonrakı oxunuşu flat JSON array qaytarmadı.'}
    $afterRows=$afterMessageResponse.Rows
    $afterKeys=@($afterRows | ForEach-Object { [string]$_.message_id })
    if ($afterRows.Count -ne 2 -or ($afterKeys -join ',') -ne ($expectedMessageKeys -join ',') -or
        $afterRows[0].sender_id -ne $expectedFirst.sender_id -or $afterRows[0].body -ne $expectedFirst.body -or
        $afterRows[1].sender_id -ne $expectedSecond.sender_id -or $afterRows[1].body -ne $expectedSecond.body) { throw 'Anon/üçüncü istifadəçi rəddindən sonra söhbətin saxlanmış iki mesajı dəyişib.' }


    $script:SectionResults.Add('Messaging E2E: PASS')
    Write-Host 'SECTION PASS  Messaging E2E'
  } catch {
    Register-SectionFailure 'Messaging E2E' $_ @('Messaging: message persistence/order/participant assertions')
  }

  try {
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
    if (-not $orderData.id -or $orderData.customer_id -ne $a.Id -or $orderData.client_order_id -ne $orderRequest.client_order_id) { throw 'TEST service order ID/customer/client-order kontraktı uyğun deyil.' }
    $script:CreatedOrders.Add([pscustomobject]@{Id=$orderData.id;Owner=$a.Id})
    $orders = Invoke-TestApi 'GET' ($script:RenderUrl+'/service-orders') $script:AnonKey $a.Token $null $null
    Assert-Http 'TEST service order oxunur' $orders @(200)
    $ownOrders=@((Parse-Json $orders.Text).orders)
    $ownMatch=@($ownOrders | Where-Object { $_.id -eq $orderData.id -and $_.customer_id -eq $a.Id -and $_.client_order_id -eq $orderRequest.client_order_id })
    if ($ownMatch.Count -ne 1) { throw 'Customer öz service order-ini owner scope ilə oxuya bilmədi.' }
    $otherOrders = Invoke-TestApi 'GET' ($script:RenderUrl+'/service-orders') $script:AnonKey $b.Token $null $null
    Assert-Http 'Digər TEST istifadəçisinin order siyahısı izolə olunur' $otherOrders @(200)
    $foreignOrderRows=@((Parse-Json $otherOrders.Text).orders)
    if (@($foreignOrderRows | Where-Object { $_.id -eq $orderData.id }).Count -gt 0) { throw 'Cross-user service order sızması aşkarlandı.' }
    $foreignCancel=Invoke-TestApi 'PATCH' ($script:RenderUrl+'/service-orders/'+$orderData.id+'/cancel') $script:AnonKey $b.Token @{reason='V453 cross-user denial probe'} $null
    Assert-DeniedMutation 'Başqa TEST istifadəçisi service order-i ləğv edə bilmir' $foreignCancel @(400,401,403,404)
    $stillPending=Invoke-TestApi 'GET' ($script:RenderUrl+'/service-orders') $script:AnonKey $a.Token $null $null
    Assert-Http 'Cross-user cancel rəddindən sonra order saxlanıb' $stillPending @(200)
    $pendingMatch=@(@((Parse-Json $stillPending.Text).orders) | Where-Object { $_.id -eq $orderData.id -and $_.customer_id -eq $a.Id -and $_.status -eq 'pending' })
    if ($pendingMatch.Count -ne 1) { throw 'Cross-user cancel cəhdindən sonra order dəyişib və ya sahibdən gizlənib.' }
    $cancel = Invoke-TestApi 'PATCH' ($script:RenderUrl+'/service-orders/'+$orderData.id+'/cancel') $script:AnonKey $a.Token @{reason='V453 disposable E2E cleanup'} $null
    Assert-Http 'TEST service order ləğv edilir; ödəniş və dispatch edilmir' $cancel @(200)
    $cancelData=Parse-Json $cancel.Text
    if (-not $cancelData.order -or $cancelData.order.id -ne $orderData.id -or $cancelData.order.customer_id -ne $a.Id -or $cancelData.order.status -ne 'cancelled') { throw 'Service order cancel response status/owner kontraktı yanlışdır.' }


    $script:SectionResults.Add('Service orders: PASS')
    Write-Host 'SECTION PASS  Service orders'
  } catch {
    Register-SectionFailure 'Service orders' $_ @('Service order owner/read/cancel assertions')
  }

  try {
  # Public charging data and view allowlist checks, anon and authenticated.
    $stationFields = @('id','company_id','brand_name','logo_path','about','station_name','city','district','address','latitude','longitude','max_power_kw','price_per_kwh','price_currency','price_unit','contact_phone','supports_reservation','cancellation_policy','availability_label','connectors','opening_hours','approved_image_paths','approved_at')
    foreach ($identity in @(@{Name='anon';Token=$script:AnonKey},@{Name='authenticated';Token=$a.Token})) {
      $stations = Rest 'charging_public_stations?select=*' $identity.Token
      Assert-Http ($identity.Name+' charging_public_stations view') $stations @(200)
      $stationDocument=Read-JsonRows $stations.Text
      if($stationDocument.NestedArray){throw ($identity.Name+' charging public station view nested array qaytardı.')}
      Assert-ViewFields ($identity.Name+' charging_public_stations məxfilik') $stationDocument.Rows $stationFields
      $providers = Rest 'public_service_provider_listings?select=*' $identity.Token
      Assert-Http ($identity.Name+' public_service_provider_listings view') $providers @(200)
      $providerFields = @('id','owner_id','provider_type','status','title','name','phone','message_contact','specialty','services','about','experience','working_hours','region','district','address','latitude','longitude','rating','reviews_count','promotion_type','promotion_started_at','promotion_until','last_boosted_at','created_at','updated_at','published_at','details','seller_profile_id')
      $providerDocument=Read-JsonRows $providers.Text
      if($providerDocument.NestedArray){throw ($identity.Name+' public provider view nested array qaytardı.')}
      $providerRows=$providerDocument.Rows
      Assert-ViewFields ($identity.Name+' provider listing məxfilik') $providerRows $providerFields
      foreach ($providerRow in $providerRows) { if ($null -ne $providerRow.owner_id -or $null -ne $providerRow.message_contact -or $null -ne $providerRow.district) { throw ($identity.Name+' public provider view private owner fields leaked.') } }
    }

    # Public charging plans/stations are read-only here. Payment RPCs are never called.
    $plans = Rest 'charging_subscription_plans?is_active=eq.true&select=plan_code,display_name,monthly_price_minor,trial_days,min_stations,max_stations,reservation_commission_bps' $a.Token
    Assert-Http 'Charging abunə planları — authenticated read' $plans @(200)
    $anonPlans = Rest 'charging_subscription_plans?is_active=eq.true&select=plan_code' $script:AnonKey
    Assert-Http 'Charging aktiv planlar — public anon read' $anonPlans @(200)
    $publicPlanDocument=Read-JsonRows $anonPlans.Text
    $authenticatedPlanDocument=Read-JsonRows $plans.Text
    if ($publicPlanDocument.NestedArray -or $publicPlanDocument.Rows.Length -eq 0) { throw 'Anon public plan response boş və ya nested JSON-dur.' }
    if ($authenticatedPlanDocument.NestedArray -or $authenticatedPlanDocument.Rows.Length -eq 0) { throw 'Authenticated public plan response boş və ya nested JSON-dur.' }
    Assert-ViewFields 'Charging plan public sütun allowlist-i' $authenticatedPlanDocument.Rows @('plan_code','display_name','monthly_price_minor','trial_days','min_stations','max_stations','reservation_commission_bps')
    Assert-ViewFields 'Charging anon plan public sütun allowlist-i' $publicPlanDocument.Rows @('plan_code')


    $script:SectionResults.Add('Public views: PASS')
    Write-Host 'SECTION PASS  Public views'
  } catch {
    Register-SectionFailure 'Public views' $_ @('Public view response and field allowlist assertions')
  }

  try {
  # Metric RPC probes use disposable/public listing only. Client IDs and forged header
    # values rotate; request body never contains a trusted identity.
    $metricListingRow=New-ActiveTestListing $c ('V453-METRIC-'+$script:RunId.Substring(0,8)) 'Metric TEST elanı'
    $metricListing=$metricListingRow.id
    $fake1=[guid]::NewGuid().ToString();$fake2=[guid]::NewGuid().ToString()
    # The STABLE metadata RPC is read-only; record_listing_detail_view mutates.
    $baseCount=Get-MetricCounter 'Anon metric baseline — read-only metadata RPC' $script:AnonKey $metricListing
    $spoof1=Rpc 'austa_record_listing_detail_view' $script:AnonKey @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=$fake1} $script:AnonKey @{ 'cf-connecting-ip'='198.51.100.111' }
    Assert-GatewaySpoofBlocked 'Anon metric — saxta gateway header #1' $spoof1 $baseCount
    $afterSpoof1=Get-MetricCounter 'Anon metric after spoof #1 — read-only' $script:AnonKey $metricListing
    Assert-MetricCounterDelta 'Blocked spoof #1' $baseCount $afterSpoof1 0
    $spoof2=Rpc 'austa_record_listing_detail_view' $script:AnonKey @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=$fake2} $script:AnonKey @{ 'cf-connecting-ip'='203.0.113.222' }
    Assert-GatewaySpoofBlocked 'Anon metric — visitor rotation ilə saxta gateway header #2' $spoof2 $baseCount
    $afterSpoof2=Get-MetricCounter 'Anon metric after spoof #2 — read-only' $script:AnonKey $metricListing
    Assert-MetricCounterDelta 'Blocked spoof #2' $afterSpoof1 $afterSpoof2 0

    # A legal anonymous mutation must add exactly one view to this fresh TEST listing.
    $normalAfterSpoof=Rpc 'austa_record_listing_detail_view' $script:AnonKey @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=$fake1}
    Assert-Http 'Anon metric normal listing mutation' $normalAfterSpoof @(200)
    $normalRpcCount=[long](Parse-Json $normalAfterSpoof.Text)
    $afterNormal=Get-MetricCounter 'Anon metric after normal mutation — read-only' $script:AnonKey $metricListing
    Assert-MetricCounterDelta 'Normal anonymous view' $afterSpoof2 $afterNormal 1
    if($normalRpcCount -ne $afterNormal){throw 'Normal metric RPC count response read-only DB count ilə uyğun gəlmədi.'}
    # Client visitor IDs are not authority; rotating the supplied ID remains idempotent.
    $normalRotated=Rpc 'austa_record_listing_detail_view' $script:AnonKey @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=$fake2}
    Assert-Http 'Anon metric visitor ID rotation retry' $normalRotated @(200)
    $afterRotation=Get-MetricCounter 'Anon metric after visitor ID rotation — read-only' $script:AnonKey $metricListing
    Assert-MetricCounterDelta 'Anonymous visitor ID rotation/idempotency' $afterNormal $afterRotation 0
    if([long](Parse-Json $normalRotated.Text) -ne $afterRotation){throw 'Visitor ID rotasiyası normal anon counter-i dəyişdirdi.'}
    $firstCount=$afterRotation
    $script:Passed++

    # The TEST egress may legitimately use multiple Cloudflare source addresses.
    # Therefore anonymous parallel sockets are not a same-visitor test. Keep the
    # anonymous gateway/rotation checks above, and stress atomic dedup with the
    # server-verified auth.uid() identity, independent of caller visitor IDs.
    foreach($batchCount in @(2,10,24,50)){
      try {
        $parallelRow=New-ActiveTestListing $c ('V453-AUTH-PAR-'+$batchCount+'-'+$script:RunId.Substring(0,8)) ('Authenticated metric parallel '+$batchCount)
        $parallelListing=[string]$parallelRow.id
        $parallelBaseline=Get-MetricCounter ('Authenticated parallel '+$batchCount+' baseline — read-only') $script:AnonKey $parallelListing
        $tasks=[System.Collections.Generic.List[System.Threading.Tasks.Task[System.Net.Http.HttpResponseMessage]]]::new()
        for($i=0;$i -lt $batchCount;$i++){
          $req=[System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::Post,($script:SupabaseUrl+'/rest/v1/rpc/austa_record_listing_detail_view'))
          [void]$req.Headers.TryAddWithoutValidation('apikey',$script:AnonKey)
          [void]$req.Headers.TryAddWithoutValidation('Authorization',('Bearer '+$a.Token))
          $json=ConvertTo-Json -Compress @{p_source='vehicle';p_listing_id=$parallelListing;p_visitor_id=[guid]::NewGuid().ToString()}
          $req.Content=[System.Net.Http.StringContent]::new($json,[Text.Encoding]::UTF8,'application/json')
          $tasks.Add($script:Http.SendAsync($req))
        }
        $parallelResponses=[System.Threading.Tasks.Task]::WhenAll($tasks).GetAwaiter().GetResult()
        $badResponses=@($parallelResponses|Where-Object{[int]$_.StatusCode -ne 200})
        if(@($parallelResponses).Count -ne $batchCount -or $badResponses.Count -gt 0){throw ('Authenticated parallel batch size '+$batchCount+' returned '+$badResponses.Count+' non-200 responses.')}
        $parallelAfter=Get-MetricCounter ('Authenticated parallel '+$batchCount+' after — read-only') $script:AnonKey $parallelListing
        Assert-MetricCounterDelta ('Authenticated atomic dedup '+$batchCount+' parallel requests, auth.uid()') $parallelBaseline $parallelAfter 1
        Write-Host ('PASS  Authenticated same-identity parallel batch size='+$batchCount)
        $script:SectionResults.Add(('Visitor ID concurrency '+$batchCount+': PASS'))
      } catch {
        Register-SectionFailure ('Visitor ID concurrency '+$batchCount) $_ @('Only the failed authenticated parallel batch')
      }
    }

    # The same authenticated identity viewing different listings counts once per
    # listing, even when both first-view requests run concurrently.
    try {
      $multiListingRows=@()
      for($i=0;$i -lt 2;$i++){
        $multiListingRows+=New-ActiveTestListing $c ('V453-AUTH-MULTI-'+$i+'-'+$script:RunId.Substring(0,8)) ('Authenticated multi-listing '+$i)
      }
      $multiBaselines=@()
      foreach($row in $multiListingRows){$multiBaselines+=Get-MetricCounter 'Authenticated multi-listing baseline — read-only' $script:AnonKey ([string]$row.id)}
      $multiTasks=[System.Collections.Generic.List[System.Threading.Tasks.Task[System.Net.Http.HttpResponseMessage]]]::new()
      foreach($row in $multiListingRows){
        for($i=0;$i -lt 2;$i++){
          $req=[System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::Post,($script:SupabaseUrl+'/rest/v1/rpc/austa_record_listing_detail_view'))
          [void]$req.Headers.TryAddWithoutValidation('apikey',$script:AnonKey)
          [void]$req.Headers.TryAddWithoutValidation('Authorization',('Bearer '+$a.Token))
          $json=ConvertTo-Json -Compress @{p_source='vehicle';p_listing_id=[string]$row.id;p_visitor_id=[guid]::NewGuid().ToString()}
          $req.Content=[System.Net.Http.StringContent]::new($json,[Text.Encoding]::UTF8,'application/json')
          $multiTasks.Add($script:Http.SendAsync($req))
        }
      }
      $multiResponses=[System.Threading.Tasks.Task]::WhenAll($multiTasks).GetAwaiter().GetResult()
      $multiBad=@($multiResponses|Where-Object{[int]$_.StatusCode -ne 200})
      if(@($multiResponses).Count -ne 4 -or $multiBad.Count -gt 0){throw 'Authenticated parallel requests across different listings returned non-200.'}
      for($i=0;$i -lt $multiListingRows.Count;$i++){
        $multiAfter=Get-MetricCounter 'Authenticated multi-listing after — read-only' $script:AnonKey ([string]$multiListingRows[$i].id)
        Assert-MetricCounterDelta ('Same auth.uid() across distinct listing '+($i+1)) $multiBaselines[$i] $multiAfter 1
      }
      $script:SectionResults.Add('Visitor ID same identity/different listings: PASS')
      Write-Host 'PASS  Same auth.uid() counts once per distinct listing under parallel requests'
    } catch {
      Register-SectionFailure 'Visitor ID same identity/different listings' $_ @('Only the failed multi-listing concurrency check')
    }

    # Authenticated users sharing one gateway IP remain independently identified by auth.uid().
    $beforeAuthA=Get-MetricCounter 'Authenticated metric A baseline — read-only' $a.Token $metricListing
    $authOne=Rpc 'austa_record_listing_detail_view' $a.Token @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=$fake1}
    Assert-Http 'Authenticated A normal listing view' $authOne @(200)
    $authCount1=[long](Parse-Json $authOne.Text)
    $afterAuthA=Get-MetricCounter 'Authenticated metric A after mutation — read-only' $a.Token $metricListing
    Assert-MetricCounterDelta 'Authenticated A identity' $beforeAuthA $afterAuthA 1
    if($authCount1 -ne $afterAuthA){throw 'Authenticated A RPC count cavabı read-only DB count ilə uyğun gəlmədi.'}
    $beforeAuthB=$afterAuthA
    $authTwo=Rpc 'austa_record_listing_detail_view' $b.Token @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=$fake2}
    Assert-Http 'Authenticated B normal listing view on same gateway IP' $authTwo @(200)
    $authCount2=[long](Parse-Json $authTwo.Text)
    $afterAuthB=Get-MetricCounter 'Authenticated metric B after mutation — read-only' $b.Token $metricListing
    Assert-MetricCounterDelta 'Authenticated B on shared IP uses auth.uid()' $beforeAuthB $afterAuthB 1
    if($authCount2 -ne $afterAuthB){throw 'Authenticated B RPC count cavabı read-only DB count ilə uyğun gəlmədi.'}
    $authRotated=Rpc 'austa_record_listing_detail_view' $b.Token @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=[guid]::NewGuid().ToString()}
    Assert-Http 'Authenticated B visitor ID rotation regression' $authRotated @(200)
    $afterAuthRotation=Get-MetricCounter 'Authenticated B after visitor ID rotation — read-only' $b.Token $metricListing
    Assert-MetricCounterDelta 'Authenticated visitor ID rotation/idempotency' $afterAuthB $afterAuthRotation 0
    if([long](Parse-Json $authRotated.Text) -ne $afterAuthRotation){throw 'Authenticated visitor ID rotasiyası count cavabını dəyişdirdi.'}
    $script:Passed++; Write-Host 'PASS  Ortaq gateway IP-də auth.uid() fərqi və visitor ID rotasiyasına davamlılıq'
    $ownerMetric=Rpc 'austa_record_listing_detail_view' $c.Token @{p_source='vehicle';p_listing_id=$metricListing;p_visitor_id=[guid]::NewGuid().ToString()}
    Assert-Http 'Elan sahibinin öz baxışı counter-i artırmır' $ownerMetric @(200)
    $afterOwnerMetric=Get-MetricCounter 'Owner self-view after mutation — read-only' $c.Token $metricListing
    Assert-MetricCounterDelta 'Elan sahibinin öz baxışı' $afterAuthRotation $afterOwnerMetric 0
    if([long](Parse-Json $ownerMetric.Text) -ne $afterOwnerMetric){throw 'Elan sahibinin RPC count cavabı read-only counter ilə uyğun gəlmədi.'}
    # Private quota helper must remain inaccessible through public PostgREST.
    $helper = Rpc 'v453_consume_metric_quota' $script:AnonKey @{p_metric_kind='listing';p_identity_id=$fake1;p_limit=240}
    Assert-Http 'Anon private quota helper denial' $helper @(400,401,403,404)


    $script:SectionResults.Add('Visitor ID: PASS')
    Write-Host 'SECTION PASS  Visitor ID'
  } catch {
    Register-SectionFailure 'Visitor ID' $_ @('Visitor identity/quota/concurrency assertions')
  }

  try {
  # TEST charging registration/station flow uses synthetic legal data and a private TEST document.
    # Registration is non-payment; the unverified company must be denied plan changes.
    $chargingPlans=Rest 'charging_subscription_plans?is_active=eq.true&select=plan_code,display_name,monthly_price_minor,trial_days,min_stations,max_stations,reservation_commission_bps' $a.Token
    Assert-Http 'Charging planları — authenticated read for registration' $chargingPlans @(200)
    $planDocument=Read-JsonRows $chargingPlans.Text
    if ($planDocument.NestedArray -or $planDocument.Rows.Length -eq 0) { throw 'Aktiv TEST charging plan response boş və ya nested JSON-dur.' }
    $planCode=[string]$planDocument.Rows[0].plan_code
    $docPath=$a.Id+'/'+$script:RunId+'/charging-document.png'
    $docUpload=Invoke-RawApi 'POST' ($script:SupabaseUrl+'/storage/v1/object/charging-company-documents/'+$docPath) $script:AnonKey $a.Token $png 'image/png'
    Assert-Http 'TEST charging private document upload' $docUpload @(200,201)
    $script:StorageObjects.Add([pscustomobject]@{Bucket='charging-company-documents';Path=$docPath;Token=$a.Token})
    $chargingDocumentOwnerRead=Invoke-TestApi 'GET' ($script:SupabaseUrl+'/storage/v1/object/charging-company-documents/'+$docPath) $script:AnonKey $a.Token $null $null
    Assert-Http 'Charging private document owner read' $chargingDocumentOwnerRead @(200)
    $chargingDocumentForeignRead=Invoke-TestApi 'GET' ($script:SupabaseUrl+'/storage/v1/object/charging-company-documents/'+$docPath) $script:AnonKey $b.Token $null $null
    Assert-Http 'Charging private document cross-user denial' $chargingDocumentForeignRead @(400,401,403,404)
    $taxId=([long](Get-Random -Minimum 1000000000 -Maximum 1999999999)).ToString()
    $register=Rpc 'register_charging_company' $a.Token @{
      p_legal_name=('V453 QA '+$script:RunId);p_tax_id=$taxId;p_brand_name=('V453 QA '+$script:RunId)
      p_contact_person='TEST QA';p_work_phone='+994000000000';p_contact_email=$a.Email
      p_logo_path=$null;p_about='Disposable TEST E2E only';p_legal_document_path=$docPath;p_plan_code=$planCode;p_accept_terms=$true
    }
    Assert-Http 'Charging TEST company registration (no payment)' $register @(200)
    $companyId=[string](Parse-Json $register.Text)
    if (-not (Test-ValidUuid $companyId)) { throw 'Charging registration etibarlı company UUID qaytarmadı; cleanup ID qeydiyyata alınmadı.' }
    $script:CreatedCompanies.Add([pscustomobject]@{Id=$companyId;Owner=$a.Id})
    $companyOwnerRead=Rest ('charging_companies?id=eq.'+$companyId+'&select=id,owner_id,status,requested_plan_code') $a.Token
    Assert-Http 'Charging şirkəti owner-scope oxunur' $companyOwnerRead @(200)
    $companyOwnerDocument=Read-JsonRows $companyOwnerRead.Text
    if ($companyOwnerDocument.NestedArray -or $companyOwnerDocument.Rows.Length -ne 1) { throw ('Charging company owner response rows='+$companyOwnerDocument.Rows.Length+' nested='+$companyOwnerDocument.NestedArray) }
    $companyOwnerRows=$companyOwnerDocument.Rows
    if ($companyOwnerRows[0].id -ne $companyId -or $companyOwnerRows[0].owner_id -ne $a.Id -or $companyOwnerRows[0].status -ne 'pending_verification') { throw 'Charging company owner/status scope müqaviləsi yanlışdır.' }
    if ($a.Id -eq $b.Id -or $a.Token -eq $b.Token) { throw 'İzolyasiya edilmiş TEST istifadəçiləri eyni Auth identity/token aldı.' }
    $companyForeignRead=Rest ('charging_companies?id=eq.'+$companyId+'&select=id,owner_id,status') $b.Token
    Assert-Http 'Başqa TEST istifadəçisi charging şirkətini görə bilmir' $companyForeignRead @(200)
    $foreignCompanyDocument=Read-JsonRows $companyForeignRead.Text
    if ($foreignCompanyDocument.NestedArray -or $foreignCompanyDocument.Rows.Length -gt 0) {
      $sameOwner=[bool]($foreignCompanyDocument.Rows | Where-Object { $_.owner_id -eq $a.Id })
      throw ('Charging cross-user read contract pozuldu: rows='+$foreignCompanyDocument.Rows.Length+'; root='+$foreignCompanyDocument.RootType+'; b_identity_distinct='+[bool]($a.Id -ne $b.Id)+'; returned_owner_matches_a='+$sameOwner)
    }
    $foreignStationCreate=Rpc 'create_charging_station' $b.Token @{
      p_company_id=$companyId;p_station=@{station_name=('FORBIDDEN '+$script:RunId);city='Bakı';district='TEST';address='TEST-only';latitude=40.4093;longitude=49.8671;max_power_kw=22;price_per_kwh=0.1;contact_phone='+994000000000';supports_reservation=$false;cancellation_policy='TEST'}
      p_device_name='FORBIDDEN';p_connector_types=@('Type 2')
    }
    Assert-DeniedMutation 'Başqa TEST istifadəçisi charging station yarada bilmir' $foreignStationCreate @(400,401,403)
    $station=Rpc 'create_charging_station' $a.Token @{
      p_company_id=$companyId
      p_station=@{station_name=('V453 TEST '+$script:RunId);city='Bakı';district='TEST';address='TEST-only location';latitude=40.4093;longitude=49.8671;max_power_kw=22;price_per_kwh=0.1;contact_phone='+994000000000';supports_reservation=$false;cancellation_policy='TEST'}
      p_device_name='V453 TEST device';p_connector_types=@('Type 2')
    }
    Assert-Http 'Charging station TEST create (draft)' $station @(200)
    $stationId=[string](Parse-Json $station.Text)
    if (-not (Test-ValidUuid $stationId)) { throw 'Charging station etibarlı UUID qaytarmadı; cleanup ID qeydiyyata alınmadı.' }
    $stationRows=Rest ('charging_stations?id=eq.'+$stationId+'&company_id=eq.'+$companyId+'&select=id,company_id,station_name,moderation_status') $a.Token
    Assert-Http 'Charging station owner read' $stationRows @(200)
    $stationDocument=Read-JsonRows $stationRows.Text
    if($stationDocument.NestedArray -or $stationDocument.Rows.Length -ne 1){throw ('Charging station owner row count yanlışdır: rows='+$stationDocument.Rows.Length+' nested='+$stationDocument.NestedArray)}
    $ownerStationRow=$stationDocument.Rows[0]
    if($ownerStationRow.id -ne $stationId -or $ownerStationRow.company_id -ne $companyId -or $ownerStationRow.moderation_status -ne 'draft'){throw 'Charging station owner ID/company/draft status uyğunluğu yanlışdır.'}
    $foreignStation=Rest ('charging_stations?id=eq.'+$stationId+'&select=id') $b.Token
    Assert-Http 'Başqa owner charging station görə bilmir' $foreignStation @(200)
    $foreignStationDocument=Read-JsonRows $foreignStation.Text
    if($foreignStationDocument.NestedArray -or $foreignStationDocument.Rows.Length -ne 0){$foreignOwnerMatches=[bool]($foreignStationDocument.Rows|Where-Object{$_.company_id -eq $companyId});throw ('Charging station cross-user read contract pozuldu: rows='+$foreignStationDocument.Rows.Length+' root='+$foreignStationDocument.RootType+' owner_match='+$foreignOwnerMatches)}
    $deviceResult=Rest ('charging_devices?station_id=eq.'+$stationId+'&select=id,station_id,device_name') $a.Token
    Assert-Http 'Charging device owner read' $deviceResult @(200)
    $deviceDocument=Read-JsonRows $deviceResult.Text
    if($deviceDocument.NestedArray -or $deviceDocument.Rows.Length -ne 1 -or $deviceDocument.Rows[0].station_id -ne $stationId){throw ('Charging device owner row contract pozuldu: rows='+$deviceDocument.Rows.Length+' nested='+$deviceDocument.NestedArray)}
    $deviceId=[string]$deviceDocument.Rows[0].id
    if(-not (Test-ValidUuid $deviceId)){throw 'Charging device owner response etibarlı ID qaytarmadı.'}
    $foreignDeviceResult=Rest ('charging_devices?station_id=eq.'+$stationId+'&select=id') $b.Token
    Assert-Http 'Charging device cross-user denial' $foreignDeviceResult @(200)
    $foreignDeviceDocument=Read-JsonRows $foreignDeviceResult.Text
    if($foreignDeviceDocument.NestedArray -or $foreignDeviceDocument.Rows.Length -ne 0){throw ('Charging device cross-user read contract pozuldu: rows='+$foreignDeviceDocument.Rows.Length)}
    $connectorResult=Rest ('charging_connectors?device_id=eq.'+$deviceId+'&select=id,device_id,connector_type') $a.Token
    Assert-Http 'Charging connector owner read' $connectorResult @(200)
    $connectorDocument=Read-JsonRows $connectorResult.Text
    if($connectorDocument.NestedArray -or $connectorDocument.Rows.Length -ne 1 -or $connectorDocument.Rows[0].device_id -ne $deviceId -or $connectorDocument.Rows[0].connector_type -ne 'Type 2'){throw ('Charging connector owner contract pozuldu: rows='+$connectorDocument.Rows.Length+' nested='+$connectorDocument.NestedArray)}
    $foreignConnectorResult=Rest ('charging_connectors?device_id=eq.'+$deviceId+'&select=id') $b.Token
    Assert-Http 'Charging connector cross-user denial' $foreignConnectorResult @(200)
    $foreignConnectorDocument=Read-JsonRows $foreignConnectorResult.Text
    if($foreignConnectorDocument.NestedArray -or $foreignConnectorDocument.Rows.Length -ne 0){throw ('Charging connector cross-user read contract pozuldu: rows='+$foreignConnectorDocument.Rows.Length)}
    $ownerReservationResult=Rest ('charging_reservations?station_id=eq.'+$stationId+'&select=id,station_id,status') $a.Token
    Assert-Http 'Charging reservation owner/operator read — empty draft station' $ownerReservationResult @(200)
    $ownerReservationDocument=Read-JsonRows $ownerReservationResult.Text
    if($ownerReservationDocument.NestedArray -or $ownerReservationDocument.Rows.Length -ne 0){throw 'Boş draft TEST stansiyasında gözlənilməyən reservation mövcuddur.'}
    $foreignReservationResult=Rest ('charging_reservations?station_id=eq.'+$stationId+'&select=id,station_id') $b.Token
    Assert-Http 'Charging reservation cross-user read — empty draft station' $foreignReservationResult @(200)
    $foreignReservationDocument=Read-JsonRows $foreignReservationResult.Text
    if($foreignReservationDocument.NestedArray -or $foreignReservationDocument.Rows.Length -ne 0){throw ('Charging reservation cross-user scope pozuldu: rows='+$foreignReservationDocument.Rows.Length)}
    $planDenied=Rpc 'request_charging_plan_change' $a.Token @{p_company_id=$companyId;p_plan_code=$planCode;p_request_type='change_plan'}
    Assert-Http 'Təsdiqlənməmiş charging şirkətində ödənişsiz plan dəyişikliyi rədd edilir' $planDenied @(400,403)
    $subscriptions=Rest ('charging_subscriptions?company_id=eq.'+$companyId+'&select=id,status,source,monthly_price_minor') $a.Token
    Assert-Http 'Charging subscription owner-scope read' $subscriptions @(200)
    $subscriptionDocument=Read-JsonRows $subscriptions.Text
    if($subscriptionDocument.NestedArray -or $subscriptionDocument.Rows.Length -ne 0){throw ('TEST registration subscription/payment yaratdı: rows='+$subscriptionDocument.Rows.Length)}
    $foreignSubscriptions=Rest ('charging_subscriptions?company_id=eq.'+$companyId+'&select=id,company_id,status') $b.Token
    Assert-Http 'Charging subscription cross-user denial' $foreignSubscriptions @(200)
    $foreignSubscriptionDocument=Read-JsonRows $foreignSubscriptions.Text
    if($foreignSubscriptionDocument.NestedArray -or $foreignSubscriptionDocument.Rows.Length -ne 0){throw ('Charging subscription cross-user scope pozuldu: rows='+$foreignSubscriptionDocument.Rows.Length)}
    $script:Passed++; Write-Host 'PASS  TEST charging flow-da real ödəniş/subscription yaranmadı'


    $script:SectionResults.Add('Charging: PASS')
    Write-Host 'SECTION PASS  Charging'
  } catch {
    Register-SectionFailure 'Charging' $_ @('Charging registration/station/subscription owner-scope assertions')
  }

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
foreach($section in $script:SectionResults){Write-Host ('SECTION RESULT  '+$section)}
Write-Host ('Nəticə: ' + $script:Passed + ' PASS, ' + $script:Failures.Count + ' E2E FAIL, ' + $script:CleanupFailures.Count + ' CLEANUP FAIL')
if ($script:PrimaryFailure) { Write-Host ('Əsas E2E xətası: ' + $script:PrimaryFailure) }
foreach ($cleanupFailure in $script:CleanupFailures) { Write-Host ('Açıq qalan cleanup: ' + $cleanupFailure) }
if ($script:Failures.Count -gt 0 -or $script:CleanupFailures.Count -gt 0) { exit 1 }
