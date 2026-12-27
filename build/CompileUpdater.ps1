param([Parameter(Mandatory=$true)][string]$OutputFile, [switch]$Tests, [switch]$Bridge)
$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$options = @('/target:winexe', "/win32icon:$PSScriptRoot\..\app\public\favicon.ico")
if ($Bridge) {
  $options += @('/define:BRIDGE',"$PSScriptRoot\desktop\Version.cs","$PSScriptRoot\BridgeProduct.cs")
}
if ($Tests) { $options = @('/target:exe','/main:UpdateTests',"$PSScriptRoot\..\tests\UpdateTests.cs") }
& $compiler /nologo /codepage:65001 /platform:x64 /optimize+ "/out:$OutputFile" @options `
  /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll `
  /reference:System.Net.Http.dll /reference:System.Web.Extensions.dll /reference:System.Security.dll `
  /reference:System.Drawing.dll /reference:System.Windows.Forms.dll `
  "$PSScriptRoot\..\windows\Updates.cs" "$PSScriptRoot\..\windows\UpdateWindow.cs"
if ($LASTEXITCODE) { throw 'LANcade updater build failed.' }
