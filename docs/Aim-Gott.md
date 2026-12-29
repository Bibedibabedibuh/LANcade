# Aim Gott

Aim Gott ist ein gemeinsamer Schießstand für 1–12 Spieler. Der interne Spielschlüssel lautet `aimgott`. Ein Durchgang mit sechs Runden zählt in der Party-Session als **ein einziges Spiel**. CT und T bestimmen die Gewehrwahl. Standardmäßig spielt jeder für sich.

## Teammodus

Der Host kann unter **Einstellungen** den **Teammodus** für jeden Spielmodus einschalten (am Gamepad L3). Direkt am Schalter sehen alle, wie Punkte und Sabotage im Team zählen. Falls alle dieselbe Seite gewählt haben, verteilt das Spiel die Spieler zunächst abwechselnd auf CT und T. Bis zum Start kann jeder die Seite wechseln. Bots füllen die kleinere Seite auf. Beide Seiten brauchen mindestens einen Spieler oder Bot.

Treffer und Abzüge zählen gemeinsam zum Rundenziel. Nach sechs Runden entscheidet die Summe aller Teampunkte. Bei Gleichstand teilen sich beide Teams Platz eins. Die Statistik zeigt den individuellen Beitrag und die Fehlschüsse. Wer aussteigt, erhält selbst keinen Platz. Schon erzielte Punkte bleiben beim Team. Sabotage trifft nur die Gegenseite, ein Fehlschlag bei Mystery weiterhin nur den Schützen.

## Spielablauf

Vor dem Start wählt der Host per Vorschaubild eine feste Karte oder **Zufall** für alle im Raum. Am Gamepad wechselt standardmäßig B zur nächsten Option. Bei Zufall lost der Server für die sechs Runden sechs verschiedene Karten aus. Die nächste Karte wird in der Rundenpause angekündigt. Die Reihenfolge bleibt bei einer erneuten Verbindung erhalten und wird bei einer Revanche neu ausgelost. Jede Karte hat drei Ansichten für Pistole, Gewehr und AWP. Die Entfernungsschilder markieren bei Gewehr und AWP die kürzeste und die längste Distanz. Alle Karten verwenden dieselben Zielbahnen, Entfernungen und Trefferflächen.

| Karte | Schauplatz |
|---|---|
| Industriehof | Betonwände, Container und Baukran |
| Kasbah | Sandsteinfestung mit Torbogen und Palmen |
| Campanile | Italienischer Platz mit Glockenturm und Arkaden im Abendlicht |
| Reaktor 7 | Kraftwerk mit Kühltürmen und Silos |
| Mercato | Marktplatz mit gestreiften Markisen und Obstständen |
| Depot | Lagerhallen mit Stahlsteg in der Dämmerung |
| Bürotrakt | Empfangshalle mit Glasfront und verschneiter Stadt |

Die beiden benachbarten Schützen stehen in der 3D-Szene. Beim Schwenken, Neigen und Zoomen folgen sie derselben Perspektive wie der Boden und die Gebäude. Auf schmalen Bildschirmen liegen ihre Plätze unterhalb des Zielbereichs.

Nach drei Sekunden Countdown beginnt die erste Runde. Eine Runde endet, sobald jemand das Punkteziel erreicht oder nach drei Minuten. Die Pause dauert 1,5 Sekunden, mit Freischaltung 4,6 Sekunden. Je Waffenstufe hat die erste Runde feste rote Ziele, die zweite bewegte. Die Bewegungen wechseln zwischen horizontaler Bahn, Bogen und vertikaler Bahn.

| Runden | Waffe | Distanzen in Metern | Zeitfenster je Ziel | Schusspause |
|---|---|---|---|---|
| 1 und 2 | Pistole | 9, 13, 17 | 6 s | 220 ms |
| 3 und 4 | CT mit M4, T mit Kalaschnikow | 23, 27, 32, 38 | 6 s | 100 ms bzw. 115 ms |
| 5 und 6 | AWP | 46, 56, 68, 82, 94 | 9 s | 1.050 ms |

