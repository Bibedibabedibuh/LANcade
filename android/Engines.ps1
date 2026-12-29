# Called from Build.ps1. Keep managed code and race data private. Android
# launches only executables installed by the package manager in nativeLibraryDir.
$cache = Join-Path $root 'out\portable'
[void][IO.Directory]::CreateDirectory($cache)
Get-MobileDependency 'https://api.nuget.org/v3-flatcontainer/microsoft.netcore.app.runtime.mono.android-arm64/10.0.16/microsoft.netcore.app.runtime.mono.android-arm64.10.0.16.nupkg' "$cache\mono.zip" 'CD9285510423BF9487F6FB496635F66212E99589DC262E5595D19E639CB9AFC3'
Get-MobileDependency 'https://api.nuget.org/v3-flatcontainer/microsoft.net.compilers.toolset/4.14.0/microsoft.net.compilers.toolset.4.14.0.nupkg' "$cache\csc.zip" '941A9CF3EA618D88D01A3DD6B1A45A06BCF07716A9F81CE4031CAA3EDD24A845'
Invoke-AndroidTool tar.exe -xf "$cache\mono.zip" -C $work runtimes/android-arm64 LICENSE.TXT THIRD-PARTY-NOTICES.TXT
Invoke-AndroidTool tar.exe -xf "$cache\csc.zip" -C $work tasks/net472
$mono = "$work\runtimes\android-arm64"
$native = "$mono\native"
$managed = "$work\assets\offline\jetoni-runtime"
[void][IO.Directory]::CreateDirectory($managed)
Copy-Item "$mono\lib\net10.0\*.dll","$native\System.Private.CoreLib.dll" $managed
Copy-Item "$native\libmonosgen-2.0.so","$native\libSystem.Native.so","$native\libmono-component-marshal-ilgen.so" $lib
$refs = Get-ChildItem "$managed\*.dll" | ForEach-Object { "/r:$($_.FullName)" }
$sources = (Get-ChildItem "$root\jetoni\*.cs").FullName
Invoke-AndroidTool "$work\tasks\net472\csc.exe" /nologo /noconfig /nostdlib '/define:PORTABLE,ANDROID_WORKER' /optimize+ '/nowarn:0649,8981' /codepage:65001 "/out:$managed\JetoniEngine.dll" @refs @sources
Invoke-AndroidTool "$llvm\bin\clang.exe" --target=aarch64-linux-android28 -O2 "-I$native/include/mono-2.0" "-L$native" "$PSScriptRoot\jetoni.c" "-lmonosgen-2.0" -o "$lib\libjetoni.so"
