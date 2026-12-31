# LANcade für Android-Handhelds

Die ARM64-APK kann offline spielen, eine eigene LAN-Party ausrichten oder einer Party auf einem anderen Gerät beitreten.

## Installation und Pflichtupdates

Ab dem ersten gemeinsamen [GitHub-Release](https://github.com/Bibedibabedibuh/LANcade/releases/latest) die Datei **LANcade-<Version>-Android.apk** auf Android ab 9 (ARM64) installieren. Die bisherige lokale Test-APK trägt eine andere Signatur. Vor dem Wechsel lokale Daten sichern, soweit möglich. Die Deinstallation der Test-App löscht ihre App-Daten. Spätere Release-Updates nutzen dieselbe Paketkennung und Signatur.

Beim Start prüft die App das neueste stabile Release. Ein bekanntes Pflichtupdate bleibt auch nach einem Neustart erforderlich. Ohne erreichbares GitHub und ohne bekanntes Pflichtupdate bleibt Spielen möglich. Die App lädt die APK über HTTPS, prüft Größe, SHA-256, Paketkennung, Version und Signatur und öffnet die Android-Installation. Falls nötig, „Aus dieser Quelle zulassen“ für LANcade aktivieren. Installation bestätigen und die aktualisierte App öffnen.

### Update im Startmenü

Neben der installierten Version auf **Nach Updates suchen** tippen oder die Schaltfläche mit dem Steuerkreuz auswählen und bestätigen. Die Prüfung ruft das aktuelle stabile GitHub-Release ab. Ist die App aktuell, führt **Zurück zum Startmenü** wieder zur Spielauswahl. Bei einem Verbindungsfehler lässt sich die Prüfung wiederholen.

Für eine neuere Version zeigt LANcade die Downloadgröße an. **Herunterladen** startet die Übertragung mit Prozentanzeige. Nach erfolgreicher Prüfung öffnet **Installieren** die Android-Installation. Dort das Update bestätigen. Nach einem Abbruch lässt sich die Installation erneut öffnen. Die automatische Prüfung beim App-Start und die Pflichtupdates bleiben aktiv.

## Zwei Displays

Auf dem AYN THOR ist **Lobby und Chat auf Screen-2** im Startmenü vorausgewählt. Auf anderen Geräten lässt sich ein von Android als Präsentationsdisplay erkanntes Zweitdisplay dort aktivieren. Dann sind auch Chatnachrichten auf diesem Bildschirm zu sehen. Bei nur einem Display, etwa auf dem RG477V, bleibt die Bedienung unverändert.

Das Spiel und der Controller bleiben auf dem Hauptbildschirm. Der zweite Touchscreen zeigt dieselbe Sitzung mit der Spielauswahl, den Spielern und im LAN dem Chat. Im Spielraum kannst du unten **Bereit** antippen und die Tastenbelegung nachlesen. Texteingabe und Dialoge bleiben oben. Beim Wechsel in eine andere App wird diese Zusatzansicht geschlossen.

## LANdash

In einer LAN-Party über das Profil **Mit LANDashboard anmelden** wählen, im Browser öffnen und die Codes vor der Freigabe vergleichen. Sobald LANcade die Freigabe erhält, übernimmt die Lobby den Namen und das Profilbild und schließt den Anmeldetab. Öffnet der Browser stattdessen ein separates Fenster, mit Android-Zurück zur App wechseln. Alternativ einen Kopplungscode eingeben. Im Gastmodus und offline wird kein Konto benötigt. Für die Kopplung braucht der Host Internetzugang. Wenn ein Android-Gerät hostet, gilt die Kopplung bis zum Ende der Party. Eventschlüssel und Cup-Wertung sind dort deaktiviert.

## Ohne PC spielen

1. LANcade öffnen und **Offline gegen Bots spielen** antippen oder die Starttaste drücken. Beim ersten Start nach der Installation entpackt die App die Spieldaten.
2. Spiel per Touch oder Steuerkreuz auswählen und mit A bestätigen. Mit dem linken Stick kannst du ebenfalls durch die Auswahl gehen.
3. Bei Spielen mit Mindestbesetzung über **+ Bot** Gegner hinzufügen. Dann **Bereit** und **Runde starten** antippen. Einige Spiele sind auf Maus und Tastatur ausgelegt.
4. Über **Lobby** zur Auswahl zurückkehren. Mit Android-Zurück und **Beenden** schließt du die lokale Sitzung.

Im Offline-Modus läuft die Simulation im privaten Android-Prozess `:offline` und nutzt ausschließlich die lokale Loopback-Adresse. Jede Sitzung bekommt einen neuen Schlüssel. Kein PC, WLAN, USB oder LANdash-Konto erforderlich.

## Eine LANcade Session auf dem Handheld starten

1. Odin und Gäste mit demselben vertrauenswürdigen WLAN oder LAN verbinden. Das Netzwerk muss direkte Verbindungen zwischen den Geräten erlauben.
2. Auf dem Odin **LANcade Session starten** wählen. Die Lobby zeigt die **Gästeadresse** samt Port an. Über die Adresse oder **Einladen** lässt sich der Link kopieren.
3. Gäste öffnen den Link am PC oder Mac im Browser oder wählen in der Android-App **LANcade Session beitreten**. Sie wählen einen Gastnamen und treten dem Spiel bei.
4. LANcade auf dem Odin geöffnet lassen. Mit Android-Zurück und **Beenden** schließt der Host die Party für alle. Nach einem Netzwerkwechsel die Party neu erstellen.

Die App bindet den Gastzugang an eine private IPv4-Adresse von WLAN oder Ethernet. Sie nutzt den ersten freien Port von 8787 bis 8816. Der Host behält seinen eigenen, per Sitzungsschlüssel geschützten Zugang auf dem Gerät. Die App richtet keine Internetfreigabe ein.

Offline und beim Android-Host sind alle 25 Spiele verfügbar. Jetoni Wars nutzt die gemeinsame C#-Simulation mit einer lokalen Mono-Laufzeit. Der Android-Host überträgt keine Cup-Punkte.

## Mit LANcade TV zuschauen

1. Im Startmenü **LANcade TV** wählen. Die App sucht zehn Sekunden lang im selben WLAN oder Ethernet nach Übertragungen von Windows- und Android-Hosts.
2. Einen Host antippen oder mit dem Steuerkreuz auswählen und bestätigen. Die Übertragung startet direkt im Vollbild und hält den Bildschirm wach. Du brauchst weder ein Profil noch einen Spielerplatz.
3. Mit **B** oder **Android-Zurück** kehrst du zur Host-Auswahl zurück. Noch einmal zurück führt ins Startmenü.

Die TV-Suche nutzt denselben UDP-Port wie der Beitritt. Nur Hosts mit eingeschaltetem TV und freiem TV-Platz senden TV-Ankündigungen. Wenn sich die Freigabe ändert, wähle **Erneut suchen**. Bei älteren TV-Hosts oder gesperrten Broadcasts kannst du den TV-Link mit `/tv` oder die Gästeadresse eingeben und **Zuschauen** wählen. Die App merkt sich die TV-Adresse getrennt von der Spieleradresse.

### LANcade TV am Beamer

Nach **LANcade Session starten** in der Lobby neben der Gästeadresse **LANcade TV** antippen. Den angezeigten TV-Link mit Port und `/tv` auf dem Beamer-PC im selben LAN öffnen und **Vollbild** wählen. Das Handheld bleibt der Host. Dort kannst du einen Raum auswählen, die Verzögerung einstellen oder TV abschalten. Im Offline-Modus ist TV ausgeblendet.

Für den Gerätetest eine leere Testparty auf dem Handheld öffnen. Am PC `TV_ANDROID_HOST` auf die angezeigte HTTP-Gästeadresse setzen und `node tests/tv-browser.cjs` ausführen. Der Test verwendet zwei getrennte Browserprofile für Raumleitung und TV. Mit `TV_PLAY=1` startet er auch Partien mit Bots. Mit `LC_ONLY=brickstorm,triggerfriends` lässt sich die Auswahl eingrenzen.

### Turbo Rally

Der reguläre Android-Build enthält das [gemeinsame Spielpaket](../docs/Fun-Tracks.md) mit acht Strecken, elf Fahrzeugen und sechs Musiktiteln. Die ARM64-Simulation und die Spieldaten sind Teil jeder APK. Eine separate Odin-Version entfällt. Das Update einer bereits mit demselben Release-Schlüssel signierten lokalen Version ist mit der regulären APK möglich.

```powershell
./android/Build.ps1 -Release -TestOffline
./android/Install-Odin.ps1 -Release
```

Der Build prüft vor dem Signieren den Inhalt der APK mit `Test-RallyPackage.ps1`. Für das Release wird der Test nach dem Signieren wiederholt. Ein fehlendes Paket oder eine abweichende Prüfsumme bricht den Build ab.

## Einer LANcade Session beitreten

1. PC und Handheld im selben vertrauenswürdigen LAN verbinden. Die App nutzt HTTP und WebSocket ohne Verschlüsselung.
2. Auf dem PC die aktuelle `runtime/LANcade.exe` im Modus „LAN“ oder „LAN + Internet“ starten oder auf einem anderen Handheld **LANcade Session starten** wählen.
3. **LANcade Session beitreten** antippen. Die App sucht zehn Sekunden lang nach Hosts im selben Netzwerk. Tippe auf die passende Adresse oder nutze **Erneut suchen**. Für ältere Hosts oder bei gesperrten Broadcasts die Gästeadresse eingeben und **Verbinden** antippen. Ohne Port verwendet die App 8787.
4. Zum lokalen Spielen einen Gastnamen wählen. Spielkarten und Menüs lassen sich antippen. Die physischen Bedienelemente verwenden die vorhandene Gamepad-Belegung des Spiels. Maus- und Tastaturspiele können zusätzliche Eingabegeräte erfordern. Android-Zurück öffnet die Abfrage zum Trennen.

Hosts senden im LAN alle zwei Sekunden den aktuellen Spielernamen, den Gästeport und die LANcade-Version per UDP-Broadcast an Port 47877 (`LANcade/2` für Spieler, `LANcadeTV/2` für TV). Ältere Apps erhalten zusätzlich die bisherigen Ankündigungen mit `/1` ohne Namen. Bei älteren Hosts zeigen beide Listen nur Adresse und Version.

Das Handheld zeigt nur Antworten aus dem lokalen WLAN- oder Ethernet-Subnetz an. Die Suche endet beim Wechsel in den Hintergrund oder beim Verlassen der Ansicht. Offline und im reinen Internetmodus werden keine Sessions angekündigt.

Für den Spielbetrieb ist kein USB-Kabel nötig. Die App verbindet sich über private IPv4-Adressen im LAN. Internet-Einladungen werden nicht unterstützt.

## Lokaler Build

JDK 21, Node.js 26, Android SDK mit Plattform `android-37.0`, NDK 29.0.14206865, Build Tools 36.0.0 und Platform Tools verwenden. Der erste Build lädt Node.js Mobile 18.20.4 und den Lizenztext herunter und prüft beide SHA-256-Werte. Weitere Builds verwenden den lokalen Cache. In PowerShell im Projektverzeichnis mit gesetzten Variablen `JAVA_HOME` und `ANDROID_HOME` ausführen.

```powershell
./android/Build.ps1
./android/Install-Odin.ps1
```

Alternativ die Pfade mit `-Sdk` und beim Build mit `-Jdk` übergeben. Für `-TestOffline` zuerst die Windows-Simulationen bauen. Der Test prüft in Chrome mit Playwright den Zugriffsschutz und alle 25 Spielräume anhand des Android-Webpakets mit Windows-Prozessen. Die ARM64-Prozesse auf dem Gerät separat testen. Die Installation benötigt einen per USB autorisierten Odin 2 Portal. Bei mehreren Geräten mit `-Serial` auswählen. Die Debug-APK und der zugehörige Schlüssel liegen unter `out/android/`. Den Schlüssel privat aufbewahren.

Für die Touch- und Gamepad-Anbindung die passende Windows-Version mit `./Build.ps1` bauen. Mit Playwright und Chrome prüft `node --test tests/android-handheld.cjs` den Gastbeitritt, die Spielauswahl und die Übertragung eines simulierten Controllerzustands. Mit `LANCADE_TEST_EXE` lässt sich dazu die gebaute EXE auswählen.

Für den zusätzlichen LAN-Test vor dem Build mit `-TestOffline` die Variable `LANCADE_TEST_ANDROID_LAN` auf die private IPv4-Adresse des Testrechners setzen. Der Test öffnet vorübergehend einen Gastzugang im LAN und startet BRICKSTORM mit zwei getrennten Browserprofilen.

## Release-Build

Mit PowerShell 7 unter Windows zuerst `./android/Test-Updates.ps1`, dann `./android/Build.ps1 -Release -TestOffline` ausführen. Für den Offline-Test müssen Chrome und das Node-Modul Playwright verfügbar sein. Der Build legt die signierte APK unter `out/android/` ab. Der Standardschalter ohne -Release erzeugt weiterhin ausschließlich einen Testbuild. Install-Odin.ps1 ohne Schalter verwendet den Testbuild, mit -Release die signierte APK.

Der lokale PKCS12-Schlüssel liegt unter `%LOCALAPPDATA%\LANcade\Signing\release.p12`. Das Passwort ist in password.dpapi an das Windows-Benutzerkonto gebunden. Für einen Rechnerwechsel Schlüssel und Passwort getrennt in einem sicheren Backup aufbewahren. GitHub Actions verwendet LANCADE_ANDROID_KEYSTORE (Base64) und LANCADE_ANDROID_PASSWORD nur im Signierschritt für main. Der öffentliche Zertifikatsfingerabdruck ist in Sign.ps1 festgelegt. Bei einem Fehler die Veröffentlichung anhalten und den ursprünglichen Schlüssel wiederverwenden.