Die Scheibe erscheint erst 650–1.650 ms nach Beginn des Zeitfensters. Der erste gültige Treffer am Server bringt einen Punkt und beendet das laufende Zeitfenster sofort. Bei Gewehr und AWP werden alle Entfernungen einmal pro Durchlauf gezogen. Auch beim Mischen darf sich die letzte Entfernung nicht direkt wiederholen.

**Wer war zuerst?** Bei einem Schuss bis einschließlich 500 ms nach dem Ende einer Haupt- oder Zusatzscheibe sieht nur der Schütze kurz „Schon getroffen · Name“ in der Spielerfarbe des Gewinners oder „Ziel abgelaufen“. Das gilt auch direkt nach dem entscheidenden Rundentreffer. Pro Person und Ziel gibt es höchstens einen Hinweis. Eigene Doppeltreffer und unbekannte oder ältere Ziel-IDs bleiben ohne Meldung. Die Versuche lösen keinen Fehlerton und keine Schusssperre aus. Sie zählen weder als Treffer noch als Fehlschuss. In der persönlichen Detailstatistik stehen beide Fälle getrennt, ohne Einfluss auf die Wertung.

Die private Zeile am unteren Bildrand zeigt „Daneben!“ für 450 ms oder einen verspäteten Versuch für eine Sekunde. Die nächste Schussabgabe löscht die vorige Erklärung. Die Nummer des Versuchs ordnet die private Antwort zu. Ein fremder Treffer bleibt oben und am Ziel sichtbar, auch wenn beide Ereignisse im selben Bild eintreffen.

Der Balken neben der Waffe füllt sich während der Schusspause. Sobald sowohl die lokale als auch die bestätigte Sperre abgelaufen sind, ist er voll. Die AWP zeigt zusätzlich die verbleibende Zeit in Zehntelsekunden. Ein abgelehnter Spätversuch hebt nur seine eigene lokale Sperre auf.

## Spielmodi und Extras

Der Host wählt den Modus vor dem Start per Klick oder mit LT/L2. Die Belegung lässt sich unter „Tasten“ ändern. „Power-ups und Scheiben“ erklärt die verfügbaren Effekte.

| Modus | Rundenziel | Regeln |
|---|---|---|
| Klassisch | 3 Treffer | Nur rote Scheiben. Das ist die Voreinstellung. |
| Arcade | 5 Punkte | Positive Power-ups und alle fünf besonderen Scheiben. Mystery gibt immer einen Vorteil. |
| Chaos | 5 Punkte | Zusätzlich Sabotage und das Risiko, sich über Mystery selbst zu treffen. |
| Eskalation | 5 Punkte | Wie Chaos, mit doppelt so häufigen Extras. |
| Eigene Regeln | 1–99 Punkte | Der Host bestimmt über „Regeln anpassen“, welche Power-ups, Sabotagen und besonderen Zielscheiben vorkommen. |

Wenn Extras verfügbar sind, erscheint nach 1,2 Sekunden eine Zusatzscheibe, danach bei normaler Häufigkeit alle 5–10 Sekunden, bei Eskalation alle 2,5–5 Sekunden. Wer zuerst trifft, löst die Wirkung sofort aus. Die rote Scheibe bleibt dabei im Spiel.

In Runde 1 gibt es nur Power-ups und je nach Modus Sabotage. In jeder Pause kündigt der Server eine neue besondere Scheibe mit kurzer Erklärung an, bis alle gewählten Typen freigeschaltet sind. Sie erscheint als erste Zusatzscheibe der folgenden Runde und kann anschließend bis Spielende wiederkehren. Die Reihenfolge wird pro Durchgang neu gemischt.

