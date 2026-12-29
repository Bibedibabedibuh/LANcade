# Dagestan Octagon lokal prüfen

Im Projektstamm mit Node und dem für die LANcade-Browsertests eingerichteten Playwright ausführen.

```powershell
node --test test-dagebaem/*.test.mjs
node test-dagebaem/render-browser.cjs
node test-dagebaem/feedback-browser.cjs
$env:TRACE_TEST = '1'
node test-dagebaem/feedback-browser.cjs runtime/LANcade.exe
Remove-Item Env:TRACE_TEST
```

## Eine Partie aufzeichnen und nachspielen

```powershell
node app/server.mjs --test --dagebaem-trace | Tee-Object -FilePath out/dagebaem.log
```

Die lokale Testadresse öffnen und mit synthetischen Profilen eine oder mehrere Partien abschließen. Nach der letzten Siegerehrung den Prozess mit Strg+C beenden. Unter Windows PowerShell 5 die Datei bei Bedarf als UTF-8 speichern.

```powershell
node test-dagebaem/replay.mjs out/dagebaem.log 100
```

Nur beide Startparameter zusammen aktivieren die Diagnose. Jede Zeile mit dem Präfix `DAGEBAEM ` enthält ein JSON-Objekt. Für die Weitergabe ausschließlich diese Zeilen verwenden. Sie enthalten Sitznummern ab null und die Sortierreihenfolge der Kämpfer, keine Profilnamen, Spieler-IDs oder Anmeldedaten. Die Aufzeichnung enthält den tatsächlichen Spielverlauf. Sie ist für lokale Tests vorgesehen.

- `start` legt Modus, Arena und Besetzung fest. `round` trennt Revanchen. Eine neue Verbindung erhält eine eigene `link`-Nummer.
- `input` nennt die Eingabesequenz `seq` und den letzten bei Annahme abgeschlossenen Schritt `tick`. Die früheste Wirkung liegt einen Schritt später. Fehlende oder ungültige Sequenzen sind `null`.
- `step` enthält die ausgewerteten Steuerwerte, Quellen kurzer Tastendrücke und die von Bots verwendeten Zufallszahlen. Nach dem Loslassen kann ein kurzer Tastendruck aus einem älteren Paket stammen. `disconnect` kennzeichnet Verbindungsabbrüche.
- `strike` nennt Ausführungsschritt, Aktion, Treffer, Blocks und Schaden. `sent` zeigt, ob die private Rückmeldung in den Versand ging. Eine gehaltene Taste kann mehrere Angriffe auslösen. Für die Zuordnung Runde, Verbindung, Sequenz und Schritt berücksichtigen.
- `frame` meldet den im sichtbaren Browser gezeichneten Zustand `drawn` und gegebenenfalls die Sequenz der sichtbaren Angriffsrückmeldung `strike`. Der Host vermerkt den Empfangsschritt. Die Meldung misst weder den physischen Bildschirm noch die einfache Netzlaufzeit.
- `end` enthält Endpositionen, Lebenspunkte, Schaden, K.o. und Ränge. Die Wiederholung prüft alle ausgeführten Angriffe, Zufallsabrufe, den Endschritt und diese Endwerte. Sie nutzt dieselbe Engine-Fassung. Unvollständige Partien oder fehlende Schritte führen zu einem Fehler.

Die Wiederholung simuliert die bereits angenommenen Eingaben. Sie baut keine Socketverbindungen auf. Die Tests in `trace.test.mjs` prüfen zusätzlich den Server mit einer kontrollierten Uhr, einschließlich Rückstau, Verbindungswechsel und Ablauf der Kulanzzeit.
