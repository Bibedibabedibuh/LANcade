param([switch]$Live)
$ErrorActionPreference = 'Stop'
$directory = Join-Path $PSScriptRoot ('updates-' + [guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($directory)
try {
  $tool = Join-Path $directory 'UpdateTests.exe'
  & "$PSScriptRoot\..\build\CompileUpdater.ps1" -OutputFile $tool -Tests
  $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
  & $compiler /nologo /codepage:65001 /target:exe /platform:x64 /define:UPDATED "/out:$directory\New.exe" "$PSScriptRoot\UpdateTests.cs"
  if ($LASTEXITCODE) {throw 'Update fixture build failed'}
  if ($Live) { & $tool --live } else { & $tool }
  if ($LASTEXITCODE) {throw 'Update tests failed'}
} finally {
  if ((Split-Path -Parent $directory) -eq $PSScriptRoot -and (Split-Path -Leaf $directory) -match '^updates-[a-f0-9]{32}$') {
    Remove-Item -LiteralPath $directory -Recurse -Force
  }
}
