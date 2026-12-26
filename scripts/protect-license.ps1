$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$inputJson=[Console]::In.ReadToEnd() | ConvertFrom-Json
$entropy=[Text.Encoding]::UTF8.GetBytes('Standard Pro Video Studio license state v1')
$scope=[Security.Cryptography.DataProtectionScope]::CurrentUser
if($inputJson.mode -eq 'protect'){
 $bytes=[Text.Encoding]::UTF8.GetBytes([string]$inputJson.value)
 $protected=[Security.Cryptography.ProtectedData]::Protect($bytes,$entropy,$scope)
 [Console]::Write([Convert]::ToBase64String($protected))
}elseif($inputJson.mode -eq 'unprotect'){
 $bytes=[Convert]::FromBase64String([string]$inputJson.value)
 $plain=[Security.Cryptography.ProtectedData]::Unprotect($bytes,$entropy,$scope)
 [Console]::Write([Text.Encoding]::UTF8.GetString($plain))
}else{throw 'Invalid mode.'}

