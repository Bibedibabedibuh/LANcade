# Run the Jetoni Wars Finale checks on the bundled simulation.
$ErrorActionPreference='Stop'
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$files=@('Game.cs','Layers.cs','Mafia.cs','Shop.cs') | ForEach-Object {Join-Path $PSScriptRoot "..\jetoni\$_"}
foreach($suite in Get-ChildItem -LiteralPath $PSScriptRoot -Filter '*Checks.cs' -File) {
  $target=Join-Path $PSScriptRoot ('Test-' + [guid]::NewGuid().ToString('N')+'.exe')
  try {
    & $compiler /nologo /target:exe /platform:x64 /nowarn:0649 /optimize+ /codepage:65001 "/out:$target" @files $suite.FullName
    if ($LASTEXITCODE) {throw "Fehler beim Übersetzen von $($suite.Name)"}
    & $target
    if ($LASTEXITCODE) {throw "Fehler in $($suite.Name)"}
  } finally {
    if(Test-Path -LiteralPath $target -PathType Leaf){ Remove-Item -LiteralPath $target }
  }
}
