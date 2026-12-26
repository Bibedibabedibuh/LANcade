# Throne Wars und Castle Fight DE Beta 10.12

## Ziel und Befund

Die zentrale Entscheidung in Throne Wars ist bisher, wie viele Truppen man wann wohin schickt. In Castle Fight legt man durch Bauplatz, Produktionsintervall und Zusammenspiel der Gebäude fest, welche Truppen wann an der Front eintreffen. Der automatische Nah- und Fernkampf ist eine brauchbare Grundlage. Der größte Umbau betrifft die Zeit **vor** dem Gefecht.

Ich empfehle einen zweiten, vom Host wählbaren Modus **Burgenkampf**. Der bisherige Modus behält seine eigenen Burgen, Helden und Versorgungswege. Die erste Referenz für den neuen Modus ist das kompetitive Spiel der gelieferten Karte mit zwei gleich großen Teams. Die Kampagne ist ein separates Projekt innerhalb des Spiels.

### Geprüfte Referenz

- Die Datei `5329_Castle_Fight_DE_beta10.12_w3p.w3x` ist 15.876.158 Bytes groß. Ihr SHA-256-Wert stimmt mit dem [offiziellen Download](https://castlefight.cfd/download) überein. Er lautet `3D6CCBEB647DD257E155AE19D649093E45352D9DE83D5186E69DECC5F28542BA`.
- Kartenname und Autor laut Datei sind **Castle Fight DE Beta 10.12** und **Frotty**. DE bezeichnet die Definitive Edition. Als Spielerzahlen sind 2, 4 und 6 empfohlen. West und Ost haben jeweils drei Plätze.
- Geprüft wurden lesbare Kartenmetadaten, Geländedaten, das statische Wegeraster, Kartentexte und Kampfparameter. Dazu kommen die verlinkten Spielanleitungen und der lokale LANcade-Arbeitsstand. Es fand kein Testspiel in Warcraft III statt. Ein Tooltip belegt eine Beschreibung, aber weder die Freischaltung in jedem Modus noch den effektiven Wert unter allen Effekten.
- Der Beschreibungstext der Datei nennt `-ud1-ur-na-ntb-it7-mt-glw32`. Die [offizielle FAQ](https://castlefight.cfd/faq) nennt für die Rangliste `-ud1-na-it7-mt-glw33-noai`. Diese Angaben getrennt führen. Für Vergleichspartien die beim Start tatsächlich angezeigten Einstellungen protokollieren. Die Rangliste ist nur eine von mehreren möglichen Spielvarianten.

## Karte und Bauplätze

![Statische Bau- und Wegemaske aus der angehängten Karte](castle-fight-raster.svg)

Die Grafik zeigt den spielbaren Ausschnitt von 100 × 56 Geländefeldern mit 400 × 224 feineren Wegzellen. Die sechs weißen Punkte liegen an den Spielerstarts aus den Metadaten, bei X = ±4352 und Y = 128, 0 und −128. Sie markieren keine vermessenen Burgtore. Grün bedeutet nur, dass das Gelände selbst keinen Bau verbietet. Ob ein Arbeiter dort tatsächlich bauen darf, hängt zusätzlich von Gebiet, Gebäudefläche, Belegung und Spielregeln ab.

Die wichtigste Folge für LANcade ist der Weg von der **einzelnen Produktionsstätte** zur Mittelstraße. Hinter der Burg stehen Gebäude geschützter. Ein Platz weiter vorn kann die Ankunft der nächsten Einheit beschleunigen, wird aber früher angreifbar. Zu enge Bebauung blockiert Laufwege. Obere und untere Baufläche sollten daher keine separat auswählbaren Angriffsspuren mit festen Laufzeiten werden. Siehe [Bau- und Bewegungsregeln](https://castlefight.cfd/guides/how-to-play).

## Was sich am Spiel ändert

| Bereich | Throne Wars im Arbeitsstand | Ziel für Burgenkampf |
|---|---|---|
| Spieler | 2–12 Plätze mit KI, eine eigene Burg je Platz | 1v1, 2v2 oder 3v3. Pro Team eine gemeinsame Burg, pro Spieler eigener Baumeister, Besitz und Ressourcen |
| Start | Pro Burg acht Speerträger und vier Milizen | Fraktion und Baumeister, erste Investition in eine Produktionsstätte. Startkapital pro Modus prüfen |
| Welt | Generierte Landschaft mit mehreren Zielen, Rohstoffplätzen und Wegen | Feste West-Ost-Arena mit Bauzonen und gemeinsamem Mittelweg. Gleiche Testbedingungen auf beiden Seiten |
| Bedienung | Truppen kaufen, Mengen wählen, Marschziel setzen, Helden separat bewegen | Baumeister bewegen und teleportieren, bauen, Gebäude aufwerten, Austrittspunkt wählen, Produktion abstimmen, Shop und Rettungsschlag nutzen |
| Produktion | Einzelkäufe in Ausbildungswarteschlangen, Garnison und Kapazitätsgrenze | Jedes Produktionsgebäude hat einen eigenen wiederkehrenden Timer. Einheiten laufen selbständig los. Zerstörung unterbricht den Nachschub |
| Ökonomie | Gold, Holz, Stein und Nahrung aus Betrieben, Quellen und Karren | Gold aus Investitionen und Abschüssen, Holz aus regulärem Bau, begrenzte legendäre Plätze über „Cheese“. Im neuen Modus entfallen Transportlogistik und Überfälle |
| Fortschritt | Fünf Burgstufen, Forschung in drei Zweigen, Helden mit Erfahrung | Fraktionsspezifische Bau- und Aufwertungspfade, Türme, Zaubergebäude, legendäre Optionen, Gegenstände und Auren |
| Kampf | Acht reguläre Typen, individuelle Konter, Belagerung, Heldeneffekte und Formationen | Schadens- und Rüstungsklassen, Boden- und Luftziele, Gebäude als eigene Ziele, Effekte und Fähigkeiten pro Einheit |
| Wertung | Letzte Burg oder Zeitlimit mit verbleibenden Burg-LP und verursachtem Schaden, Einzelplatzierungen | Burg fällt für das ganze Team. Je nach Zeitmodus zählen übrige Rettungsschläge, dann Einkommen, oder es gibt ein Unentschieden. Mehrere Rundensiege möglich |

Die [Grundregeln](https://castlefight.cfd/guides/how-to-play) beschreiben den Baumeister, die Gebäude und Gegenstände. Der [Moduseditor](https://castlefight.cfd/compendium/modes) trennt Fraktionswahl, Rundenzahl, Zeitregeln und optionale Einschränkungen.

## Vier Regeln, an denen die Umsetzung messbar wird

1. **Nachschub und Synchronisation.** Die Texte 89–91 der Datei beschreiben eine Kaserne mit einem Fußsoldaten alle 20 Sekunden. Text 1016 nennt 24 Sekunden für einen Bogenschützen. Im Modellversuch mit gleichzeitig gestarteten Timern kommen ohne Kopplung in 120 Sekunden sechs bzw. fünf Einheiten. Bei Kopplung des schnelleren an den langsameren Takt kann ein Teil der Produktion verloren gehen. Im Test die erste Auslösung, das Zurücksetzen des Fortschritts und die Auflösung der Kopplung bei Zerstörung separat prüfen. [Synchronisation](https://castlefight.cfd/guides/syncing)
2. **Wirtschaft und Aufholchance.** Laut [Einkommensleitfaden](https://castlefight.cfd/guides/income) bringt eine reguläre Investition von 100 Gold vor Steuern 2 Gold pro Auszahlung und 100 Holz. Für Belagerungsproduktion sind es 1,8 Gold und 75 Holz. Ein Turm bringt bei 100 Gold nur 0,8 Gold Einkommen und kostet zusätzlich Holz. Die Steuer steigt stufenweise nur für den jeweils höheren Einkommensanteil. Abschussprämien bleiben außerhalb dieser Rechnung. So wächst der Vorsprung langsamer. Eine weitere verdeckte Aufholhilfe würde die Vergleichbarkeit erschweren.
3. **Konter und Zielwahl.** Die Karteneinstellungen enthalten getrennte Faktoren für normalen, magischen, durchdringenden, Belagerungs-, Helden- und Zauberschaden. Die Belagerungsreihe enthält unter anderem 0,70 und 1,60. Das erfordert eine Tabelle plus Rüstungsberechnung je Ziel. Text 2851 beschreibt einen Gyrokopter mit unterschiedlichen Angriffen gegen Luftziele und Gebäude. Ein einzelner universeller Schadenswert reicht dafür nicht.
4. **Rettungsschlag.** Texte 1641–1643 beschreiben einen einmaligen Flächenangriff pro Baumeister und Runde. Reichweite, Zielgebiet und Verbrauch serverseitig prüfen. Verbündete müssen verfügbare Schläge sehen und können sich beim Einsatz überschneiden. Der [Zeitmodus mit Siegerermittlung](https://castlefight.cfd/compendium/modes) macht einen ungenutzten Schlag selbst bei beschädigter Burg wertvoll. Bei Gleichstand der Schläge zählt das Einkommen. Den vollständigen Gleichstand im Referenzspiel testen.

## Technischer Umbau

| Bestehender Einstieg | Wiederverwenden und erweitern |
|---|---|
| [Spielraum und Ergebnisübergabe](../../app/games/thronewars/index.mjs) | Verbindung, Zuschauer, Wiederbeitritt und Ergebnisschnittstelle behalten. Spieler-ID, Team-ID und Objekt-ID trennen. Teamplätze, Wahlphase, Rundenzähler und gemeinsame Platzierungen ergänzen |
| [Simulation](../../app/games/thronewars/battle.mjs) und [Wegfindung](../../app/games/thronewars/map.mjs) | Eigenes Regelmodul hinter derselben Spielraum-Schnittstelle. Gebäude mit Besitzer, Position, Grundfläche, Leben, Bauzustand, Austritt und Timer führen. Bei Bau und Zerstörung Wege aktualisieren. KI muss bauen, kontern und Rettungsschläge koordinieren |
| [Wirtschaft](../../app/games/thronewars/economy.mjs) und [Militär](../../app/games/thronewars/military.mjs) | Getrenntes Konto je Spieler, konfigurierbare Auszahlungen, Kopfgeldzuordnung, Steuerstufen und Legendärlimit. Baukosten und Kampfdaten je Fraktion in einem versionierten Katalog pflegen |
| [Helden](../../app/games/thronewars/heroes.mjs) und [Sicht](../../app/games/thronewars/vision.mjs) | Rechtsklick und Zielauswahl für Baumeister nutzen. Bewegung auf erlaubtes Gebiet beschränken. Sicht und Ressourceninformationen sauber nach Team, Besitzer und Zuschauer filtern |
| [Bedienung](../../app/public/thronewars/client.js) und [Darstellung](../../app/public/thronewars/view.js) | Kamera, Scrollen, Minikarte und Acht-Richtungs-Animationen behalten. Bauvorschau mit Grundfläche, Fortschrittsbalken, Verbindungen synchronisierter Gebäude, Inventar und gemeinsame Burganzeige ergänzen |
| [Einheitentypen](../../app/public/thronewars/military.js) und [Welt](../../app/public/thronewars/world.js) | Bestehende Grafiken für passende Rollen weiterverwenden. Neue Silhouetten für Bauarbeiter, Fraktionsgebäude, Flieger, Zauber und große Einheiten im vorhandenen Stil erstellen. Die W3X-Datei ist keine eigenständig spielbare LANcade-Ressource |

## Reihenfolge und Abnahme

1. **Referenz festhalten.** Im gewählten PvP-Modus eine ungestörte Eröffnung je Seite erfassen. Startguthaben, Platzierungsgrenzen, Bauzeit, erste Produktion, Laufzeit bis zur Mitte, erste Auszahlung und erste Zielwahl aufschreiben. Spätere Änderungen gegen dieselbe Partie prüfen.
2. **Spielbarer 1v1-Kern.** Zwei Burgen, ein Baumeister je Seite, zunächst identisches kleines Baumenü mit Nahkampf, Fernkampf, Belagerung und Turm. Die Partie muss von der ersten Baustelle bis zum Burgenfall ohne einen Marschbefehl funktionieren. Testfälle sind blockierter Ausgang, alternativer Austritt, zerstörte Kaserne und Seitenwechsel.
3. **Taktische Tiefe.** Zwei unterschiedliche Fraktionen, etwa Menschen und Untote, mit Aufwertungen, Synchronisation, Schadensmatrix, Holz, Steuern, Rettungsschlag und Shop. Im Spiegeltest dürfen West und Ost keinen systematischen Zeitvorteil haben. Einen frühen Angriff, eine erfolgreiche Verteidigung und einen Sieg nach Zeit testen.
4. **Teamspiel.** 2v2 und 3v3 mit gemeinsamen Bauflächen, getrennten Konten, synchronisierten Verbündeten, Bots, Zuschauern und Wiederbeitritt. Gleichzeitige Bauaufträge für dieselbe Fläche dürfen nur einmal Geld kosten und nur eine Baustelle erzeugen. Das Rundenergebnis muss alle Spieler eines Teams gleich einordnen.
5. **Inhaltsgleichheit.** Alle verfügbaren Fraktionen samt Gebäuden, Aufwertungen, Sonderfähigkeiten, Gegenständen, legendären Einheiten und Wechselwirkungen inventarisieren. Anschließend Zufall, freie Wahl, Draft, Spiegelung und Sondermodi ergänzen. Namen in Kartentexten allein sind keine verlässliche Liste spielbarer Fraktionen. Eine vollständige Nachbildung der Datei umfasst außerdem die dort angekündigte Solo- und Koop-Kampagne mit Kapitel III.
6. **LANcade-Erweiterung.** Erst nach dem 3v3-Vergleich für 4v4 bis 6v6 Baufläche, Produktionsdichte, Zahl der Rettungsschläge, Netzwerkverkehr und Rechenzeit prüfen. Bei ungerader Spielerzahl kann ein Bot ausgleichen. Das wäre eine zusätzliche Hausregel.

Für den bisherigen Modus bleiben die bestehenden Tests unter `tests/thronewars*` relevant. Für Burgenkampf sind eigene deterministische Simulationstests, LAN-Tests mit mehreren Clients und Bildprüfungen dichter Basen nötig. Ein erfolgreicher 1v1-Prototyp belegt den Spielablauf. Für eine Aussage über vollständige Übereinstimmung fehlen dann noch die Modus-, Inhalts- und Vergleichstests.
