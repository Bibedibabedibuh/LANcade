# LANcade für den Odin 2 Portal

Die ARM64-APK enthält einen Offline-Modus und einen Gastzugang zu einer Windows-Party.

## Installation und Pflichtupdates

Ab dem ersten gemeinsamen [GitHub-Release](https://github.com/Bibedibabedibuh/LANcade/releases/latest) die Datei **LANcade-<Version>-Android.apk** auf Android ab 9 (ARM64) installieren. Die bisherige lokale Test-APK trägt eine andere Signatur. Vor dem Wechsel lokale Daten sichern, soweit möglich. Die Deinstallation der Test-App löscht ihre App-Daten. Spätere Release-Updates nutzen dieselbe Paketkennung und Signatur.

Beim Start prüft die App das neueste stabile Release. Ein bekanntes Pflichtupdate bleibt auch nach einem Neustart erforderlich. Ohne erreichbares GitHub und ohne bekanntes Pflichtupdate bleibt Spielen möglich. Die App lädt die APK über HTTPS, prüft Größe, SHA-256, Paketkennung, Version und Signatur und öffnet die Android-Installation. Falls nötig, „Aus dieser Quelle zulassen“ für LANcade aktivieren. Installation bestätigen und die aktualisierte App öffnen.

## Ohne PC spielen

1. LANcade öffnen und **Offline spielen** antippen oder die Starttaste drücken. Beim ersten Start nach der Installation entpackt die App die Spieldaten.
2. Spiel per Touch oder Steuerkreuz auswählen und mit A bestätigen. Mit dem linken Stick kannst du ebenfalls durch die Auswahl gehen.
3. Bei Spielen mit Mindestbesetzung über **+ Bot** Gegner hinzufügen. Dann **Bereit** und **Runde starten** antippen. Einige Spiele sind auf Maus und Tastatur ausgelegt.
4. Über **Lobby** zur Auswahl zurückkehren. Mit Android-Zurück und **Beenden** schließt du die lokale Sitzung.

Die Simulation läuft im privaten Android-Prozess `:offline` und nutzt ausschließlich die lokale Loopback-Adresse. Jede Sitzung bekommt einen neuen Schlüssel. Kein PC, WLAN, USB oder LANdash-Konto erforderlich. Es werden keine Cup-Punkte übertragen. 21 Spiele sind enthalten. Jetoni Wars setzt Windows voraus und steht nur über eine passende Windows-Party zur Verfügung.

## Einer LAN-Party beitreten

1. PC und Handheld im selben vertrauenswürdigen LAN verbinden. Die App nutzt HTTP und WebSocket ohne Verschlüsselung.
2. Auf dem PC die aktuelle `runtime/LANcade.exe` starten. Als Netzwerkmodus „LAN“ oder „LAN + Internet“ wählen.
3. Auf dem Odin LANcade öffnen, die Gästeadresse aus der Serverleiste eingeben und „Verbinden“ antippen. Ohne Port verwendet die App 8787. Die Adresse bleibt für den nächsten Start gespeichert.
4. Zum lokalen Spielen einen Gastnamen wählen. Spielkarten und Menüs lassen sich antippen. Die physischen Bedienelemente verwenden die vorhandene Gamepad-Belegung des Spiels. Maus- und Tastaturspiele können zusätzliche Eingabegeräte erfordern. Android-Zurück öffnet die Abfrage zum Trennen.

Für den Spielbetrieb ist kein USB-Kabel nötig. Nur private IPv4-Adressen werden unterstützt. Internet-Einladungen und die Anmeldung über einen externen Browser unterstützt dieser Client noch nicht.

## Lokaler Build

JDK 21, Node.js 26, Android SDK mit Plattform `android-37.0`, NDK 29.0.14206865, Build Tools 36.0.0 und Platform Tools verwenden. Der erste Build lädt Node.js Mobile 18.20.4 und den Lizenztext herunter und prüft beide SHA-256-Werte. Weitere Builds verwenden den lokalen Cache. In PowerShell im Projektverzeichnis mit gesetzten Variablen `JAVA_HOME` und `ANDROID_HOME` ausführen.

```powershell
./android/Build.ps1
./android/Install-Odin.ps1
```

Alternativ die Pfade mit `-Sdk` und beim Build mit `-Jdk` übergeben. Mit `-TestOffline` prüft der Build vor dem Signieren in Chrome mit Playwright den lokalen Zugriffsschutz und die Öffnung aller 20 Spielräume. Die Installation benötigt einen per USB autorisierten Odin 2 Portal. Bei mehreren Geräten mit `-Serial` auswählen. Die lokal signierte APK und der für weitere Updates benötigte Debug-Schlüssel liegen unter `out/android/`. Den Schlüssel privat aufbewahren. Die APK ist für lokale Tests vorgesehen.

Für die Touch- und Gamepad-Anbindung die passende Windows-Version mit `./Build.ps1` bauen. Mit Playwright und Chrome prüft `node --test tests/android-handheld.cjs` den Gastbeitritt, die Spielauswahl und die Übertragung eines simulierten Controllerzustands. Mit `LANCADE_TEST_EXE` lässt sich dazu die gebaute EXE auswählen.

## Release-Build

Mit PowerShell 7 unter Windows zuerst `./android/Test-Updates.ps1`, dann `./android/Build.ps1 -Release -TestOffline` ausführen. Für den Offline-Test müssen Chrome und das Node-Modul Playwright verfügbar sein. Der Build legt die signierte APK unter `out/android/` ab. Der Standardschalter ohne -Release erzeugt weiterhin ausschließlich einen Testbuild. Install-Odin.ps1 ist für diesen Testbuild vorgesehen.

Der lokale PKCS12-Schlüssel liegt unter `%LOCALAPPDATA%\LANcade\Signing\release.p12`. Das Passwort ist in password.dpapi an das Windows-Benutzerkonto gebunden. Für einen Rechnerwechsel Schlüssel und Passwort getrennt in einem sicheren Backup aufbewahren. GitHub Actions verwendet LANCADE_ANDROID_KEYSTORE (Base64) und LANCADE_ANDROID_PASSWORD nur im Signierschritt für main. Der öffentliche Zertifikatsfingerabdruck ist in Sign.ps1 festgelegt. Bei einem Fehler die Veröffentlichung anhalten und den ursprünglichen Schlüssel wiederverwenden.
