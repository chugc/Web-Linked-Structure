$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
trap {
    $details = ($_ | Out-String) + $_.ScriptStackTrace
    $escaped = $details.Replace('%', '%25').Replace("`r", '%0D').Replace("`n", '%0A')
    Write-Output "::error title=Windows Lite packaged-app test::$escaped"
    exit 1
}
Set-Location (Resolve-Path "$PSScriptRoot/../..")
$c = Get-Content data/lite-release.json -Raw | ConvertFrom-Json
$zip = Join-Path (Get-Location) "desktop-lite/dist/$($c.windows.file)"
$unpacked = Join-Path $env:RUNNER_TEMP 'chugc-lite-extracted'
$profile = Join-Path $env:RUNNER_TEMP 'chugc-lite-isolated-profile'
Expand-Archive $zip -DestinationPath $unpacked -Force
node scripts/lite-release.cjs --verify-windows $unpacked
if ($LASTEXITCODE -ne 0) { throw 'Extracted ZIP verification failed' }
$exe = Join-Path $unpacked "$($c.windows.assemblyName).exe"
function Invoke-App([string[]]$AppArgs, [string]$Label) {
    $stdout = Join-Path $env:RUNNER_TEMP "lite-$Label.stdout.txt"
    $stderr = Join-Path $env:RUNNER_TEMP "lite-$Label.stderr.txt"
    $p = Start-Process -FilePath $exe -ArgumentList $AppArgs -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    if (-not $p.WaitForExit(150000)) { $p.Kill(); throw "Packaged Lite $Label timed out" }
    $p.WaitForExit()
    Get-Content $stdout, $stderr | Write-Output
    if ($p.ExitCode -ne 0) {
        $details = ((Get-Content $stdout, $stderr) -join ' ')
        throw "Packaged Lite $Label failed ($($p.ExitCode)): $details"
    }
}
Invoke-App @('--policy-test') 'policy'
$first = Join-Path $env:RUNNER_TEMP 'lite-first.json'
$second = Join-Path $env:RUNNER_TEMP 'lite-restart.json'
# Quote paths for Windows' command-line argument parser, including custom runner paths.
Invoke-App @('--smoke', '--smoke-profile', "`"$profile`"", '--smoke-report', "`"$first`"") 'first'
Invoke-App @('--smoke', '--verify-persistence', '--smoke-profile', "`"$profile`"", '--smoke-report', "`"$second`"") 'restart'
Get-Content $first, $second | Write-Output
node scripts/lite-release.cjs --record windows $zip $first $second desktop-lite/dist/WINDOWS-VERIFICATION.json
if ($LASTEXITCODE -ne 0) { throw 'Native Windows report verification failed' }
