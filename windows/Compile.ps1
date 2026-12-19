param([Parameter(Mandatory=$true)][string]$OutputFile)
$ErrorActionPreference = 'Stop'
$fx = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$meta = Join-Path $env:WINDIR 'System32\WinMetadata'
$compiler = Join-Path $fx 'csc.exe'
$source = Join-Path $PSScriptRoot 'PartyWifi.cs'
$guard = Join-Path $PSScriptRoot 'NetworkGuard.cs'
$broker = Join-Path $PSScriptRoot 'WifiBroker.cs'
$target = [System.IO.Path]::GetFullPath($OutputFile)
$references = @(
  "/reference:$fx\System.Runtime.dll"
  "/reference:$fx\System.Runtime.WindowsRuntime.dll"
  "/reference:$fx\System.Runtime.InteropServices.WindowsRuntime.dll"
  "/reference:$meta\Windows.Devices.winmd"
  "/reference:$meta\Windows.Foundation.winmd"
  "/reference:$meta\Windows.Networking.winmd"
  "/reference:$meta\Windows.Security.winmd"
)
& $compiler /nologo /target:exe /platform:x64 /optimize+ /codepage:65001 "/out:$target" @references $source $guard $broker
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $target -PathType Leaf)) {
  throw 'Der WLAN-Helfer konnte nicht erstellt werden.'
}
