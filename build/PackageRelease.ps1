#requires -Version 7.0
param(
  [string]$ExePath = (Join-Path $PSScriptRoot '..\LANcade.exe'),
  [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\dist')
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$version = (Get-Content -LiteralPath "$root\app\package.json" -Raw | ConvertFrom-Json).version
if ($version -isnot [string] -or $version -notmatch '\A(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}\z') {
  throw 'Expected a numeric major.minor.patch version without leading zeros.'
}

$exe = Get-Item -LiteralPath $ExePath
if ($exe.Length -le 0 -or $exe.Length -gt 512MB) { throw 'EXE exceeds updater limits.' }
$info = $exe.VersionInfo
$actual = "$($info.FileMajorPart).$($info.FileMinorPart).$($info.FileBuildPart).$($info.FilePrivatePart)"
if ($info.ProductName -cne 'LANcade' -or $actual -cne "$version.0") { throw "Expected LANcade $version.0." }
$pe = [System.Reflection.PortableExecutable.PEReader]::new($exe.OpenRead())
try {
  if ($pe.PEHeaders.CoffHeader.Machine -ne 'Amd64' -or $pe.PEHeaders.PEHeader.Subsystem -ne 'WindowsGui') {
    throw 'Expected a Windows x64 GUI executable.'
  }
} finally { $pe.Dispose() }

$guide = Get-Content -LiteralPath "$root\Start-hier.txt" -Encoding utf8 -Raw
$header = '\ALANcade [0-9]+\.[0-9]+(?:\.[0-9]+)?(?= )'
if ($guide -cnotmatch $header) { throw 'Missing version header in Start-hier.txt.' }
$bytes = [Text.Encoding]::UTF8.GetBytes("`u{FEFF}" + ($guide -creplace $header, "LANcade $version"))
$expected = @{
  'LANcade.exe' = (Get-FileHash -LiteralPath $exe.FullName -Algorithm SHA256).Hash
  'Start-hier.txt' = (Get-FileHash -InputStream ([IO.MemoryStream]::new($bytes)) -Algorithm SHA256).Hash
}

$dir = [IO.Directory]::CreateDirectory($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory))
$target = Join-Path $dir.FullName "LANcade-$version-Desktop.zip"
$temp = "$target.$([guid]::NewGuid().ToString('N')).tmp"
try {
  $zip = [IO.Compression.ZipFile]::Open($temp, 'Create')
  try {
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $exe.FullName, 'LANcade.exe')
    $stream = $zip.CreateEntry('Start-hier.txt').Open()
    try { $stream.Write($bytes, 0, $bytes.Length) } finally { $stream.Dispose() }
  } finally { $zip.Dispose() }
  if ((Get-Item -LiteralPath $temp).Length -gt 256MB) { throw 'ZIP exceeds updater limit.' }
  $zip = [IO.Compression.ZipFile]::OpenRead($temp)
  try {
    if ($zip.Entries.Count -ne 2) { throw 'Unexpected ZIP contents.' }
    foreach ($name in $expected.Keys) {
      $stream = $zip.GetEntry($name).Open()
      try {
        if ((Get-FileHash -InputStream $stream -Algorithm SHA256).Hash -ne $expected[$name]) {
          throw "ZIP validation failed for $name."
        }
      } finally { $stream.Dispose() }
    }
  } finally { $zip.Dispose() }
  [IO.File]::Move($temp, $target, $true)
} finally {
  if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp }
}
Write-Output "$(Split-Path -Leaf $target)  SHA256 $((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash)"
