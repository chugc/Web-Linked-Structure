$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Set-Location (Resolve-Path "$PSScriptRoot/../..")
$c = Get-Content data/lite-release.json -Raw | ConvertFrom-Json
$dist = Join-Path (Get-Location) 'desktop-lite/dist'
$build = Join-Path $dist 'windows-build'
$out = Join-Path $dist 'windows'
if (Test-Path $out) { Remove-Item $out -Recurse -Force }
New-Item -ItemType Directory -Force $out | Out-Null
# .NET Framework is an OS component: only compile the app and SDK adapters.
dotnet build desktop-lite/windows/HscLite.csproj -c Release -o $build -p:ContinuousIntegrationBuild=true
if ($LASTEXITCODE -ne 0) { throw 'Windows Lite build failed' }
foreach ($name in @("$($c.windows.assemblyName).exe", 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll')) {
    Copy-Item (Join-Path $build $name) $out
}
$config = Join-Path $build "$($c.windows.assemblyName).exe.config"
if (Test-Path $config) { Copy-Item $config $out }
$loader = Join-Path $build 'WebView2Loader.dll'
if (-not (Test-Path $loader)) {
    $loader = Join-Path $env:USERPROFILE '.nuget/packages/microsoft.web.webview2/1.0.2903.40/runtimes/win-x64/native/WebView2Loader.dll'
}
Copy-Item $loader (Join-Path $out 'WebView2Loader.dll')
$sdk = Join-Path $env:USERPROFILE '.nuget/packages/microsoft.web.webview2/1.0.2903.40'
$license = Get-ChildItem $sdk -File -Recurse | Where-Object { $_.Name -match '^LICENSE(?:\..*)?$' } | Select-Object -First 1
if (-not $license) { throw 'The original WebView2 SDK license must accompany its adapters' }
Copy-Item $license.FullName (Join-Path $out 'WEBVIEW2-SDK-LICENSE.txt')
Copy-Item site (Join-Path $out 'site') -Recurse
# Explicitly remove website-only video after the recursive copy.
Get-ChildItem -LiteralPath (Join-Path $out 'site') -Recurse -File -Filter '*.mp4' | Remove-Item -Force
Copy-Item desktop-lite/smoke-checks.json $out
Copy-Item tests/fixtures/feedback-smoke.js $out
Copy-Item desktop-lite/START-HERE.txt $out
Copy-Item LICENSE (Join-Path $out 'LICENSE-GPL-3.0.txt')
node scripts/lite-release.cjs --verify-windows $out
if ($LASTEXITCODE -ne 0) { throw 'Unexpected or incomplete Windows payload' }
$zip = Join-Path $dist $c.windows.file
if (Test-Path $zip) { Remove-Item $zip }
Compress-Archive -Path "$out/*" -DestinationPath $zip -CompressionLevel Optimal
if ((Get-Item $zip).Length -ge $c.maxPackageBytes) { throw 'Lite ZIP exceeds the 12 MiB size budget' }
Get-Item $zip | Select-Object Name, Length
