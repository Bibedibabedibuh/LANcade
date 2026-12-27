# Local phase 1 only. No ROM, native code or save is copied into LANcade.
[CmdletBinding()]
param([string]$Archive, [string]$Snes9x)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$cache = Join-Path $root 'out\jumpprix\phase1'
$dest = Join-Path $root 'out\jumpprix\Phase-1'
$package = 'https://github.com/mstan/SuperMarioWorldRecomp/releases/download/v0.15.17/SuperMarioWorldRecomp-windows-x64-v0.15.17.zip'
$expected = '3a24d6c1994e17ccb7d6e9e55573b3b49931157e4b4cc96e2467168fb9fbfe07'
[void][IO.Directory]::CreateDirectory($dest)
[void][IO.Directory]::CreateDirectory($cache)
if (!$Archive) {
    $Archive = Join-Path $cache 'core.zip'
    if (!(Test-Path -LiteralPath $Archive)) {
        Invoke-WebRequest -UseBasicParsing -Uri $package -OutFile "$Archive.tmp"
        if ((Get-FileHash -LiteralPath "$Archive.tmp").Hash -ne $expected) { throw 'Invalid release archive' }
        Move-Item -LiteralPath "$Archive.tmp" -Destination $Archive
    }
}
if ((Get-FileHash -LiteralPath $Archive).Hash -ne $expected) { throw 'Invalid release archive' }
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /reference:System.Windows.Forms.dll "/win32icon:$root\app\public\favicon.ico" "/out:$dest\Jump Prix.new.exe" "$PSScriptRoot\Launcher.cs"
if ($LASTEXITCODE) {throw 'Phase 1 launcher build failed'}
Expand-Archive -LiteralPath $Archive -DestinationPath "$dest\windows" -Force
foreach ($file in @('original.ini','original.toml','Start-hier.txt')) {
    Copy-Item -LiteralPath "$PSScriptRoot\$file" -Destination "$dest\$file" -Force
}
Move-Item -LiteralPath "$dest\Jump Prix.new.exe" -Destination "$dest\Jump Prix.exe" -Force
Write-Output "$dest\Jump Prix.exe"
if (!$Snes9x) { $Snes9x = Join-Path $root 'out\kart95-snes\snes9x_libretro.dll' }
if (Test-Path -LiteralPath $Snes9x) {
    if ((Get-FileHash -LiteralPath $Snes9x).Hash -ne '06c1f39b267764f5edb17470f792d74881e2486c14cb1ebe2b45146fd02730ab') {
        throw 'Unexpected Snes9x core version'
    }
    Copy-Item -LiteralPath $Snes9x -Destination "$dest\windows\snes9x_libretro.dll" -Force
    $notice = Join-Path $cache 'source\snes9x-license.txt'
    if (!(Test-Path -LiteralPath $notice)) {
        [void][IO.Directory]::CreateDirectory((Split-Path $notice))
        Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/libretro/snes9x/master/LICENSE' -OutFile $notice
    }
    if ((Get-FileHash -LiteralPath $notice).Hash -ne '70efeee282d82a6e9d26aeed5466d08c632369858371dc6a4644c8dcedc2be78') {
        throw 'Unexpected Snes9x license'
    }
    Copy-Item -LiteralPath $notice -Destination "$dest\windows\Snes9x-LICENSE.txt" -Force
    & $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /define:SNES /reference:System.Windows.Forms.dll "/win32icon:$root\app\public\favicon.ico" "/out:$dest\SNES-Original.new.exe" "$PSScriptRoot\Launcher.cs" "$PSScriptRoot\Cartridge.cs" "$PSScriptRoot\SnesWindow.cs"
    if ($LASTEXITCODE) {throw 'Reference launcher build failed'}
    Move-Item -LiteralPath "$dest\SNES-Original.new.exe" -Destination "$dest\SNES-Original.exe" -Force
    Write-Output "$dest\SNES-Original.exe"
} else {
    Write-Warning 'Only the native build was created. To add the reference mode, supply the local Snes9x x64 core via -Snes9x.'
}
