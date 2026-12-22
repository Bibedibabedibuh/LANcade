# Castle Carnage 3.0

## Die drei Schlachtfelder

Unter **Schlachtfeld → Karte** wählt die Spielleitung eine von drei Karten. Alle messen **52 × 112 Kacheln** (1.664 × 3.584 Spielpixel). Jede Burg bekommt ihre eigene Instanz mit derselben Ausrichtung und zwei gleich langen Gegnerwegen.

| Karte | Weg pro Portal | Verteidigung |
|---|---:|---|
| Felsenpass | 149,5 Kacheln | Auf der Brücke erreicht ein Flächenzauber beide Kolonnen. Danach teilen sie sich am Hochplateau und kommen an der Südrampe erneut zusammen. Der Standardentwurf orientiert sich an [MT 1.93](Castle-Carnage-MT-193.md). |
| Zwillingsklamm | 148,8 Kacheln | Am Schrein im Norden könnt ihr die Seite wechseln. Danach führen zwei getrennte Brücken zur letzten Rampe. Nur die letzten acht Kacheln verlaufen gemeinsam. |
| Natternhain | 149,2 Kacheln | Die Wege treffen sich schon vor der Brücke. Wachtürme in den beiden Innenkurven können jeden Gegner auf zwei Wegstücken erreichen. Die Burg hat einen Nordzugang. |

Die Standardpartie umfasst **30 Wellen in 25 Minuten** zuzüglich Vorbereitung und Restkampf. Auf Normal sollten Teams ihre Rollen verteilen. Plant für Flieger Fernangriffe ein, unterbrecht gegnerische Zauber und stimmt eure Forschung auf die nächsten Wellen ab. Türme sichern einzelne Zugänge. Die KI hält beim Bau Laufwege frei und kauft in Kampfpausen ein.

Die Spielleitung entscheidet vor dem Start über **Torregel** und **Endphase**.

| Endphase | Nach der letzten regulären Welle |
|---|---|
| Burgwertung | Die verbleibenden Gegner abwehren. Im Wettbewerb bilden die restlichen Burgleben die Basis für die Wertung mit Auszeichnungen. |
| Endgegner | Jede noch stehende Burg bekommt einen zusätzlichen Belagerungsfürsten. |
| Endlosstrom | Alle 50 Sekunden beginnt eine stärkere Welle. Im Wettbewerb gewinnt die letzte stehende Burg. Im Koop geht es um die höchste erreichte Welle. |

Bei einer festen Wellenzahl endet die Partie im Wettbewerb, sobald nur eine Burg übrig ist.

**Schlachtfeld → Wellen → Endlos** setzt die Endphase aus. Alle Burgen spielen bis zu ihrem Fall. Die Partie endet erst mit der letzten Burg, auch wenn bereits alle anderen Teams ausgeschieden sind. Helden können weiterhin zurückkehren. Die Gegner erhalten nach Welle 30 den zusätzlichen Druck des Endlosstroms. In der Konkurrenz entscheidet die Überlebenszeit der Burg vor den Punkten. An einer gemeinsamen Burg bleibt die Einzelwertung der Helden erhalten.

### Gegner des 30-Wellen-Zyklus

Die zusätzlichen Modelle verwenden die Kampfrollen ihrer jeweiligen Welle. Die Balliste feuert gewöhnliche Bolzen gegen Einheiten und Flammenbolzen gegen die Burg. Als Boss oder Elite verwendet sie durchgehend Flammenbolzen. Beide treffen nach ihrer Flugzeit. Gifttürme und die Giftfalle zeigen beim Treffer eine violette Giftwolke.

| Welle | Gegner | Welle | Gegner |
| ---: | --- | ---: | --- |
| 5 | Ogermagier | 17 | Axtwerfer |
| 7 | Berserker | 19 | Axtkrieger |
| 11 | Gnoll | 20 | Eisenoger |
| 14 | Skorpion aus Boar als Lebensbote | 22 | Klingenkrieger |
| 15 | Feuermagier | 27 | Balliste |
| 16 | Knochenrufer | 30 | Doppelkopfoger |

Die Wellenbezeichnungen stehen für Gegnertypen. Nur wenn die Spielleitung für die jeweilige Welle einen Boss vorgesehen hat, führt ein benannter Gegner die Gruppe an.

| Welle | Gegnertyp | Boss |
| ---: | --- | --- |
| 11 | Gnoll | Risszahn |
| 16 | Knochenrufer | Veyr Aschenmund |
| 17 | Axtwerfer | Siv Dornwurf |
| 19 | Axtkrieger | Rauk Rotbeil |
| 20 | Eisenoger | Dask Eisenhaut |
| 22 | Klingenkrieger | Keld Beilhand |
| 30 | Doppelkopfoger | Vorr Zwiegrimm |

Der Zyklus wiederholt sich ab Welle 31. Gegnerstärke und Bossabstand richten sich weiterhin nach der tatsächlichen Wellennummer.

## Ton und Musik

**Ton an** und **Ton aus** gelten für die Aufstellung, die Partie und die Auswertung auf deinem Gerät. Nach dem ersten Klick oder Tastendruck beginnt die Musik. Die neun Klassen antworten auf Auswahl und Befehle mit deutschen Stimmen. Wer denselben Helden mehrmals kurz hintereinander auswählt, hört zusätzliche Sprüche.

Bau und Kampf sind aus der Blickrichtung der Kamera zu hören. Bei Pfeilen, Feuerbällen und Geschossen erklingen Abschuss und Einschlag getrennt. Warnungen vor Angriffen auf die Burg hörst du auch, wenn du gerade am Portal kämpfst. Dein Held behält ein automatisch gewähltes Ziel in Reichweite, bis es fällt, verschwindet oder du einen anderen Befehl gibst.

Die beiden Intros begleiten die Aufstellung. In Grünwald, Frostpass und Dünenruinen spielt die Allianz-Auswahl, in Totengrund, Glutberge und Blutreich die Horde-Auswahl. Nach einem Stück folgen zwei Sekunden Pause. Der endgültige Rang nach den Auszeichnungen bestimmt die Schlussmusik. Die beiden Titelstücke ersetzen hier die im bereitgestellten MIDI-Satz fehlenden eigenen Sieg- und Niederlagestücke.

### Technische Grundlage

