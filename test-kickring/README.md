# Kickring prüfen

Im Projektstamm mit Node und für die Browsertests mit Playwright und Chrome ausführen.

```powershell
node --test test-kickring/input.test.mjs test-kickring/possession.cjs test-kickring/start.test.cjs
node test-kickring/network.mjs
node test-kickring/arenas.cjs
node test-kickring/multiball.cjs
node test-kickring/rules.cjs
node tests/kickring-art.cjs
node tests/kickring-gamepad.cjs --full
node tests/kickring-timing.cjs --full
node tests/kickring-server.cjs runtime/LANcade.exe 20
```

Die drei Browsertests akzeptieren optional `runtime/LANcade.exe` direkt hinter dem Skriptnamen. Der gemeinsame Starthelfer wartet auf die lokale Serveradresse und prüft die Spielfeldseite per HTTP. Die Startgrenzen liegen bei 20 Sekunden für die Quelle und 60 Sekunden für die EXE. Die Tests beenden ihren Server selbst.

## Eingaben messen

`node tests/kickring-timing.cjs runtime/LANcade.exe --full --json=out/kickring-timing.json` misst je 100 Schussfreigaben von Host und Gast, abwechselnd per Tastatur und emuliertem Gamepad. Zusätzlich prüft der Test einen geladenen Schuss mit Ball und zwei Grätschen. Die normalen Browsertests laufen ohne Messung.

Für eine manuelle Probe in einer separaten PowerShell mit synthetischen Testprofilen starten.

```powershell
$env:LANCADE_KICKRING_TIMING = '1'
try { node app/server.mjs --test } finally { Remove-Item Env:LANCADE_KICKRING_TIMING }
```

Im Browser die ausgegebene lokale Adresse öffnen. Die Messanzeige erscheint im Spiel unten links. Im Kickring-Frame liefert `window.kickringTiming()` eine Kopie der letzten 512 Einträge. Nur der sendende Testclient erhält seine Messwerte. Die Freischaltung erfordert beide Schalter.

| Feld | Bedeutung |
|---|---|
| seq, round, press | Nachricht, Runde und bei Tastendruck die Aktionsnummer |
| step | Simulationsschritt der Verarbeitung, einschließlich der Schritte für Spielunterbrechungen |
| wait, publish | Millisekunden vom Servereingang bis zur Verarbeitung und von dort bis zur Übergabe an den Versand |
| roundTrip (WS) | Millisekunden vom Senden bis zum bestätigten Zustand, einschließlich Serverzeit |
| render | Millisekunden vom Empfang bis zum Ende der Canvas-Zeichenbefehle |
| total (Σ) | Millisekunden ab Tastaturereignis oder Gamepad-Abfrage bis zum Ende der Zeichenbefehle |
| exact | Das bestätigende Zustandsbild wurde direkt gezeichnet. Bei false war bereits ein neueres Bild verfügbar. |

Einzelne schnelle Eingaben können vor dem nächsten Schritt zusammenfallen. Zeilen ohne `drawn` sind keine abgeschlossenen Messungen. Eine Bestätigung belegt die Verarbeitung, auch wenn beispielsweise die Grätsche noch gesperrt war. Bildschirmabtastung, physischer Tastendruck und die Wartezeit bis zur ersten Gamepad-Abfrage liegen außerhalb der Messung. Browser- und Serverzeit dürfen nur als jeweilige Differenzen ausgewertet werden.
