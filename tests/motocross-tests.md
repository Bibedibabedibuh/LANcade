# Mini Motocross prüfen

Alle Befehle laufen vom Projektstamm in PowerShell mit Node.js 26 und den vorhandenen Projektabhängigkeiten. Die Browsertests benötigen Playwright und Chrome. Die Skripte starten eigene Testprozesse mit synthetischen Profilen. Sie ändern weder die produktive Spielkonfiguration noch das Netzwerkprotokoll.

## Kurzer Durchlauf

```powershell
node --test tests/motocross*.mjs
```

Der normale Lauf enthält zwei Wiederholungen mit zwölf Fahrern, zehn Revanchen und die Grenzfälle der Tunnelwarnung. Die übrigen Skripte können unabhängig ausgeführt werden.

## Messlauf mit der Windows-Version

```powershell
$env:LC_MOTOCROSS_LOG = Join-Path (Get-Location) ("out/experten/motocross/" + (Get-Date -Format yyyyMMdd-HHmmss))
$env:LC_MOTOCROSS_STRESS = '1'
node --test tests/motocross-replay.test.mjs
node tests/motocross-starts.cjs runtime/LANcade.exe
node tests/motocross-tunnel.cjs runtime/LANcade.exe
node tests/motocross-hud.cjs runtime/LANcade.exe
node tests/motocross-pursuit.cjs runtime/LANcade.exe
node tests/motocross-browser.cjs runtime/LANcade.exe
```

Ohne EXE-Argument verwenden die CJS-Skripte den lokalen Quellstand. Ohne LC_MOTOCROSS_LOG entstehen keine Messdateien. Ein neuer Ausgabeordner hält frühere Protokolle getrennt. LC_MOTOCROSS_STRESS aktiviert die längeren Prüfungen für den aktuellen Prozess und seine Kindprozesse. Für den kurzen Lauf den Wert wieder auf 0 setzen.

Der HUD-Test prüft die fünf Naturgewalten mit vorgegebenen Rennzuständen und den Wechsel in den Zuschauermodus. Der Verfolgungstest wartet im Schwarzwald auf den Erdrutsch und prüft nach dem Ausscheiden die Revanche mit ausgeschalteter Naturgewalt.

## Protokolle auswerten

- **starts.json** erfasst zehn neue Serverprozesse ohne und zehn mit einem zusätzlichen CPU-Worker. Dieser simuliert zwölf Fahrer. Der Betriebssystemcache bleibt aktiv. Das Ereignis listening bedeutet, dass der Server seine Adresse gemeldet hat. ready prüft zusätzlich die ausgelieferte Spielseite. Die 20 Sekunden Startfrist bleiben unverändert.
- **browser.json** erfasst mit monotoner Zeit die Phasen vom Start bis zur Revanche. Bei einem Fehler stehen Phase und letzte Ereignisse auch im Terminal. input bezeichnet gesendete Änderungen, snapshot den Phasenwechsel beim Empfang und frame den ersten in einem Animationsframe sichtbaren DOM-Zustand. Die Messung endet vor der physischen Bildausgabe. score listet pro Sitz Trickpunkte, vorläufige Punkte, Bonus und Rang auf.
- **replay.json** enthält die geordnete Testfolge mit Sitz, Zeit in der simulierten Runde und Ankunftstick. 100 Wiederholungen vergleichen öffentliche Zustände, anschließend alle Fahrerwerte, Titel und Ergebnisse. Die ersten zehn Sekunden werden im 40-ms-Takt geprüft, danach alle 500 ms. Die Physik bleibt bei 60 Hz. Die Präsentationszeit nach der Wertung ist vom Vergleich ausgenommen.
- **rematches.json** und **rematches-load.json** prüfen je ein Rennen und zehn Revanchen im selben Raum. Jede gewertete Runde muss genau ein Ergebnis melden.
- **loopback.json** enthält Messungen mit zwölf echten WebSockets am lokalen Rechner. Eingaben und öffentliche Zustände werden mit den tatsächlichen Ankunftsticks wiedergegeben. Der Test trennt einen Fahrer für rund 300 ms und simuliert zweimal bei elf Gästen einen vollen Sendepuffer. Für das 95. Perzentil zählen nur nach der Freigabe erzeugte und empfangene Zustände. Das lokale Prüfziel liegt unter 100 ms. Die Datei enthält keine echten Profile oder Sitzungsadressen.
- **tunnel.json** und die PNG-Dateien prüfen den Client mit reproduzierbaren Physikzuständen in Deutsch und Englisch. Die Warnung gilt beim Fahren am Boden ab 360 m bis vor 395 m und nur oberhalb 83 km/h. Im Test mit 80 km/h und bei Zuschauern bleibt das Bremssymbol verborgen.

elapsedMs ist die Zeit seit Beginn des jeweiligen Messlaufs. ms bezeichnet die Dauer des Einzelstarts oder die simulierte Zeit der Eingabefolge. tick ist der Simulationsschritt bei Ankunft. Die Aktion wirkt frühestens im nächsten Schritt. Messwerte von Loopback, synthetischer Reaktionszeit und Browser ersetzen keine Handheld-, WLAN- oder Nutzertests.
