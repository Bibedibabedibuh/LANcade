# Debug & Cheats für die Spielleitung

1. Öffne als lokaler Server-Host einen Raum im freien Spiel. Auch als Zuschauer kannst du eine laufende Partie betreuen.
2. Drücke **F6** oder klicke oben auf **Debug**. Du kannst die angebotenen Aktionen zuerst ansehen. Erst **Testmodus aktivieren** kennzeichnet den Raum für alle als **TEST**.
3. Wähle während der Runde einen Spieler oder Bot. Die Werte im Fenster aktualisieren sich zweimal pro Sekunde. Klicke auf eine Aktion, um sie sofort auf dem Server auszulösen. Einige Aktionen wirken auf ein Team oder die gesamte Runde.
4. Mit **Live-Werte im Spiel einblenden** beobachtest du das gewählte Ziel auch nach dem Schließen des Fensters. **F6** bringt dich zurück ins Spiel. Die Simulation läuft bei geöffnetem Fenster weiter.

Nur der Server-Host hat Zugriff. Eine übertragene Raumleitung erhält keine Debugrechte. Party-Sessions und verbundene LANdash-Veranstaltungen sperren die Aktionen. Ein Testspiel kann regulär enden und die Siegerehrung zeigen. Der Server meldet für diesen Raum keine Ergebnisse an LANdash, auch bei einer Revanche oder wenn später eine Veranstaltung verbunden wird.

**Zurück zum regulären Spiel** geht es durch Schließen und erneutes Öffnen des Raums. Das Schließen des Debugfensters oder die Rückkehr zur Lobby beendet den Testbetrieb eines weiterhin offenen Raums nicht.

## Aktionen pro Spiel

| Spiel | Testaktionen | Beispiel für einen Test |
| --- | --- | --- |
| Aim Gott | Adlerauge, Zielmagnet, Zielvorschau | Trefferfläche und Zielhilfe vergleichen |
| Brickstorm | Inventar füllen, Rettungsanker, Angriff spiegeln | Abwehr mit vollem Inventar prüfen |
| Cable Clash | Firewall, Ghost und Magnet | Kabel durchqueren und Gegenstände einsammeln |
| Castle Carnage | 1.000 Gold, Held heilen und Mana auffüllen, Burg reparieren | Teure Ausbauten und Verteidigung ausprobieren |
| Chaos & Conquer (lokaler Prototyp) | Team-Anlagen reparieren, Produktion beschleunigen | Nachschub an mehreren Standorten beobachten |
| Dagestan Octagon | Heilen, Energie auffüllen, auf 1 HP setzen | Spezialangriffe und K. o. testen |
| Galaxy Brawl | Reparatur mit zehn Sekunden Schutz, fünf Novas | Dichte Gegnerwellen und Flächenschaden prüfen |
| Galopp Blitz | Energie, Turbo, Schutz | Überholen und Angriffe abwehren |
| Gib ihm Tauziehen | Fünf Züge, bis zum Anschlag ziehen | Teamwertung und Zieleinlauf prüfen |
| Jetoni Wars | 50 Jetonis, Magnet | Einkaufen und Fangschale testen |
| Jetpack Jumble | Schild, Münzmagnet | Kollision und Sammelradius prüfen |
| Jump Prix | Neutrales Gebiet erobern oder Missionsziel erreichen, zehn Punkte | Einen Besitzerwechsel oder Missionswechsel auslösen |
| Kickring | Dreifache Torpunkte, Tackling bereit, ein Punkt | Multiplikator und Gleichstand testen |
| Clan Wars (lokaler Prototyp) | Je 500 Gold, Holz und Nahrung, Mana und Fähigkeiten aufladen | Ausbau und Zauber ausprobieren |
| Mini Motocross | Nitro füllen, drei Sekunden Boost | Schanzen mit mehr Tempo anfahren |
| Minigolf Mayhem | Schlagzahl der aktuellen Bahn löschen, Ballkontakte für alle zehn Sekunden aussetzen | Gedränge am Loch vergleichen |
| Panel Panic | Anstieg stoppen, eingehenden Müll löschen, 1.000 Punkte | Rettung kurz vor dem oberen Rand testen |
| Pixel Plague | Paar gleich färben, erste Farbe wechseln, Störchips löschen | Kettenreaktionen vorbereiten |
| POGO RUSH | Dreifachladung, zehn Uran | Sprünge und Uranwertung prüfen |
| Super Kart ’95 | Stern ins Inventar, zehn Münzen | Item-Einsatz und Fahrverhalten testen |
| Tank Tantrum | Panzer reparieren, Schild aktivieren | Schutzwirkung bei einem Treffer vergleichen |
| Toybox TNT | Drei Bomben mit Reichweite vier, Schutzanzug, Fernzünder | Kettenexplosionen gezielt auslösen |
| Trigger Squad | Heilen, Rüstung und Budget oder Arcade-Schutz, auf 1 HP setzen | Ausrüstung und Schaden prüfen |
| Turbo Rally | Fünf Sekunden Vollgas für einen menschlichen Fahrer, Rennlimit für alle auf fünf Sekunden setzen | Start und Rennende prüfen |
| Vector Fall | Energie auffüllen, Schild laden | Fähigkeiten und Hindernisse testen |

Die normalen Spielregeln gelten nach einem Eingriff weiter. So braucht der Farbwechsel in Pixel Plague ein aktives Paar. Nach dem Ausscheiden oder zwischen zwei Durchgängen können Ziele vorübergehend fehlen.

## Prüfungen

Die Datei [admin-debug.test.mjs](../tests/admin-debug.test.mjs) prüft die Spielmodule, den privaten Jetoni-Prozess, den Gastzugriff, die Raumlebensdauer, Party-Sessions und ein simuliertes LANdash-Event. [admin-debug-browser.cjs](../tests/admin-debug-browser.cjs) prüft Host und Gast mit Chrome und Playwright.

```powershell
node --test tests/admin-debug.test.mjs
node tests/admin-debug-browser.cjs runtime/LANcade.exe
```
