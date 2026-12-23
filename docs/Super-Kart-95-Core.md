# Super Kart ’95 – eigenständiger Classic-Core

## Start und Bedienung

Die Datei [Super-Kart-95.html](../out/Kart95-Core/Super-Kart-95.html) öffnet das Spiel direkt im Browser. Sie enthält die Classic-Strecken, Grafiken und Audiodaten. Die erste Interaktion schaltet den Browserton frei. Die HTML-Datei braucht weder LANcade noch einen Server. Für zwei Spieler ein zweites Fenster erlauben. Die Eingaben beider Spieler funktionieren im jeweils aktiven Spielfenster.

| Aktion | Spieler 1 | Spieler 2 |
| --- | --- | --- |
| Gas und Bremse | ↑ und ↓ | W und S |
| Lenken | ← und → | A und D |
| Springen und Driften | Leertaste | F |
| Item einsetzen oder nach hinten verwenden | E oder Q | G oder H |

Esc pausiert, Enter bestätigt das Ergebnis. Im Einzelspieler-GP hängt der weitere Verlauf vom Rang und den verbleibenden Versuchen ab. Fahrerauswahl, Zwischenstand und Ergebnis sind eigene Browseransichten. Die Zwei-Spieler-Ansichten teilen sich eine Simulation und laufen in getrennten Fenstern.

## Aufbau

| Teil | Einstieg und Aufgabe |
| --- | --- |
| Offline | [snes-core.mjs](../app/games/kart95/snes-core.mjs) begrenzt die Auswahl auf acht Fahrer, Classic, neun Items, fünf Runden und 50, 100 oder 150 cc. GP, Zeitfahren, Match Race und Ballonkampf verwenden denselben Rennschritt. |
| Simulation | [simulation.mjs](../app/games/kart95/simulation.mjs) verwaltet Start, KI, Kontakte, Runden und Ziel. [track-core.js](../app/public/kart95/track-core.js), [physics.js](../app/public/kart95/physics.js) und [items.mjs](../app/games/kart95/items.mjs) verarbeiten Eingaben, Untergrund, Bewegung und Items. |
| Cup und Anzeige | [championship.mjs](../app/games/kart95/championship.mjs) berechnet Punkte, Bonusversuche und Startaufstellung. [frame.mjs](../app/games/kart95/frame.mjs) liefert den Zustand für beide Oberflächen. Aufbewahrte Zustände brauchen eine Kopie. |
| Inhalt | [packs.mjs](../app/games/kart95/packs.mjs) prüft Classic und Horizons getrennt. [pack-rules.mjs](../app/games/kart95/pack-rules.mjs) wählt die Regeln des Pakets. [drivers.js](../app/public/kart95/drivers.js) ergänzt die acht [Stammfahrer](../app/public/kart95/classic-drivers.js) um weitere Fahrer und Varianten. |
| Spieloptionen | [extra-items.mjs](../app/games/kart95/extra-items.mjs) enthält die Zusatzitems und die Verteilung eigener Itemlisten. [driving-extras.js](../app/public/kart95/driving-extras.js) ergänzt Drift-Turbo und Autopilot. [engine-classes.js](../app/public/kart95/engine-classes.js) enthält die zusätzliche 200-cc-Abstimmung. Die Streckengeometrie verarbeitet Mirror für beide Pakete. |
| LANcade | [race.mjs](../app/games/kart95/race.mjs) bindet die Erweiterungen an die Simulation und stellt sie beim Laden eines Prüfzustands wieder her. [lan-rules.mjs](../app/games/kart95/lan-rules.mjs) regelt größere Startfelder, Zusatzwertung und Zeitlimits. [index.mjs](../app/games/kart95/index.mjs) verwaltet Lobby, Spieler, Zuschauer und die Übertragung. |

Der [Offline-Build](../build/kart95-core.mjs) verfolgt die Importe des [Browserspiels](../build/kart95-core/player.js). Er lehnt LAN-Server, LAN-Regeln, Zusatzitem- und Driftmodule ab. Gemeinsam genutzte Darstellungs- und Regeltabellen können zusätzlich Metadaten der Erweiterungen enthalten. Nur Classic wird als spielbares Paket eingebettet. ROMs und ASM-Quellen bleiben außerhalb beider Builds.

## Spieloptionen in LANcade

Der Host legt vor dem Start drei Dinge unabhängig voneinander fest. Die kompakte Raumansicht und die vollständigen Einstellungen verwenden dieselben Bedienelemente. Die [Raumregeln](../app/games/kart95/room-rules.mjs) gelten auch für Zuschauer und beim Wiederbeitritt.

1. **Streckenpaket** wechselt zwischen Classic und Horizons. Jedes enthält 20 Rennstrecken und vier Arenen. Der Wechsel behält die Nummer von Cup und Strecke beziehungsweise Arena bei. Musik, Grafik und Cup-Wertung folgen dem Paket.
2. **Fahrerfeld** bietet acht Stammfahrer oder bis zu zwölf Karts mit Gastfahrern und Varianten. Beim Wechsel auf Original erhalten Gastfahrer freie Stammfahrer. Varianten fallen weg, überzählige Bots verlassen das Feld. Bei mehr als acht menschlichen Teilnehmern ist Original gesperrt. Die Schaltfläche „Auffüllen“ ergänzt Bots bis zur gewählten Grenze.
3. **Rennregeln** bestimmen die folgenden Einstellungen gemeinsam. Einzelne Änderungen wechseln zu „Eigene“. Die letzte manuelle Konfiguration bleibt für die Dauer des Spielraums verfügbar.

