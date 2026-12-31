# LANcade · Trigger Tails

## Kopierfertiger Entwicklungsauftrag

Entwickle für mein Projekt LANcade ein eigenständiges, schnelles Top-down-Deathmatch mit dem Arbeitstitel **Trigger Tails**. Verwende dieselben zwölf Holztiere wie in **Toybox TNT**. Der Witz liegt im Kontrast zwischen einer handbemalten Spielzeugwelt und völlig überzogener, blutiger Cartoon-Action. Arbeite auf Deutsch.

### Spielgefühl

Nimm das unmittelbare Laufen und Schießen aus der Vogelperspektive, das Ausweichen per Rutschmanöver und den schnellen Waffenwechsel klassischer Run-and-Gun-Spiele wie C-Dogs SDL als mechanische Inspiration. Entwickle ein eigenes Spiel mit eigenen Arenen, Waffentypen, Effekten, Sounds und Regeln. Übernimm aus dem Referenzspiel weder Programmcode noch Karten, Grafiken, Figuren oder Tonaufnahmen.

Es gibt genau einen Spielmodus. Jeder gegen jeden mit sofortigem Wiedereinstieg, 2–12 gleichzeitig aktiven Plätzen und beliebigen Kombinationen aus Menschen und Bots. Keine Kampagne, Missionen, Teams, Wellen, Koop-Aufgaben oder Extramodi.

Alle sehen die vollständige Arena in orthografischer Draufsicht. Bewegungen sind frei und flüssig, auch diagonal. Die Größe richtet sich nach der Besetzung. Nach höchstens drei Sekunden soll man im Regelfall die nächste Begegnung erreichen können.

- Laufen mit WASD, linkem Stick oder linkem Touchstick. Mit Maus, rechtem Stick oder rechtem Touchstick zielen und unabhängig von der Laufrichtung feuern. Biete zusätzlich reines Tastaturspiel mit acht Zielrichtungen und feststellbarer Schussrichtung an.
- Kurzer Tastendruck wechselt die Waffe. Mit gehaltenem Richtungseingang löst die zweite Aktion ein kurzes Rutschen aus. Beide Funktionen müssen auch einzeln belegbar sein. Ein Rutsch dauert zunächst 0,22 Sekunden, hat 1,1 Sekunden Erholung, überwindet keine Wände und verleiht keine Unverwundbarkeit.
- Jeder beginnt mit derselben zuverlässigen Erbsenpistole und 100 Lebenspunkten. Zwei weitere Handwaffen gleichzeitig sind das Maximum. Begrenzte Munition für Spezialwaffen und sichtbare Nachladezeiten schaffen Angriffsfenster. Wechsle bei leerer Waffe automatisch zur Pistole.
- Starte mit fünf überzeichneten Spielzeugwaffen. Die Korkflinte gewinnt auf kurze Distanz. Die Reißzwecken-Ratsche setzt Dauerfeuer ein und streut zunehmend. Die Flummi-Kanone lässt Gummigeschosse einmal an festen Wänden abprallen. Der Knallbonbonwerfer verschießt rollende Sprengkapseln mit sichtbarer Zündzeit. Der Kreisel kreist kurz im Nahbereich und lässt sich durch Abstand kontern. Entwickle für jede Waffe eindeutige Projektilformen, einen eigenen Klang, eine Konterstrategie und messbare Testwerte.
- Kisten splittern, Holzpfeiler bleiben stehen, Klapptüren verraten durch Bewegung die Position eines Gegners. Jede Arena hat mindestens zwei Wege aus jedem Startbereich. Die wertvollsten Abholstellen liegen im Kreuzfeuer. Verhindere sichere Dauercampingplätze und direkte Schusslinien zwischen Startpunkten.

### Figuren und Material

Nutze die lokalen Originale aus `app/public/toyboxtnt/animals.webp` und `tiles.webp` sowie `app/public/toyboxtntArt.webp` als gestalterische Grundlage. Erhalte die bestehende Zuordnung der Profile. Hoppel der orange Hase, Hedwig die blaue Eule, Rosi das Schwein, Piks der Igel, Minze die mintgrüne Katze, Schildi die Schildkröte, Fips der Fuchs, Flocke der Eisbär, Kroko das Krokodil, Bibo der Biber, Flatter die Fledermaus und Piep das Küken bleiben sofort erkennbar. Alle besitzen dieselbe Trefferfläche und dieselben Fähigkeiten.

Baue eine Werkbank aus geöltem Nussbaum, salbeigrüne Spielflächen, abgenutzte Kanten, Messingschrauben und winzige mechanische Klappanzeigen. Die Figuren bekommen drehbare Spielzeugwaffen, echten Rückstoß, wackelnde Holzfüße und ausdrucksstarke Reaktionen. Markiere die eigene Figur mit weißer Doppelkontur und Richtungssymbol. Halte Namen, Waffensilhouetten, Munitionsstand und Lebensanzeige bei zwölf Figuren lesbar.

### Cartoon-Splatter bis zum absurden Anschlag

Die Tiere lächeln wie frisch ausgepackte Sammelfiguren. Dann platzt eines mit dem Geräusch einer überfüllten Ketchupflasche und hinterlässt mehr Blut, als in die gesamte Werkbank passen dürfte. Übertreibe Größenverhältnisse, Timing und Materialreaktionen bewusst. Alles bleibt handbemalte, unmögliche Spielzeugphysik.

