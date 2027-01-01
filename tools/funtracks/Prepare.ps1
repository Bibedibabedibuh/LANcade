param(
    [string]$Disc = (Join-Path $PSScriptRoot '..\..\Privatarchiv\Quellen\IGNITION'),
    [switch]$Download
)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\out\funtracks'))
$version = '0.10.0-alpha'
$archive = "FunTracks-$version-windows-x64.zip"
$zip = Join-Path $root $archive
$play = Join-Path $root 'play'
$cue = Join-Path $Disc 'BLEIFUSSFUN.CUE'
$bin = Join-Path $Disc 'BLEIFUSSFUN.BIN'

function Assert-FunTracksHash($file, $hash) {
    if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $hash) {
        throw "SHA-256 stimmt nicht: $file"
    }
}

# This setup is intentionally specific to the supplied German single-BIN pressing.
Assert-FunTracksHash $cue '2A3DE208E348FCB6ED20E225517C363C8885436422BA0CB3EF0B3730D0FA89D1'
Assert-FunTracksHash $bin '112820B180500989E665C9DFB60F04DF6EA53D28D2D67D85ED3E98F966F0A36C'
[IO.Directory]::CreateDirectory($root) | Out-Null
if (!(Test-Path -LiteralPath $zip) -and $Download) {
    Invoke-WebRequest "https://github.com/Karlos-fr/fun-tracks-recomp-releases/releases/download/v$version/$archive" -OutFile $zip
}
Assert-FunTracksHash $zip '324bb03113f9d734e40d57d98bba15297692869c211408f38687c418c7e163b7'
if (!(Test-Path -LiteralPath $play)) {
    Expand-Archive -LiteralPath $zip -DestinationPath $play
    Add-Content -LiteralPath "$play\fun_tracks_recomp.ini" -Encoding ASCII -Value ([Environment]::NewLine + "language=de" + [Environment]::NewLine + "check_updates=no")
}
# Never overwrite user settings, saves, replacement packs or a different installation.
Assert-FunTracksHash "$play\FunTracks.exe" '4139AD40E289F13A15445DE11A0A76E335A2CA23498C3A5D29737FF94570FCB5'
Assert-FunTracksHash "$play\dxcompiler.dll" '78B5E21A91707B4A567EF281A519C52A45B709561202F54C5AD79C5A315847ED'
Assert-FunTracksHash "$play\dxil.dll" '77E039C905030A641E53658A008B74E90635A5EA9B6B79EABD0F2003BDFCA59A'
foreach ($file in $cue,$bin) {
    $target = Join-Path $play (Split-Path $file -Leaf)
    if (!(Test-Path -LiteralPath $target)) { [IO.File]::Copy($file, $target) }
    Assert-FunTracksHash $target (Get-FileHash -LiteralPath $file).Hash
}
[IO.Directory]::CreateDirectory("$play\packs\LANcade") | Out-Null
Write-Output "$play\FunTracks.exe"
