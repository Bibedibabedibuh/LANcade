param(
  [Parameter(Mandatory)][string]$InputFile,
  [Parameter(Mandatory)][string]$OutputFile,
  [string]$Sdk=$env:ANDROID_HOME,
  [string]$Jdk=$env:JAVA_HOME,
  [string]$BuildTools='36.0.0'
)
$ErrorActionPreference='Stop'
$tool="$Sdk\build-tools\$BuildTools\lib\apksigner.jar"
$dir=Join-Path $env:LOCALAPPDATA 'LANcade\Signing'
$key=Join-Path $dir 'release.p12'
$temporary=$null
try {
  if ($env:GITHUB_ACTIONS -eq 'true') {
    if ($env:GITHUB_REF -ne 'refs/heads/main' -or !$env:LANCADE_ANDROID_KEYSTORE -or !$env:LANCADE_ANDROID_PASSWORD) {
      throw 'Android release signing unavailable'
    }
    $temporary=Join-Path $env:RUNNER_TEMP ("lancade-"+[guid]::NewGuid()+".p12")
    [IO.File]::WriteAllBytes($temporary,[Convert]::FromBase64String($env:LANCADE_ANDROID_KEYSTORE))
    $key=$temporary
    $env:LANCADE_ANDROID_KEYSTORE=$null
  } else {
    $password=Get-Content -LiteralPath "$dir\password.dpapi" | ConvertTo-SecureString
    $env:LANCADE_ANDROID_PASSWORD=[Net.NetworkCredential]::new('', $password).Password
  }
  & "$Jdk\bin\java.exe" -jar $tool sign --ks $key --ks-key-alias lancade --ks-pass env:LANCADE_ANDROID_PASSWORD --out $OutputFile $InputFile
  if ($LASTEXITCODE) {throw 'APK signing failed'}
  $info=& "$Jdk\bin\java.exe" -jar $tool verify --verbose --print-certs $OutputFile
  if ($LASTEXITCODE -or !($info -match '^Signer #1 certificate SHA-256 digest: c776ea95f4c9225a6cc9709b8699aa9a45617c9ba4837b9fc80cd20fd91b8946$')) {
    throw 'Unexpected Android signature'
  }
  Write-Host 'Android release signature verified'
} finally {
  $env:LANCADE_ANDROID_PASSWORD=$null
  if ($temporary -and (Test-Path -LiteralPath $temporary)) {Remove-Item -LiteralPath $temporary}
}