Unter **Regeln anpassen** sind zunächst alle elf Extras und fünf Punkte ausgewählt. „Übernehmen“ aktiviert die eigenen Regeln für den Raum. Gäste können sie unter „Regeln ansehen“ prüfen. Beim Moduswechsel und bei einer Revanche bleiben die Einstellungen im Raum erhalten. Während des Spiels sind sie gesperrt. Die Zeitgrenze bleibt bei drei Minuten. Am Gamepad öffnet R3 die Regeln, oben und unten wechseln das Feld, links und rechts ändern den Wert. R3 übernimmt die Auswahl, B verwirft sie.

Der Regler **Häufigkeit** gilt jeweils für Power-ups, Sabotage oder besondere Zielscheiben. Zur Wahl stehen 0,25×, 0,5×, 1× (Standard), 1,5× und 2×. Die Faktoren ändern den Anteil der Gruppe an der zufälligen Auswahl und den Abstand zwischen Zusatzscheiben. So erscheinen bei 2× für alle Gruppen alle 2,5–5 Sekunden Extras, bei 0,5× alle 10–20 Sekunden. Neu freigeschaltete Scheiben erscheinen weiter zuerst. Die Wirkungsdauer der Effekte bleibt gleich.

Wer alle Extras abwählt, spielt ausschließlich auf rote Scheiben. Sind nur besondere Scheiben aktiv, kommt die erste ab Runde 2 hinzu. Bonus und Mystery ziehen nur eingeschaltete Effekte. Ohne Power-ups gibt Bonus einen Punkt und Mystery zufällig einen oder zwei Punkte. Bei aktiver Sabotage kann Mystery weiterhin zum eigenen Nachteil ausfallen.

| Scheibe | Wirkung |
|---|---|
| Gold | +2 Punkte |
| Totenkopf | Rote Scheibe mit Totenkopf statt weißem Punkt. −1 Punkt, auch unter null |
| Mystery | Zufälliger Vorteil oder eigener Nachteil. In Chaos und Eskalation beträgt das Risiko 50 %, bei Rückstand 25 %. |
| Jackpot | Kleineres, schnell bewegtes Ziel für +3 Punkte |
| Bonus | Zufälliger Vorteil |

**Vorteile und Sabotage wirken bis zum Ende der laufenden Schießrunde.** Verschiedene Vorteile können gleichzeitig wirken. Die Lobby-Tabelle nennt die Wirkung jedes Extras und unterscheidet Buffs von Debuffs.

**Vorteile** gelten nur für den Schützen. Adlerauge vergrößert die reguläre Scheibe und ihre Trefferfläche um 30 %. Aim Bot zieht das Fadenkreuz sanft zum nahen Ziel und unterstützt auch direkte Tipps. Wallhack zeigt die Kontur bis zu einer halben Sekunde vor dem Erscheinen. Erst die volle Scheibe zählt.

**Sabotage** trifft aktive Gegner einschließlich Bots. Die Rauchgranate verschleiert die Sicht. Bei der Blendgranate klingt die Helligkeit nach dem ersten Aufblitzen langsam ab. Im Promillemodus schwankt die Spielsicht um das ruhige Fadenkreuz.

Beim Aktivieren erklärt eine kurze Meldung über oder unter dem Fadenkreuz den Effekt. Oben links stehen aktive Effekte mit dem Hinweis „bis Rundenende“. Grün steht für deinen Vorteil, Rot für erlittene Sabotage und Gelb für deine Sabotage bei Gegnern.

Bei Sabotage zeigt die Meldung den Namen des Auslösers in dessen Spielerfarbe. Wer getroffen wurde, sieht den Namen außerdem bis zum Ende des Effekts bei der Restzeit.

