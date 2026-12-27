# Use the pinned NuGet package from the local cache, or fetch it once.
$ErrorActionPreference = 'Stop'
$out = Join-Path $PSScriptRoot 'desktop'
$version = '1.0.3179.45'
$name = "microsoft.web.webview2.$version.nupkg"
$cache = if ($env:NUGET_PACKAGES) { $env:NUGET_PACKAGES } else { Join-Path $env:USERPROFILE '.nuget\packages' }
$package = Join-Path $cache "microsoft.web.webview2\$version\$name"
[void][IO.Directory]::CreateDirectory($out)
if (!(Test-Path -LiteralPath $package)) {
  $package = Join-Path $out $name
  if (!(Test-Path -LiteralPath $package)) {
    Invoke-WebRequest "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/$name" -UseBasicParsing -OutFile $package
  }
}
if ((Get-FileHash -LiteralPath $package -Algorithm SHA256).Hash -ne '70BD381C5D67F97A6A80294001CDE125AB5B24B6D36098AD901D8E15EFD752D0') {
  throw "WebView2 SDK checksum mismatch: $package"
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead($package)
try {
  foreach ($path in @('lib/net462/Microsoft.Web.WebView2.Core.dll', 'lib/net462/Microsoft.Web.WebView2.WinForms.dll',
                      'runtimes/win-x64/native/WebView2Loader.dll', 'LICENSE.txt', 'NOTICE.txt')) {
    $entry = $zip.GetEntry($path)
    [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $out $entry.Name), $true)
  }
} finally { $zip.Dispose() }
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 "/out:$out\LANcadeHost.exe" `
  "/win32icon:$PSScriptRoot\..\app\public\favicon.ico" /reference:System.Drawing.dll /reference:System.Windows.Forms.dll `
  "/reference:$out\Microsoft.Web.WebView2.Core.dll" "/reference:$out\Microsoft.Web.WebView2.WinForms.dll" `
  "$PSScriptRoot\..\windows\Desktop.cs" "$out\Version.cs"
if ($LASTEXITCODE) { throw 'WebView2 host build failed.' }
& $compiler /nologo /target:exe /platform:x64 /optimize+ /codepage:65001 "/out:$out\DashboardKey.exe" `
  /reference:System.Security.dll "$PSScriptRoot\..\windows\DashboardKey.cs" "$out\Version.cs"
if ($LASTEXITCODE) { throw 'Dashboard key helper build failed.' }
