param([string]$Jdk=$env:JAVA_HOME)
$ErrorActionPreference='Stop'
$classes=Join-Path $PSScriptRoot '..\out\android\test-classes'
[void][IO.Directory]::CreateDirectory($classes)
& "$Jdk\bin\javac.exe" -encoding UTF-8 --release 11 -d $classes "$PSScriptRoot\Release.java" "$PSScriptRoot\ReleaseTest.java" "$PSScriptRoot\Beacon.java" "$PSScriptRoot\BeaconTest.java"
if ($LASTEXITCODE) {throw 'Android updater test compilation failed'}
& "$Jdk\bin\java.exe" -cp $classes de.lancade.handheld.ReleaseTest
if ($LASTEXITCODE) {throw 'Android updater tests failed'}
& "$Jdk\bin\java.exe" -cp $classes de.lancade.handheld.BeaconTest
if ($LASTEXITCODE) {throw 'Android host discovery tests failed'}
