param(
  [string]$Sdk = $env:ANDROID_HOME,
  [string]$Jdk = $env:JAVA_HOME,
  [string]$Platform = 'android-37.0',
  [string]$BuildTools = '36.0.0',
  [string]$NdkVersion = '29.0.14206865',
  [switch]$TestOffline,
  [switch]$Release,
  [switch]$Unsigned
)
$ErrorActionPreference = 'Stop'
if (!$Sdk -or !$Jdk) { throw 'Bitte -Sdk und -Jdk angeben oder ANDROID_HOME und JAVA_HOME setzen.' }
function Invoke-AndroidTool($exe) {
  & $exe @args
  if ($LASTEXITCODE) { throw "$exe meldet Fehler $LASTEXITCODE" }
}
$tools = Join-Path $Sdk "build-tools\$BuildTools"
$android = Join-Path $Sdk "platforms\$Platform\android.jar"
$root = Split-Path $PSScriptRoot
$version = [version](Get-Content -Raw "$root\app\package.json" | ConvertFrom-Json).version
if ($version.Minor -gt 999 -or $version.Build -gt 999 -or $version.Major -gt 2099) { throw 'Android versionCode overflow' }
$code = $version.Major * 1000000 + $version.Minor * 1000 + $version.Build
$out = Join-Path $root 'out\android'
$work = Join-Path $out ([guid]::NewGuid().ToString('N'))
$classes = Join-Path $work 'classes'
[void][IO.Directory]::CreateDirectory($classes)
$apk = Join-Path $out "LANcade-$version.apk"
$key = Join-Path $out 'handheld-debug.jks'
if (!$Release -and !$Unsigned -and !(Test-Path -LiteralPath $key)) {
  Invoke-AndroidTool "$Jdk\bin\keytool.exe" -genkeypair -keystore $key -alias handheld -storepass android -keypass android -dname 'CN=LANcade Local Debug' -keyalg RSA -keysize 2048 -validity 10000
}
Invoke-AndroidTool "$tools\aapt2.exe" compile --dir "$PSScriptRoot\res" -o "$work\res.zip"
Invoke-AndroidTool "$tools\aapt2.exe" link -I $android --manifest "$PSScriptRoot\AndroidManifest.xml" --min-sdk-version 28 --target-sdk-version 35 --version-code $code --version-name $version.ToString() --java $work -o "$work\base.apk" "$work\res.zip"
Invoke-AndroidTool "$Jdk\bin\javac.exe" -encoding UTF-8 --release 11 -classpath $android -d $classes "$work\de\lancade\handheld\R.java" "$PSScriptRoot\MainActivity.java" "$PSScriptRoot\PartyDisplay.java" "$PSScriptRoot\SessionSearch.java" "$PSScriptRoot\Beacon.java" "$PSScriptRoot\Controller.java" "$PSScriptRoot\OfflineService.java" "$PSScriptRoot\Updates.java" "$PSScriptRoot\Release.java" "$PSScriptRoot\UpdateProvider.java"
Invoke-AndroidTool "$Jdk\bin\jar.exe" cf "$work\code.jar" -C $classes .
Invoke-AndroidTool "$Jdk\bin\java.exe" -cp "$tools\lib\d8.jar" com.android.tools.r8.D8 --min-api 28 --lib $android --output $work "$work\code.jar"
$ndk = "$Sdk\ndk\$NdkVersion"
$llvm = "$ndk\toolchains\llvm\prebuilt\windows-x86_64"
$lib = "$work\lib\arm64-v8a"
[void][IO.Directory]::CreateDirectory($lib)
function Get-MobileDependency($url,$file,$hash) {
  if (!(Test-Path -LiteralPath $file)) {
    Invoke-AndroidTool curl.exe -fsSL --retry 2 $url -o "$file.tmp"
    if ((Get-FileHash "$file.tmp").Hash -ne $hash) { throw "Download fehlerhaft: $file" }
    Move-Item -LiteralPath "$file.tmp" -Destination $file
  }
  if ((Get-FileHash $file).Hash -ne $hash) { throw "Prüfsumme falsch: $file" }
}
Get-MobileDependency 'https://github.com/nodejs-mobile/nodejs-mobile/releases/download/v18.20.4/nodejs-mobile-v18.20.4-android.zip' "$out\node-18.zip" 'BD7321EAA1A7602FBE0BB87302DF2D79D87835CF4363FBDD17C350DBB485C2AF'
Get-MobileDependency 'https://raw.githubusercontent.com/nodejs-mobile/nodejs-mobile/v18.20.4/LICENSE' "$out\node-LICENSE.txt" '66233B87054D6BCA9B0C2F23B027BB2CAF1EBD961A6F981616D098DADE33AF34'
Invoke-AndroidTool tar.exe -xf "$out\node-18.zip" -C $work bin/arm64-v8a/libnode.so
Copy-Item -LiteralPath "$work\bin\arm64-v8a\libnode.so" -Destination $lib
Copy-Item -LiteralPath "$llvm\sysroot\usr\lib\aarch64-linux-android\libc++_shared.so" -Destination $lib
Invoke-AndroidTool "$llvm\bin\clang++.exe" --target=aarch64-linux-android28 -shared -fPIC -O2 "$PSScriptRoot\bridge.cpp" "-L$lib" -lnode -o "$lib\liblancade.so"
Invoke-AndroidTool "$llvm\bin\llvm-strip.exe" --strip-debug "$lib\libc++_shared.so" "$lib\liblancade.so"
. "$PSScriptRoot\Engines.ps1"
Invoke-AndroidTool node.exe "$PSScriptRoot\package.cjs" $work $ndk
# A private offline test may use the owner's local music. Never include it in signed packages.
if ($Unsigned -and !$Release -and $env:LANCADE_VECTORFALL_LOCAL_MUSIC -eq '1') {
  $music = Join-Path $work 'assets\offline\vectorfall-music'
  [void][IO.Directory]::CreateDirectory($music)
  Get-ChildItem -LiteralPath "$root\runtime\vectorfall-music" -File |
    Where-Object { !$_.LinkType -and $_.Name -match '^(1995|2097)-(0[2-9]|1[012])\.ogg$' } |
    Copy-Item -Destination $music
}
if ($TestOffline) {
  Invoke-AndroidTool node.exe "$PSScriptRoot\test-offline.cjs" "$work\assets\offline"
}
Invoke-AndroidTool "$Jdk\bin\jar.exe" uf "$work\base.apk" -C $work classes.dex -C $work lib -C $work assets
Invoke-AndroidTool "$tools\zipalign.exe" -f 4 "$work\base.apk" "$work\aligned.apk"
& "$PSScriptRoot\Test-RallyPackage.ps1" -Apk "$work\aligned.apk"
if ($Unsigned) {
  $apk = Join-Path $out 'unsigned.apk'
  Copy-Item -LiteralPath "$work\aligned.apk" -Destination $apk -Force
} elseif ($Release) {
  $apk = Join-Path $out "LANcade-$version-Android.apk"
  & "$PSScriptRoot\Sign.ps1" -InputFile "$work\aligned.apk" -OutputFile $apk -Sdk $Sdk -Jdk $Jdk -BuildTools $BuildTools
} else {
  Invoke-AndroidTool "$Jdk\bin\java.exe" -jar "$tools\lib\apksigner.jar" sign --ks $key --ks-pass pass:android --out "$work\signed.apk" "$work\aligned.apk"
  Invoke-AndroidTool "$Jdk\bin\java.exe" -jar "$tools\lib\apksigner.jar" verify --verbose "$work\signed.apk"
  Copy-Item -LiteralPath "$work\signed.apk" -Destination $apk -Force
}
if ((Split-Path (Resolve-Path -LiteralPath $work).Path) -eq (Resolve-Path -LiteralPath $out).Path -and
    (Split-Path -Leaf $work) -match '^[0-9a-f]{32}$') {
  Remove-Item -LiteralPath $work -Recurse -Force
}
Write-Output $apk
