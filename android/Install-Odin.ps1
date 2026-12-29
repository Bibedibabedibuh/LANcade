param(
  [string]$Sdk = $env:ANDROID_HOME,
  [string]$Serial,
  [Alias('LocalRally')][switch]$Release
)
$ErrorActionPreference = 'Stop'
$adb = if ($Sdk) { Join-Path $Sdk 'platform-tools\adb.exe' } else { (Get-Command adb.exe).Source }
$version = (Get-Content -Raw "$PSScriptRoot\..\app\package.json" | ConvertFrom-Json).version
$suffix = if ($Release) { '-Android' } else { '' }
$apk = (Resolve-Path -LiteralPath "$PSScriptRoot\..\out\android\LANcade-$version$suffix.apk").Path
$target = if ($Serial) { @('-s', $Serial) } else { @('-d') }
$state = & $adb @target get-state
if ($LASTEXITCODE -or $state -ne 'device') {
  throw 'Odin per USB verbinden, entsperren und USB-Debugging für diesen PC zulassen. Bei mehreren Geräten -Serial angeben.'
}
$model = & $adb @target shell getprop ro.product.model
if ($LASTEXITCODE -or $model -notmatch 'Odin\s*2\s*Portal') { throw "Kein Odin 2 Portal erkannt ($model)." }
& $adb @target install -r $apk
if ($LASTEXITCODE) {throw 'APK konnte nicht installiert werden.'}
& $adb @target shell am start -W -n de.lancade.handheld/.MainActivity
if ($LASTEXITCODE) {throw 'App konnte nicht gestartet werden.'}
Start-Sleep -Seconds 2
$running = & $adb @target shell pidof de.lancade.handheld
if (!$running) { throw 'LANcade läuft nach dem Start nicht mehr.' }
Write-Output "LANcade $version läuft auf $model."