Andere Fadenkreuze erscheinen in der Farbe des jeweiligen Spielers. Ab fünf Spielern sind sie 20 % kleiner und leicht transparent. Dein eigenes Visier bleibt unverändert. Ein Treffer zeigt für 650 ms einen farbigen Ring und den Namen am Ziel. Die Projektion berücksichtigt Blickrichtung und Zoom. Beim Tippen ohne sichtbaren Zeiger wird die Position mit dem Schuss übertragen.

Die inneren 60 % des Radius sichtbarer Scheiben bleiben frei von fremden Fadenkreuzen. Zum Rand hin werden die Visierstriche wieder eingeblendet. Das gilt auch bei Zoom, Adlerauge und Zusatzscheiben. Eine frühe Wallhack-Kontur erzeugt keine Aussparung.

Die helle Innenkante und die dunkle Außenkante trennen normale und besondere Scheiben vom Hintergrund. Die Darstellung passt die Kantenbreite an Entfernung, Bildschirmgröße und Zoom an. Der Rand liegt außerhalb der Trefferfläche. Die grüne Vorschau von Wallhack bleibt unverändert.

## Bots

Der Host kann in der Spielvorbereitung bis zu elf Bots hinzufügen. „Leicht“, „Mittel“ und „Schwer“ lassen sich pro Bot einstellen und mischen. Die Vorgabe ist „Mittel“. Ein Klick auf × entfernt den Bot. Bei voller Besetzung macht der letzte Bot vor dem Start Platz für einen neuen Spieler. Für eine Revanche bleiben die Einstellungen erhalten, sofern genug Plätze frei sind.

Der Server plant Bot-Schüsse erst, wenn die Scheibe sichtbar ist. Die drei Stufen unterscheiden sich in Reaktionszeit, Streuung, Nachführen bei Bewegung und der Zeit zum erneuten Zielen. Die Entfernung beeinflusst Zielzeit und Genauigkeit. Für alle gelten dieselben Trefferflächen, Schusspausen und Waffenregeln. Bot-Fadenkreuze bewegen sich in leichten Bögen mit einer kleinen Zielkorrektur vor dem Schuss. Ein kurzer Ring in Spielerfarbe markiert die Stelle eines Bot-Fehlschusses. Die Statistik zählt Fehlschüsse von Menschen und Bots.

## Wertung und Siegerehrung

