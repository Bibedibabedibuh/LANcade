param([Parameter(Mandatory)][string]$Apk)
$ErrorActionPreference = 'Stop'
$hashes = Get-Content -Raw -LiteralPath "$PSScriptRoot\..\resources\turbo-rally\sha256.json" | ConvertFrom-Json -AsHashtable
$zip = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Apk).Path)
try {
    $expected = @{}
    $audio = Get-Content -Raw -LiteralPath "$PSScriptRoot\..\build\audio-sha256.json" | ConvertFrom-Json -AsHashtable
    foreach ($key in $audio.Keys) { $expected["assets/offline/public/$key"] = $audio[$key] }
    foreach ($key in $hashes.Keys) {
        if ($key -in 'NOTICES.txt','windows-x64/fun_tracks_recomp.exe') { continue }
        $entry = if ($key -eq 'android-arm64/libturborally.so') { 'lib/arm64-v8a/libturborally.so' }
                 else { "assets/offline/race-pack/$key" }
        $expected[$entry] = $hashes[$key]
    }
    foreach ($file in $zip.Entries) {
        if ($file.FullName -match 'fun_tracks_recomp\.exe$') { throw 'Windows-Simulation in der APK' }
        if ($file.FullName -notmatch '^(assets/offline/race-pack/.+|lib/[^/]+/libturborally\.so|assets/offline/public/((party-music|galaxy/raptor-local|triggerfriends/audio)/.+|triggerfriends/foley\.wav))$' -or !$file.Name) { continue }
        $stream = $file.Open()
        try { $actual = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
        finally { $stream.Dispose() }
        if ($actual -ne $expected[$file.FullName]) { throw "Unerwartete oder fehlerhafte Datei in der APK: $($file.FullName)" }
        $expected.Remove($file.FullName)
    }
    if ($expected.Count) { throw "Datei fehlt in der APK: $($expected.Keys | Select-Object -First 1)" }
    Write-Output "$($audio.Count) Audiodateien in der APK geprüft"
    Write-Output 'Turbo Rally in der APK geprüft (ARM64, Spieldaten, Vorschauen und Musik)'
} finally { $zip.Dispose() }
