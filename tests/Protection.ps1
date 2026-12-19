$ErrorActionPreference='Stop'
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$target=Join-Path $PSScriptRoot ('Protection-' + [guid]::NewGuid().ToString('N')+'.exe')
try {
  & $compiler /nologo /target:exe /platform:x64 /optimize+ /codepage:65001 "/out:$target" "$PSScriptRoot\Protection.cs" "$PSScriptRoot\..\windows\NetworkGuard.cs"
  if ($LASTEXITCODE) {throw 'Fehler beim Übersetzen der Filtertests.'}
  & $target
  if ($LASTEXITCODE) {throw 'Filtertest fehlgeschlagen.'}
} finally {
  if(Test-Path -LiteralPath $target -PathType Leaf){ Remove-Item -LiteralPath $target }
}

