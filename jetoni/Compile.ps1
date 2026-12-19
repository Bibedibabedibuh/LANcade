param([string]$OutputFile = (Join-Path $PSScriptRoot 'JetoniEngine.exe'))
$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$files = @('Game.cs','Layers.cs','Mafia.cs','Shop.cs','PartyEngine.cs') | ForEach-Object {Join-Path $PSScriptRoot $_}
& $compiler /nologo /target:exe /platform:x64 /nowarn:0649 /optimize+ /codepage:65001 /reference:System.Web.Extensions.dll "/out:$OutputFile" @files
if ($LASTEXITCODE) {throw 'Die Jetoni-Wars-Simulation konnte nicht erstellt werden.'}
