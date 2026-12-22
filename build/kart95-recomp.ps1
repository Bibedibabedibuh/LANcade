# Generate a local analysis copy. The setup pack and the original ROM stay unchanged.
param(
  [Parameter(Mandatory)][string]$Setup,
  [Parameter(Mandatory)][string]$Rom,
  [string]$Python='python'
)
$ErrorActionPreference='Stop'
$root=Join-Path $PSScriptRoot '../out/kart95-recomp'
$cfg=Join-Path $root 'recomp'
$source=Join-Path $Setup 'recomp'
$cli=Join-Path $Setup 'snesrecomp/snesrecomp_cli.py'
$identity=Get-Content -LiteralPath (Join-Path $Setup 'rom_identity.txt') -Raw | ConvertFrom-StringData
if ($identity.expected_crc32 -ne 'cd80db86') {throw 'Expected SMK USA 1.0'}
$entries=[ordered]@{
  LoadKartTables = 0x81f01f
  PickItemMode = 0x81b698
  PickGpItem = 0x81b6d1
  PickMatchItem = 0x81b6af
  PickArenaItem = 0x81b6a6
  CoinSpeed = 0x80a3cc
  SelectDriveForce = 0x80a6f8
  AccelerationBand = 0x80a7e1
  UpdateSteering = 0x80a80f
  TurnKart = 0x80a892
  IntegrateSpeed = 0x80a4d0
  UpdateItemSlot = 0x81b387
  CollectPanel = 0x81b73d
  UseGhost = 0x80e954
  UseLightning = 0x80ea3b
  UseCoinOrStar = 0x80e9cb
}
New-Item -ItemType Directory -Force -Path $cfg | Out-Null
Copy-Item -LiteralPath (Join-Path $source 'bank00.cfg') -Destination $cfg
$symbols=Get-Content -Raw -LiteralPath (Join-Path $source 'symbols.toml')
foreach($entry in $entries.GetEnumerator()){
  $bank=$entry.Value -shr 16
  $addr=($entry.Value -band 65535).ToString('x4')
  $symbols+="`n[[func]]`nname = `"$($entry.Key)`"`naddr = `"$addr`"`nbank = $bank`nemit = true`nentry_m = 0`nentry_x = 0`n"
}
[IO.File]::WriteAllText((Join-Path $cfg 'symbols.toml'),$symbols,[Text.UTF8Encoding]::new($false))
& $Python -B $cli generate --rom (Resolve-Path -LiteralPath $Rom).Path --project-root $root `
  --cfg-dir recomp --out-dir src/gen --funcs-h recomp/funcs.h --cfg-roots `
  --expected-crc32 $identity.expected_crc32 --expected-sha256 $identity.expected_sha256
if($LASTEXITCODE){throw 'snesrecomp generate failed'}
$count=0
foreach($entry in $entries.GetEnumerator()){
  $file=Join-Path $root ('src/gen/bank{0:x2}_v2.c' -f ($entry.Value -shr 16))
  $pattern='^RecompReturn '+$entry.Key+'_M0X0\(CpuState \*cpu\) \{'
  if(Select-String -Quiet -LiteralPath $file -Pattern $pattern){$count++;continue}
  if($entry.Key -eq 'UseGhost' -and (Select-String -Quiet -LiteralPath $file -Pattern '^void UseGhost\(')){
    Write-Output 'UseGhost requires interpreter fallback. See program_manifest.json, 80E954:M0X0.'
    continue
  }
  throw "No generated body for $($entry.Key)"
}
Write-Output "Verified $count generated bodies for $($entries.Count) entries in $root/src/gen"