| Rennregeln | Klasse | Runden | Items | Drift | Arena |
| --- | --- | --- | --- | --- | --- |
| SNES | 100 cc | 5 | 9 Originalitems | klassisch | 3 Ballons |
| Erweitert | 200 cc | 3 | alle 22 | drei Turbostufen | 90 Sekunden |
| Eigene beim Öffnen | 100 cc | 3 | 9 Originalitems | drei Turbostufen | 90 Sekunden |

Beide festen Vorlagen starten ohne Mirror. Im Zeitfahren gibt es keine Items. Für einen Classic-Grand-Prix mit zwei Menschen und sechs KI-Fahrern Classic, Original, Grand Prix und SNES wählen und das Feld auffüllen. Die Raumvorlage behält die LAN-Zeitlimits und die gemeinsame Ergebnisanzeige bei. Der eigenständige Offline-Core bleibt separat.

## Reproduzierbare Prüfung

Aus dem Projektverzeichnis ausführen. Für die Browserprüfung müssen Playwright und Chrome verfügbar sein. Die Referenzvergleiche benötigen die lokalen Aufzeichnungen in `out/kart95-snes`.

```powershell
node build/kart95-core.mjs
node --test tests/kart95-core.test.mjs
node --test tests/kart95-modules.test.mjs
node tests/kart95-core-browser.cjs
node tests/kart95-core-replay.mjs
$env:LANCADE_KART95_PACKS='app/kart95-packs'
node tests/kart95-photo.mjs --core
node tests/kart95-photo.mjs --stripe --core
node tests/kart95-pairs.mjs --match-hud --core
node tests/kart95-gp-rivals.mjs
```

Der [ASM-Abgleich](Super-Kart-95-ASM.md) prüft unter anderem die aktiven Fahrertabellen, GP-Punkte, den Bonus für drei gleiche Platzierungen und die Reihenfolge der Fotofinish-Vergleiche. Der Core ist eine JavaScript-Portierung. Das Programm übernimmt die bestehende, bereits vermessene Simulation und trennt sie von den Zusatzregeln. Es führt keinen 65816-Code aus.

- In 19 aufgezeichneten Classic-Starts stimmen Positionen, Ränge und geprüfte KI-Steuerwerte aller acht Karts über 167.055 Rennschritte überein. Je Start kommen die Eingaben und gegebenenfalls das anfängliche Zufallswort aus der Messung. Der Mushroom Cup endet nach fünf Rennen mit 25 Punkten und dem zweiten Platz für Peach. Bei den übrigen drei Serien prüft der Test auch die Rundendurchgänge, die geänderte Startaufstellung bei Wiederholungen und das Ausscheiden nach dem letzten Versuch.
- Im Fotofinish kann das Original Kamera und Musik vor der Rangkorrektur auswählen. Der Core bildet diese Reihenfolge nach. Die LAN-Version zeigt den gewerteten Sieger. Beide berechnen die Hundertstelkorrektur mit regulärem Übertrag. Das fehlerhafte Sekundenwort der Konsole bei einem Übertrag wird bewusst vermieden.
- Die GP-Hauptserie mit Rivalen erreicht je Richtung 32 von 32 Läufen und 109 von 109 erwarteten Aktionen. Zusammen mit den Kontrollserien und den kürzeren 150-cc-Starts sind es je Richtung 320 Läufe, 1.291.379 Schritte und 371 von 371 Aktionen. Geprüft werden unter anderem die Positionen aller acht Karts, Höhe und Blickrichtung der sieben Rivalen sowie Zeitpunkt, Fahrer und Art jedes KI-Angriffs. Mirror verwendet gespiegelte Eingaben und Koordinaten derselben Aufzeichnungen.
- Im Match Race stimmen Uhr, Itemfeld und Münzausschnitt in jeweils 602 von 602 Ansichten für Core und LAN überein. Die separate HUD-Serie prüft 108 Zeit- und Itemfelder, 30 Platzanzeigen und 58 Münzausschnitte. Bei vier GP-Starts stimmt der Übertragungszeitpunkt der oberen Uhr in allen 320 Bildern.
- Die 320 GP-Läufe je Richtung prüfen einen Menschen mit sieben Rivalen. Für zwei Menschen mit sechs Rivalen stimmen die acht zur Zeitkalibrierung genutzten Serien in 2.896 von 2.896 Starts je Richtung überein. Das umfasst die ersten 80 Rennschritte auf Mario Circuit 1 und Alpine Pass 1. In der separaten Serie mit 192 neuen Eingabefolgen je Richtung stimmen die geprüften Gegnerwerte über alle 80 Schritte bei 56 Starts, die Spielerwerte bei 132 und die Platzierungen bei 182. Es besteht weiterhin eine Abweichung zur SNES-Zeitsteuerung. Details stehen im [ASM-Abgleich](Super-Kart-95-ASM.md#zwei-menschen-und-sechs-ki-fahrer).
- Der Test `node --test --test-name-pattern="mirror false" tests/kart95-grid-runtime.mjs` startet die lokale EXE mit zwölf Spielern und einem Zuschauer. In den beiden Einrundenrennen auf Classic und Horizons kamen alle zwölf Karts ins Ziel. Die Clients liefen auf demselben Rechner.