- `kills` zählt die Punkte in der aktuellen Runde. `score` zählt alle Punkte des Durchgangs. Im Teammodus entscheidet die Summe der Punkte einer Seite über den Endplatz, sonst der eigene Punktestand. Gold und Jackpot zählen auch beim Überschreiten des Rundenziels vollständig. Die laufende Anzeige sortiert zuerst nach `kills`, danach nach `score`. Für die Bestzeit zählen nur rote Scheiben.
- `winners` hält je Runde die ID des alleinigen Spitzenreiters fest, im Teammodus die Seite (`ct` oder `t`). Bei Gleichstand oder null Treffern steht dort `null`. `bestMs` ist die kürzeste gemessene Trefferzeit. Nur `null` bedeutet, dass es keinen Treffer gab. Weder Rundensiege noch Reaktionszeit noch Ehrentitel brechen einen Gleichstand.
- Ab zwei gewerteten Spielern wird jeder Ehrentitel nur bei einem eindeutigen Rekord vergeben. Er bringt keine Zusatzpunkte. Bei gleicher Quote entscheidet auch die Anzahl der Schüsse nicht. Verglichen wird vor der Rundung.
- **Rundensieger** erhält die meisten Rundensiege im Einzelmodus. **Blitzreflex** zeichnet den schnellsten Treffer auf eine reguläre Scheibe aus. Auch 0 ms sind gültig. Die durchschnittliche Reaktionszeit bezieht sich ebenfalls nur auf reguläre Treffer.
- **Scharfschütze** steht für die höchste Trefferquote im gesamten Durchgang, **Meisterschütze** für die höchste AWP-Quote und **Unaufhaltsam** für die längste eigene Trefferserie über alle sechs Runden. Für einen dieser Titel ist mindestens ein entsprechender Treffer erforderlich.
- **Pechvogel** erhält die meisten Totenkopftreffer. **Saboteur** zählt jede Sabotage, die mindestens einen Gegner neu beeinträchtigt, genau einmal. Bereits betroffene Gegner, Mitspieler und ein eigener Mystery-Fehlschlag erhöhen den Zähler nicht. Für beide Titel muss es mindestens ein passendes Ereignis geben.
- Die Statistik zeigt Treffer und Schüsse insgesamt und getrennt nach Pistole, M4 oder AK und AWP. Jede getroffene Haupt- oder Zusatzscheibe zählt einmal, unabhängig vom Punktwert. Ausnahme ist der Totenkopf. Er zählt als Schuss und eigener Totenkopftreffer, senkt die Quote und beendet wie ein Fehlschuss die Serie. Ungültige und verspätete Versuche verändern weder Quote noch Serie. Ohne Schüsse steht ein Strich anstelle der Quote.
- Für das Endergebnis gilt die Reihenfolge aus `state.places`. Bei 8, 8 und 5 Treffern ergibt sich `[["a","b"],[],["c"]]`. Beide Ersten bekommen je 5 Partypunkte und der Dritte 1. Die leere Gruppe für Platz zwei muss erhalten bleiben. Auch bei durchgehend null Treffern teilen sich alle Gewerteten den ersten Platz.
- `participants` enthält nur die menschlichen Spieler der Startaufstellung. Bots können Runden, Plätze und Ehrentitel gewinnen. Bei der Übergabe an Party und Dashboard bleiben reine Bot-Plätze leer, sodass niemand nachrückt. Ausgeschiedene Spieler (`dnf`) bekommen keinen Platz. Zuschauer gehören nicht zur Startaufstellung. Immer mit der Lobby-ID arbeiten, auch wenn sich der Anzeigename ändert.
- Der Raum meldet das Ergebnis genau einmal per `onResult`. [PartySeries](../app/series.mjs) vergibt 5, 3 und 1 Punkt, beim persönlichen Priospiel das Doppelte. Während der Siegerehrung bleibt der neue Punktestand im Lobby-Snapshot verborgen. [Der Server](../app/server.mjs) wartet auf `presentationDone` und zeigt den Endstand noch 4,5 Sekunden vor dem Wechsel.

## Bedienung

- Mit der Maus zielen und links schießen. Esc gibt die Maus frei. Die Empfindlichkeit reicht von 0,1 bis 10,0 mit Vorgabe 2,5. Änderungen am Regler und im Zahlenfeld bleiben im Browser pro Profil gespeichert. Der Maustest bleibt lokal und sendet weder Start noch Schüsse.
- Standardmäßig zielen WASD oder die Pfeiltasten. Die Leertaste schießt. In der Egoansicht lässt sich der Abzug mit M4 und Kalaschnikow gedrückt halten. Rechtsklick oder die in der [Tastenbelegung](../app/public/keys.js) unter `KeyZ` hinterlegte Taste schaltet bei der AWP durch zwei Zoomstufen und zurück.
- Auf dem LANcade-Handheld direkt auf das Ziel tippen. Im AWP-Zoom verschiebt Wischen den Bildausschnitt. Ab sechs CSS-Pixeln Bewegung gilt die Geste als Wischen und verbraucht keinen Schuss. Ein Tipp löst beim Loslassen aus, sofern noch dieselbe Scheibe zu sehen ist. Das gilt auch beim direkten Zielen mit der Maus ohne Mausfang. Ein Zoomwechsel, ein Abbruch der Geste oder ein Fokusverlust verwirft den begonnenen Tipp. Beim Rundenwechsel wird der Zoom zurückgesetzt.
- Für das Gamepad im aktiven Spielfenster eine Taste drücken. Sobald „Gamepad verbunden“ erscheint, mit dem linken oder rechten Stick zielen. Kleine Ausschläge ermöglichen feine Korrekturen. RT/R2 oder A schießt, bei M4 und Kalaschnikow auch als Dauerfeuer. LT/L2 oder LB/L1 schaltet den AWP-Zoom weiter. Nach einer Pause den Abzug loslassen und neu drücken.
- Der Gamepad-Test nutzt dieselbe Stick-Kennlinie wie das Spiel ohne Zoom. Mit einem Stick das Fadenkreuz bewegen und mit A (×) zentrieren. Die Gamepad-Empfindlichkeit lässt sich von 0,1 bis 10,0 per Regler, Zahlenfeld oder LB/RB (L1/R1) einstellen. 2,5 entspricht dem bisherigen Tempo. In der Runde mit Steuerkreuz links/rechts nachjustieren. Die Einstellung bleibt im Browser pro Spieler getrennt von der Maus gespeichert. Der Test sendet keine Schüsse.
- Am Schießstand wählt das Steuerkreuz links/rechts die Seite. Der Host wählt mit oben/unten die Bot-Stufe, fügt mit X einen Bot hinzu, entfernt mit Y den letzten und startet mit Start/Options. Bei der Siegerehrung bestätigt A, X öffnet die Statistik, B geht zurück und Start/Options startet die Revanche, sofern verfügbar.

