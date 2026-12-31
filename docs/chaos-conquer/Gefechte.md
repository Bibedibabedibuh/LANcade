# Stahlhafen · Wege, Gefechte und Warnungen

[Chaos & Conquer](../Chaos-und-Conquer.md) · bis 6 gegen 6 · Kantenschrott · freies LAN-Spiel

**Archiv der früheren Fassung mit zwei gemeinsamen Hauptwerken.** Die folgenden Maße, Befehlsrechte und Bilder dokumentieren den früheren Prototyp. Die [aktuelle Fassung](../Chaos-und-Conquer.md#3-wer-spielt-mit-wem) hat ein Werk und eine Armee pro Spieler, ab drei Plätzen eine Ringkarte und bis zu 25 wertbare Sektoren.

Ein Buggy kämpft an der Gießerei. Gleichzeitig meldet der Partner einen Angriff an der Presse. Dann erreicht ein gegnerischer Fußtrupp das eigene Tor. Auch wer die Kamera noch auf die Mitte gerichtet hat, muss erkennen, wo der dringendste Angriff läuft und wie schnell Hilfe dort ankommt. Die drei Entscheidungen sind **weiterkämpfen, den Partner schicken oder selbst zurückfahren**.

## Erweiterung nach Spielerzahl

Das Spiel zählt zum Start die Menschen und Bots beider Teams. Zuschauer zählen nicht. Die Karte bleibt bis zum Rundenende gleich groß, auch wenn jemand die Verbindung verliert. Ungerade Aufstellungen verteilen die Spieler mit einem Platz Unterschied. Beide Seiten starten mit gleich vielen Verbänden.

| Plätze | Fläche | Eroberbare Sektoren | Fahrzeugrouten über den Kanal | Start und Maximum je Team |
| --- | --- | ---: | ---: | ---: |
| 2–4 | 216 × 124 m | 7 | 1 | 3 / 18 |
| 5–6 | 216 × 164 m | 9 | 3 | 5 / 24 |
| 7–8 | 216 × 204 m | 11 | 3 | 7 / 30 |
| 9–10 | 216 × 244 m | 13 | 5 | 9 / 36 |
| 11–12 | 216 × 284 m | 15 | 5 | 11 / 42 |

![Stahlhafen mit zwölf belegten Plätzen](stahlhafen-12.jpg)

Jede Erweiterung ergänzt ein spiegelbildliches Paar von Anlagen, zusätzliche Straßen und Felsdeckung. Depot und Werft bauen Fahrzeuge, Walzwerk und Stanzwerk stellen Fußtrupps auf. Je Team kommen pro Erweiterung ein Schrottbuggy und ein Nieter-Trupp hinzu.

**Meine** oder **G** wählt eigene und ungebundene Einheiten sowie Verbände unter Botführung. Gruppenbefehle lassen die Trupps anderer aktiver Menschen in Ruhe. Nach drei Sekunden kann ein Partner einen Trupp gezielt einzeln übernehmen. Mit **F** lässt er sich sofort freigeben.

## Bewegung und Finale

![Infanterie und Fahrzeuge in der großen Partie](hafengefecht.jpg)

Die [Einheiten](../../app/public/chaosconquer/actors.js) verwenden getrennte, gemeinsam gerenderte Bauteile. Füße und Beine bewegen sich entsprechend der zurückgelegten Strecke. Die Waffen folgen beim Feuern dem Ziel. Fahrzeuge zeigen Radrotation und Federung, unabhängig ausgerichtete Geschütztürme, Rückstoß und eine bewegliche Reparaturzange.

![Sprengung des Hauptwerks im Spielrenderer](werk-finale.jpg)

Die [stille Videovorschau](stahlhafen-finale.webm) zeigt eine inszenierte Belagerung mit der Spielsimulation und dem Windows-Renderer. Beim Werkverlust folgen Druckwellen, Trümmer, Feuer und Rauch. Nach Ablauf der Zeit oder Aufgabe bleibt ein intaktes Hauptwerk stehen. Der Host reserviert im gemeinsamen Präsentationsablauf 4,2 Sekunden für das [Finale](../../app/public/chaosconquer/finale.js). Bei reduzierten Effekten entfallen Kamerabeben und fliegende Trümmer.

## Wege und Spieltempo im Kernbereich

![Die beiden Hauptwerke, vier Außenfabriken und drei Kanalübergänge in Stahlhafen](stahlhafen-karte.jpg)

**Orientierung am Hafen.** Die Gießerei steht auf dem Kai mit der großen 09. Die Gleise entlang beider Ufer kreuzen die Straße kurz vor den Brücken. Zwischen Kränen und Gießerei liegen Schlepper und beladene Schuten an den Kais. Weder die Schiffe noch die Ladeflächen am Wasser eröffnen einen weiteren Kanalübergang. Auf den Außenflanken markieren die Fackeltürme die Tanklager.

**Kantenschrott.** Die Sonne wirft lange Schatten über rostige Rohre, ausgebesserte Straßen und die Schrottplätze am Rand. Staub zieht über den Boden, das Wasser reflektiert Licht und aus dem Ofen steigen Funken. Bei reduzierten Effekten ruhen die Wasserreflexe und der Schornsteinrauch, Staub und Ofenfunken entfallen. Die Gestaltung entsteht lokal aus [Bodenbelägen](../../app/public/chaosconquer/ground.js), [Hafenmodellen](../../app/public/chaosconquer/dockyard.js) und [Wasser](../../app/public/chaosconquer/canal.js).

Die Karte wächst von 120 × 72 auf **216 × 124 Meter**. Die Fläche steigt auf das 3,1-Fache. Aus der Analyse von Z übernehmen wir das Prinzip, dass die erste Aufteilung der Trupps und die Lage der Nachschubwege zählen. Die folgenden Zeiten sind eigene Messwerte aus Stahlhafen.

| Weg vom Startplatz bis in den Zielkreis | Vorher, West | Jetzt, West und Ost |
| --- | ---: | ---: |
| Buggy zur nahen Presse | 4,10 s | 7,70 s |
| Buggy zur Gießerei | 6,45 s | 13,20 s |
| Buggy zum gegnerischen Tor | 14,10 s | 27,60 s |
| Nieter zur nahen Presse | 6,65 s | 12,05 s |
| Nieter zur Gießerei | 9,20 s | 18,15 s |
| Nieter zum nahen Kran | 12,45 s | 24,55 s |
| Nieter zum gegnerischen Tor | 19,40 s | 37,35 s |

Gemessen mit einem einzelnen Bewegungsbefehl aus der Startaufstellung, ohne andere Einheiten, bis auf drei Meter an die Fahne. Die Simulation läuft mit 20 Schritten pro Sekunde. Stau, Kämpfe und Eroberungszeit kommen im Spiel hinzu.

- **Mitte**. Der Buggy erreicht die Gießerei rund fünf Sekunden vor den Nietern. Das reicht zum Erobern, wenn das andere Team seine schnellen Fahrzeuge auf die Außenanlagen schickt. Beide Straßenbrücken führen über die Insel.
- **Flanken**. Nieter und Brenner können über die Stege zu den Kränen. Fahrzeuge müssen durch die Mitte. Ein eigener Kran setzt einen Fußtrupp in drei Sekunden ans gegnerische Ufer und braucht danach Zeit zum Nachladen. Ein Nieter kann alternativ einen der zwei herrenlosen Buggys besetzen.
- **Deckung**. Containerhöfe, Tanklager, Felsen und intakte Hallen unterbrechen direkte Schusslinien. Ein Durchbruch über Asphalt ist 22 Prozent schneller als eine Fahrt durchs Gelände. Die A*-Wegsuche berücksichtigt Straßentempo, Fahrzeugbreite und gesperrte Ecken. Beide Teams benutzen spiegelbildliche Entscheidungen bei gleichwertigen Wegen.
- **Arbeitsteilung**. Ein Spieler bindet die gegnerischen Fahrzeuge, der zweite sichert Presse und Garage. Eine Reserve am Werk lohnt sich. Ein Trupp in der Mitte kommt bei einer bereits begonnenen Torbesetzung meist zu spät. Bots teilen ihre Eröffnung entsprechend auf und lassen vom menschlichen Partner geführte Verbände in Ruhe.

## Was ein Befehl bewirkt

**Rechtsklick auf den Kreis** gibt den Marschbefehl zur Fahne. Ein Sektor wechselt nach 1,5 Sekunden ohne Gegenwehr die Seite. Am gegnerischen Hauptwerk braucht ein Fußtrupp fünf ungestörte Sekunden. Ein Verteidiger im Kreis setzt die Besetzung zurück. Der Fortschrittsring und die Meldung „Umkämpft“ zeigen das an.

**Rechtsklick auf den feindlichen Baukörper** setzt ein Angriffsziel. Geschosse und Treffer orientieren sich am Gebäude. Der ausdrückliche Angriff hat Vorrang, sobald das Ziel erreichbar und in Schussweite ist. Ohne Fokus bekämpfen Verbände zunächst gegnerische Einheiten in Reichweite. Ein Flicker sucht selbst nach reparaturbedürftigen Fahrzeugen und Anlagen.

Eine ausgewählte Einheit zeigt Reichweite, Lebenspunkte und einen weißen Ring. Die gestrichelte Auftragslinie ist bei einem Angriff rot. Der Reichweitenkreis zeigt die maximale Entfernung. Deckung kann den Schuss im Kreis verhindern. Bestätigte Befehle erhalten einen kurzen Ton, Ablehnungen einen eigenen Ton und eine Begründung. Die Reservierung für den Partner ist am Namen erkennbar. **F** gibt die Kontrolle frei.

## Waffen und Gegenmaßnahmen

![Buggyduell vor der Gießerei mit Mündungsfeuer, Leuchtspuren, Trefferwerten und Meldung auf der Minikarte](stahlhafen.jpg)

| Quelle | Reichweite und Takt | Wirkung und Konter | Bild und Ton |
| --- | --- | --- | --- |
| Nieter | 7 m · 0,70 s | 10 Schaden, 55 % gegen Bauwerke. Auf Distanz abfangen. | Zwei kurze Leuchtspuren und trockenes Gewehrfeuer |
| Brenner | 5 m · 0,75 s | 25 Schaden, +30 % gegen Fahrzeuge, +25 % gegen Anlagen. Abstand halten. | Breiter orangefarbener Flammenstrahl und Rauschen |
| Schrottbuggy | 9 m · 0,65 s | 13 Schaden, +40 % gegen Fußtrupps, 55 % gegen Bauwerke. Mit Deckung und Brennern binden. | Drei schnelle Leuchtspuren und eine kurze Salve |
| Flicker | 6 m · 0,60 s | Repariert bis zu 13 LP. Den Reparaturwagen zuerst ausschalten. | Grüner Lichtbogen, Pluszeichen und elektrisches Surren |
| Rammbock | 13 m · 2,05 s | 65 Flächenschaden in 3,6 m Radius. Überwindet Deckung. Während der 0,8 s Flugzeit auseinanderfahren. | Schwerer Abschuss, Geschossbogen, wachsender Zielring und Explosion |
| Hauptwerk | 12 m · 1,05 s | 8 Schaden gegen mobile Ziele. Mit dem Rammbock aus sicherer Entfernung belagern. | Einzelner Lichtblitz am Werk und eigener Geschützknall |

Mehrere Leuchtspuren stellen eine Salve dar. Die Simulation rechnet den Schaden pro Salve ab. Beim Rammbock zählt der Ort beim Einschlag. Ein ausgewichenes Fahrzeug bekommt keinen Trefferwert.

## Vom Treffer bis zur Entscheidung

![Werk West bei 26 Prozent mit Reparatur, Flammenstrahl, Gegenfeuer und angekündigtem Artillerieeinschlag](werk-west.jpg)

**Lesebeispiel aus einer gestellten Testszene im Spielrenderer.** Der Flicker links repariert 13 LP, während Buggy und Brenner rechts 7 und 31 LP Schaden verursachen. Über dem Werk steht deshalb −25. Das Werk trifft den Brenner für 8 LP. Der rote Ring kündigt die nächste Granate an. So bleiben die aktuelle Bilanz und die kommende Gefahr getrennt erkennbar.

| Ereignis | Vor Ort | Außerhalb des Ausschnitts und im Ton |
| --- | --- | --- |
| Treffer auf Fußtrupp oder Fahrzeug | Funken, kurzes Aufhellen des Balkens, zusammengefasster LP-Verlust. Unter 25 % wird der Balken rot. | Unterschiedliche Treffergeräusche für Trupp und Stahl. Eigene Treffer lösen eine Meldung am nächsten Sektor aus. |
| Beschuss einer Anlage | Einschlag am Baukörper, Zustandsbalken und Prozentwert. Unter 55 % steigt Rauch auf, unter 30 % ist Feuer sichtbar. | Dumpfer Gebäudetreffer, Alarm und Ortsangabe. Presse und Garage sind nach West und Ost benannt. |
| Reparatur | Grüne Verbindung zum Ziel, steigender Balken und positiver LP-Wert | Lokales Reparaturgeräusch. Die Alarme bleiben für Gefahr verfügbar. |
| Zerstörung | Druckring, Feuer, Splitter und Rauch. Einheiten verschwinden, Gebäude bleiben als Ruinen stehen. | Explosion oder Einsturz und Meldung über den eigenen Verlust |
| Fertigstellung, Einstieg oder Kranfahrt | Impuls am Einsatzort, Einheit erscheint oder wechselt die Position | Bestätigung für das eigene Team, zusätzlicher Text für einen fertigen Rammbock |
| Eroberung oder Verlust | Ring, Flagge, Teamfarbe und Name wechseln | Unterschiedliche Töne für Gewinn und Verlust, Sektorname und Kartenmarkierung |
| Torbesetzung | Fortschrittsring am Werk. Bei Abwehr verschwindet die Torwarnung sofort. | Höchste Priorität und Alarm auch bei entfernter Kamera |
| Entscheidung | Letzter Einschlag oder Torübernahme am Werk, danach gemeinsame Siegerehrung | Die Abschlussansicht zeigt Sieggrund, Werkzustand und Sektoren. |

**Nachschub** hängt vom Zustand der Fabrik und der Zahl gehaltener Sektoren ab. Alle Sektoren zusammen bringen 30 Prozent mehr Durchsatz. Eine Anlage mit halben LP produziert bei gleichem Gebiet mit 75 Prozent des Tempos einer intakten Anlage. Bei null LP ruht die Fertigung. Ein Flicker kann eine zerstörte Außenanlage wieder in Gang bringen. Die Eroberung übernimmt den laufenden Fortschritt und löscht fremde Folgeaufträge und Sammelpunkte. Das Verbandslimit hängt von der Kartengröße ab.

**Sieg** durch Torbesetzung oder Zerstörung des Hauptwerks beendet die Runde sofort. Bei Zeitablauf zählen die Sektoren, danach Werkzustand und gesammelte Sektorsekunden. Die letzte Minute erhält einen Hinweis.

## Mehrere Gefechte gleichzeitig

1. **Torbesetzung** am eigenen Werk.
2. **Beschuss des Hauptwerks oder zerstörte eigene Anlage**.
3. **Team-Ping** mit Auftrag.
4. **Angegriffene oder verlorene Außenanlage**.
5. **Verlorener Verband oder umkämpfter Sektor**.
6. **Lokales Gefecht**, dann eine eigene Eroberung.

Die dringendste Meldung steht unter der Teamangabe. **Leertaste** im Spielfeld oder ein Klick auf die Meldung springt dorthin. Die Minikarte markiert weitere Kontakte. **M** wechselt zwischen Übersicht und vorherigem Ausschnitt, **H** springt zum Werk. Während des Spiels behält der Spieler die Kamera. Erst bei der Entscheidung am Hauptwerk wechselt der Blick automatisch.

Kontakte bleiben ab der letzten Aktualisierung bis zu 4,4 Sekunden sichtbar. Wiederkehrendes Feuer aktualisiert den Ort. Für dasselbe Gebäude gilt eine Alarmpause von 5,5 Sekunden, für ein gewöhnliches Gefecht im selben Bereich acht Sekunden. Die Torwarnung kann nach 3,75 Sekunden erneut ertönen.

## LAN, Ton und Zugänglichkeit

- Der Host entscheidet über Treffer, Reparatur und Zerstörung. Ein Ereignis enthält Kennung, Simulationsschritt, Ort und je nach Art Quelle, Waffe, Material, Ziel und tatsächliche LP-Änderung. Der Client erzeugt daraus Grafik und Ton. Team-Pings und Befehle bleiben im eigenen Team.
- Der Host führt Effekte 0,8 Sekunden in den Zustandsmeldungen mit. Der Client spielt jede Kennung einmal ab. Er überspringt Töne, die älter als eine halbe Sekunde sind, und verwirft beim Wiedereinstieg den alten Audiostand. Die laufende Geschossbahn lässt sich aus dem Zustand fortsetzen.
- 18 lokal erzeugte Klänge funktionieren ohne Internet. Die Kamera bestimmt Stereoposition und Dämpfung. Warnungen bleiben unabhängig vom Bildausschnitt hörbar. Bis zu 17 Stimmen sind für das normale Gefecht verfügbar, fünf weitere für wichtige Signale. Ein Kompressor begrenzt Spitzen.
- **Ton an/aus** steuert die Spieleffekte. Die LANcade-Einstellung für Effekte hat Vorrang. Verdeckte Tabs bleiben stumm. Der Browser benötigt eine erste Interaktion für die Tonfreigabe. Bei reduzierten Effekten entfallen Lichtkränze und ein Teil der Partikel. Symbole, Zahlen, Ringe und Meldungen bleiben erhalten.

## Prüfung und nächste Spielrunde

Automatisiert geprüft sind unter anderem spiegelgleiche Ankunftszeiten, Umwege, Deckung, Waffen beider Werke, Flugzeit und Flächenschaden, Reparatur, Warnpriorität, Wiederverbindung, eindeutige Wiedergabe und Stummschaltung. Der Browser-Test spielt mit Gastgeber, Gast und zwei oder zehn Bots bis zur Aufgabe und zurück in die Lobby. Die Aufnahmen stammen aus der Windows-Runtime.

Der nächste Spieltest braucht vier Menschen an vier LAN-Geräten. Beide Teams wechseln nach einer Partie die Seite. Je eine Runde mit und ohne Ton spielen. Beobachten, ob die Verteidigung den richtigen Ort findet, ob eine Eröffnung über die Kräne gegen eine schnelle Mitte bestehen kann und ob die Gruppe bei mehreren Gefechten Schuss, Treffer und Verlust auseinanderhört. Den Mix zusätzlich über Laptoplautsprecher und Kopfhörer vergleichen. Der bisherige Pegeltest misst die Audioausgabe, die Verständlichkeit im Raum bleibt offen.

[Simulation](../../app/games/chaosconquer/world.mjs) · [Wegsuche](../../app/games/chaosconquer/path.mjs) · [Meldungen](../../app/public/chaosconquer/battle.js) · [Effekte](../../app/public/chaosconquer/effects.js) · [Audio](../../app/public/chaosconquer/audio.js) · [Regeltests](../../tests/chaosconquer.test.mjs) · [Browser-Test](../../tests/chaosconquer-browser.cjs)
