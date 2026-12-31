# Clan Wars – Verteidigung und Grafiken

## Referenz

Für den Mechanikvergleich wurden die folgenden Dateien aus [Sir-Teo/web-coc, Stand 98c1808](https://github.com/Sir-Teo/web-coc/tree/98c18084e9552c45d4405acf7f346186e9c13d05) gelesen. Der [Projektvermerk](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/README.md) und die [Asset-Dokumentation](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/docs/ASSETS.md) unterscheiden eigenes Material und Inhalte des ursprünglichen Spiels. Die Spiellogik bleibt eine eigenständige Umsetzung. Die verwendeten Originalgrafiken stammen aus dem anschließend vom Projektinhaber bereitgestellten Archiv `web-coc-main.zip`.

| Untersuchte Mechanik | Umsetzung in Clan Wars |
|---|---|
| [Auswahl](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/src/game/wall-selection.ts) und [Versetzen von Mauern](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/src/game/wall-movement.ts) | Ein, drei oder fünf Segmente mit gemeinsamer Mitte. Der Host prüft die komplette Reihe. Bei Gefahr bleibt die Aufstellung fest. |
| [Mörser](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/src/game/mortar-attack.ts) | Flugzeit nach Entfernung, Zielpunkt beim Abschuss, Flächenschaden am Boden und ein sichtbarer Nahbereich auf dem 28-mal-28-Raster. |
| [Fallen](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/src/game/traps.ts) und [Garnison](https://github.com/Sir-Teo/web-coc/blob/98c18084e9552c45d4405acf7f346186e9c13d05/src/game/practice-defense.ts) | Auslösung und Schaden berücksichtigen Flugziele. Die vorhandene Heimatreserve erhält direkte Rückrufbefehle und eine laufende Lageanzeige für die LAN-Partie. |

## Spielregeln aus dem bereitgestellten Archiv

Für den zweiten Abgleich wurden die Dateien direkt aus `web-coc-main.zip` gelesen. Die folgenden Pfade sind relativ zu `web-coc-main/src/game/`.

| Quelle | Anpassung an die gleichzeitige LAN-Partie |
|---|---|
| `grid.ts`, `model.ts` mit `canPlace`, `findSwapTarget` und `dragTo` | [Grundflächen und Tauschprüfung](../app/public/kronenkrawall/defense.js) für die kompakte Karte mit 28 × 28 Feldern. Die Burg bleibt zentral. Die vier Angriffsseiten beginnen außerhalb des Baugebiets. |
| `building-job.ts`, `../../reference/hud/building-cancellation-19.json`, `model.ts` mit `wallUpgradeTargets` | Auftragsnummer für den Abbruch eines laufenden Ausbaus mit 50 Prozent Erstattung. Sofortige Reihenverstärkung bezahlt nur ausbaufähige Segmente. |
| `subtile-path.ts`, `model.ts` mit `breachTarget` | [A*-Suche](../app/public/kronenkrawall/routes.js) in Halbfeldern bis zur Angriffsreichweite. Ein Mauerübergang kostet regulär sechs zusätzliche Felder. Sprenger suchen unter den Wegen zu den fünf nächsten Bauten nach einer Barriere. |
| `model.ts`, `healing.ts`, `healer-windup.ts` | [Host-Simulation](../app/games/kronenkrawall/engine.mjs) für Zielbindung, Angriffsphasen, Flächentreffer, Sprengung und Heilung. Jeder Verband handelt als Gruppe in Schritten von 50 Millisekunden. Der Host überträgt den Spielstand alle 250 Millisekunden. |

[Taktiktests](../tests/kronenkrawall-tactics.test.mjs) prüfen die Bau- und Kampfregeln mit festen Aufstellungen. Die [Browserprüfung](../tests/kronenkrawall-browser.cjs) umfasst einen Gebäudetausch durch Ziehen und die Routenvorschau.

### Größen und Platzierung

Die Grundflächen stammen aus `reference/full-client/progression.json`. Der [Import](../tools/clan-wars-balance.py) liest die Kantenlängen und Geschützreichweiten ein. Bei der LAN-Baufläche von 28 × 28 Kacheln ergeben sich 112 Startpunkte am Rand.

| Grundfläche | Gebäude |
|---|---|
| 4 × 4 | Burg, Heerlager, Werkstatt |
| 3 × 3 | Goldmine, Sägewerk, Hof, Kaserne, Schießplatz, Stall, Wachturm, Kanone, Magiergilde, Tempel, Schmiede, Wunder, Markt, Runenturm, Lagerhaus, Flak, Mörser |
| 2 × 2 | Bauhütte |
| 1 × 1 | Mauer, Tor, Falle |

Für Sägewerk und Hof gelten die Maße eines Sammlers, für Schießplatz und Stall die einer Kaserne. Tempel, Markt und Tor orientieren sich an Zauberfabrik, Goldlager und Mauer. Aufwertungen ändern die belegten Kacheln nicht. Die Bauvorschau markiert die gesamte Fläche. Versetzen, Tausch, Wegfindung und Angriff prüfen dieselben Kacheln. Bei gerader Kantenlänge liegt der Mittelpunkt zwischen den vier mittleren Kacheln.

Die Modelle verwenden die Projektion aus `world-portraits.ts` und `village-projection.ts` mit einem Maßstab von 1,2 bei 32 Pixeln halber Kachelbreite. Die sichtbaren Teile dürfen je Ausbaustufe unterschiedlich groß sein. Für jede Mauerstufe gibt es vier Varianten für einzelne Pfosten, die beiden Anschlussrichtungen und Ecken. Die dekorativen Dorfwege entfallen. Die Angriffsvorschau zeigt weiter den geplanten Anmarsch.

## Wirtschaft und Truppenstärke

Der [Import](../tools/clan-wars-balance.py) liest `reference/shop/construction-19.json`, `reference/full-client/combat.json` und die Änderungen aus `reference/troops/research-gaps-19.json` direkt aus dem bereitgestellten Archiv. Zum Erneuern der [Wertetabellen](../app/public/kronenkrawall/balance-data.js) im Projektverzeichnis `python tools/clan-wars-balance.py C:/Temp/web-coc-main.zip` ausführen. Die Umrechnung für LAN-Partien steht in [rules.js](../app/public/kronenkrawall/rules.js).

### Produktion und Bau

Alle starten mit leerem Lager und einer Burg. Die ersten Lieferungen erhält man einmalig während des Aufbaus. Eine Mine, ein Sägewerk oder ein Hof auf Stufe 1 produziert vor Boni pro Minute 360 Einheiten bei 10 Minuten Spielzeit, 120 bei 30 Minuten und 60 bei 60 Minuten. Die Ausbaustufen entsprechen den Archivstufen 1, 2 und 4. Jeder Ausbau verdoppelt den Grundertrag. Ein Gebäude pausiert während des Ausbaus. Fällt der letzte Produzent eines Rohstoffs aus, liefert die Burg nach dem Einstieg 18 Prozent einer einfachen Produktion zur Überbrückung.

Für Gebäude mit direkter Entsprechung bestimmen die archivierten Preise und Zeiten die Kostenkurve. Die Beträge sind für kurze Runden komprimiert und auf Gold und Holz verteilt. Die Burg kann in jeder Stufe ohne zusätzliches Lager ausgebaut werden. Ein bezahlter Ausbau läuft während der Reparatur weiter. Das Gebäude wird aktiv, sobald beides abgeschlossen ist.

| Ziel | Gold | Holz | Lager je Rohstoff nach Ausbau |
|---|---:|---:|---:|
| Dorf | 220 | 165 | 900 |
| Stadt | 350 | 265 | 1.050 |
| Festung | 635 | 485 | 1.200 |
| Imperium | 1.150 | 875 | 1.350 |

### Ausbildung und Kampfrhythmus

In `src/game/model.ts` dauert die reguläre Ausbildung in web-coc null Sekunden. In der LAN-Partie bleiben Brot, Gold und eine kurze Warteschlange für den Nachschub relevant. Bei normalem Tempo und einer Kaserne der Stufe 1 dauert ein Auftrag über fünf Milizen nach dem Einstieg 3, 5 oder 8 Sekunden bei 10, 30 oder 60 Minuten. Während des Einstiegs dauert jeder Schritt höchstens sechs Sekunden ab Auftragsbeginn.

Die Truppenkarten zeigen Lebenspunkte, Schaden oder Heilung pro Sekunde, Platzbedarf, Bewegungstempo, Reichweite und Angriffstakt. Miliz und Bogenschützen belegen jeweils einen Platz, Schildwachen drei und Drachen acht. Auch Aufträge, entsandte Verbände und Rückkehrer zählen. Der Host berechnet die Kampfstärke aus dem Platzbedarf und den archivierten Werten für Lebenspunkte, Schaden und Schlagabstand. Rammbock und Katapult haben eigene Platzkosten, da web-coc Belagerungsmaschinen separat begrenzt. Der Sprenger hat den 40-fachen Schadensfaktor gegen Hindernisse, der Plünderer den doppelten gegen Rohstoffgebäude.

Bei der Belagerung mit mehreren Angreifern verstärkt sich die Abwehr der ersten Burg. Ihre Gebäude erhalten Schutz gegen Truppenschaden, der über die Partie abnimmt. Im Duell entfällt dieser zusätzliche Bonus. In der Horde berücksichtigt die Wellenstärke den Platzbedarf der Einheiten.

### Bewegung und Angriff

Der [Import](../tools/clan-wars-balance.py) liest die Kampfwerte aus `reference/full-client/combat.json`. Tempo und Reichweite sind dort in Hundertsteln einer Kachel angegeben, die Zeit zwischen zwei Angriffen in Millisekunden. Die fünf Heldenprofile stammen aus `reference/heroes/catalog.json`. Die Schildwache verwendet weiterhin das Kampfprofil Giant. Die Schadens- und Lebenspunktwerte bleiben an die Truppenverbände der LAN-Partie angepasst.

| Einheit | Kacheln/s | Reichweite in Kacheln | Erster Treffer nach Zielbindung in s | Abstand in s |
|---|---:|---:|---:|---:|
| Miliz | 2,2 | 0,4 | 1 | 1 |
| Schildwache | 1,5 | 1 | 1,5 | 2 |
| Bogenschützen | 3 | 3,5 | 1 | 1 |
| Keilerreiter | 3 | 0,6 | 1 | 1 |
| Plünderer | 4 | 0,4 | 1 | 1 |
| Sprenger | 3 | 0,5 | 1 | einmalig |
| Rammbock | 1,5 | 1,5 | 0,75 | 1,3 |
| Katapult | 0,8 | 10,05 | 4,48 | 5,312 je Salve |
| Magier | 2 | 3 | 1,5 | 1,5 |
| Heiler | 2 | 4,5 | 0,2 | 0,7 |
| Lakaien | 4 | 2,25 | 1 | 1 |
| Drachen | 2 | 2,5 | 1,25 | 1,25 |
| Königin | 3 | 5 | 0,75 | 0,75 |
| Paladin, Barbar | 2 | 1 | 1,2 | 1,2 |
| Erzmagier, Ingenieur | 2 | 7 | 0,75 | 1,8 |
| Waldläuferin, Händlerin | 3 | 3 | 0,4 | 1,2 |
| Nekromant | 3 | 4,5 | 0,45 | 0,85 |

Die Werte gelten ohne Fähigkeiten, Ausrüstung und Zauber. Sie sind unabhängig von der Partiedauer. Der Marsch zwischen Inseln und Burgen bleibt von der gewählten Partiedauer abhängig. Die [Wegsuche](../app/public/kronenkrawall/routes.js) misst die Entfernung zum nächsten Punkt der Gebäudegrundfläche. Sie kürzt den letzten Wegabschnitt an der Reichweitengrenze, auch bei Bruchteilen einer Kachel.

Die erste Angriffsphase und die anschließende Erholung folgen `garrison-kinds.ts`. Beim Katapult runden `native-flame-flinger.ts` und `native-burst-timing.ts` die Pause von 5 Sekunden auf 79 Schritte zu je 64 Millisekunden. Zusammen mit zwei Abständen von 128 Millisekunden zwischen den drei Schüssen ergibt das 5,312 Sekunden von Salvenbeginn zu Salvenbeginn. Der Host verrechnet Treffer im nächsten 50-Millisekunden-Schritt und behält die genauen Zeitpunkte für die nächste Salve, die Animation und den Ton bei.

### Gemessener Fortschritt

Median der erreichten Zeitpunkte in Minuten und Sekunden bei „Kampf um die Krone“ mit Standardeinstellungen. Je Dauer wurden vier Partien mit zwölf Bots und gleichmäßig verteilten Schwierigkeitsgraden simuliert. Die Startwerte des Zufallsgenerators waren 7351, 912, 8031 und 224. Alle 48 Bots je Dauer erreichten das Imperium. Die Zeitpunkte sind Beobachtungen aus der Simulation. Menschliche Spieler können die Altersstufen jeweils erreichen, sobald sie die Bauvoraussetzungen erfüllen und die Kosten bezahlen.

| Partie | Dorf | Stadt | Festung | Imperium |
|---|---:|---:|---:|---:|
| 10 Minuten | 1:17 | 3:09 | 5:32 | 7:43 |
| 30 Minuten | 3:55 | 9:36 | 17:29 | 24:23 |
| 60 Minuten | 7:56 | 19:32 | 35:36 | 49:22 |

Die [Balancingtests](../tests/kronenkrawall-balance.test.mjs) prüfen unter anderem eine vollständige Entwicklung bis zum Weltwunder mit 70 Prozent Startvorräten und 75 Prozent Bautempo ohne Beute, Inseln, Helden oder Ereignisse.

## Gesamtvergleich mit web-coc

Das Archiv enthält 54 Baueinträge, 90 Truppeneinträge einschließlich Varianten, 23 Zauber, sechs Heldenprofile, 19 Übungen und 109 Kampagnenabschnitte. Diese Zahlen beschreiben den Datenbestand. Sie sind keine Liste regulär gleichzeitig spielbarer Inhalte. Die LAN-Partie beginnt für alle mit derselben Ausgangslage und endet nach spätestens 10 bis 60 Minuten. Es gibt keine dauerhafte Dorfentwicklung, Kampagne oder langfristige Clanverwaltung.

| Bereich | Umsetzung und Grenze des Vergleichs |
|---|---|
| Aufbau und Fortschritt | 24 Bautypen auf 28 × 28 Feldern. Die fünf Zeitalter ersetzen die langfristige Rathausentwicklung. Preise und Wartezeiten skalieren mit dem Partietempo. |
| Bewegung und Kampf | Zwölf Truppentypen bewegen sich in Verbänden. Reichweite, Mauerbruch, Heilung und Geschützfeuer werden vom Host berechnet. Das Archiv bildet auch einzelne Figuren ab. |
| Weltkarte und Angriffe | Aufklärung, Aufstellung am Rand, Wellen, Rückruf und Reaktion auf laufende Angriffe sind Teil derselben Echtzeitpartie. Die 109 Kampagnenabschnitte werden nicht nachgespielt. |
| Bedienung und Spielerführung | Baupläne, Ausbildung, Angriffe, Verteidigung und Ausrüstung werden situationsbezogen angeboten. Die Übungen des Archivs dienen als Grundlage für Hinweise während der Partie. |
| Darstellung und Ton | Die lokale Bibliothek hält das Bildmaterial für den Vergleich vor. Das Spiel lädt die verwendeten Grafiken, Animationen und Tonaufnahmen. Die Zuordnungen und Ergänzungen sind unten dokumentiert. |
| Helden und Zauber | Acht Heldenrollen, zwei Ausrüstungsstücke und sechs Zauber. Jeder Held kämpft als eigenständige Einheit und kann die eigene oder eine verbündete Burg verteidigen. |
| KI und Mehrspieler | Die KI spielt in denselben acht Modi wie die Menschen. Freischaltungen, Kosten und Kampfregeln gelten für beide. Der Host synchronisiert bis zu zwölf Plätze und Zuschauer. |

Der [Archivvergleich](../tools/clan-wars-check.py) prüft mit `python tools/clan-wars-check.py C:/Temp/web-coc-main.zip` die 100 direkt verwendeten Grafiken und erzeugt 176 Dateien in einem temporären Verzeichnis neu. Wenn die lokale Bibliothek vorhanden ist, prüft er zusätzlich 5.085 Dateien gegen ZIP und Prüfsummen. Das prüft die Herkunft und Reproduzierbarkeit der Daten. Die Spielregeln werden separat getestet.

Die [Partiesimulation](../tools/clan-wars-simulate.mjs) läuft mit `node tools/clan-wars-simulate.mjs` für acht Modi mit je zwölf Bots über 10, 30 und 60 Minuten oder bis zum vorzeitigen Sieg. Sie prüft unter anderem Ressourcen, Lebenspunkte, Zauberstufen und Platzierungen. Mit `node tools/clan-wars-simulate.mjs --balance` lassen sich die Medianwerte und die Belagerungen wiederholen. In zwölf zusätzlichen Belagerungen mit den vier oben genannten Startwerten hielten die Verteidiger sechsmal durch (viermal bei 10 Minuten und zweimal bei 60 Minuten). Bei mehr als einem Angreifer steigt der Burgschutz mit der Zahl der Angreifer. In den drei Belagerungen mit Startwert 7351 erreichte kein Bot die volle Heldenreise. Für einen Sieg ist sie optional. Die kleine Stichprobe dient als Kontrolle für grobe Schieflagen. Sie sagt keine Siegquote für menschliche Spieler voraus.

## Helden und Zauber

[Der Import](../tools/clan-wars-magic.py) liest mit `python tools/clan-wars-magic.py C:/Temp/web-coc-main.zip` die Kataloge unter `reference/heroes`, `reference/equipment` und `reference/troops` sowie die Aura aus `reference/full-client/combat.json`. Die [Rohwerte](../app/public/kronenkrawall/magic-data.js) bleiben von der [Skalierung für die LAN-Partie](../app/public/kronenkrawall/magic.js) getrennt.

### Helden als Einheiten

Der [Host](../app/games/kronenkrawall/champions.mjs) führt ab dem Dorf pro Spieler genau eine Figur. In der eigenen Burg hält sie Wache. Beim Marsch kann der Spieler sie mit ★ allein oder mit Truppen entsenden. Bei gemischter Aufstellung hat sie einen eigenen Einsatzpunkt am Rand. Die Wegvorschau berücksichtigt ihre Reichweite und Flugfähigkeit. Auf einer Insel kämpft die Figur gegen fremde Verbände und kann das Ziel selbst erobern. An einer verbündeten Burg übernimmt sie die Wache. Ein eigener Rückruf holt nur den Helden zurück und lässt den übrigen Angriff weiterlaufen.

Die Wache sucht Ziele im Umkreis von zwölf Feldern um die Burgmitte, merkt sich den Gegner und kehrt danach zu einem freien Wachposten zurück. Der Barbar und der Paladin treffen nur Bodenziele. Der fliegende Nekromant überquert Mauern. Gewöhnliche Kampftruppen können die gegnerische Wache in Waffenreichweite angreifen. Plünderer, Sprenger und Belagerungsgeräte konzentrieren sich weiter auf Gebäude. Die Entscheidung zwischen Ausfall und Verteidigung gilt auch für Bots. Im Teamkrieg helfen erfahrene Bots bedrohten Verbündeten ohne eigene Wache.

| ZIP-Quelle | Übernahme |
|---|---|
| `reference/heroes/catalog.json`, `src/game/native-heroes.ts` | [Kampfwerte](../app/public/kronenkrawall/champions.js) aus fünf Profilen auf den Archivstufen 1, 5, 10, 15 und 20. Trefferpunkte und Schaden werden über die Quadratwurzel und Rollenfaktoren an die LAN-Truppen angepasst. Die originalen Abstände zwischen Angriffen bleiben auf allen fünf Stufen erhalten. |
| `src/game/defending-heroes.ts`, `src/game/native-hero-regeneration.ts` | Zielbindung, Reichweite, Luftziele, Frost und Erholung. Für LAN-Partien gilt eine eigene Erholungszeit. Nach einem Rückruf bleiben Verletzungen erhalten. Außerhalb eines Angriffs heilt die Figur daheim in höchstens 15 Sekunden. Bei 0 HP kehrt sie nach 26 bis 51 Sekunden vollständig geheilt zurück. Sie belegt keinen Lagerplatz. |
| `public/assets/heroes-native`, `src/game/hero-native-scene.ts` | [Animationen](../app/public/kronenkrawall/champion-art.js) aus 19 Originalbögen mit 3.240 Einzelbildern in acht Richtungen für Stand, Bewegung, Angriff und Niederlage. Königin, Barbar, Erzmagier, Waldläuferin und Nekromant verwenden Queen, King, Warden, Champion und Prince. Paladin, Ingenieur und Händlerin nutzen farblich abgesetzte Varianten von King, Warden und Champion. |
| `reference/heroes-journey/catalog.json`, `src/game/heroes-journey.ts` | Die 15 Sterne der langfristigen Aufgabe sind für eine Runde auf drei gekürzt. Einmalig 60 Erfahrung für drei verschiedene Erfolge. Es gibt keinen Übertrag auf die nächste Partie. |

Zur Heldenreise zählen Inseln und Angriffssterne bei Anwesenheit des Helden, je Ziel und Erfolg nur einmal. Dazu kommen jeweils ein Stern für einen persönlich besiegten Verband, ein selbst zerstörtes Gebäude und eine Aktivierung unter 75 Prozent Lebenspunkten. In „Die Horde“ zählen stattdessen verschiedene vollständig abgewehrte Wellen. Die [Tests](../tests/kronenkrawall-heroes.test.mjs) decken die acht Rollen, Zielprüfung, eigene Flanke, Verbündete, Sturz, Heilung, Rückruf und Belohnungen ab.

### Fähigkeiten und Zauber

Ab dem Dorf lässt sich die gewählte Rolle im Rat oder im Kampf aktivieren. Alle 60 Erfahrungspunkte steigt sie um eine Stufe bis Stufe fünf. Abschüsse geben je einen Punkt, Eroberungen zwölf, Raubzüge zwanzig und jeder Burgausbau nach dem Dorf dreißig. Die Abklingzeit sinkt von 45 auf 41 Sekunden. Anhaltende Rollenboni dauern 14 bis 22 Sekunden. Der Erzmagier füllt das Mana sofort auf und hebt die Zaubersperre auf. Bei jeder Aktivierung erhalten eigene Verbände am Ziel ein Viertel des Heilwerts aus einem von fünf Heldenprofilen, begrenzt durch die noch lebenden Einheiten.

Ab der Stadt erlaubt eine aktive Schmiede die Wahl zwischen Wutphiole und Ewigem Folianten. Die Phiole erhöht Schaden und Tempo zehn Sekunden lang. Der Foliant macht die Verbände je nach Stufe 2,25 bis 3,75 Sekunden unverwundbar. Beim Einsatz im Feld erhalten der Held und eigene Verbände in vier Feldern Entfernung die Aktivierungsheilung und den Ausrüstungsbonus. Befehle aus der Heimat erreichen alle eigenen Verbände, die bereits am Ziel sind. Während Hinmarsch, Rückkehr und Erholung bleibt die Aktivierung gesperrt. Während der Fähigkeit ist die Wahl gesperrt.

| Freischaltung | Taktischer Einsatz |
|---|---|
| Dorf | Heilung wirkt in 21 Impulsen auch auf später eintreffende Truppen. Schild reduziert sieben Sekunden lang den Schaden im Kreis. |
| Stadt | Feuerball trifft feindliche Verbände sofort. Frost unterbricht gegnerisches Geschützfeuer und stoppt Truppen für 2,5 bis 3,5 Sekunden. |
| Festung | Raserei erhöht Schaden und Tempo im Kreis für neun Sekunden. Nach dem Verlassen wirkt sie eine Sekunde nach. |
| Imperium | Beben trifft Gebäude in fünf Impulsen und schädigt Barrieren fünffach. Lagerhäuser bleiben verschont. Gebäude behalten mindestens einen Lebenspunkt. |

Jeder Zauber kostet 35 Mana und löst eine gemeinsame Sperre von sechs Sekunden aus. Für entfernte Ziele müssen eigene Truppen vor Ort sein. Verbesserungen auf Stufe zwei und drei erfordern mindestens Stadt beziehungsweise Festung und eine aktive Schmiede. Der Rat zeigt Kosten und Wirkungswerte vor dem Kauf. Der [Host](../app/games/kronenkrawall/magic.mjs) speichert die Stufe beim Wirken, damit nachträgliche Verbesserungen laufende Felder unverändert lassen. [Regeltests](../tests/kronenkrawall-magic.test.mjs) prüfen unter anderem Mehrfachklicks, verbündete Ziele und ausgeschaltete Spieloptionen.

## Spielerführung

[Die Einstiegshilfe](../app/public/kronenkrawall/tutorial.js) folgt dem Prinzip von `src/game/opening-missions.ts` und `reference/campaign/opening-raid-19.json`. Erst eine abgeschlossene Aktion im Spielstand zählt. Die zwölf Originalmissionen umfassen auch einen geskripteten Überfall, Namenseingabe und Rohstoffgeschenke. In der LAN-Partie beginnt jeder mit der Burg und leeren Vorräten. Das Tutorial pausiert die gemeinsame Uhr nicht und vergibt keine zusätzlichen Belohnungen.

- **Aufbau.** Der Hinweis unterscheidet Auswahl, Platzierung und Bauzeit. Der orange Pfeil markiert einen Vorschlag. Das Gebäude lässt sich auch auf einem anderen freien Feld platzieren. Auf Sägewerk, Goldmine, Hof und Kaserne folgt die Miliz.
- **Erste Expedition.** Der Stern auf der Weltkarte empfiehlt ein Ziel. Auf einer freien Insel genügen anfangs fünf Milizionäre für den Vorschlag. Sind mehr verfügbar, kann ein Teil zu Hause bleiben. Entsenden bleibt ein eigener Befehl. Nach dem Aufbruch erklären die Hinweise Ankunft, Kampf, Halten und Rückruf. In der Horde und als Verteidiger einer Belagerung steht die Burgwache im Vordergrund.
- **Erster Burgangriff.** Die vier Schritte betreffen Truppen, Zugang, Befehl und Kontrolle der Route. Vorschläge berücksichtigen die Heimreserve, Angriffe auf die eigene Burg, Mauern und aktive Geschütze. Die manuelle Bedienung bleibt jederzeit verfügbar. Bei einer Mauer und passenden Einheiten erklärt der Hinweis die Reihenfolge von Schildwachen und Sprengern aus den Übungen 91 und 93.
- **Freischaltungen.** Neue Gebäudetypen erscheinen im Ausbauplan. Sobald die benötigte Ausbildungsstätte oder Schmiede einsatzbereit ist, führt „Ausprobieren“ zur passenden Karte. „Verstanden“ blendet den Hinweis für die laufende Spielansicht aus. Nach erneutem Laden können Hinweise wieder erscheinen. Das Freischaltungsjournal bleibt zugänglich.

Der [Import](../tools/clan-wars-tutorial.py) liest die Grafik und Bewegungsdaten des Übungspfeils aus `reference/hud/battle-controls-19.json` und die Einsatzmengen aus `reference/practice/catalog.json`. Zum Aktualisieren im Projektverzeichnis `python tools/clan-wars-tutorial.py C:/Temp/web-coc-main.zip` ausführen. Die Einstellung für reduzierte Bewegung hält den Pfeil ruhig. Die [Tests zur Spielerführung](../tests/kronenkrawall-tutorial.test.mjs) ergänzen die [Browserprüfung](../tests/kronenkrawall-browser.cjs).

## Bot-Strategie

Die ZIP von web-coc enthält Kampagnendörfer, Armeevorlagen und skriptgesteuerte Übungen. Die [Bot-KI](../app/games/kronenkrawall/bots.mjs) überträgt diese Vorlagen auf laufende Mehrspielerpartien. Der Host prüft die Befehle der Bots über dieselben Regeln für Bauplätze, Kosten, Freischaltungen und Marschzeiten wie bei menschlichen Spielern.

- **Basenbau** folgt den relativen Gebäudeabständen der Übungen 91, 93, 95 und 94. Die Bots drehen die Pläne, passen sie an das 28×28-Feld an und halten Platz für fünfteilige Mauerreihen frei. Sie verteilen Geschütze so, dass sich ihre Schussfelder an den Zugängen überlappen.
- **Ausbildung** orientiert sich an den Truppenverhältnissen dieser Übungen und der Armeevorlage `EV_TH12_HotHogSummer`. Bereits ausgebildete, bestellte und entsandte Einheiten zählen mit. Bei starker Flak setzen Bots stärker auf Bodentruppen. Außer bei Belagerungen bestellen sie Sprenger erst nach Sichtung einer Mauer am gewählten Zugang.
- **Angriffe** richten sich nach dem Spielziel. Im Goldrausch zählen erreichbare Rohstoffe, beim König des Hügels die zentrale Insel. Schildwachen können vorangehen, gefolgt von Sprengern nach einer Sekunde oder anderen Truppen nach zwei Sekunden. Bei Belagerungen koordinieren die Angreifer ihre Abmärsche über die reguläre Startverzögerung.
- **Verteidigung** beginnt mit einer Heimreserve. Bei drohender Übermacht können Bots Truppen zurückrufen und rechtzeitig vor dem Einschlag eine Mauer oder Flak bauen. Unter Beschuss verschieben sie den Ausbau der Burg kurzzeitig, damit diese weiterfeuert.

Mit den vier Schwierigkeitsgraden sinkt das Intervall für Reaktionen von vier auf eine Spielsekunde. Die einfachste Stufe schickt eine Welle und verzichtet auf Zauber. Ab der zweiten Stufe sind gestaffelte Angriffe und defensive Zauber möglich. Die oberen beiden Stufen prüfen zusätzlich den Laufweg durch gegnerische Schussfelder und setzen offensive Zauber ein.

Der [Import](../tools/clan-wars-bots.py) liest die JSON-Daten direkt aus dem Archiv und erzeugt [bot-plans.mjs](../app/games/kronenkrawall/bot-plans.mjs). Zum Aktualisieren im Projektverzeichnis `python tools/clan-wars-bots.py C:/Temp/web-coc-main.zip` ausführen. Die ZIP wird zur Laufzeit nicht benötigt. Die [KI-Tests](../tests/kronenkrawall-bots.test.mjs) laufen mit `node --test tests/kronenkrawall-bots.test.mjs`.

## Grafikbestand und Laufzeit

[Der Import](../tools/clan-wars-art.py) erfasst alle 4.501 Bilddateien des bereitgestellten Archivs. 4.231 liegen im öffentlichen Spielverzeichnis, die übrigen in Entwürfen, Tests und Dokumentation. Dazu kommen 584 JSON-Dateien mit Grafikdaten, der Zuordnung der Truppenbilder und den beiden Geschützmodellen. Das lokale Verzeichnis `out/kronenkrawall/web-coc/` behält die Quellpfade und ein SHA-256-Verzeichnis. Das ZIP wird als Datenquelle gelesen. Es werden keine Programme aus dem Archiv gestartet.

Für einen erneuten Import mit Python und Pillow genügt `python tools/clan-wars-art.py C:/Temp/web-coc-main.zip`. Ohne Archivargument wird die lokale Bibliothek verwendet. Der Import kontrolliert die Prüfsummen, kopiert 100 verwendete Bilddateien unverändert nach `app/public/kronenkrawall/art/` und schreibt [catalog.js](../app/public/kronenkrawall/catalog.js). Die Auswahl folgt der Reihenfolge von [rules.js](../app/public/kronenkrawall/rules.js). [art.js](../app/public/kronenkrawall/art.js) zeichnet die Bilder mit ihren tatsächlichen Seitenverhältnissen. Die Laufzeit lädt sie bei Bedarf aus dem lokalen Spielpaket. Die vollständige Bibliothek, die Quellarchive und der fremde Programmcode bleiben außerhalb des Pakets.

| Bereich | Zuordnung |
|---|---|
| Burg | Die fünf Zeitalter verwenden die Rathausmotive 1, 5, 8, 12 und 15. Weltkarte, Heimat und Zeitraffer zeigen die erreichte Stufe. |
| Ausbau | Für 16 weitere Gebäude sind je drei Stufen aus dem Katalog ausgewählt. Die übrigen sieben Gebäudetypen behalten ihr eigenes Motiv mit Stufenmarkierung. |
| Verteidigung | Wachturm mit Bogenschützin, Kanone, Mörser, Luftabwehr, Monolith als Runenturm, Mauer und Bombe. Trümmer bleiben während der Reparatur sichtbar. |
| Armee | Alle zwölf Typen erhalten eigene Porträts und Bewegungssequenzen. Während des Ladens stehen die Bildstreifen aus `camp-troops` zur Verfügung. |
| Rat | Vier gelieferte Heldenporträts und vier Ergänzungen. Das gleiche Symbol kennzeichnet einen Zauber im Journal, im Rat und beim Auslösen. |
| Gelände | Die Lichtung stammt aus `environment/terrain-field-v4.webp`. Die Weltkarte verwendet weiterhin das Meer und die Inseln von Clan Wars. |

[Der Browsertest](../tests/kronenkrawall-browser.cjs) lädt auch die seltenen Motive aus der laufenden Version, kontrolliert die Grenzen aller Bildausschnitte und die sichtbaren Pixel und zeichnet Gebäude und Truppen in den unterschiedlichen Zuständen.

## Animationen aus dem Archiv

Nach dem Import erzeugt `node tools/clan-wars-motion.cjs` mit Node.js und `sharp` die [Bildfolgen](../app/public/kronenkrawall/motion/) und den [Index](../app/public/kronenkrawall/motion-data.js). Der Konverter prüft die verwendeten Dateien gegen das lokale Verzeichnis der Prüfsummen. Er setzt die Dreiecksnetze, Transformationen, Farbebenen und verschachtelten Zeitabläufe der Szenen zusammen. Die 79 WebP-Dateien enthalten 1.551 ausgewählte Einzelbilder. Die Flagge aus `decorations-native/white-flag` verwendet einen Holzmast mit Beschlägen und sieben Stoffbilder. Auf Burg, Insel und Weltkarte trägt nur das Tuch die Spielerfarbe. Der Zyklus dauert 875 Millisekunden. Der Spielbetrieb benötigt dafür weder das ZIP noch das Konvertierungswerkzeug.

| Daten im Archiv | Verwendung im Spiel |
|---|---|
| `public/assets/troops-native`, `src/game/character-poses.ts` | Je drei Blickrichtungen und horizontale Spiegelung für Warten, Laufen oder Fliegen und Angreifen. Keilerreiter und Lakaien verwenden die zu ihren Kampfwerten gehörenden Figuren. Ein Bauarbeiter hämmert am Gerüst. |
| `public/assets/village-native` | Burg, Mine, Kaserne, Magiergilde, Heerlager, Bauhütte, Werkstatt, Schmiede, Runenturm, Mauer, Falle, Lagerhaus und Flak mit den gewählten Ausbaustufen. Drei Gerüstvarianten begleiten den Bau. |
| `public/assets/field-spells-native` | Krater, Lichtstrahlen, Eiskristalle, Bodenrisse, Aura und Schneering kennzeichnen die sechs Wirkungsbereiche. |
| `reference/cannon/runtime.json`, `reference/mortar/runtime.json` | Je drei Stufen und acht Schussrichtungen. Die Stellung bleibt zwischen Schüssen kurz erhalten. |
| `public/assets/effects-native`, `public/assets/projectiles-native` | Pfeile, Kugeln, Feuer, Zauber, Rauch, Funken, Splitter und Frost. Treffer, Heilung und Abschluss eines Bauauftrags nutzen unterschiedliche Effekte. |

Der Host übermittelt beim Ausholen den Zielpunkt sowie Beginn und Ende der Vorbereitung. Die [Darstellung](../app/public/kronenkrawall/motion.js) richtet den Aktionsframe am Abschuss aus. [Die Szene](../app/public/kronenkrawall/scene.js) interpoliert die Bewegung zwischen zwei Netzwerkständen und erkennt bereits empfangene Effekte an ihrer ID. Für direkte Treffer ist die kurze Flugbahn rein visuell. Beim Mörser bestimmt der Host auch Flugzeit und Einschlag. Mit reduzierter Bewegung bleiben Trefferhinweise und Zielmarkierungen erhalten.

### Maßstab der Figuren

Die [Darstellung](../app/public/kronenkrawall/art.js) nutzt für Gebäude, Truppen und Helden denselben Maßstab aus `src/game/world-scale.json`. Bei 32 Pixeln halber Kachelbreite entspricht eine Modelleinheit 1,2 Bildschirmpixeln. Beim Zoomen ändern sich alle Maße proportional. Die Auflösung einer Bildfolge bestimmt nur ihre Schärfe.

- Die zwölf Truppentypen und der Bauarbeiter behalten beim Import die Ausdehnung und den Ursprung ihrer Szenen. Der Rammbock hat in den drei Animationszuständen den Faktor 0,9. Für die übrigen Modelle gilt der Faktor 1. Die Bogenschützin auf dem Turm hat dieselbe Größe wie im Feld.
- Die Ersatzbilder während des Ladens übernehmen Größe und Fußpunkt aus `reference/troops/camp-metrics-19.json`. Die Körpermaße bestimmen auch den Abstand im Lager, die Höhe der Treffer und die Position der Truppenzähler.
- Acht Heldenrollen teilen sich fünf Figuren. Der Heldenatlas gibt den Bezugspunkt für jedes Bild vor. Beim fliegenden Helden kommen 46 Pixel Flughöhe bei 32 Pixeln halber Kachelbreite hinzu. Bei normalen Flugtruppen ist die Flughöhe bereits im Modell enthalten.

Die [Animationsprüfung](../tests/kronenkrawall-motion.cjs) läuft über den Browsertest. Sie dekodiert die Bildfolgen, prüft Größen und Bezugspunkte bei drei Zoomstufen, Richtungen, Phasen und Effektdauer und zeichnet ein isoliertes Testgefecht. Mit `LC_SHOTS=1` liegt die Aufnahme unter `out/kronenkrawall/animations.jpg`.

## Baumenü, Ausbildung und Angriff

Die Bedienelemente orientieren sich an `shop-cards.ts`, `build-catalog.ts`, `floating-placement.ts`, `training-card.ts`, `army-roster.ts`, `deployment-card.ts` und `deployment-pager.ts` aus `src/ui/` im bereitgestellten Archiv. `python tools/clan-wars-ui.py C:/Temp/web-coc-main.zip` übernimmt die ausgewählten Karten, Schaltflächen, Symbole und die Überschriftenschrift aus dem Archiv nach `app/public/kronenkrawall/ui/`. Im Spiel werden alle Dateien lokal geladen.

- **Bauen.** Die ersten fünf Schritte behalten ihre direkte Bedienung. Danach zeigt der Baukatalog freigeschaltete Gebäude mit Kosten, Bauzeit und Bestand im Verhältnis zum Limit. Der Stern markiert den nächsten Ausbau. Über das Infozeichen lässt sich der Zweck nachlesen. Ein Klick, ein Tipp oder das Ziehen mit der Maus öffnet die Vorschau. Auf der Karte lässt sich der Standort ändern. Das grüne Häkchen bestätigt, das rote Kreuz verwirft den Entwurf.
- **Armee.** Die Karten zeigen Einheiten im Dorf, Werte, Einsatzgebiet sowie Preis und Dauer für die gewählte Menge. „Max.“ berücksichtigt freie Plätze, Gold und Brot. Die Menge wird beim Abschicken festgelegt und vom Host geprüft. Ein zweiter Tipp auf denselben laufenden oder wartenden Auftrag storniert ihn und erstattet die Kosten bis zum Lagerlimit. Nur die folgenden Aufträge desselben Gebäudetyps rücken vor.
- **Angreifen.** Das Truppenbild wählt den jeweiligen Typ ganz hinzu oder ab. Plus und Minus ändern die Anzahl einzeln. Die Leiste lässt sich wischen oder mit den Pfeilen durchblättern. Erst „Entsenden“ übermittelt den Marsch an den Host.

## Weltkarte und Burgangriffe

Der [Import](../tools/clan-wars-raids.py) übernimmt aus der freigegebenen ZIP die Markierungen aus `goblin-map-19.json`, Gold aus `battle-loot-19.json`, Sterne und Fortschrittsbalken aus `battle-score-19.json` sowie die Zeitabstände aus Übung 91 in `reference/practice/catalog.json`. Zum Aktualisieren im Projektverzeichnis `python tools/clan-wars-raids.py C:/Temp/web-coc-main.zip` ausführen. Die ZIP wird im Spiel nicht benötigt.

1. **Ziel suchen.** „Alle“ zeigt die gesamte Karte. „Offen“ beschränkt die Auswahl auf angreifbare Gegner, „Inseln“ auf die vier Versorgungsinseln und die Königsfestung. „Nächstes Ziel“ überspringt Verbündete, geschützte und ausgeschiedene Spieler. Die Vorschau schätzt die Goldbeute der Burg aus dem aktuellen Vorrat. Andere Gebäude können zusätzliche Beute liefern.
2. **Verteidigung prüfen.** Ein Tipp auf einen Turm oder die Schaltfläche „Türme“ zeigt Reichweite und Trefferpunkte. Rot markierte Türme erreichen den geplanten Anmarsch der ausgewählten Kampfeinheit. Bei Mörsern berücksichtigt die Berechnung die Mindestreichweite. Intakte Fallen sind für Angreifer verborgen.
3. **Truppen aufstellen.** Bei Burgen lassen sich pro Seite 28 Punkte wählen. Auf dem kompakten Feld liegen alle außerhalb der Bebauung. „Alle“ setzt den gemeinsamen Startpunkt. Bei mehreren Typen lässt sich im Einsatzmenü ein einzelner Typ markieren und danach sein Punkt durch Antippen am Rand oder mit den Pfeilen verschieben. Die goldene Linie zeigt die geplante Route. Gegner können während des Marsches weiterbauen. Auf Inseln bleibt die Landung am Strand.
4. **In Wellen angreifen.** „Durchbruch“ ist bei gemeinsamer Auswahl von Schildwachen und Sprengern verfügbar. Eine Wache startet zuerst, bis zu zwei Sprenger nach 0,5 Sekunden und die restlichen Soldaten nach 5,5 Sekunden. Die gewählten Einsatzpunkte gelten auch für die späteren Gruppen. Alle Wellen müssen innerhalb der regulären 15 Sekunden losziehen. Ein Rückruf erfasst auch wartende Gruppen.
5. **Angriff auswerten.** Der Host erfasst Verluste, eigenes Beutegold und zerstörte Gebäude pro menschlichem Angreifer und Ziel. Verstärkungen gehören zum laufenden Angriff. Die beim Abmarsch stehenden Gebäude zählen jeweils einmal, auch wenn sie repariert werden. Mauern, Tore und Fallen bleiben unberücksichtigt. Je ein Stern steht für mindestens 50 Prozent Zerstörung, den Fall der Burg und 100 Prozent. Sobald die Burg fällt, kehren die Überlebenden zurück. Der Bericht bleibt bis zum nächsten Angriff auf diese Burg sichtbar. Sterne verändern weder Moduspunkte noch Platzierung.

Die [Angriffstests](../tests/kronenkrawall-raids.test.mjs) prüfen die gemeinsamen [Regeln für Vorschau und Host](../app/public/kronenkrawall/raids.js). Der [LAN-Test](../tests/kronenkrawall-lan.test.mjs) vergleicht die Positionen und den Rückruf eines Angriffs über zwei Flanken bei zwölf Spielern und einem Zuschauer.

## Ton und Atmosphäre

Der [Audioimport](../tools/clan-wars-audio.py) liest mit `python tools/clan-wars-audio.py C:/Temp/web-coc-main.zip` die bereitgestellten Aufnahmen und Tabellen direkt aus dem Archiv. Die [Zuordnung](../app/public/kronenkrawall/audio-data.js) enthält 109 lokale OGG-Dateien für Geräusche und kurze Signale sowie drei Dorfaufnahmen und eine Kampfaufnahme. Zusammen belegen sie rund 3,9 MB. Der Import nutzt ausschließlich lokale Daten und vergleicht die gelieferten SHA-256-Werte, soweit sie im Katalog stehen.

* Die Angaben aus `reference/village-sounds` und `reference/troop-sounds` bestimmen Varianten, Lautstärke und Tonhöhen. Für Keilerreiter und Lakaien werden weiterhin die Tonaufnahmen von Ruinenritter und Phönix genutzt. Der Schild verwendet den Schutzzauber Ice Block.
* Kanone und Mörser verwenden die Effektlisten aus `reference/cannon` und `reference/mortar`. Die [Ereigniszuordnung](../app/public/kronenkrawall/sound-events.js) folgt dem Blick auf die gewählte Burg oder Insel. Der Host gibt den Mörsereinschlag vor. Direkte Geschosse verwenden dieselbe Flugdauer wie die Animation. Beim Bau einer Mauerreihe genügt ein gemeinsames Signal.
* [Die Wiedergabe](../app/public/kronenkrawall/audio.js) mischt bis zu 14 Geräusche, verteilt sie im Stereobild und blendet lange Explosionen aus. Ein Angriff auf die eigene Basis löst auch bei entfernter Kamera eine Warnung aus. Auf der Weltkarte spielt die Dorfaufnahme leiser. Das Notensymbol schaltet die Musik separat, der Lautsprecher den gesamten Spielton. Die Einstellungen der Party-Lobby gelten weiterhin.
* [Ereignistests](../tests/kronenkrawall-audio.test.mjs) prüfen unter anderem wiederholte Netzwerkpakete, Kamerafokus, Bauabbruch und Mörser. Der [Browsertest](../tests/kronenkrawall-audio.cjs) prüft die lokalen Aufnahmen, misst das Ausgangssignal und testet beide Schalter.

## Ergänzungen mit Imagegen

[Die erste Grafik](../app/public/kronenkrawall/village.png) enthält Sägewerk, Hof, Schießplatz und Stall, darunter Tempel, Markt, Tor und Lagerhaus, zuletzt Ritter, Greif, Holz und Brot. Die Referenzen sind die vier Katalogbilder für Rathaus, Schmiede, Kaserne und Goldmine auf Stufe 1.

> Create one precise production SPRITE SHEET for an isometric strategy game, landscape 4:3 ratio with a rigid grid of FOUR columns by THREE rows of equal square cells, 12 isolated objects, TRANSPARENT background. Match these supplied miniature game assets exactly in perspective, texture, proportions and warm daylight with occlusion shadows, style of Clash of Clans classic low level village art. Render like pre-rendered 3D models. Chunky forms, vivid colors, warm golden timber, crisp edges, clear silhouettes readable at 60 pixels. Each object fully contained, centered in its own equally sized cell, with 10% clear padding all sides. Isometric diamond footprint. 
> Row 1 left to right: (1) small sawmill, brass toothed circular saw and logs on wooden workbench, timber shed with a turquoise roof. (2) wheat farm, bright golden sheaves and little red tile barn. (3) archery range, large wooden red-white bullseye target with arrows and small thatched shelter. (4) stable, brown horse head peeking out of stall, blue sloped tile roof.
> Row 2 left to right: (1) sacred healing temple, white columns and large glowing sky-blue crystal. (2) market stall with red and white striped awning, crates of fruit. (3) reinforced gatehouse, closed heavy oak doors with iron bands between two stone posts. (4) supply warehouse, blue roof with open front full of barrels, sacks of grain and crates.
> Row 3 left to right: (1) individual stout medieval knight riding a brown horse, blue plume, lance, facing lower right. (2) individual flying golden griffin with white eagle head and spread wings, facing lower right. (3) resource icon of three short cut logs tied together. (4) resource icon of a loaf of golden brown bread with slashes in crust.
> No terrain, no typography, no visible grid lines, no borders, no scenery or surrounding decorations, no extra objects. Clear gutters between all 12 sprites.

[Die zweite Grafik](../app/public/kronenkrawall/council.png) ergänzt Paladin, Händlerin, Ingenieur und Nekromant. Als Referenzen dienten die Porträts der Bogenschützenkönigin, des Barbarenkönigs und des Magiers.

> A square game asset sheet on true transparent background, a strict grid of TWO columns by TWO rows with no visible grid lines. Four separate original fantasy hero portraits, one centered in each equal square quadrant, large faces looking toward the viewer in expressive three-quarter views from the chest up. Match the uploaded Clash of Clans game portrait renders in lighting, chunky stylized proportions, bold brows, simple vivid colors and clean smooth 3D surfaces. Strong clear shapes readable as tiny menu icons. Keep hair, headgear and shoulders inside each quadrant with clear transparent gutters, top margin and bottom margin. Top left: a male paladin with a short brown beard, determined face, blue and gold heavy plate armor with white winged silver helmet, rim of a blue shield. Top right: a cheerful clever female merchant with warm brown skin, emerald turban with gold brooch, golden hoop earrings and gold coin. Bottom left: a grinning male engineer with red mustache, leather cap, bright brass goggles on forehead, work apron. Bottom right: a sinister male necromancer with a black pointed goatee, indigo hood, glowing green eyes, green wisps around his collar. No text, no numbers, no buttons, no borders, no scenery, no background.