## Wo Änderungen hingehören

| Bereich | Einstieg |
|---|---|
| Runden, Zufall, Uhr, Schussprüfung und Platzierung | [range.mjs](../app/games/aimgott/range.mjs) mit `ShootingRange.advance` und `shoot` |
| Waffentreffer, Serien und Ehrentitel | [marks.mjs](../app/games/aimgott/marks.mjs) mit `recordShot` und `markAwards` |
| Raum, Sitze, WebSocket, Wiederverbindung und Ergebnis | [index.mjs](../app/games/aimgott/index.mjs) mit `createGame` |
| Gemeinsame Zielbahn, Radien, Waffen und Schusspausen | [geometry.js](../app/public/aimgott/geometry.js) |
| Modi, Freischaltungen, Effekte und Darstellung | [extras.mjs](../app/games/aimgott/extras.mjs), [perks.js](../app/public/aimgott/perks.js), [perk-view.js](../app/public/aimgott/perk-view.js) |
| Kamera, Projektion, Maustest | [range-view.js](../app/public/aimgott/range-view.js), [yard.js](../app/public/aimgott/yard.js), [practice.js](../app/public/aimgott/practice.js) |
| Kartenauswahl und 3D-Kulissen | [maps.js](../app/public/aimgott/maps.js), [kasbah.js](../app/public/aimgott/kasbah.js), [locations.js](../app/public/aimgott/locations.js), [village.js](../app/public/aimgott/village.js), [works.js](../app/public/aimgott/works.js), [office.js](../app/public/aimgott/office.js) |
| Gamepad, Stick-Kennlinie und Abzug | [gamepad.js](../app/public/aimgott/gamepad.js) |
| Waffen, Nachbarn und Ton | [weapon.js](../app/public/aimgott/weapon.js), [neighbors.js](../app/public/aimgott/neighbors.js), [audio.js](../app/public/aimgott/audio.js) |
| Eingaben, Netzwerkzustand und Anzeige | [client.js](../app/public/aimgott/client.js), [index.html](../app/public/aimgott/index.html), [game.css](../app/public/aimgott/game.css) |
| Gemeinsamer Ablauf und Gestaltung | [presentation.mjs](../app/presentation.mjs), [ceremony.js](../app/public/ceremony.js), [ui.css](../app/public/ui.css) |

## Netzwerk und Fehlerfälle

