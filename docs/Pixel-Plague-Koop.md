# Pixel Plague im Koop

## Orientierung und Zeitwahl

Im Modus **Shared Memory** markiert ein weißer Pfeil das eigene Namensregister. Zum Start und bei jedem neuen Paar verbindet ein Lichtimpuls die Vorschau 650 ms lang mit dem Paar. Er folgt beiden Hälften bei Bewegung und Drehung. Bei reduzierter Bewegung bleibt der Pfeil. In der Übersicht und beim Zuschauen gibt es keinen Lichtimpuls.

Im Zeitmenü stehen für Shared Memory die zum Abräumen benötigten Viren pro Minute für die gesamte Gruppe. Der Wert ist auf eine Nachkommastelle gerundet. Bei **Hot Swap** steht dort die Zahl der möglichen Übergaben. Die Partie endet vor einem Wechsel am Zeitlimit. Bei einer Minute sind es daher drei, bei zwei Minuten sieben. Endlos bleibt auswählbar. Beide Modi zeigen das gemeinsame Ziel für die aktuelle Besetzung einschließlich Bots an.

## Zeitvergleich

`node tests/bugbusters-coop.mjs` vergleicht eine und zwei Minuten mit zwei, acht und zwölf Plätzen. Pro Modus und Besetzung laufen sechs Seeds jeweils mit vertauschten Botstufen 0 und 1. Vor dem ersten Zeitlimit müssen Felder, aktive Paare und Vorschau in beiden Durchgängen übereinstimmen. Jedes Ergebnis ist eine JSON-Zeile. Alle Zeiten sind in Millisekunden angegeben.

- `idle` zählt Zeit auf einem bereits sauberen Feld. `busy` misst in Shared Memory die Zeit mit eigenem aktiven Paar während einer fremden Auflösung. Lenken ist dann weiter möglich.
- `idleDelta` und `busyDelta` sind die Mediane der paarweisen Differenzen pro Sitz. `recommend` erfordert mehr Teamsiege und höchstens 15 Sekunden zusätzliche Wartezeit auf sauberen Feldern.
- In den großen Gruppen erfüllte die Verlängerung beide Ziele zusammen in keinem der Modi. Die Zeitwahl bleibt bei der Raumleitung. Der Test ändert keine Voreinstellungen.

## Offline-Test mit zehn Personen

Die Datei lässt sich im Projektverzeichnis mit `node tests/bugbusters-orientation.mjs` unter `out/Pixel-Plague-Orientierung.html` erzeugen und lokal im Browser öffnen. Für alle Personen dasselbe Gerät, dieselbe Größe und denselben Zoom verwenden. Die Markierung vorher nicht verraten. Die vier Aufgaben pro Person wechseln zwischen acht und zwölf Plätzen sowie beiden Varianten. Die Reihenfolge der Varianten ist ausgeglichen. Die Testpersonen sollten die vorherigen Durchgänge nicht beobachten.

Vor dem Schließen die CSV speichern. Für jede Person die erste Aufgabe mit und ohne Lichtimpuls vergleichen. `guide` markiert den Lichtimpuls, `correct` den richtigen Erstklick, `within2s` einen Treffer innerhalb von zwei Sekunden. Der Zielwert liegt bei neun von zehn Personen. Erstklick und tatsächliche Fehlablagen im Spiel getrennt beurteilen. Ein Klicktest belegt keine Verbesserung der Fehlablagen. Dafür eine anschließende Spielrunde beobachten.

## Eingabediagnose auf dem Host

Die Diagnose ist standardmäßig aus. Zum Aktivieren die Windows-Version in einer neuen PowerShell aus dem Projektordner starten.

```powershell
$env:LANCADE_PIXEL_TRACE = '1'
try {
    & .\runtime\LANcade.exe
} finally {
    Remove-Item Env:LANCADE_PIXEL_TRACE
}
```

Alternativ vor `node app/server.mjs` dieselbe Variable für den Serverprozess setzen. Beim nächsten normalen Start ist die Diagnose aus. Eine bereits laufende Instanz übernimmt die Einstellung erst bei einem Neustart.

Pro Prozess liegt die letzte Ausgabe unter `%LOCALAPPDATA%\LANcade\diagnostics\pixel-plague-<PID>.json`. Die Datei enthält maximal 512 Ereignisse, keine Profilnamen, Spieler-IDs oder Rohpakete. Sie wird bei Aktivität etwa einmal pro Sekunde und zum Rundenende aktualisiert. Der nächste Start kann einen anderen Dateinamen verwenden. Alte Dateien bei Bedarf lokal entfernen. Bei Schreibfehlern läuft das Spiel weiter. Für die Diagnose entsteht kein zusätzliches Netzwerkpaket.

`round`, `seat`, `field`, `currentPair`, `ms` und `tick` zeigen die Serversicht. Ein Tick entspricht zehn Millisekunden Spielzeit. `inputRound`, `pair`, `seq` und `action` beschreiben die Eingabe. Nichtnumerische Kennungen und unbekannte Aktionen werden als null abgelegt.

| Status | Bedeutung |
| --- | --- |
| queued, applied, blocked | Eingereiht, ausgeführt oder durch die Spielregeln blockiert |
| wrong-pair, stale | Paar war bei Eingang bzw. bei Ausführung schon veraltet |
| duplicate, old-seq | Zuletzt angenommene Sequenz wiederholt oder ältere Sequenz |
| busy | Zwölf Eingaben warten bereits |
| handover, disconnect, left, closed, round-end | Wartende Eingabe wegen Wechsel, Verbindungsabbruch, Austritt, Raumende oder Rundenende verworfen |
| wrong-round, countdown, ended | Falsche Runde, noch im Countdown oder Zeit abgelaufen |
| unknown-seat, inactive, no-pair | Kein spielberechtigter Sitz oder kein steuerbarer Chip |
| invalid-action, invalid-seq | Ungültiger Befehl oder ungültige Sequenz |

Der Server sieht nur eingetroffene Aktionen. Das Protokoll kann eine lokal nie abgeschickte Taste nicht erkennen.