Die Umsetzung orientiert sich am [untersuchten Tidewater-Stand](https://github.com/nlwstein/tidewater/tree/d759f5586e87f07aa13b7b18b1d42649786dc030). Castle Carnage behält seine eigenen Wellen, Wege, Bauregeln und die serverseitige Schadensberechnung.

- Die [Geländelogik](https://github.com/nlwstein/tidewater/blob/d759f5586e87f07aa13b7b18b1d42649786dc030/crates/editor/src/terrain.rs) beschreibt die Kanten der CV4-Gruppen. `tools/castle-art.cjs` liest aus den vier Kanten die Eckwerte und ermittelt passende Varianten. Die 32-Pixel-Kacheln teilen sich die Eckwerte mit ihren Nachbarn, auch an Flussufern und nach dem Bau.
- [Bewegung](https://github.com/nlwstein/tidewater/blob/d759f5586e87f07aa13b7b18b1d42649786dc030/crates/sim/src/movement.rs) und [Zielwahl](https://github.com/nlwstein/tidewater/blob/d759f5586e87f07aa13b7b18b1d42649786dc030/crates/sim/src/battle.rs) dienen als Vorbild für die Schrittfolgen und den Zielfokus. Die Clients stimmen Angriffsposen, Geschosse und [Kampftöne](https://github.com/nlwstein/tidewater/blob/d759f5586e87f07aa13b7b18b1d42649786dc030/crates/client/src/sound.rs) aufeinander ab.
- `node tools/castle-audio.mjs` übernimmt die ausgewählten WAV-Dateien unverändert aus dem lokalen Export von `War2Dat.mpq` unter `out/War2BNE/Audio`. Für die deutsche Fassung gib als zweites Verzeichnis den entpackten Ordner `Deutsche Sounds (Only)/Data` an. Zum Beispiel übernimmt `node tools/castle-audio.mjs out/War2BNE/Audio "out/Deutsche Sounds (Only)/Data"` die deutschen Aufnahmen und ergänzt die drei fehlenden Effekte aus dem Basispaket. Die Zuordnung steht in `app/public/castle/samples.js`.
- Die [Musiksteuerung](https://github.com/nlwstein/tidewater/blob/d759f5586e87f07aa13b7b18b1d42649786dc030/crates/client/src/music.rs) trennt Vorbereitung, Schlacht und Abschluss. Für die 19 bereitgestellten MIDI-Dateien erzeugt `tools/castle-music.mjs` mit SpessaSynth Core, General MIDI und FFmpeg lokale Ogg-Vorbis-Dateien. Die Instrumentierung kann von der CD-Fassung abweichen. Zum Spielen sind weder diese Werkzeuge noch ein Internetzugang nötig.

## Erste Partie am Felsenpass

1. Öffne in LANcade **Castle Carnage → Schlachtfeld**. Wähle Karte, Landschaft und Torregel. Für eine erste Partie empfehlen sich zehn Wellen auf Normal mit 15 Sekunden Vorbereitung.
2. **Jeder für sich** ist voreingestellt. Jeder Spieler verteidigt eine eigene Burg. Spielst du allein, füge unter **Aufstellung** eine KI hinzu oder wähle **Gemeinsame Burg**. Für mehrere Teams wähle **Teamkampf**.
3. Sichert die Zugänge oder fangt beide Kolonnen an einer Engstelle ab. Die Minikarte bewegt die Kamera, die Leertaste zentriert deinen Helden. Sammelt mit zwölf regulären Abschüssen vier Stein und startet mit **B** den Wiederaufbau.
4. Wähle deinen Helden per Linksklick oder **F1** und öffne mit **B** das Baumenü. **Umschalt + Klick** auf einen Turm behält den Bauplan für mehrere Standorte. Rechtsklick oder Esc beendet den Mehrfachbau. Die Schmiede verbessert Türme, die Akademie erhöht Attribute. Im **Burghof** könnt ihr Händler, Schmiede und Akademie je einmal pro Team bauen. Der goldene Kreis reicht fünf Baufelder vom Schloss aus. Die Mitte eines freien Feldes muss darin liegen. Wege, Klippen und die unmittelbare Schlossfläche bleiben gesperrt. Die Bestellung reserviert das Gebäude, bis es fertig ist. Abbruch oder Verkauf geben den Bauplan wieder frei.

Über **Held wählen** öffnest du mit deinem Nickname das LANcade-Profil. Der Name steht auch über dem Helden. Beim unveränderten lokalen Standardnamen „Host“ steht dort für dich „Du“. Über **Nickname festlegen** kannst du ihn ändern.

Bei **Durchbruch** kostet ein Gegner am Tor sofort 120 Burgleben, ein Elitegegner 240 und ein Boss 600. Er verschwindet ohne Beute. Bei **Belagerung** kämpft er am Tor weiter. Das lässt euch Zeit, ihn abzufangen, kann aber deutlich mehr Burgleben kosten. **Belagerung** ist voreingestellt.

## Gemeinsame Pause

Über **Pause** hält jeder Mitspieler die Partie für alle an. **Weiterspielen** steht allen Mitspielern zur Verfügung, auch beim Blick auf eine andere Burg. Zuschauer können die Pause weder starten noch beenden. Spielzeit, Wellen, Bewegungen, Geschosse, Bau, Forschung und Wiederbelebung stehen während der Pause still.

## Gemeinsamer Schlossausbau

Klicke auf das Schloss oder oben links auf die Burganzeige. Nach den genannten Wellen kannst du den Ausbau für das ganze Team starten. Die Burg bezahlt mit dem gemeinsamen Steinvorrat. Je drei reguläre Abschüsse bringen einen Stein, ein Boss bringt zehn. Der Steinbruch liefert je nach Stufe alle 15, 10 oder 6 Sekunden einen weiteren Stein. Das Bautempo verändert die Dauer. Ein lebender Held kann den Ausbau aus jeder Entfernung starten. Er behält seinen bisherigen Befehl. Der Ausbau geht auch nach seinem Tod weiter. Reine KI-Teams starten den Ausbau automatisch. Nach jeder abgeschlossenen Stufe vergehen 30 Sekunden bis zum nächsten Ausbau. Das Kreissegment im Symbol zeigt die Restzeit.

| Stufe | Frühester Start | Dauer bei 100 % | Neue Baupläne |
|---|---|---|---|
| 0 · Ruine | Spielbeginn, 460 Startgold pro Held | – | Noch kein Gebäudebau |
| 1 · Vorposten | 4 Stein | 12 s | Wachturm und Kanonenturm |
| 2 · Burg | Nach Welle 1, 12 Stein | 60 s | Eisturm, Wachauge bei Kriegsnebel, Goldmine, Steinbruch, Händler, Spellbringer im Wettkampf und Turmausbau auf Stufe 2 |
| 3 · Festung | Nach Welle 2, 28 Stein | 90 s | Flugabwehr, Heiligtum, Manabrunnen, Schmiede und Giftturm mit Mechanik |
| 4 · Zitadelle | Nach Welle 5, 50 Stein | 120 s | Bastion, Kriegsbanner, Akademie, Blitzturm mit Mechanik und Magierturm mit Runenkunde |

Ab der Festung gibt es Mechanik und Stahlspitzen. Die Zitadelle öffnet die übrige Forschung. In kurzen Partien sind die späten Stufen nicht erreichbar.

### Schmiede und Versorgung

Öffne die Schmiede und wähle **Forschung**. Alle Spieler eurer Burg sehen dieselbe Warteschlange. Du bezahlst beim Einreihen. Die Schmiede arbeitet die Aufträge der Reihe nach ab und kann bis zum Ende der letzten Forschung nicht verkauft werden. Du kannst eine Folgestufe vorbestellen, sobald ihre Voraussetzung läuft oder in der Warteschlange steht. Der Vorteil gilt für das gesamte Team ab Abschluss der jeweiligen Forschung.

| Forschung | Gold | Bei 100 % Bautempo | Voraussetzung in der Schmiede |
|---|---:|---:|---|
| Mechanik | 110 | 20 s | – |
| Runenkunde | 180 | 30 s | Mechanik |
| Meisterbau | 250 | 40 s | Runenkunde |
| Stahlspitzen | 120 | 20 s | – |
| Optik | 140 | 30 s | Stahlspitzen |
| Getriebe | 170 | 30 s | Stahlspitzen |

Die **Akademie** erforscht jeweils ein Heldenattribut in sechs Sekunden. Das **Heiligtum** heilt automatisch um 7 LP pro Sekunde und Stufe. Der **Manabrunnen** spendet 4 MP pro Sekunde und Stufe. Im grünen oder blauen Wirkungsbereich zählt jeweils die stärkste Aura desselben Typs. Beide Gebäude lassen sich direkt ausbauen. Am Helden steigen grüne Partikel für die Heilung und blaue für die Manaregeneration auf. Überlappen sich die Bereiche, siehst du beide Farben.

Pro Held ist eine **Goldmine** möglich. Für 180 Gold liefert sie bei normalem Ertrag 2 Gold pro Sekunde. Die vier Ausbauschritte kosten 200, 340, 540 und 800 Gold und steigern den Ertrag auf 3, 5, 8 und 12 Gold pro Sekunde. Die Burg erlaubt Stufe 2, die Festung Stufe 3 und die Zitadelle Stufen 4 und 5. Während des Baus, des Ausbaus und nach dem Tod des Besitzers bis zur Wiederbelebung ruht die Förderung.

## Bauen und Lauftempo

**U** baut das ausgewählte Gebäude oder Schloss aus. **V** verkauft ein eigenes Gebäude. Über **F2** kannst du beide Tasten ändern.

Ein Bauauftrag reserviert Gold und Platz. Die gestrichelte Linie verbindet bei ausgewähltem Helden Bauplätze, Angriffs- und Laufziele in der Reihenfolge deiner Aufträge. Auf dem Weg dorthin weicht der Held Hindernissen aus. Er bleibt bis zum letzten Hammerschlag am Gebäude. Erst danach läuft er zum nächsten Auftrag. Die Felder messen 64 × 64 Einheiten. Im Baumodus markiert Grün freie und Rot gesperrte Felder. Hammerschläge begleiten den Bau, ein kurzer Klang meldet den Abschluss. **Ton aus** schaltet auch die Baugeräusche stumm.

### Spielerfarben und Begleiter

Gebäude und Begleiter tragen die Farbe ihres Besitzers. Begleiter greifen nur Gegner im Umkreis von 185 Einheiten um ihren Helden an. Entfernen sie sich weiter, kehren sie bis auf 72 Einheiten zu ihm zurück. Beim Hexenmeister können die eigenen Skelette den Helden passieren und umgekehrt. Nach Ende der Beschwörung zerfallen sie. Alle Helden können durch ihre eigenen Söldner laufen. Ein Vertrag für 90 Gold ruft zwei Kämpfer mit je 180 Leben. Sie bleiben bis zum Tod und können von Nahkämpfern, Geschossen und Flächenzaubern getroffen werden. Für den Vertrag brauchst du zwei freie Plätze unter den zehn Begleiterplätzen.

### Wege und Hindernisse

Helden, Begleiter und Bodengegner umgehen Bäume, Fels, Gerüste, Gebäude und die Burg. Den Fluss überqueren sie auf der breiten Holzbrücke. Nur Flieger können das Wasser direkt überqueren. Helden passen durch den Spalt zwischen direkt benachbarten Gebäuden. Bei einem blockierten Ziel sucht der Held einen erreichbaren Platz in der Nähe. Entsteht unterwegs ein neues Gebäude, berechnet der Server den Weg neu. Wird ein Bauplatz inzwischen von einer anderen Bodeneinheit belegt oder ist der Arbeitsbereich unzugänglich, entfällt der Auftrag und der Held erhält sein Gold zurück.

Einheiten können kurzen Gegenverkehr abwarten oder seitlich ausweichen. Flieger überqueren das Gelände und Bodeneinheiten, halten aber Abstand zu anderen Fliegern.

Die [Wegsuche in Tidewater](https://github.com/nlwstein/tidewater/blob/d759f5586e87f07aa13b7b18b1d42649786dc030/crates/sim/src/path.rs) sucht zunächst die direkte Linie und folgt bei Bedarf dem Hindernisrand. Castle Carnage prüft ebenfalls die direkte Strecke und nutzt für Umwege der Helden und Begleiter A* mit acht Richtungen auf einem 16er-Raster. Vor jedem Schritt prüft der Server auch die Strecke zwischen zwei Positionen. So bleiben die festen Wellenrouten und die freie Heldensteuerung miteinander vereinbar.

**Esc** oder Rechtsklick beendet die Platzierung. Bestehende Aufträge bleiben erhalten. **Stopp** (standardmäßig **S**), ein direkter Lauf- oder Angriffsbefehl, eine Rückkehr zur Burg per Gegenstand, eine Wiederbelebung oder der Tod des Helden brechen angefangene Neubauten und die Bauwarteschlange ab. Das reservierte Gold wird vollständig erstattet. Fertige Gebäude bleiben erhalten.

Das Bautempo gilt ab der Ankunft und lässt sich weiterhin im Schlachtfeld einstellen.

### Nahkampf und Deckung

Die Nahkampfreichweite berücksichtigt beide Körper und die Waffe. Gegen einen normalen Gegner trifft der Ritter auf 38, der Krieger auf 36 Spieleinheiten. Der Waldläufer schießt auf 170, ein gegnerischer Schütze auf 123 Spieleinheiten. Der Kamerazoom hat darauf keinen Einfluss.

Der Schlag beginnt mit dem Ausholen. Erst wenn die Waffe das Ziel erreicht, zählen Schaden, Lebensentzug und Vergeltung. Weicht das Ziel aus der Reichweite, tritt eine andere Bodeneinheit dazwischen oder wird der Angreifer vorher betäubt, entfällt der Treffer. Beim Ritter und beim Krieger dauert das Ausholen gewöhnlich 0,3 Sekunden, unter Kriegstrommeln 0,2 Sekunden. Ein neuer Laufbefehl oder Stopp bricht den Schlag ab.

Für **Rundumschlag**, **Schildstoß** und **Spott** zählen die Positionen beim Treffer. Mana und Abklingzeit werden schon beim Auslösen verbraucht. Der **Mondbogen** verleiht allen Klassen 10 Angriffspunkte und erhöht nur bei Fernkämpfern die Reichweite um 34.

Ritter, Krieger, Begleiter und gegnerische Nahkämpfer brauchen eine freie Schlaglinie. Gerüste, Gebäude, die Burg, Bäume, Fels, Wasser und lebende Bodeneinheiten beider Seiten können den Schlag abfangen. Dabei entsteht kein Schaden am Hindernis. Ein Angriff auf die Burg trifft die zugewandte Mauer.

Wenn der direkte Angriff versperrt ist, suchen nachrückende Nahkämpfer einen freien Platz neben oder hinter dem Helden. Bei der Belagerung rückt die erste Reihe an die Burg heran. Weitere Gegner weichen auf die Flanken aus und suchen bei dichter Front auch die Rückseite. Jeder Angreifer reserviert seinen Platz kurzzeitig. Stirbt ein Verteidiger oder bewegt er sich weg, suchen die Gegner ein neues Ziel.

Bei einem direkten Angriffsbefehl sucht dein Held eine freie Position am gewählten Gegner. Bei automatischer Zielwahl kann er stattdessen einen Gegner in der ersten Reihe angreifen. Mit **Halten** bleibt er stehen. Flieger blockieren den Nahkampf am Boden nicht. Setze gegen sie Fernangriffe, geeignete Türme oder Magie ein.

**Rundumschlag** und **Schildstoß** prüfen die Deckung für jeden Gegner vor dem ersten Treffer. Fällt die vordere Reihe, bleibt die zweite für diesen Schlag geschützt. **Spott** kann auch verdeckte Gegner anlocken. Der Schaden erfordert eine freie Schlaglinie und die angelockten Gegner müssen für einen Treffer in Waffenreichweite kommen.

Der [Vergleich mit Tidewater](Castle-Carnage-Tidewater.md) beschreibt die Unterschiede bei Animationen, Bewegung und Zielwahl. Die [Kampflogik von Tidewater](https://github.com/nlwstein/tidewater/blob/d759f5586e87f07aa13b7b18b1d42649786dc030/crates/sim/src/battle.rs#L149-L216) unterscheidet gültige Ziele, Schlagreichweite und Bewegung in Angriffsposition. Castle Carnage prüft zusätzlich die gesamte Strecke zum Ziel im Moment der Schadensberechnung.

### Fernkampf und Flugzeit

Wie in [Tidewaters Kampflogik](https://github.com/nlwstein/tidewater/blob/d759f5586e87f07aa13b7b18b1d42649786dc030/crates/sim/src/battle.rs#L858-L981) liegen zwischen Abschuss und Treffer mehrere Spielschritte, abhängig von Entfernung und Geschossart. Ein abgeschossener Pfeil fliegt weiter, auch wenn der Schütze fällt. Erst beim Einschlag zählen Schaden, Gift, Verlangsamung und Lebensentzug. Beim Blitzturm springen die Blitze erst vom getroffenen Gegner weiter.

- **Direkte Schüsse** verfolgen das gewählte Ziel. Stirbt es vorher oder erreicht es im Durchbruchmodus die Burg, trifft das Geschoss keine andere Einheit.
- **Kanonenkugeln und auf den Boden gezielte Geschosse** treffen den anvisierten Ort. Wer den Bereich rechtzeitig verlässt, entkommt. Wer hineinläuft, kann getroffen werden. Kanonentürme treffen nur Bodengegner.
- **Geschosszauber** verbrauchen beim Wirken Mana und starten ihre Abklingzeit. Ziele mit Feuerball, Meteor oder Pfeilhagel etwas vor eine laufende Gruppe.

## Turmausbau und Schlachtbilanz

Angriffstürme suchen vor jedem Schuss selbst das nächste sichtbare und erreichbare Ziel. Kanonen treffen nur Bodengegner, Flugabwehrtürme nur Flieger. Ein lebender Held kann eigene Türme, Versorgungsgebäude und seine Goldmine von überall ausbauen. Ein Klick auf einen eigenen Turm zeigt den Preis, die Dauer und den Sprung von der aktuellen zur nächsten Stufe. Bei normalem Bautempo dauert der Ausbau 20 Sekunden. Balken am Gebäude und im HUD zeigen den Fortschritt. Der Neubau dauert weiterhin drei Sekunden, bei Schmiede, Akademie und Händler fünf.

Unter jedem fertigen Turm steht ein goldgerahmtes Pixelschild in Spielerfarbe pro Stufe. Während des Ausbaus zeigt die Anzeige die Restzeit. Spielernamen, Gebäudenamen und Aktionsflächen verwenden die lokal eingebundene Schrift [Grenze](https://github.com/google/fonts/tree/main/ofl/grenze) von Omnibus-Type ([Lizenz](../app/public/castle/art/Grenze-OFL.txt)).

**Oben rechts** siehst du die laufende Rangliste. Mehr verbleibende Burg-LP sind besser. Bei Gleichstand entscheiden die Abschüsse. Gefallene Burgen bleiben nach Überlebenszeit geordnet. Bei einer gemeinsamen Burg stehen unter dem Gesamtwert die Spieler nach ihren Abschüssen. Gleichstände teilen sich den Platz. Ab sechs Einträgen siehst du die ersten drei und deinen eigenen Eintrag. Auszeichnungen zählen erst bei der Siegerehrung.

**Tab** öffnet die vollständige Schlachtbilanz. Burgleben, Abschüsse und Durchbrüche zählen pro Burg. Für jeden Spieler stehen Stufe und Tode in einer eigenen Zeile, bei mehreren Spielern je Burg auch die persönlichen Abschüsse. Tab oder Esc schließt die Ansicht.

Mit **Heimkehr** weichst du bereits anfliegenden, auf deinen Helden gerichteten Geschossen aus. Sie fliegen ohne Schaden zum Ort des Verschwindens weiter. Ein auf den Boden gerichteter Zauber behält seinen Zielort.

## Sicht und Kriegsnebel

Vor dem Start legt die Spielleitung unter **Schlachtfeld → Kriegsnebel** die Sicht für alle Teams fest. Die Wahl gilt bis zum Ende der Partie und bleibt beim Wiedereinstieg erhalten. Im Spiel zeigt **?** die geltende Regel an.

- **Aus** ist voreingestellt. Spielfeld und Minikarte zeigen die gesamte Karte und alle Einheiten, einschließlich der Schatten.
- **An** zeigt nur die aktuelle Sicht eurer Burg, lebenden Helden, Begleiter und fertigen Gebäude. Verlässt der letzte Späher ein Gebiet, verschwindet es wieder im Nebel. Gegner außerhalb der Sichtweite könnt ihr nicht als Ziel wählen.

Das **Wachauge** erweitert die Teamsicht und ist nur mit aktivem Kriegsnebel verfügbar. Die Hordenanzeige zählt in beiden Modi alle Gegner der Welle.

## Auswahl und Befehle

Ab 960 × 590 Pixeln im Spielbereich findest du Minikarte, Porträt, Befehle und Inventar links. Über **? → Befehlsleiste unten anzeigen** kannst du zur unteren Leiste wechseln. LANcade merkt sich die Wahl auf deinem Gerät. In kleineren Fenstern rückt die Leiste automatisch nach unten.

Zu Beginn ist nichts ausgewählt. Ein Linksklick zeigt im Befehlsfeld die Werte und Aktionen des gewählten Objekts. Am Schloss siehst du die nächste Ausbaustufe, am Portal die nächste Bedrohung und an Gegnern ihre Rolle und Widerstände. Ein einzelner Klick auf freien Boden behält die Auswahl bei. Ziehe ein leeres Rechteck, um die Auswahl aufzuheben. Ein Klick auf das Porträt zentriert die ausgewählte Einheit oder das Gebäude. Bereits erteilte Aufträge und automatische Angriffe laufen weiter.

- Ziehe bei gedrückter linker Maustaste ein Rechteck über deinen Helden. Ein grüner Rahmen zeigt deine Auswahl an. Verbündete haben einen gelben, Gegner einen roten Rahmen. Lass los, um sie zu bestätigen. Escape bricht den Vorgang ab.
- In einer fremden Ansicht verschiebst du die Kamera mit dem Bildschirmrand, der mittleren Maustaste, den Pfeiltasten oder der Minikarte. Die Leertaste zentriert den beobachteten Helden. Mit **F1** kehrst du zur eigenen Ansicht zurück.
- **F1** wählt den eigenen Helden. Ein zweiter Druck zentriert die Kamera.
- Mit ausgewähltem Helden zeigt der Zeiger den Rechtsklickbefehl an. Auf freiem Boden läuft der Held zum Ziel. Grüne Pfeile bestätigen kurz den Zielpunkt. Beim Schwert verfolgt und bekämpft er den Gegner. Rote Pfeile folgen kurz dem anvisierten Gegner. Bei einem lebenden Mitspieler folgt er ihm und schützt ihn. Bei einem gefallenen Mitspieler läuft er mit einem Lebenskristall zum Leichnam. Erst dort beginnen die zehn Sekunden für die Wiederbelebung. Ein Abbruch verbraucht keinen Kristall. Bei Händler, Schmiede und Akademie öffnet er das jeweilige Menü.
- **Umschalt + Rechtsklick** hängt einen Lauf- oder Angriffsbefehl an. Halte Umschalt beim Platzieren eines Gebäudes oder beim Angriffsmarsch, um auch diese Aufträge einzureihen. Bis zu 32 weitere Aufträge sind möglich. Verschwindet ein Angriffsziel, geht es mit dem nächsten Auftrag weiter. Auf der Minikarte verschiebst du die Kamera mit Linksklick oder durch Ziehen. Rechtsklick schickt den ausgewählten Helden los.
- Im linken Befehlsfeld liegen **Bewegen**, **Stopp** und **Angriff** oben. Darunter folgen **Bauen**, **Halten** und **Aufstieg**, dann Q, W, F und R. Mit **Bewegen** und einem Linksklick auf die Karte läuft der Held ohne Zwischenkämpfe zum Ziel. Ein Rechtsklick auf das Befehlsfeld bricht die Zielwahl ab. Ein Rechtsklick auf den eigenen Helden lässt seine laufenden Aufträge bestehen.
- **M** wählt Bewegen. **P** und ein Linksklick legen das andere Ende der Patrouille fest. Der Held wechselt zwischen Start und Ziel und bekämpft Gegner unterwegs. Ein angehängter Auftrag übernimmt am nächsten Wendepunkt. Begleitschutz geht zum nächsten Auftrag über, sobald der Mitspieler erreicht wurde. Mit **S** beendest du beides.
- Bei einem Zielzauber zeigt der goldene Kreis, dass dein Held zuerst näher heranlaufen muss. Zielzauber kannst du mit Umschalt einreihen und auch auf der Minikarte platzieren. Mana und Abklingzeit zählen ab dem Wirken. Abbrechen während des Anmarschs kostet nichts.
- **Alt + Linksklick** auf Spielfeld oder Minikarte setzt für fünf Sekunden ein Teamzeichen in deiner Spielerfarbe. **G** springt zur letzten Markierung oder zum letzten Angriff auf eure Burg oder einen Helden. Markierungen decken keinen Kriegsnebel auf.
- Beim Bauen sind eigene Gebäude umrandet. Ein ungültiger Platz meldet den Grund und die Bauvorschau bleibt aktiv. Rechtsklick oder Escape bricht ab.
- **A** und ein Linksklick auf Boden lösen einen Angriffsmarsch aus. **S** stoppt den Befehl, **H** hält die Position und lässt den Helden nur in seiner Reichweite angreifen.

**Beispiel für eine Befehlsfolge** Plane mit Umschalt zwei Türme, klicke dann mit Umschalt und der rechten Maustaste auf einen Gegner und anschließend genauso auf den Rückweg. Der Held baut beide Türme fertig, bekämpft den Gegner und kehrt zurück.

Die ersten zwei Befehlsreihen orientieren sich an der [3×3-Anordnung von Tidewater](https://github.com/nlwstein/tidewater/blob/d759f5586e87f07aa13b7b18b1d42649786dc030/crates/client/src/panel.rs#L169-L205). Für die Auftragsfolge orientiert sich das Spiel an Blizzards [Einheitenbefehlen](https://classic.battle.net/war3/basics/unitcommands.shtml) und [Wegpunkten](https://classic.battle.net/war3/basics/specialcommands.shtml). Die Aufgabe des [Bauarbeiters](https://classic.battle.net/war3/human/units/peasant.shtml) übernimmt hier der Held. Wie in [Enfo’s FFB Edition](https://www.hiveworkshop.com/threads/enfos-ffb-edition-v2-68.225458/) verteilt das Team Heldenrollen auf die Zugänge und wehrt zunehmend starke Wellen ab. In Castle Carnage sind Flüche und Gegenzauber über das HUD erreichbar. Die Verteidigung verbindet Helden, Turmbau und Forschung.

Unter 75 % Leben wird der Lebensbalken von Helden und Burg gelb, unter 50 % rot. Die beschädigte Burg brennt in zwei Stufen. Die Flammen zeigen den Schaden an und ziehen kein zusätzliches Leben ab. Treffer blinken auf der Minikarte. Bei reduzierter Bewegung bleibt die Markierung ruhig.

## Kamera und Maus

Unter **F2 → Maus** wählst du die Geschwindigkeit für das Randscrollen oder schaltest es aus. Halte den Zeiger am äußeren Fensterrand, um die Kamera zu verschieben. In den Ecken bewegt sie sich diagonal. Wenn die Karte in einer Richtung bereits vollständig sichtbar ist, kannst du mit dem Mausrad näher heranzoomen.

Die Windows-App hält die Maus standardmäßig während der Partie im Fenster. **Im Spielraum** schließt die Vorbereitung und Auswertung ein. Mit **Aus** bleibt die Maus frei. **Esc** gibt sie bis zum nächsten Klick ins Spiel frei. Im Browser funktioniert das Randscrollen ohne Mausbindung. Beide Einstellungen gelten lokal.

Ein Tageslauf dauert 200 Sekunden Spielzeit. Das Tageslicht wechselt über warmes Abendlicht zu einer kühlen Nacht und kehrt über die Morgendämmerung zurück. Beim Pausieren steht der Wechsel still. Die Farben ändern weder Sichtweite noch Manaregeneration.

Wolken werfen wandernde Schatten auf den Boden. Zum Wellenwechsel geht das Wetter innerhalb von 3,2 Sekunden in die nächste Phase über. Im Grünwald folgen auf Regen und Starkregen ein klarer Himmel und Nebel. Schnee fällt ausschließlich im Frostpass. Totengrund und Blutreich wechseln zwischen Nebel, Asche oder Funken, die Glutberge zwischen Funken und Asche. In den Dünenruinen ziehen Staubwolken auf. Alle Landschaften haben klare Phasen. Bei reduzierter Bewegung im Betriebssystem entfallen Wetter und Wolkenschatten.

Alle drei Karten nutzen Kacheln für Boden, Ufer, Wege und Übergänge. Das Spielfeld, die Vorschau und die Minikarte verwenden dasselbe Raster. Die Gegner folgen den eingezeichneten Routen auch zwischen den Kachelgrenzen.

## Orientierung auf den Karten

Die Burgwache zeigt den gemeinsamen Steinvorrat und eine Vorschau auf bis zu drei kommende Wellen. Achtet auf die Kennzeichnungen für Bosse, Elitegegner und Bonuswellen. Die Inventarplätze werden auf den Heldenstufen 1, 4, 8, 13, 19 und 26 freigeschaltet.

Mit **Umschalt + Mausrad** neigst du die Kamera auf allen drei Karten zwischen 0 und 28 Grad. Das Mausrad allein zoomt. In der Spielhilfe unter **?** kannst du den Regler **Kameraneigung** verwenden. **Draufsicht** setzt ihn auf 0 Grad zurück. Die geneigte Ansicht benötigt WebGL 2. Ohne WebGL 2 bleibt das Spiel in der Draufsicht spielbar. Die Neigung ändert weder die Laufwege noch die Minikarte.

Klicke unter **Schlachtfeld** auf die Vorschau, um die Karte zu vergrößern. Pfeile zeigen in der Übersicht die Laufrichtung von den Portalen zum Schloss an. Die sechs Landschaften verwenden dieselben Wege und Bauplätze. Die Zwillingsklamm startet im Frostpass, die anderen Karten im Grünwald. Sobald du selbst eine Landschaft auswählst, bleibt sie beim Kartenwechsel erhalten.

Der Runenstein mit den grün leuchtenden Zeichen ist der Heilungsschrein. Er heilt lebende Helden in 146 Einheiten Umkreis um 2 % ihrer maximalen Lebenspunkte pro Sekunde. Im Radius leuchtet dein Held grün und Lichtpartikel steigen an ihm auf. Auf Felsenpass links und rechts der Südrampe könnt ihr Türme spiegelgleich bauen.

Die Schrittfolge der Helden, Gegner und Begleiter folgt ihrer Bewegung. Auch Flügelschläge, Zauber und Angriffe sind animiert. Turmsockel bleiben an ihrem Bauplatz. Geschütze richten sich zum Ziel aus und federn beim Schuss zurück. Magische Türme leuchten beim Auslösen auf.

## Helden und Aufstieg

Jede Klasse hat drei aktive Fähigkeiten, eine ultimative Fähigkeit und zwei passive Fähigkeiten. Der Grundangriff steht sofort zur Verfügung. Beim Erreichen der Stufen 2, 4, 6, 9, 12 und 15 erhältst du jeweils den ersten Rang einer Fähigkeit. Die Klasse bestimmt deine Rolle für die ganze Partie.

| Held | Q ab 2 | W ab 6 | F ab 12 | R ab 15 | Passiv ab 4 und 9 |
|---|---|---|---|---|---|
| Ritter | Rundumschlag | Schildstoß | Schutzruf | Sonnenklinge | Plattenpanzer, Ehrenschwur |
| Magier | Feuerball | Eisnova | Arkanblitz | Meteor | Arkaner Fluss, Überladung |
| Hexenmeister | Knochenruf | Seelensog | Grabfrost | Totenheer | Blutpakt, Grabesmacht |
| Krieger | Spott | Erdbeben | Kampfschrei | Bollwerk | Eisenhaut, Vergeltung |
| Waldläufer | Pfeilhagel | Giftfalle | Fesselschuss | Sternenregen | Adlerauge, Doppelschuss |
| Druide | Blütensegen | Wurzelgriff | Quellgeist | Weltenbaum | Lebensaura, Wildwuchs |
| Sturmrufer | Donnerkeil | Stille | Sturmfront | Windhose | Leitfähigkeit, Sturmauge |
| Bardin | Klangwelle | Harfenlied | Wiegenlied | Kriegstrommel | Flügelschritt, Resonanz |
| Pionier | Sprengsatz | Überladung | Splitterbombe | Raketensalve | Feinschliff, Zielfernrohr |

Unter **E · Aufstieg** verteilst du bis Stufe 100 pro Aufstieg drei Attributpunkte und einen Fähigkeitspunkt. Umschalt + Klick verteilt bis zu zehn Attributpunkte auf einmal. Wähle frei unter den verfügbaren Rängen oder spare deine Punkte. Du kannst Punkte nur zu Lebzeiten ausgeben. Die Karten zeigen aktive und passive Fähigkeiten, den bisherigen und den neuen Effekt sowie die nötige Heldenstufe. Die regulären Fähigkeiten reichen bis Rang 25, die passiven bis 10 und die ultimative bis 12.

**Reparaturbeute** stellt beim Aufheben bis zu 10 % der maximalen Burg-Lebenspunkte wieder her. Sie braucht keinen Inventarplatz. Bei voller Burg bleibt sie liegen.

**Gold und Erfahrung** aus einem Abschuss teilen sich die zu diesem Zeitpunkt lebenden Helden der eigenen Burg. Die Beute hängt von der Welle und der Teamgröße ab. Bei unteilbaren Beträgen wechseln sich die Empfänger des Rests ab. Tote Helden bekommen keinen Anteil. Goldminen zahlen nur an ihren lebenden Besitzer.

Beim Boss gibt es zusätzlich zum Lebenskristall eine Chance auf genau einen Fund für die Gruppe. Zu 30 % fällt ein Trank, zu 14 % eine Schriftrolle, zu 5 % ein Heimkehrbuch und zu 1 % ein Seelenstein. In den übrigen 50 % gibt es keinen zusätzlichen Fund. Laufe mit einem freien Inventarplatz innerhalb von 90 Sekunden zur Beute. Der nächste lebende Held mit freiem Platz und freiem Weg nimmt sie auf.

Die Stärke der Gegner richtet sich nach der anfänglichen Teamgröße, Karte, Welle und Schwierigkeit. Ein vorübergehender Heldentod schwächt die Gegner nicht. Bosse erleiden bei weiteren Schadenszaubern innerhalb von zwei Sekunden nur 55 % Zauberschaden. Stimmt den Einsatz eurer Fähigkeiten darauf ab.

**Hero Respawn** dauert 30 Sekunden plus eine Sekunde pro Heldenstufe. Ein Held auf Stufe 40 kehrt also nach 70 Sekunden zurück. Lebenskristalle und Seelensteine ermöglichen eine frühere Rückkehr.

Die Flaschen, Runenschriftrollen, das Heimkehrbuch und der Seelenstein haben beim Händler und im Inventar dieselben Symbole. Mit den Tasten **1–6** benutzt du einen Gegenstand.

**Einkaufen** kannst du mit einem lebenden Helden im Umkreis von 96 Spieleinheiten um den fertigen Händler deines Teams. Das gilt für Ausrüstung, den Tausch und Verbrauchsgüter. Mit ausgewähltem Helden schickt dich ein Rechtsklick auf den Händler dorthin. Im Menü gibt es dafür auch **Zum Händler laufen**.

Im **Inventar** teilen sich Ausrüstung und Verbrauchsgüter sechs freie Plätze. Jedes Ausrüstungsteil wirkt automatisch und kann einmal angelegt werden. Mehrere verschiedene Waffen lassen sich kombinieren. Wähle erst den Gegenstand und dann den Zielplatz, um die Reihenfolge zu ändern. Beim Händler kannst du Gegenstände zum halben Preis verkaufen. Der Inhalt bleibt beim Tod erhalten.

## Angriffswellen

Unter **Schlachtfeld → Vorbereitung** legt die Spielleitung die Bauzeit vor der ersten Welle fest. Danach senden die Portale alle fünf Sekunden eine geschlossene Gruppe. Zehn Gruppen bilden eine Welle von 50 Sekunden. Oben läuft die Uhr für die aktuelle Welle. Die Gruppengrößen variieren mit bis zu 20 % zusätzlichen Gegnern pro Welle. Alle Teams bekommen denselben Zeitplan. Alte Gegner marschieren beim Wechsel weiter. Die Anzeige nennt zehn Sekunden vorher den nächsten Typ. Neue Gegner erscheinen mit einer kurzen blauen Nebelwolke und blenden während der ersten halben Sekunde ein. Sie bewegen sich dabei bereits. Wer mit reduzierter Bewegung spielt, sieht die Einheiten sofort. Nach dem letzten Nachschub schließen sich die Portale mit einem Fallgitter. Nach Ablauf der Uhr zeigt **Restkampf** an, dass ihr noch Gegner abwehren müsst.

Pro Welle kommt ein Einheitentyp über alle Wege. Der erste Gegner einer Bosswelle ist eine verstärkte Variante desselben Typs. Die Bossroute wechselt reihum. Zusätzliche Beschwörungen und Höllenpforten sind unabhängige Zaubereffekte. Ab Welle 11 wiederholt sich die Reihenfolge mit stärkeren Gegnern.

| Welle | Gegner | Taktik |
|---|---|---|
| 1 | Orks | Nahkämpfer früh abfangen. |
| 2 | Schwarze Ritter | Gegen Panzerung den Schaden konzentrieren. |
| 3 | Geister | Feuer gegen ihre Eisresistenz einsetzen. |
| 4 | Wyvern | Wachtürme und Fernkämpfer bereithalten. Kanonen treffen keine Flieger. |
| 5 | Kampfmagier | Den Feuerkreis innerhalb von 1,6 Sekunden verlassen oder unterbrechen. |
| 6 | Liche | Beschwörungen unterbrechen. Gerufene Skelette liefern keine Beute. |
| 7 | Trolle | Schützen im Nahkampf binden. |
| 8 | Zombieheiler | Einen Gegner nach dem anderen ausschalten. |
| 9 | Goldläufer | Dreifaches Gold. Im nächsten Zehnerblock kommen hier Höllenhunde. |
| 10 | Oger | Hohe Lebenspunkte und Rüstung einplanen. |

**Bonusjagden** ersetzen die regulären Wellen 9, 14, 21 und 26 samt etwaigen Bossen und wiederholen sich alle 30 Wellen. Diese Läufer greifen nicht an und schaden der Burg beim Durchbruch nicht.

| Welle | Belohnung |
|---|---|
| 9 | Dreifaches Gold pro Goldläufer |
| 14 | Je Lebensbote bis zu 60 Burgleben zurück |
| 21 | Ein Lebenskristall pro fünf Kristallträger |
| 26 | Je zehn Reliquienjäger abwechselnd Sonnenherz und Mondträne. Das Sonnenherz verstärkt Angriff und Zauberkraft um 20 %. Die Mondträne regeneriert 30 LP und 8 Mana pro Sekunde. Wenn niemand die Reliquie aufnehmen kann, gibt es einen Lebenskristall. |

Der [Vergleich mit der gelieferten ENFOS-Karte](Castle-Carnage-TSUV.md) erläutert den Zeitplan und die Heldenwerte.

## Flüche und Wertung

Mit dem Auge links neben jedem Namen in der Rangliste wechselst du zur Ansicht des jeweiligen Spielers. Ein Rahmen in seiner Spielerfarbe umgibt das Spielfeld, bis du zur eigenen Ansicht zurückkehrst. Du kannst die Kamera frei bewegen. Dabei siehst du die Sicht seines Teams samt Kriegsnebel. Spielbefehle sind währenddessen gesperrt, die Schlacht läuft weiter. Mit **F1** oder **Eigene Ansicht** kehrst du zurück.

Im Wettkampf baut ihr ab Schlossstufe 2 für 20 Stein einmal pro Burg den **Spellbringer** im Burghof. Nach Fertigstellung verfügt er über 100 Mana und regeneriert zwei pro Sekunde bis zum Maximum von 300. Alle Helden der Burg nutzen diesen Vorrat. Zauber kosten weder Gold noch Heldenmana. Blutrausch beschleunigt die Horde, Bann halbiert das Feuertempo der Türme, Finsternis verkürzt die Angriffsreichweite und stoppt die Manaregeneration. Die Höllenpforte bringt nach vier Sekunden drei Elitegegner. Läuterung entfernt aktive Flüche und schließt offene Portale. Runenschutz blockiert neue Flüche zwölf Sekunden lang. Die Abklingzeiten betragen pro Held 30 Sekunden für Angriffe und separat 25 Sekunden für Gegenzauber. Nach jedem erfolgreichen Zauber ist der Spellbringer für das ganze Team acht Sekunden gesperrt.

Nach einem regulären Sieg oder einer Niederlage bleibt das Schlachtfeld fünf Sekunden sichtbar. Die Spielleitung wählt dann **Auswertung anzeigen** oder **Partie verwerfen**. Erst die Auswertung übermittelt das Ergebnis. Beim Verwerfen gelangt ihr ohne Wertung zur Heldenwahl.

Stehende Burgen haben in der Wertung Vorrang. Alle Wettkampftitel teilen sich ein zeitabhängiges Budget von höchstens 20 % des Startlebens. Bossabschüsse, Heilung, Rettungen und Gegenzauber zählen dreifach. Abschüsse, Schaden, Blutbad und Forschung zählen doppelt. Alle weiteren Titel zählen einfach. Im Koop erhält jeder Held eine eigene Wertung.

Über **Statistik** kannst du während der Titelvergabe und im Endstand die Werte für Kampf sowie Unterstützung und Aufbau vergleichen. Ein goldener Stern markiert den Wert, für den ein Titel bereits vergeben wurde. Die Platzübersicht zeigt, wie sich die Rangfolge seit Beginn der Siegerehrung verändert hat und wie viele Bonuspunkte dazugekommen sind. Bei einem gemeinsamen Sieg zeigt die Siegerehrung die beste Einzelwertung.

## Balanceprüfung auf Normal

Die Gegnerleben richten sich nach der Besetzung bei Spielbeginn. Ab acht Helden steigt der Widerstand in späteren Wellen zusätzlich. Anzahl, Typ und Ankunftszeit der Gegner bleiben innerhalb einer Partie für alle Burgen gleich.

In der letzten [Vergleichsserie](Castle-Carnage-Balance.csv) spielten 20 Aufstellungen mit KI Mittel auf dem Felsenpass mit den Startwerten 7 und 31.

| Siege | 1–3 Helden | 4–5 Helden | 6–9 Helden | Gesamt |
|---|---:|---:|---:|---:|
| Vor der Anpassung | 5 von 24 | 2 von 8 | 5 von 8 | 12 von 40 |
| Nach der Anpassung | 13 von 24 | 4 von 8 | 6 von 8 | 23 von 40 |

### KI-Stufen

Die KI-Stufe unter **Aufstellung** bestimmt das Verhalten. Startgold, Erfahrung, Schadensregeln und Gegnerwerte sind für alle drei Stufen gleich. Der Felsenpass-Vergleich nutzt je 26 Aufstellungen mit Startwert 17.

| KI | Siege vorher | Siege nach der Anpassung |
|---|---:|---:|
| Leicht | 0/26 | 0/26 |
| Mittel | 6/26 | 14/26 |
| Schwer | 6/26 | 21/26 |

- **Leicht** reagiert alle 2,2 Sekunden, baut Wachtürme und Kanonen und nutzt die erste aktive Fähigkeit.
- **Mittel** reagiert jede Sekunde, hält Bauplätze für Spezialtürme frei und priorisiert Gegner am Tor. Im Wettkampf nutzt sie Flüche und Gegenzauber.
- **Schwer** reagiert alle 0,4 Sekunden, verteilt Attribute nach Nah- oder Fernkampf und reagiert früher auf Gefahr am Tor. Sie koordiniert Schmiede, Heiligtum und Manabrunnen, kauft Ausrüstung, nutzt Tränke nach Bedarf und spart große Zauber für Gegnergruppen oder Bosse auf.

Die leichte KI erreichte am Felsenpass im Median Welle 17. Lebensboten können früheren Schaden ausgleichen. In den CSV-Dateien zeigt die Spalte „Erster Burgschaden in Welle“, ob die Burg zwischenzeitlich getroffen wurde. Die Ergebnisse beziehen sich auf feste KI-Gruppen im Koop und erlauben keine verlässliche Prognose für menschliche Teams.

### Vergleich wiederholen

Die Simulation verwendet die Serverlogik mit 3.000 Burgleben, 30 Wellen, Belagerung, Burgwertung und 100 % für Gold, EP und Bautempo. Mit `node tests/castle-lineups.mjs --suite` laufen die 153 Felsenpass-Partien in bis zu zwölf parallelen Prozessen. Die Ergebnisse früherer Karten bleiben in den [Vergleichsdaten](Castle-Carnage-Balance.csv) und [KI-Kontrollpartien](Castle-Carnage-KI.csv) archiviert.

Der [MT-Vergleich](Castle-Carnage-MT-Vergleich.md) beschreibt Helden und alle 42 Wellen der Vorlage. Der [frühere Vergleich mit Enfo’s](Castle-Carnage-Enfos.md) dokumentiert einen älteren Entwicklungsstand.

### Eigene Symbole

Unter **Alle Bereiche → Neue Motive** siehst du die aktuell verwendeten neuen Bilder. In der Motivauswahl zeigt **Neue Motive** alle 40 Grafiken, auch wenn sie gerade frei sind. B1 und B2 stehen für Ausbau und Verkauf. Die fünf Auren haben einen gemeinsamen Lichtring. Kreuz, Schild, Schwerter, Tropfen und Altar unterscheiden Heiligtum, Bastion, Kriegsbanner, Manabrunnen und Heilungsschrein.

Vor der Partie öffnet **Symbole** neben **Held wählen** die persönliche Belegung. Die 120 Plätze umfassen Porträts, Fähigkeiten einschließlich Rangvarianten, Gegenstände, Forschung, Befehle, Flüche, Gegenzauber, Auren und Statusanzeigen. Mit **2×** vergrößerst du die Bilder. Über die Suche findest du Namen, Motive oder Nummern. **P** kennzeichnet das Grundset, **#** die Galerieauswahl und **T** die Verbrauchsgüter.

Klicke auf eine Zuordnung und wähle eines der 220 Motive. Goldene Punkte zeigen belegte Motive. **Tauschen** zeigt vor der Bestätigung, welche andere Zuordnung wechselt. **Nur freie** zeigt die 100 unbesetzten Motive. Über **Standardmotiv** kannst du eine einzelne Zuordnung wiederherstellen. **Geändert** filtert alle Abweichungen. **Rückgängig** nimmt den letzten Schritt zurück und **Zurücksetzen** stellt die gesamte Standardbelegung wieder her.

Die Auswahl wird lokal für diese Spielansicht gespeichert. Für einen anderen Rechner oder die separate HTML-Übersicht öffnest du **Code übertragen**, kopierst den Code und fügst ihn im Ziel unter **Code übertragen → Code laden** ein. Der Code ersetzt die persönliche Belegung vollständig. Die Offline-Übersicht zeigt die Waldpalette. Sie lässt sich mit `node tools/castle-symbol-editor.mjs` unter `out/Castle-Carnage-Symbole.html` neu erzeugen.

### Grafikpakete und Galerie

Unter **Schlachtfeld → Kartenvorschau → Grafikgalerie → Symbolbibliothek** stehen die 24 ausgewählten Symbole mit ihren ursprünglichen Galerienummern bereit. Ein Klick zeigt das Motiv dreifach vergrößert und nennt seinen Einsatz im Spiel. Alle 54 Heldenfähigkeiten haben eigene Symbole. In der Heldenwahl, der Befehlsleiste und beim Aufstieg erkennst du dieselbe Fähigkeit am selben Motiv. Beim Pionier werden die goldenen Feuerstöße für **Überladung** und die roten für **Raketensalve** ab Rang 3 und 6 jeweils größer. Die Forschungswarteschlange verwendet die Symbole der zugehörigen Forschung. Die Zuordnungen stehen in `app/public/castle/symbols.js`. Mit `node tools/castle-symbols.mjs` lässt sie sich aus der geprüften lokalen Vergleichsgalerie neu erstellen.

In der Schlachtfeld-Konfiguration die Kartenvorschau vergrößern und **Grafikgalerie** öffnen. Die Galerie liest die 56 Grafiksätze aus War2Patch.mpq mit 1.401 Einzelbildern. Die Ansicht zeigt die Originalabfolge. Für den Kampf verwendet das Spiel einheitliche Richtungs- und Trefferphasen. Ritter, Krieger und Waldläufer wechseln ab Stufe 6 ihre Darstellung. Oger und Axtwerfer verwenden als Elite oder Boss ihre zweite Form. Diese Unterschiede verändern keine Kampfwerte. Die Landschaft bestimmt die Porträtpalette. Schiffe und Gebäude ohne passende Funktion auf Felsenpass sind in der Galerie sichtbar.

Für den lokalen Neuaufbau zuerst `python tools/castle-patch.py PFAD_ZUR_MPQ` ausführen. Die Windows-Version von StormLib kann über `--stormlib` angegeben werden. Danach erzeugt `node tools/castle-art.cjs` mit pngjs, dem lokalen Grundspiel-Export unter `out/War2BNE` und den Patchdaten unter `out/castle-patch` die Atlanten.

Die Galerie enthält zusätzlich 23 Sätze aus QoL und Multiplayer. Diamantenmine und Kaserne sowie Paladin, Waldläufer, Danath, Khadgar, Lothar und Uther sind Reserve. Sie erscheinen in der Galerie. Für diese Grafiken gibt es noch keine neue Ressource, Bauoption oder Klasse. Der lokale Import mit `node tools/castle-packs.cjs` prüft die ausgewählten GRP-Daten unter `out/castle-qol/frames` gegen ihre gespeicherten Prüfsummen.

Der [Vergleich der beiden zusätzlichen Grafikpakete](Castle-Carnage-Grafikpakete.md) dokumentiert mögliche Erweiterungen.