Unter `/socket/aimgott` erhält der Client `welcome` mit der eigenen ID und danach vollständige `state`-Nachrichten. Der Server prüft die Uhr alle 20 ms und sendet bei Ereignissen sowie im laufenden Spiel ungefähr alle 100 ms. Die Phasen heißen `lobby → countdown → running → finished`. Während einer Rundenpause bleibt die Phase `running`, aber `nextStageAt` sperrt Schüsse. `leg` bezeichnet Runde 1–6 und `stage` die Waffenstufe 1–3.

Ein `shoot` enthält `roundId`, die Rundennummer `leg`, die zuletzt gezeichnete `targetId`, normierte Koordinaten `x` und `y` und bei Bewegung den Zeichenzeitpunkt `aimAt`. Für direkte Klicks und Tipps gilt die zuletzt gezeichnete Kameraperspektive. Nur für die Zielposition darf der Server höchstens 120 ms zurückrechnen. Schussreihenfolge, Sperrzeit und Reaktionszeit folgen seiner Uhr. Die Trefferfläche auf der gemeinsamen 16:9-Ebene bleibt unabhängig von Zoom, Bildschirmgröße und Seitenverhältnis. Eine alte Ziel-ID bringt keine Punkte. Ein Schuss mit `targetId: null` gilt als Fehlschuss mit Schusspause. Bei abweichender Rundennummer wird auch dieser Schuss verworfen. Ältere Clients dürfen `leg` weglassen.

Nur der Host startet. Bei Start zählen die ersten zwölf verbundenen Spieler. Spätere Gäste schauen zu. Wer als Gast kurz die Verbindung verliert, behält den Platz 15 Sekunden lang. Nach Ablauf der Frist oder bei explizitem Ausstieg während der Partie greift `dnf`. Ein neuer Tab derselben Identität ersetzt den alten. Ein Einzelspiel erlaubt eine Revanche mit neuer `roundId`. In der Party-Session steuert die Lobby den nächsten Durchgang.

## Prüfungen ab Projektwurzel

```powershell
node --test tests/aimgott.test.mjs tests/aimgott-camera.test.mjs tests/aimgott-gamepad.test.mjs tests/aimgott-powers.test.mjs tests/aimgott-marks.test.mjs
node tests/aimgott-browser.cjs --powers
node tests/aimgott-browser.cjs --effects
node tests/aimgott-browser.cjs --effects --sabotage
node tests/aimgott-browser.cjs --teams
node tests/aimgott-browser.cjs --custom
node tests/aimgott-browser.cjs --sights
node tests/aimgott-browser.cjs
node tests/aimgott-browser.cjs --maps
node tests/aimgott-browser.cjs --random
node tests/aimgott-touch.cjs
node tests/aimgott-feedback.cjs
node tests/aimgott-audio.cjs
```

Die Browserprüfungen benötigen Playwright und einen passenden Browser. Der optionale Dateipfad des Audiotests ist ein **WAV-Ausgabeziel** und wird überschrieben. Den Test normalerweise ohne Argument aufrufen.

Bei Änderungen an der Auswertung zusätzlich einen Gleichstand, einen Abbruch, einen Wiedereinstieg während der Auszeichnungen und zwei aufeinanderfolgende Party-Spiele prüfen. Bei 18, 6 und 0 Treffern pro Durchgang und Priorität aller Spieler im zweiten Spiel müssen am Schluss 15, 9 und 3 Partypunkte stehen. Für Änderungen an Kamera oder Eingabe auch das bewegte Ziel bei maximaler Entfernung auf einem schmalen Touchscreen testen.

Nach Anwendungsänderungen gelten die Build- und Laufzeitprüfungen aus [AGENTS.md](../AGENTS.md). Der Browser-Test lässt sich gegen die frisch gebaute EXE ausführen.

```powershell
node tests/aimgott-browser.cjs .\runtime\LANcade.exe
node tests/aimgott-browser.cjs .\runtime\LANcade.exe --bots
node tests/aimgott-browser.cjs .\runtime\LANcade.exe --gamepad
```
