param(
  [string]$OutputFile = (Join-Path $PSScriptRoot 'LANcade.exe'),
  [string]$NodeExe = (Join-Path $env:ProgramFiles 'nodejs\node.exe')
)
$ErrorActionPreference='Stop'
$OutputFile=[IO.Path]::GetFullPath($OutputFile)
if (-not (Test-Path -LiteralPath $NodeExe)) {
  $NodeExe = Join-Path $env:USERPROFILE 'AppData\Local\Programs\node-v26.15.1-win-x64\node.exe'
  if (-not (Test-Path -LiteralPath $NodeExe)) { $NodeExe=(Get-Command node.exe).Source }
}
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$tool=Join-Path $PSScriptRoot 'build\Brand.exe'
$build=Join-Path $PSScriptRoot 'build'
if (-not ((& $NodeExe --help) -match '--build-sea=')) {throw 'Node.js mit --build-sea erforderlich. Getestet mit Node 26.15.1 x64.'}
& "$PSScriptRoot\jetoni\Compile.ps1" -OutputFile "$PSScriptRoot\jetoni\JetoniEngine.exe"
$version = (Get-Content -Raw -LiteralPath "$PSScriptRoot\app\package.json" | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected a numeric major.minor.patch version.' }
[void][IO.Directory]::CreateDirectory("$build\desktop")
$metadata = "$build\desktop\Version.cs"
Set-Content -LiteralPath $metadata -Encoding ascii -Value @"
[assembly:System.Reflection.AssemblyVersion("$version.0")]
[assembly:System.Reflection.AssemblyFileVersion("$version.0")]
"@
& "$build\CompileDesktop.ps1"
& "$build\CompileUpdater.ps1" -OutputFile "$build\desktop\LANcadeUpdate.exe"
& $compiler /nologo /codepage:65001 /target:exe "/out:$tool" "/win32icon:$PSScriptRoot\app\public\favicon.ico" "$build\Brand.cs" $metadata
if ($LASTEXITCODE) {throw 'Windows-Icon konnte nicht gebaut werden.'}
$runtime = Join-Path $PSScriptRoot 'runtime'
$target = Join-Path $runtime 'LANcade.exe'
[void][IO.Directory]::CreateDirectory($runtime)
$staged = Join-Path $runtime ("LANcade-" + [guid]::NewGuid().ToString('N') + ".exe")
try {
  if (!(Test-Path "$build\node_modules\sharp\package.json")) {
    & npm.cmd ci --prefix $build --ignore-scripts --no-audit --no-fund
    if ($LASTEXITCODE) {throw 'WebP-Werkzeug konnte nicht installiert werden.'}
  }
  & $NodeExe "$build\package.cjs" $staged
  if ($LASTEXITCODE) {throw 'Fehler beim Paketbau.'}
  $info = [Diagnostics.FileVersionInfo]::GetVersionInfo($staged)
  if ($info.ProductName -ne 'LANcade' -or $info.FileVersion -ne "$version.0") {
    throw "Erwartet wurde LANcade $version.0."
  }
  if ([IO.File]::Exists($target)) {
    $current = [Diagnostics.FileVersionInfo]::GetVersionInfo($target)
    if ([version]$current.FileVersion -gt [version]$info.FileVersion) {
      throw "Eine neuere Runtime liegt bereits unter $target."
    }
  }
  if ($OutputFile -ne $target) {
    [IO.File]::Copy($staged, $OutputFile, $true)
  }
  if ([IO.File]::Exists($target)) {
    [IO.File]::Replace($staged, $target, [NullString]::Value)
  } else {
    [IO.File]::Move($staged, $target)
  }
  Copy-Item -LiteralPath "$PSScriptRoot\Start-hier.txt" -Destination $runtime -Force
} finally {
  if ([IO.File]::Exists($staged)) { [IO.File]::Delete($staged) }
}
Write-Output "Runtime $version -> $target"
Write-Output "Fertig: $OutputFile"

