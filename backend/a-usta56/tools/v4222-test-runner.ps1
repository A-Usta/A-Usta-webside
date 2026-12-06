# Secure Windows bootstrap for V4.22 TEST Auth actors. Compatible with Windows PowerShell 5.1 and PowerShell 7.
[CmdletBinding()]
param([switch]$SelfTest)
$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSVersion.Major -lt 5) { throw 'Windows PowerShell 5.1 or PowerShell 7 is required.' }
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) { throw 'Node.js is required.' }
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '../../../')).Path
$scriptPath = Join-Path $PSScriptRoot 'test-auth-bootstrap.mjs'
if ($SelfTest) {
  if (-not (Test-Path -LiteralPath $scriptPath -PathType Leaf)) { throw 'TEST auth bootstrap module is missing.' }
  $bootstrap = [IO.File]::ReadAllText($scriptPath)
  foreach ($actor in @('customer','mechanic','renter','rental_owner')) {
    if ($bootstrap -notmatch [regex]::Escape("`"$actor`"")) { throw "Expected TEST actor is missing: $actor" }
  }
  if ($bootstrap -notmatch [regex]::Escape('xnhxneziasqthkhhntkv')) { throw 'The allowlisted TEST project reference is missing.' }
  Write-Host 'V4.22.3 secure TEST runner self-test PASS (no network and no credentials).'
  exit 0
}
$credentialRoot = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'AUSTA-TEST-Credentials'
New-Item -ItemType Directory -Path $credentialRoot -Force | Out-Null
$env:AUSTA_TEST_CREDENTIAL_ROOT = $credentialRoot
$env:AUSTA_TEST_SUPABASE_URL = 'https://xnhxneziasqthkhhntkv.supabase.co'
$secret = Read-Host 'A-USTA TEST service-role key (gizli giriş)' -AsSecureString
$ptr = [IntPtr]::Zero
try {
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
  $env:AUSTA_TEST_SUPABASE_SERVICE_ROLE_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  $acl = New-Object System.Security.AccessControl.DirectorySecurity
  $owner = [Security.Principal.WindowsIdentity]::GetCurrent().User
  $acl.SetAccessRuleProtection($true,$false)
  $acl.SetOwner($owner)
  $rule = New-Object System.Security.AccessControl.FileSystemAccessRule($owner,'FullControl','ContainerInherit,ObjectInherit','None','Allow')
  $acl.SetAccessRule($rule)
  Set-Acl -LiteralPath $credentialRoot -AclObject $acl
  Push-Location $repoRoot
  try {
    & $node.Source $scriptPath
    if ($LASTEXITCODE -ne 0) { throw 'Secure TEST actor bootstrap failed; no secret values were printed.' }
    Write-Host 'TEST actor bootstrap completed. The runner stores credentials under the current Windows user profile with owner-only ACL.'
  } finally { Pop-Location }
} finally {
  $env:AUSTA_TEST_SUPABASE_SERVICE_ROLE_KEY = $null
  $env:AUSTA_TEST_SUPABASE_URL = $null
  $env:AUSTA_TEST_CREDENTIAL_ROOT = $null
  if ($ptr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
  if ($secret) { $secret.Dispose() }
}