1. Im Treffermoment erstarren die Knopfaugen für einen Wimpernschlag. Der Körper federt zusammen, eine Messingschraube springt aus der Stirn und die Holznaht gibt nach.
2. Beim Ausscheiden schießt ein absurd großer Fächer aus glänzendem Cartoon-Blut in Schussrichtung. Holzsplitter, lackierte Knochen, Augen mit verdutzten Pupillen, ein hüpfendes Herz und federnde rosa Darmschlingen fliegen in eigenen Bögen. Jedes Teil hat Gewicht, Drehung, Aufprall und Reibung.
3. Dicke Spritzer bleiben an der tatsächlich getroffenen Wand oder Kiste haften und laufen langsam herunter. Auf dem Boden breiten sich unregelmäßige Blutlachen aus. Wer hindurchläuft, hinterlässt für einige Schritte winzige rote Pfotenabdrücke. Ein einzelnes Auge rollt gelegentlich weiter, blinzelt und fällt um.
4. Jede Waffe liefert eine eigene Pointe. Ein Korken bleibt im Brett stecken. Der Kreisel wickelt eine überlange Darmschlinge wie eine Spaghetti auf. Der Flummi lässt zwei Augen im Takt an einem Pfeiler abprallen. Nach der Kapselexplosion öffnet sich ein Mini-Geschenk mit dem Schild „Gute Besserung!“.
5. Die nächste identische Figur kommt frisch poliert aus einer Spielzeugschachtel und winkt, während die letzten Einzelteile der vorherigen noch ausrollen.

Kombiniere Holzklicken, Gummiquietschen, nasses Platschen, verstimmte Spieluhr und trockene Pausen. Halte den Ton lokal regelbar. Zeige vor dem Einstieg einen klaren Hinweis auf Cartoon-Gewalt. Biete pro Gerät volle, reduzierte und blutfreie Darstellung an. Beschränke Partikelzahl und Lebensdauer, speichere Bodenspuren effizient und zeichne Gefahren, Figuren und Zielmarken immer gut sichtbar darüber. Blut, Teile und Fußabdrücke haben keinerlei Auswirkung auf Kollisionen, Bewegung oder Sichtberechnung.

### Ablauf und Wertung

Teste 150 Sekunden oder 20 Abschüsse als Obergrenze. Ein gegnerischer Abschuss zählt +1, ein Selbsttreffer mit Todesfolge −1. Respawn nach 1,5 Sekunden am sichersten erreichbaren Startplatz mit kurzer sichtbarer Schutzphase, die beim ersten Schuss endet. Gleichzeitige tödliche Treffer werden im selben Simulationsschritt gewertet. Bei Gleichstand entscheidet die niedrigere Zahl eigener Tode, danach teilen sich die Betroffenen den Rang.

Plane drei Arenen mit unterschiedlichem Schwerpunkt. In der Schreinerwerkstatt geht es um kurze Flankenwege, in der Murmelbahn um Abpraller und im Geschenkversand um bewegliche Deckung. Beginne mit einer einzigen ausgezeichnet spielbaren Arena. Baue drei faire Bot-Stufen mit Reaktionszeit, Zielabweichung, Deckungssuche und denselben Eingabegrenzen wie bei Menschen.

### LANcade und Abnahme

Lies zuerst die aktuellen AGENTS.md, README.md, die gemeinsame Party-Session und die Implementierung von Toybox TNT. Schlage eine konfliktfreie Modulkennung vor. Integriere Spielkarte, Host-Optionen, Profile, Einladungen, F2, Gamepad, Touch, Zuschauer, Wiederverbindung, Revanche, gemeinsame Siegerehrung und den bestehenden Ergebnisweg. Nur der Host entscheidet über Treffer, Bewegungen, Munition, Respawns und Wertung. Lokale Vorhersage darf das Spielgefühl verbessern. Bots belegen Plätze und erhalten keine Session-Punkte.

Teste Duell, zwölf Menschen, einen Menschen gegen elf Bots, Spawn-Sicherheit, gleichzeitige Treffer, Selbsttreffer, Abbrüche, verzögerte Eingaben, Ranggleichheit, Prio und Rundenwechsel. Vergleiche PC und Handy, prüfe die Lesbarkeit bei maximaler Effektlast und miss Bildrate und Netzlast. Bewahre fremde Änderungen. Keine weiteren Chats, externen Veröffentlichungen oder Änderungen am bestehenden Toybox TNT ohne meinen Auftrag.

Liefere zuerst einen konkreten Regelvorschlag mit Steuerung, Waffenbalance, einer Arena und einem sichtbaren Ingame-Entwurf mit den vorhandenen Figuren. Warte vor der Implementierung auf meine Freigabe. Beachte nach späteren Anwendungsänderungen die Build- und Runtime-Vorgaben des Projekts.

---

Mechanische Referenzen für die Ausarbeitung sind das [C-Dogs-SDL-Projekt](https://github.com/cxong/cdogs-sdl) und die [ursprüngliche Steuerungsbeschreibung](https://github.com/lmartinking/cdogs-sdl/blob/master/doc/original_readme.txt).
