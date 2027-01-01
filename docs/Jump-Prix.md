# Jump Prix · Gemeinsame Welt

Der Standardmodus ist [World Domination](Jump-Mania.md). Die Beschreibungen der gemeinsamen Wegfreischaltung und der Zielabfolge auf dieser Seite gelten für die separate Missionsrunde.

## Browserfassung und Originaltreue

Breitbild ist vorerst deaktiviert. Alle Geräte verwenden das Originalformat mit 256 × 224 Bildpunkten. Die Schaltfläche ist ausgeblendet. Gespeicherte Einstellungen bleiben erhalten und haben derzeit keine Wirkung.

Der Browser führt den aus der US-Cartridge generierten Spielcode von [SuperMarioWorldRecomp 0.15.17](https://github.com/mstan/SuperMarioWorldRecomp/tree/v0.15.17) mit [snesrecomp](https://github.com/RetroPortingToolKit/snesrecomp/tree/af3c34538dcd59c0c690fac1a7f97945c1d7915a) aus. Die Spiellogik, die Interpreterpfade und die Audioausgabe bleiben erhalten. Für die Bildausgabe nutzt Jump Prix einen [eigenen Renderer](../build/jumpprix-wasm/renderer.c). Ein [Adapter](../build/jumpprix-wasm/scene.c) liest während des Spielablaufs die Kacheln, Paletten, Sprite-Daten, Fenster und Scrollwerte aus dem Grafikzustand der Recompilation. Er berücksichtigt Änderungen innerhalb eines Bildes. Windows und Android laden Spielkern und vorbereiteten Startzustand aus dem privaten Verzeichnis `app/jumpprix-pack`. Die Builds prüfen Prüfsummen, Dekompression, WebAssembly und Weltkarte. Bei fehlenden Daten bricht der Paketbau ab. Der Startzustand enthält die vollständigen Cartridge-Bänke im Arbeitsspeicher der Engine. Die US-Cartridge wird separat nur zur Neuerzeugung benötigt.

Der Renderer ordnet die Ebenen nach Priorität, mischt die Farben und berechnet die Helligkeit. Im Browser werden die Besitzmarkierungen und Mitspieler mit der Maske der lokalen Sprites zusammengesetzt. Text und Bedienelemente bleiben in einer eigenen Ebene. Der Host prüft die Partie unabhängig von diesen lokalen Einblendungen.

Der [Szenenadapter](../build/jumpprix-wasm/appearance.h) hält die Namensgrafiken, die vorzeichenbehaftete Rennzeit und die angepassten Figurenpositionen separat. Die Grafikausgabe lässt Kachel- und Sprite-Speicher des Spiels unverändert. Die [Mitspieleranzeige](../app/public/jumpprix/sprites.js) speichert bis zu 128 Posen zwischen. Reiter, Cape und Reittier erhalten gemeinsam die Deckkraft einer Figur. Besitzringe, Kronen und Ereignissymbole werden bei einem Wechsel der Kartenansicht oder der Markierungen neu gezeichnet. Die lokale Darstellung schreibt direkt in den Ausgabepuffer des Renderers.

Der abgeschaltete experimentelle Breitbildmodus hat 400 × 224 Bildpunkte. In der Levelmitte kommen auf jeder Seite 72 Spalten hinzu. An den Levelgrenzen wandert die zusätzliche Sichtfläche auf die freie Seite. Die Statusleiste und die Abschlussmeldung bleiben zentriert. Einzelbildräume, der automatische Hauseingang und spezielle Bossdarstellungen bleiben im Standardformat. Das Original bestimmt weiterhin die Kamera und den Zeitpunkt, zu dem Gegner erscheinen. Auf der Weltkarte und bei Zuschauern bleibt das Standardformat erhalten. Desktop-Menüs, Mods und der eingebaute Koop-Modus der Recompilation sind abgeschaltet. Die Mehrspielerregeln liegen bei LANcade.

Als Referenz für Kameragrenzen und Blenden dienen [level_render.asm](https://github.com/VitorVilela7/wide-snes/blob/master/super-mario-world/asm/level_render.asm) und [windowing_effects.asm](https://github.com/VitorVilela7/wide-snes/blob/master/super-mario-world/asm/windowing_effects.asm) von wide-snes. Jump Prix erweitert die Darstellung direkt im WebAssembly-Renderer. Für die Spielerabbilder zählt derselbe horizontale Versatz wie für das Level. Die Berechnung der Kreisblende und des Schlüssellochs nutzt die Fensterdaten des laufenden Spiels.

Beim Start spielt der Host die ersten 1.990 Bilder mit den Eingaben für ein neues Spiel ab. Die Teilnehmer erhalten über ihre Spielverbindung das komprimierte Modul und einen Speicherabzug zum Einstieg. Dieser enthält die Cartridge-Daten und darf wie die ROM selbst nur an entsprechend berechtigte Teilnehmer gehen. Die EXE enthält keine ROM-Datei. Zuschauer erhalten die Bild- und Tonausgabe der gewählten Perspektive.

Für den Vergleich wurde die Eingabedatei aus Phase 1 mit 6.901 Bildern in beiden Windows-Programmen und in WebAssembly abgespielt. Gemessen wurde die Anzahl abweichender Pixel von 57.344 bei derselben Bildnummer, reduziert auf die 15-Bit-Farben des SNES. Die WebAssembly-Stichproben stammen aus dem Browserkern unter Node. Chrome wurde zusätzlich mit dem gepackten Spiel getestet.

| Szene | Bild | Abweichungen zur Windows-Recompilation | Abweichungen zu SNES-Original.exe |
|---|---:|---:|---:|
| Titel und Demo | 401 | 0 | 19.306 |
| Auf Yoshi | 3.501 | 0 | 146 |
| Zieleinlauf | 5.601 | 0 | 683 |
| Weltkarte | 6.201 | 0 | 1.595 |
| Yoshi’s Island 3 | 6.851 | 0 | 756 |

Beim Zieleinlauf sitzt Mario in beiden Recompilationsfassungen auf Yoshi. In Snes9x geht er zu Fuß durchs Ziel. Die Recompilation sammelte in der aufgezeichneten Route bis zur Rückkehr zur Karte 16 Münzen, Snes9x 11. Die Abweichungen sind spielerisch relevant. Auch Ladezeiten und die Phase von Animationen beeinflussen den Bildvergleich. Der Test prüft Audioausgabe auf vorhandene Samples. Er belegt weder identischen Klang noch vollständige Übereinstimmung aller Level.

## Gemeinsame Welt und Wertung

Der Host stellt die Anzahl der Ziele und das Spielgebiet ein. In der ganzen Welt und auf Yoshi’s Island beginnt die Runde bei Yoshis Haus mit „Yoshi finden“. In den übrigen Zonen beginnt sie am ersten Level der Zone mit „10 Münzen sammeln“. Weitere Ziele werden aus dem zum Gebiet passenden Vorrat gelost.

Mit dem Steuerkreuz folgt die Figur den offenen Wegen. Die Sprungtaste betritt den erreichten Levelpunkt. Normale und geheime Ausgänge öffnen die jeweiligen Verbindungen für die ganze Gruppe. Wer später beitritt, kann die bereits geöffneten Wege vom Einstieg aus benutzen. In einer Einzelzone bleiben die Level anderer Gebiete gesperrt. Röhren und Sterne behalten ihre Kartenfunktion.

Die Recompilation verarbeitet in Bank 04 die Eingaben am Kartenpunkt (`OwProcess03_StandingStill`), das Laufen (`OwProcess04_PlayerIsMoving`), die Freigabe je Ausgang (`UnlockOverworldPathBasedOnExit`) und die Kartenereignisse (`OwProcess01_ActivateEvents`). Die Zonenwahl setzt die Ausgangsposition beim Anlegen einer Instanz und bei einem Neustart von Yoshis Haus nach Game Over. Browser und Host führen dieselben Regeln aus.

Pro freiem Platz kann der Host unter Spieler einen Bot wählen. Leicht, Mittel und Schwer unterscheiden sich bei Reaktionszeit, Anlauf, Sprungentscheidungen und Fehlerrisiko. Der Bot liest seine Spielsituation und liefert nur Tasteneingaben. Bei einem Zielwechsel bewertet er passende Level und Gegenstände neu. In einer Einzelzone prüft er die freigegebenen Richtungen in einer eigenen Vorschau. Ist sein Ziel noch gesperrt, versucht er zunächst einen erreichbaren Levelabschluss. Für die Wertung gelten dieselben Spielereignisse wie bei menschlichen Teilnehmern.

Die Routen in `app/games/jumpprix/routes.mjs` wählen zuerst ein zum Auftrag passendes Level. Bei mehreren Wegen können Bots unterschiedlich starten und nach einem Fehlversuch wechseln. Sie erkennen Räume anhand der geladenen Sprite-Liste. `lines.mjs` und `courses.mjs` enthalten geübte Folgen von Tasteneingaben mit Positionskontrollen. Weicht die Figur ab, übernimmt die Steuerung anhand von Plattformen, Gegenständen und Gegnern. Für kurze Bewegungsprognosen läuft eine getrennte WebAssembly-Instanz. Deren Speicher und Ergebnisse werden nie in den Spielstand oder die Wertung übernommen.

Im Donut Ghost House gibt es den Treppenweg und die Dachroute mit einem Cape aus der Top Secret Area. Im Donut Secret House wirft der Bot Blöcke auf Big Boo. Im Forest Ghost House nutzt er die verborgene Tür und im Valley Ghost House baut er mit der steuerbaren Münze und dem P-Schalter eine Treppe. Beide weiteren Geisterhäuser in Vanilla Dome und Chocolate Island sind ebenfalls Teil des Routentests. Auf der Cheese Bridge Area muss die Figur unter dem ersten Ziel hindurch, auf Chocolate Island 3 über das erste Ziel hinweg. In Vanilla Secret 1 führt der Weg über beide Ranken und das Sprungbrett zur seitlichen Röhre.

Die Routenprüfung bestätigt alle [24 Geheimausgänge](https://www.mariowiki.com/Secret_exit#Super_Mario_World). Sie prüft bei alternativen Zielbändern zusätzlich den Raum oder die Zielposition. Der Bot holt für Donut Plains 2 ein Cape und fliegt zur Röhre im automatisch scrollenden Abschnitt. In Vanilla Dome 1 sind die roten Blöcke von Anfang an aktiv. Für Star World 4 und 5 holt er in Star World 2 den blauen Yoshi und nutzt unterwegs die Panzer zum Fliegen. Die Schlüsselmission zählt erst, wenn im Ziellevel die Schlüssellochsequenz beginnt.

Der WebAssembly-Kern begrenzt den Audiovorrat bei Ladevorgängen und passt die Abspielrate um bis zu 1,5 % an. Dadurch kann er einen Überschuss von rund vier Samples pro Bild ausgleichen. Der Browser beginnt mit 16 ms Vorlauf und verwirft weitere Blöcke bei mehr als 48 ms Vorlauf. Die Ausgabelatenz des Geräts kommt hinzu.

Alle Teilnehmer spielen getrennte Instanzen. Der Host vereinigt permanente Ausgänge, Wege und Kartenereignisse und sendet nummerierte Kartenstände. Eine Instanz übernimmt die Änderungen erst auf einer ruhenden Karte. Ein eben abgeschlossener Weg kann zusätzliche Richtungsbits nach dem automatischen Weiterlaufen freigeben. Zwischenziele, Gegner, Leben und Inventar bleiben individuell.

Auf der Weltkarte markiert ein Schild den Eingang, an dem Mitspieler ein Level betreten haben. Mehrere Spieler am selben Eingang teilen sich ein Schild. Die Rangliste und die Übersicht unter dem Stern zeigen die einzelnen Levelnamen auch für andere Kartenbereiche.

Für das Geisterbild müssen Weltkartenbereich oder Level und Raum übereinstimmen. Die halbtransparenten Figuren sind eine Grafikschicht ohne Kollisionskörper. Der Browser zeichnet Zwischenpositionen aus den letzten Meldungen des Hosts und rechnet sie auf die lokale Kamera um. Bei Raumwechseln und großen Positionssprüngen setzt die Anzeige sofort neu an. Dicht beieinander laufende Figuren werden gruppiert und in der Nähe der eigenen Figur ausgeblendet. Die eigene Steuerung läuft unabhängig davon.

Der Server akzeptiert für die Wertung nur Eingaben zu Runde, Platzgeneration und fortlaufender Bildnummer. Pro Nachricht sind ein bis sechs gültige Controllerzustände zulässig. Gegensätzliche Richtungen, fremde Kartenstände, zurückspringende Sequenzen, mehr als 32 wartende Eingaben und direkte Punktmeldungen werden verworfen. Ein separater Worker je Platz führt die Eingaben mit derselben Recompilation und bestätigten Kartenständen aus. Maximal ein Simulationsschritt pro Teilnehmer und Servertakt zählt. Der Browser darf bis zu 24 Bilder vorauslaufen. Die Begrenzung schützt vor unbeschränktem Vorlauf bei Verbindungsproblemen.

Wer zuerst im Serverlauf das Ziel erreicht, erhält einen Punkt. Bei gleichzeitigem Erfolg erhält jeder Erstplatzierte einen Punkt. Der nächste Auftrag beginnt mit leerem Fortschrittszähler. Die Statistik führt die Gewinner je Ziel auf. Gleich viele Punkte ergeben denselben Endrang, den auch die Party-Session erhält. Netzverzögerungen können bei knappen Entscheidungen die Reihenfolge beeinflussen. Die Nachsimulation kann gültige automatisierte Eingaben nicht von menschlichen Eingaben unterscheiden.

## Missionen

Die acht bestehenden Ziele umfassen 10 oder 100 Münzen, zehn zusätzliche Leben, drei Drachenmünzen, Aufsteigen auf Yoshi, eine Feder, fünf Stern-Treffer und einen Levelabschluss. Neue Aufträge im Browser verwenden die [Spielvariablen der Recompilation](https://github.com/mstan/SuperMarioWorldRecomp/blob/v0.15.17/src/variables.h). Ereignisse werden nur im aktiven Level zwischen aufeinanderfolgenden Bildern desselben Raums verglichen.

| Neuer Auftrag | Was der Host prüft |
|---|---|
| Zwischenband treffen | Das Zwischenziel wird im Level aktiv. |
| Drei rote Beeren | Yoshis Zähler steigt beim Reiten oder springt von neun auf null. |
| P-Schalter | Der Timer des blauen oder silbernen Schalters steigt. |
| Drei Münzen im Drehsprung | Der Münzzähler steigt während eines Drehsprungs in der Luft. |
| Mit Yoshi ins Ziel | Die Zielsequenz beginnt, während Mario reitet. |
| Satz Drachenmünzen | Der lokale Levelzähler steigt von vier auf fünf. Ein begonnener Satz zählt. |
| Zwei Sekunden Cape-Flug | 120 aktive Flugschritte im Cape-Zustand, auch über mehrere Flüge verteilt. Pausen zählen nicht. |
| Geheimer Ausgang | Die Schlüssellochsequenz beginnt. Ein roter Levelpunkt allein genügt nicht. |
| Feuerform erreichen | Die Feuerform wird neu erreicht. Eine Blume in der Reserve genügt nicht. |
| Superstern | Die Unverwundbarkeit durch den Stern beginnt. |

### Missionsprüfung der Bots

Die folgenden Vergleichszeiten stammen aus isolierten Tests der einzelnen Levelrouten vor der Umstellung auf die ursprüngliche Weltkarte. Sie enthalten keine Zeit zum Freispielen der Wege. In einer neuen Partie kann das Erreichen der jeweiligen Level mehrere weitere Abschlüsse erfordern. Angegeben sind Spielminuten und Sekunden bei 60,0988 Bildern pro Sekunde mit festen Zufallswerten.

| Zone | Missionen auf Schwer | 10 Leben leicht | 10 Leben mittel | 10 Leben schwer | 100 Münzen schwer |
|---|---:|---:|---:|---:|---:|
| Yoshi’s Island | 11 von 11 | 1:40 | 1:40 | 1:36 | 3:34 |
| Donut Plains | 10 von 10 | 1:14 | 1:07 | 1:02 | 3:03 |
| Vanilla Dome | 8 von 8 | 2:41 | 2:38 | 2:32 | 2:52 |
| Twin Bridges | 7 von 7 | 2:05 | 2:04 | 2:03 | 2:59 |
| Forest of Illusion | 9 von 9 | 2:57 | 2:52 | 2:52 | 2:18 |
| Chocolate Island | 7 von 7 | 1:42 | 1:41 | 1:39 | 1:57 |
| Valley of Bowser | 7 von 7 | 2:09 | 2:08 | 2:07 | 3:19 |
| Star World | 6 von 6 | 2:16 | 2:15 | 2:09 | 2:46 |
| Special Zone | 6 von 6 | 2:34 | 2:33 | 2:26 | 1:58 |

Auf Yoshi’s Island wirft der Bot den Panzer in die Koopa-Reihe. In Donut Plains, Vanilla Dome, Forest of Illusion, Star World und Special Zone holt er Yoshi und sammelt an den Eierblöcken Extraleben. In der Special Zone trifft er den Block mit einem Panzer. In Ludwig’s Castle, Chocolate Island 5 und Valley of Bowser 3 spielt er die fünf Reihen der [Bonusräume](https://www.mariowiki.com/1-Up_Chamber). Er prüft für jeden Block den Absprung in der getrennten Vorschau und holt den grünen Pilz ab.

Für 100 Münzen steuert er unter anderem die beweglichen Plattformen in der Forest Secret Area an. In bereits abgeschlossenen Leveln kann er nach einer Münzgruppe oder einem Extraleben mit Start und Select zur Karte zurückkehren. Die Wertung berücksichtigt ausschließlich die Ereignisse aus der laufenden Partie.


In der [Special Zone](https://www.mariowiki.com/Super_Mario_World#Special_Zone) gibt es keine Zwischenbänder. Das Zwischenziel wird dort deshalb nicht mehr ausgelost. Die Schlüsselmission erfordert weiterhin ein wirklich geöffnetes Schlüsselloch. Geheime Zielbänder zählen als Levelabschluss.

### Vorschläge für spätere Aufträge

- **Farbwechsel** · Mit Yoshi drei verschiedenfarbige Panzer aufnehmen. Farbe und Sprite-Typ beim Eintritt ins Maul festhalten. Wiederausspucken und erneutes Fressen derselben Farbe gibt keinen weiteren Fortschritt.
- **Sternenstraße** · Zwei verschiedene geheime Ausgänge finden. Die individuellen Ereignisnummern aus der eigenen Instanz werten, bevor die gemeinsame Karte aktualisiert wird.
- **Fünferpack** · Alle fünf [Drachenmünzen](https://www.mariowiki.com/Dragon_Coin) in einem einzigen Versuch ab Missionsbeginn sammeln. Beim Tod den Versuch zurücksetzen. Nur anbieten, wenn ein geeigneter Level erreichbar ist.
- **Panzerkette** · Mit einem einzigen getretenen Panzer vier Gegner treffen. Den auslösenden Panzer anhand von Sprite-Platz und Erzeugungszeit verfolgen.
- **Fotofinish** · Mit dem Zielband mindestens 30 Bonussterne holen. Beim Durchqueren den Bandwert vor dem Überlauf des Bonuszählers abgreifen. Schlüssel und andere Ausgänge ohne Band ausschließen.

## Phase 9 · Spielbare Figuren

In der gemeinsamen Welt stehen Mario, Luigi, Peach, Yoshi, Toad, Wario, Donkey Kong, Rosalina, Koopa Troopa, Vivian, Birdo, Daisy, Kirby, Captain Toad, Toadsworth, Waluigi, Tails, Sonic und Wario Classic zur Wahl. Acht Figuren verwenden die lokal bereitgestellten Grafikpakete aus SMW Central.

### Verwendete Grafiksets

| Figur und Urheber | Grafik und Farbzuordnung |
| --- | --- |
| [Peach von LinkstormZ](https://www.smwcentral.net/?p=section&a=details&id=42623) | `With Cape` mit rosa Cape, heller Feuerform und eigener Kartenpalette. Die Variante mit Superblatt bleibt außen vor. |
| [Daisy von ClockworkNettie (@weeble)](https://www.smwcentral.net/?p=section&a=details&id=27154) | Spieler 1 hat das orangefarbene Kleid, die Feuerform ein rotes. Die Kartenpalette stammt aus Version 1.1.0. |
| [SMM2-Toad von Dark Mario Bros, GlacialSiren484, Jamestendo64, Kaching720, LinkstormZ und MauricioN64](https://www.smwcentral.net/?p=section&a=details&id=28627) | Vollbilder mit blauer Standardform und roter Feuerkappe mit blauen Punkten aus `Main Palette.pal`. Auf der Karte gilt die separate Palette. Der zweite Rückenschritt und die obere Capekante im Sturzflug sind ergänzt. |
| [Yoshi von Construct101](https://www.smwcentral.net/?p=section&a=details&id=1795) | Grüner Yoshi mit roter Feuerform. Die normale Variante aus GFX32 enthält Ergänzungen für Sprint, Tragen, Schwimmen, Klettern und Reiten. Die Farben des Reittiers bleiben unabhängig. |
| [Wario von SuperLuigiBros](https://www.smwcentral.net/?p=section&a=details&id=693) und [Wario-Land-4-Kartenfigur von K3fka](https://www.smwcentral.net/?p=section&a=details&id=9516) | `Wario.bin` und die zugehörigen Normal- und Feuerfarben im Level. Die Karte verwendet die 16 Farben von `wl4.pal`. |
| [Rosalina von Dappertron](https://www.smwcentral.net/?p=section&a=details&id=33138) | Der GFX32-Bogen verwendet die Spieler- und Feuerfarben der US-Version. Auf der Karte gilt die mitgelieferte türkisfarbene Palette. |
| [Vivian von ClockworkNettie (@weeble)](https://www.smwcentral.net/?p=section&a=details&id=30101) | Die mitgelieferten Farbwerte für Spieler 1 und Feuer stammen aus der gemeinsamen Palette. Vivian schwebt, ihre Fluganimation verwendet rosa Wolken. Die Kartenpalette ist separat. |
| [Modern Birdo von TickTockClock](https://www.smwcentral.net/?p=section&a=details&id=25098) | Eigene Zuordnung der 32 × 32 Pixel großen Bilder in PlayerGFX.bin. Nummerierte Testfelder werden übersprungen. Die kleine und die große Figur nutzen die rosa Palette, die Feuerform wechselt zu Rot und Orange. Die Karte nutzt die Submap-Palette. |

Mario bleibt die Bildreferenz. Luigi verwendet die zweite Spielerpalette der US-Version. Donkey Kong und Koopa Troopa kombinieren Gesichtspartien aus den bereitgestellten Super-Mario-War-Bögen mit eigenen Pixelzeichnungen.

### Sechs PNG-Bögen aus Players

Die Reihenfolge der bisherigen zwölf Figuren bleibt erhalten. Der zweite Wario heißt in der Auswahl **Wario Classic**. Pro Partie bleiben zwölf Plätze verfügbar. Die Namen in der schmalen Statuszeile sind teilweise gekürzt.

| Auswahl | Direkt aus dem Bogen | Ergänzungen für Jump Prix |
| --- | --- | --- |
| Kirby | Blau als kleine Form, Rosa als große Form, Rot mit Feuerblume. Kartenbilder und sechs Flugposen. | Die Höhe bleibt beim Wachsen gleich. Die Farbe zeigt die Form. Der lose rote Umhang sitzt weiter außen. Einzelne Handlungen teilen sich wie auf dem Bogen ein Bild. |
| Captain Toad | Kleine und große Form, Feuer, sechs Flugphasen, Reiten, Schwimmen und Klettern. | Die Kartenfigur ist aus Vorder-, Seiten- und Rückansichten abgeleitet. |
| Toadsworth | Kleine und große Form, Feuer, sechs Flugphasen, Reiten, Schwimmen und Klettern. | Eigene Kartenfigur aus den Ansichten des Bogens. |
| Waluigi und Wario Classic | Große Bewegungsfolgen, kleine Standbilder, Schwimmen, Tragen, Klettern. | Kleine Bewegungsschritte, Feuerpalette, Wurfhandschuh, Ducken, Kartenbilder und sechs Flugphasen mit der Umhanggrafik des US-Spiels. Beim Reiten dienen Sitz- und Schwimmbilder als Grundlage. |
| Tails | Kleine und große Form, Feuer, sechs Flugphasen und Kartenbilder. | Die lose Cape-Grafik übernimmt das Orange des Bogens. |
| Sonic | Kleine und große Form, Feuer, sechs Flugphasen und Kartenbilder. | Die lose Cape-Grafik übernimmt die Farben des Bogens. |

Alle sieben Einträge verwenden die normalen Spielregeln. Der Generator ordnet die Bilder den 108 Animationsplätzen pro Figur zu. Davon entfallen 42 auf Grund- und Reitposen, 23 auf die Feuerform, sechs auf den Flug, 24 auf weitere Bewegungen, sechs auf die Karte und sieben auf die Schlusssequenz. Eine belegte Position kann eine wiederverwendete oder ergänzte Pose enthalten. Die PNGs sind keine vollständigen SNES-Grafikpakete. Der Generator ergänzt aus den mitgelieferten Posen und Paletten drei Varianten für die Rettungsszene, eine Vorderansicht, zwei Jubelbilder und ein Abschlussporträt. Der Abspann verwendet den Gang der jeweiligen Figur. Die Originalszene gibt Position und Zeitpunkt vor. Bonusvarianten wie die Eisblume ändern das Spiel nicht.

Kirby, Sonic und Tails tragen auf den Vorlagen die Signatur Hartflip0218. Der gemeinsame Wario- und Waluigi-Bogen nennt Xander son of Xereus und bittet um Namensnennung sowie Benachrichtigung bei Nutzung. Auf den beiden Toad-Bögen ist kein Urheber angegeben.

### Darstellung

Die Browserfassung liest die originalen Zeiger für Kopf, Körper und Cape im Takt der SNES-Grafikübertragung. Peach, Daisy, Yoshi, Wario, Rosalina und Vivian ersetzen die Bilddaten der jeweiligen Kacheln. Bei Toad und Birdo setzt die Grafikausgabe die komplette Pose an die Position des Spielers. Beide bekommen einen ergänzten Schritt auf der Karte und die obere Cape-Kante. Für Toad und Wario stammen fehlende Zusatzkacheln aus dem US-Spiel. Warios Schriftzug entsteht aus den Buchstaben der Statusanzeige. Die anderen sieben Namen kommen aus GFX28. Die Kartenbilder aus GFX10 bekommen eine eigene Palette pro Platz. Die Korrektur für die links blickende Yoshi-Figur erfolgt bei der Farbausgabe. Für die Schlusssequenz sind GFX22 und GFX24 hinterlegt. Fehlende Gesichtsbilder für Wario und den kleinen Yoshi leitet der Generator aus ihren eigenen Posen ab. Die ZIP-Dateien und die beigefügten ASM-Patches werden zur Laufzeit nicht benötigt.

Der Host ermittelt die Abbilder für Mitspieler. Sie erscheinen auf derselben Teilkarte oder im gleichen Levelraum. Zuschauer sehen die jeweils gewählte Spielerperspektive. Bei den Abbildern werden seltene Sonderposen auf die verfügbaren Animationsphasen der Rennbögen abgebildet.

### Erstellen und prüfen

Die neun lokalen Archive heißen `Rosalina Player Sprite.zip`, `Vivian_v1.0.0.zip`, `Modern Birdo Player GFX.zip`, `SMW-Styled Princess Peach.zip`, `Daisy_v1.1.0.zip`, `SMW Toad - SMM2.zip`, `Yoshi.zip`, `WarioBrosplayer.zip` und `wl4ow.zip`. Der Generator liest ausschließlich erwartete Grafik- und Palettendateien mit geprüfter Größe. Das ZIP-Verzeichnis lässt sich auch über `LANCADE_JUMPPRIX_SPRITES` vorgeben. Die sechs lokalen PNG-Bögen mit den ursprünglichen Dateinamen liegen im letzten Verzeichnis oder unter `LANCADE_JUMPPRIX_PLAYERS`. `LANCADE_PYTHON` kann auf den Python-Interpreter zeigen.

```powershell
node build/jumpprix-sprites.cjs "Privatarchiv/Quellen/Super Mario World (USA).sfc" "Privatarchiv/Quellen/SMWar/data" "Privatarchiv/Quellen/SMW/JumpPrix" "Privatarchiv/Quellen/SMW/Players"
python -B build/jumpprix-wasm/build.py
node build/jumpmania.mjs "Privatarchiv/Quellen/Super Mario World (USA).sfc"
node tests/jumpprix-wasm.mjs
node tests/jumpprix-scenes.mjs
node tests/jumpprix-bots.mjs
node --test tests/jumpprix-routes.test.mjs
node tests/jumpprix-missions.mjs exits
node tests/jumpprix-missions.mjs
./Build.ps1
```

Der [WebAssembly-Bau](../build/jumpprix-wasm/README.md) benötigt zusätzlich die lokale Recompilation. Die Grafikgenerierung erzeugt neben den Figurenbögen die Datei `out/jumpprix/wasm/custom.h` mit Kacheln und RGB555-Paletten. Die Archive bleiben außerhalb der Anwendung.

Der Routentest prüft die Levelauswahl, die zulässigen Tasten und das Abbrechen einer geübten Folge bei einer abweichenden Position. Der Missionslauf startet eine eigene Spielinstanz pro Fall von der Karte und wertet die normalen Serverereignisse mit `gains` und `competition` aus. Die Standardprüfung verwendet „Schwer“ mit festen Zufallswerten für vergleichbare Versuche. Ein einzelner Erfolg belegt die Erreichbarkeit, keine Erfolgsquote über verschiedene Spielstände oder Schwierigkeitsgrade. „Ganze Welt“ ist kein Teil dieser Zonenmatrix. Dort hängen die verfügbaren Wege vom gemeinsamen Spielstand ab.

`node tests/jumpprix-overworld.mjs` prüft die Zoneneingänge, gesperrte Wege, den vollständigen Arbeitsspeicher gegenüber der unveränderten Recompilation auf Yoshi’s Island, die Übernahme eines Weges durch einen zweiten Spieler, einen Geheimausgang in Star World und den Neustart nach Game Over. `node tests/jumpprix-missions.mjs --from-start island/yoshi star/lives` testet Missionen ab dem Zoneneinstieg einschließlich aller nötigen Freischaltungen.

Ohne `--from-start` verwendet der Missionslauf die isolierten Levelzugänge aus `tests/jumpprix-practice.mjs`. Diese Testhilfe liegt außerhalb der Anwendung. `node tests/jumpprix-missions.mjs exits` prüft die sechs Geisterhäuser und alle Geheimausgänge in 26 Fällen. Ohne Argumente werden die Missionen der neun Zonen geprüft. Die Standardgrenzen für die einzelnen Routen sind 10.500 Bilder für kurze Ziele, 14.400 für 100 Münzen und 10.800 für zehn Leben. `SKILL` wählt Leicht (0), Mittel (1) oder Schwer (2, Standard). `FRAMES` überschreibt die Grenze, `JOBS` die Parallelität. Mit `STRICT=1` führen offene Ergebnisse zu einem Fehlerstatus.

Der Bot-Test startet auf der Weltkarte und prüft die tatsächliche Wertung für zwei Geisterhäuser, zwei Schlüsselausgänge, Beeren und Münzen im Drehsprung. In Star World 1 vergleicht er bei identischen Eingaben auch den Originalausschnitt, den Arbeitsspeicher und die Tonausgabe beider Bildformate bis zum Schlüsselloch.

Der Grafiktest vergleicht bei 19 Figuren und 15 Zuständen den gesamten SNES-Arbeitsspeicher sowie die Tonausgabe. Für die 15 importierten Figuren vergleicht er zusätzlich die sichtbaren Pixel von elf Posen einschließlich aller sechs Flugphasen zwischen dem Renderer und den Renn- und Geisterbildern in 15-Bit-Farben. Die Bildübersicht liegt unter `out/jumpprix/wasm/cast.png`. Für Power-ups und Flug setzt der Test Zustände in separaten Kopien des Spielstands. Die fünf Referenzvergleiche mit Mario verwenden unveränderte Eingaben. Die vollständige Schlusssequenz ist nicht Bestandteil der automatisierten Spielroute.
