param(
  [string]$OutputFile = (Join-Path $PSScriptRoot 'LANcade.exe'),
  [string]$NodeExe = (Join-Path $env:ProgramFiles 'nodejs\node.exe')
)
$ErrorActionPreference='Stop'
$OutputFile=[IO.Path]::GetFullPath($OutputFile)
if (-not (Test-Path -LiteralPath $NodeExe)) { $NodeExe=(Get-Command node.exe).Source }
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$tool=Join-Path $PSScriptRoot 'build\Brand.exe'
$build=Join-Path $PSScriptRoot 'build'
if (-not ((& $NodeExe --help) -match '--build-sea=')) {throw 'Node.js mit --build-sea erforderlich. Getestet mit Node 26.15.1 x64.'}
& "$PSScriptRoot\windows\Compile.ps1" -OutputFile "$PSScriptRoot\windows\PartyWifi.exe"
& "$PSScriptRoot\jetoni\Compile.ps1" -OutputFile "$PSScriptRoot\jetoni\JetoniEngine.exe"
& "$build\CompileDesktop.ps1"
$version = (Get-Content -Raw -LiteralPath "$PSScriptRoot\app\package.json" | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected a numeric major.minor.patch version.' }
$metadata = "$build\desktop\Version.cs"
Set-Content -LiteralPath $metadata -Encoding ascii -Value @"
[assembly:System.Reflection.AssemblyVersion("$version.0")]
[assembly:System.Reflection.AssemblyFileVersion("$version.0")]
"@
& "$build\CompileUpdater.ps1" -OutputFile "$build\desktop\LANcadeUpdate.exe"
& $compiler /nologo /codepage:65001 /target:exe "/out:$tool" "/win32icon:$build\keyboard.ico" "$build\Brand.cs" $metadata
if ($LASTEXITCODE) {throw 'Windows-Icon konnte nicht gebaut werden.'}
& $NodeExe "$build\package.cjs" $OutputFile
if ($LASTEXITCODE) {throw 'Fehler beim Paketbau.'}
& $tool $OutputFile
if ($LASTEXITCODE) {throw 'Fehler beim Einbetten des Icons.'}
Write-Output "Fertig: $OutputFile"

