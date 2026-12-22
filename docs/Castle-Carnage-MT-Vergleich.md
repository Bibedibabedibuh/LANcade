# Castle Carnage und Enfo’s Team Survival MT

**Meine Empfehlung ist ein eigener Testmodus mit zwei Fronten, zehn gezielt aufeinander abgestimmten Wellen und einem Klassenentscheid pro Held.** Der interessanteste Unterschied liegt im Verhalten der Monster und darin, wie eine Heldengruppe auf eine neue Gefahr reagiert. Das lässt sich mit den neun vorhandenen Klassen ausprobieren.

## Referenz und Grenzen

Die [verlinkte Playlist](https://www.youtube.com/playlist?list=PLLsPjlCKZUEltxeQ9AdOMGLBfoNbSRbsJ) ist als MT Edition benannt. YouTube lieferte hier keine abspielbaren Einzelvideos. Ich habe daher keine Laufzeiten oder Spielszenen aus Videos abgeleitet. Grundlage sind der [MT-Guide des LP-Teams](https://enfosmtguide.com/) für die Linie 2.0/2.01, dessen interaktive Daten und die [Beschreibung der MT-Vorgängerversion 1.93](https://www.hiveworkshop.com/threads/enfos-ts-mt-edition-1-93.81150/). Die konkrete Version der Videos bleibt offen. Andere Enfo’s-Varianten können erheblich abweichen.

Der Vergleich bezieht sich auf den lokalen Stand von Castle Carnage einschließlich Schlossausbau und gesperrter Startfähigkeiten. Die Spielregeln stehen in [rules.js](../app/public/castle/rules.js) und [battle.mjs](../app/games/castle/battle.mjs). Die Vorschläge in den letzten Abschnitten sind noch nicht eingebaut.

## Wie eine Partie funktioniert

In der MT-Fassung teilen sich die Helden einer Seite zwei Zugänge. Ein Gegner, der den Zielkreis erreicht, kostet Leben. Auf der Gegenseite spielt eine zweite Mannschaft gegen die eigene Horde. Über zusätzliche Zauber kann man die andere Mannschaft gerade dann stören, wenn ihre Verteidigung gebunden ist. Besonders wichtig sind die Wellen aus einer Front und einer unterstützenden zweiten Einheit. Die Gruppe entscheidet, wer vorne bindet, wer an die hintere Reihe kommt und wer zwischen den Wegen wechseln kann. Die [Kartenbeschreibung](https://maps.w3reforged.com/maps/categories/hero-defense-and-survival/enfo-s-ts-mt-edition-4139) nennt bis zu zehn Spieler.

| Entscheidung | Enfo’s MT | Castle Carnage |
|---|---|---|
| Wo verteidigen? | Zwei Fronten mit gemeinsamem Zielkreis pro Seite | Sieben Karten mit ein bis vier Startwegen, eigene Burg pro Team. Der Zwillingspass hat einen schnellen Querweg. |
| Was passiert am Ziel? | Jeder Durchbruch kostet Leben. | Bei Durchbruch verliert die Burg sofort 120, 240 oder 600 LP. Bei Belagerung kann man noch am Tor retten. |
| Wer tut was? | 32 Helden im Guide, darunter Spezialisten für Handel, Wiederbelebung und Beschwörung. | Neun Helden. Jeder baut auch selbst und steht während des Baus für den normalen Angriff nicht zur Verfügung. |
| Wie reagiert man auf Gegner? | Reichweiten, Rüstungen, Zauberschutz, Verstärkungen und Rückschaden verändern die passende Antwort. | Acht Gegnerrollen, drei Elite- bzw. Bossmerkmale, Feuer- und Eisresistenz, zehn sich wiederholende Formationen. |
| Wie wird das andere Team gestört? | Separate Zauber über Spellbringer. Bestimmte Helden beeinflussen deren Ressourcen. | Vier mit Heldengold bezahlte Flüche und zwei Gegenzauber. Angriff und Abwehr haben getrennte Abklingzeiten. |
| Wie endet die Partie? | Die letzte im Guide beschriebene Welle ist endlos. | 1 bis 100 Wellen, anschließend Bilanz und Auszeichnungen. Stehende Burgen haben Vorrang. |

## Helden im Detail

Der [Heldenkatalog](https://enfosmtguide.com/heroes.html) und seine [Wertetabellen](https://enfosmtguide.com/scripts/heros.js) unterscheiden angeborene Fähigkeiten, zwei frühe Lernmöglichkeiten ab Stufe 1 und spätere Schwellen bei 6 und 10. Das sind Zugangsstufen. Der Rang der einzelnen Fähigkeit ist ein eigener Wert. Die Einträge zeigen je nach Fähigkeit mehrere Ränge mit unterschiedlichen Steigerungen.

- **Rollen beginnen bei den Grundwerten.** Der magische Schmied gewinnt pro Aufstieg 3 Stärke, 1,7 Beweglichkeit und 1 Intelligenz. Der Scharfschütze gewinnt 1,5, 0,2 und 3,5. Beide haben dadurch von vornherein eine andere Entwicklung. Beweglichkeit beeinflusst im [Kampfsystem](https://enfosmtguide.com/mechanics.html) auch das Angriffstempo.
- **Der Scharfschütze tauscht Bewegung gegen Feuerkraft.** Seine normale Reichweite beträgt 500. In der stationären Haltung nennt der Guide 3.500 und durchdringende Schüsse. Die Haltung hat 30 Sekunden Abklingzeit. Für die Feuermunition sind auf Rang 1, 5 und 10 jeweils 100, 1.500 und 7.500 Schaden hinterlegt. Die Granate erschließt Flächenwirkung, das spätere Nachladen erhöht die Schussfolge. Die Position auf der Karte bestimmt, ob sich die Investition lohnt.
- **Der Beschwörer entscheidet über die Zusammensetzung seiner Front.** Er hat Zugriff auf widerstandsfähige Blocker oder schnelle Flächenangreifer. Ein späteres Banner verstärkt seine Gruppe. Monster mit starkem Schaden gegen Kreaturen ändern den Wert dieser Wahl.
- **Die Klerikerin beeinflusst den Tod anderer Spieler.** Ihre Nähe halbiert laut Guide die Wiederbelebungszeit verbündeter Helden. Der Standort der Unterstützung entscheidet also auch darüber, wie lange eine Lücke offen bleibt.
- **Die Bardin greift in mehrere Systeme ein.** Sie unterstützt die Ressourcen ihres Spellbringers, das Lernen und die Manaversorgung und kann spät selbst zusätzliche Kämpfer rufen. Der Händler wiederum macht die Verteilung von Gold zu einer Heldenaufgabe.

**Bei uns** beginnt jeder Held mit normalem Angriff und fünf inaktiven Fähigkeiten. Q, erste Passive, W, zweite Passive und R werden nacheinander auf Stufe 2 bis 6 aktiv. Der Spieler verteilt drei Punkte auf Kraft, Vitalität und Geist. Zusätzlich wählt er einen von drei angebotenen Rängen. Früh gewählte, noch gesperrte Ränge werden vorgemerkt. Ab Stufe 3 ist einmalig Duellant, Burgwacht oder Arkanist wählbar. Das gibt eine klare Lernfolge. Nach Stufe 6 fehlen weitere Änderungen daran, *wie* die Klasse gespielt wird.

**Beispiel für das Tempo.** Bei 100 % Erfahrung erhält ein lebender Held 14 EP je regulärem Gegner, doppelt für Elite und sechsmal so viel für Bosse. Für die ersten fünf Aufstiege sind kumuliert 125, 285, 480, 710 und 975 EP nötig. Ohne Elite, Boss oder Tod entspräche das 9, 21, 35, 51 und 70 normalen Gegnern. Darum passen die hohen MT-Stufenschwellen nur bedingt in eine kurze Partie. Bei nur einer Welle auf Übung können alle Fähigkeiten bis zum Ende gesperrt bleiben.

## Wirtschaft, Gegenstände und Ausbau

Im [MT-Gegenstandskatalog](https://enfosmtguide.com/items.html) gibt es acht Bezugsquellen. Die [Gegenstandsdaten](https://enfosmtguide.com/scripts/items.js) zeigen neben Waffen, Rüstungen und Attributbüchern auch Werkzeuge für konkrete Probleme. Ein Köder zieht Gegner auf einen bestimmten Helden, eine Schutzkugel blockiert den nächsten negativen Zauber. Ein Umschulungsbuch für 15.000 Gold lässt den Helden seine Zauber neu lernen, wobei laufende Abklingzeiten ausgenommen sind. Die Preise haben eine andere Größenordnung als bei uns.

Auch die Gegnerbelohnungen wachsen. Im Guide stehen für Welle 1 je 15 Gold und 25 EP, für Welle 17 je 410 und 285, für Welle 36 je 6.100 und 1.165. Die Werte hängen vom Gegner ab und steigen nicht durchgehend. Die [Modi](https://enfosmtguide.com/commands.html) verändern unter anderem die Verteilung. Über die [Goldbefehle](https://enfosmtguide.com/scripts/commands.js) lässt sich am Wellenende ein Mitspieler automatisch finanzieren und ein Eigenanteil zurückhalten.

Bei uns erhält jeder lebende Held für einen normalen Abschuss standardmäßig 11 Gold. Goldminen ergänzen das Einkommen. Es gibt getrennte Plätze für Waffe, Rüstung und Artefakt sowie sechs Verbrauchsplätze. Beim Tausch erhält man den halben Kaufpreis angerechnet. Der Schlossausbau ist teamweit und kostet Bauzeit. Damit kann ein Mitspieler kein fremdes Gold ausgeben. Die Schmiede und die Akademie schaffen eine zweite, gemeinsame Entwicklung neben dem individuellen Helden.

## Alle 42 Wellen der MT Edition

Die [Monsterübersicht](https://enfosmtguide.com/monsters.html) und die [Detailwerte hinter den Porträts](https://enfosmtguide.com/scripts/monsters.js) bilden die Grundlage. LP sind die gelisteten Werte pro Kreatur, keine Summen oder Messungen aus Videos. A/B bezeichnet zwei getrennte Einträge derselben Welle. Die letzte Spalte ist meine taktische Einordnung. Sie beschreibt mögliche Reaktionen und keine zwingende Lösung.

| Welle | Gegner und LP | Entscheidende Wirkung | Reaktion des Teams |
|---:|---|---|---|
| 1 | Krabbe · 50 | Einfache Nahkämpfer | Treffpunkte und Reichweiten kennenlernen. |
| 2 | Gnoll · 85 | Mehr Haltbarkeit | Prüfen, ob beide Wege rechtzeitig geräumt werden. |
| 3 | A Nahkämpfer 150 · B Speerträger 100 | Fernkämpfer können kritisch treffen. | Einen Helden hinter die Front schicken. |
| 4 | Keiler · 180 | Reine Nahkampflast | Gruppen für Flächenschaden sammeln. |
| 5 | A Waldtroll 230 · B Steinwerfer 160 | Die zweite Reihe bleibt auf Abstand. | Fernkämpfer zusammenziehen oder separat binden. |
| 6 | Unsichtbarer Räuber · 270 | Tarnung zwischen Angriffen und Fluch mit Fehlchance | Aufdecken und Zauber bereithalten. |
| 7 | Blutwolf · 455 | Kritische Treffer | Heilung vor einer Schadensspitze einsetzen. |
| 8 | A Netzspinne 450 · B Giftspinne 630 | Festsetzen und verlangsamendes Gift | Helfer außerhalb der Netze positionieren. |
| 9 | Felstroll · 900 | Fester Abzug je Treffer und Stampfen gegen Gruppen | Weniger kleine Treffer, Nahkämpfer verteilen. |
| 10 | Braunbär · 1.100 | Ausweichen | Zauberschaden als zweite Quelle einplanen. |
| 11 | Dunkler Dämon · 1.500 | Spaltschaden | Nur einen Helden unmittelbar vor die Gegner stellen. |
| 12 | Schneebestie · 1.950 | Größerer Lebensvorrat | Längere Kämpfe für die Manaplanung nutzen. |
| 13 | Fernjäger · 2.200 | Reichweite 600 und erhöhter Schaden gegen Bestien | Beschworene aus der Schusslinie führen. |
| 14 | Keulenkämpfer · 2.750 | Zufällige Betäubung bei Treffern | Zweiten Frontkämpfer zum Ablösen vorsehen. |
| 15 | Moosjäger · 3.300 | Giftbremse und Bestienbonus | Rückzugsweg früh öffnen. |
| 16 | Sumpftroll · 3.750 | Verlangsamung und verminderter Zauberschaden | Physische Angreifer absichern. |
| 17 | A Oger 4.100 · B Schamane 3.100 | Schadensabzug vorne, Angriffstempo und Laufbonus hinten | Schamanen ausschalten, bevor sie die Front verstärken. |
| 18 | A Steingargoyle 4.500 · B Giftgargoyle 4.500 | Regenerierende Steinform und Fernkampfgift | Ziele während des Formwechsels wechseln. |
| 19 | Kleiner Eber · 5.000 | Ausweichen | Verlässliche Flächenzauber nutzen. |
| 20 | Geisterfalke · 20.000 | Sprung der LP, Ausweichen, Zauberschild und verkürzte Kontrolle | Schild zuerst mit kleinem Zauber auslösen. |
| 21 | Viper · 5.800 | Gift, Bestienbonus und Ausweichen | Nach der Spitze wieder beweglich spielen. |
| 22 | Frostjäger · 6.700 | Frostgeschoss und Bestienbonus | Abstand halten und Kontrolle staffeln. |
| 23 | Schwarzes Raubtier · 8.500 | Kritische Treffer | Gesundheitspuffer auffüllen. |
| 24 | A Fluchwirker 7.500 · B Priester 6.000 | Manaverbrennung, Mehrfachangriff und Zauberdiebstahl | Priester binden und starke Verstärkungen zeitlich anpassen. |
| 25 | A Geist 10.000 · B Schattendrache 6.500 | Zweites Leben und Flächenangriffe | Reserven für die Rückkehr der Geister einteilen. |
| 26 | Felswächter · 11.200 | Zauberschild und betäubender Felswurf | Ersten Zauber und Nachsetzen abstimmen. |
| 27 | Pirat · 13.000 | Unsichtbarkeit, Raserei und Flächenschläge | Aufdecken, dann Abstand zwischen Helden schaffen. |
| 28 | Skelettmatrose · 15.000 | Treffer zerstören Mana, Bonus gegen Beschworene | Einen wenig manaabhängigen Helden voranstellen. |
| 29 | A/B Schildkröten · je 18.000 | Starker Zauberschild, Rückschaden im Nahkampf und fester Schadensabzug | Schwere Distanztreffer bevorzugen. |
| 30 | Blutkrieger · 21.500 | Anhaltendes Gift | Heilung für die Zeit nach dem Kontakt aufheben. |
| 31 | Untoter Nomade · 45.500 | Hohe LP und starke Zauberschadensminderung | Physische Einzelzielangriffe bündeln. |
| 32 | Schattenmagier · 29.000 | Aggressiver Tempobonus gegen Lebensverlust | Verstärker früh bedrängen. |
| 33 | Jäger · 34.000 | Reichweite 650, Gift und Zauberresistenz | Flankieren, bevor der Rückweg blockiert ist. |
| 34 | Netzjäger · 39.000 | Netz, Ausweichen, Schild und Zauberschadensminderung | Befreiung und unterschiedliche Schadensarten kombinieren. |
| 35 | Verborgener Jäger · 45.000 | Laut Guide unsichtbar und immun gegen magische Angriffe | Aufdeckung plus physische Verteidigung vorbereiten. |
| 36 | Geistereule · 125.000 | Ausweichen, Kontrolle verkürzt, Schild und 300 weniger Schaden pro Angriff | Hohe Einzeltreffer und lange Feuerlinien aufbauen. |
| 37 | Lebensräuber · 55.000 | Heilt sich beim Zuschlagen und wehrt Magie ab | Kontaktzeit kurz halten. |
| 38 | Panzerbestie · 62.500 | Rüstungsverlust, Nahkampfrückschaden und Magieschutz | Front wechseln und über Distanz töten. |
| 39 | Wiedererwecker · 75.000 | Holt Gefallene zurück und absorbiert Schaden | Die Wiedererwecker vor der nächsten Gruppe beseitigen. |
| 40 | Verzögerer · 90.000 | Temporeduktion im Umkreis, Gift und Ausweichen | Wege vor der Welle besetzen. |
| 41 | Frostschütze · 110.000 | Kältepfeile, kritische Treffer und mehrere Schutzschichten | Kontrolle zeitlich staffeln und den Rückraum erreichen. |
| 42 | Schreier · 135.000 | Endlose Welle mit Bann, Betäubung, Schutz und schwerem Einzelzauber | Ressourcen für anhaltenden Druck rotieren lassen. |

Die interessante Folge ist **19 → 20 → 21**. Die Lebenspunkte steigen von 5.000 auf 20.000 und sinken dann auf 5.800. Die Viper ist wieder leichter zu töten, verändert aber die Bewegung und die Rolle von Beschwörungen. Das erzeugt Erholung bei gleichzeitig neuer Aufgabe.

## Was unsere zehn Wellen schon leisten

| Welle | Castle Carnage | Nächster sinnvoller Schritt |
|---|---|---|
| 1 | Vorhut mit Schützen | Den ersten Aufstieg und den nächsten Schlossausbau im HUD ankündigen. |
| 2 | Schildträger und Heiler | Die Verbindung vom Heiler zum Ziel sichtbar machen. |
| 3 | Tarnung | Reichweite der Aufdeckung vor dem Bau prüfen lassen. |
| 4 | Flieger | Vor der Welle die Zahl der lufttauglichen Türme anzeigen. |
| 5 | Feuerkreis und regulär erster Boss | Eine erkennbare Ausholbewegung mit Zeit zum Unterbrechen geben. |
| 6 | Beschwörer | Zwischen gefährlicher Verstärkung und dem lohnenden Hauptziel unterscheiden. |
| 7 | Schildträger, Heiler und Schützen | Hintere Reihe beim Marsch Abstand halten lassen. |
| 8 | Luft und Feuerkreis | Unterstützer über eine zweite Route zeitversetzt zuführen. |
| 9 | Tarnung und Beschwörungen | Die schwächere Front vorab kenntlich machen. |
| 10 | Gemischte Gruppe | Den Boss in eine zweite Phase mit neuem Ziel wechseln lassen. |

Die zehn Formationen wiederholen sich ab Welle 11. In späteren Zyklen kommt an jedem sechsten Platz ein zusätzlicher Spezialistentyp zum Einsatz. Bosse rotieren über die Zugänge. Mehr LP, mehr Schaden und Eliteeigenschaften steigern den Druck. Ein später Gegner verlangt aber nur selten einen grundlegend anderen Aufbau.

## Mein Vorschlag für die nächsten Iterationen

1. **Die ersten zwei Aufstiege verlässlich machen.** Bei einer Ein-Wellen-Runde auf Übung kommen sieben reguläre Startplätze. Mit 14 EP je Gegner bleibt der Held bei 98 von 125 EP stehen. Für Kurzpartien schlage ich einen ersten Lernpunkt nach dem dritten Abschuss vor. Bei langen Runden bleibt der normale Fortschritt. Der Held beginnt weiterhin ohne aktive Spezialfähigkeit.
2. **Die erste echte Klassenentscheidung auf Stufe 4 setzen.** Der Waldläufer wählt stationäres Durchschießen oder einen beweglichen Giftschuss. Der Hexenmeister wählt zwei dauerhafte Blocker oder kurzlebige Flächenkämpfer. Der Krieger wählt eine Schutzlinie für Verbündete oder einen Gegenangriff. Ab Stufe 8 sollte sich die gewählte Mechanik noch einmal verändern. Einmalige Umschulung über die Akademie verhindert Sackgassen.
3. **Zuerst drei neue Wellenpaare erproben.** Vorne ein gepanzerter Wächter, hinten ein Tempogeber. Dann ein Netzwerfer mit Giftjägern. Schließlich ein Zauberschildträger mit einem wiederbelebenden Priester. Gegenspiel jeweils sichtbar machen. Zielverbindung, Unterbrechungsbalken und verbrauchter Schild sind wichtiger als zusätzliche LP. Jede Kombination sollte auch mit einem einzelnen Helden und den bis dahin erreichbaren Türmen lösbar sein.
4. **Schlossstufen zu Entscheidungen machen.** Für Stufe 3 eine kostenlose erste Forschung wählen, etwa bessere Geschütze oder längere Aufdeckung. Die andere bleibt später kaufbar. Die Flugabwehr muss unabhängig davon rechtzeitig verfügbar sein. Keine Pflichtabstimmung während eines Angriffs.
5. **Gegenstände für konkrete Situationen ergänzen.** Einmaliger Zauberschild, Köder, Befreiung aus Netzen. Dazu ein freiwilliger, gedeckelter Goldtransfer während der Baupause. Das würde Unterstützern im Team helfen, ohne fremdes Gold automatisch auszugeben.
6. **Langkarten separat ausbalancieren.** Zuerst eine zweite Gruppe früher losschicken, solange die erste noch unterwegs ist. Die letzte Baupause vor einer neuen Gefahr erhalten. Anschließend die Zahl der gleichzeitig sichtbaren Gegner, Todesfälle und tatsächlichen Durchbrüche messen.

## Messung am neuen Spielstand

Die [Simulation](../tests/castle-balance.mjs) lief mit fünf mittleren KI-Helden, zehn Wellen auf Normal, 3.000 Burgleben und zehn festen Startwerten je Karte und Torregel. **Alle 140 Koop-Läufe endeten mit erhaltener Burg.** Auf Vier Fronten dauerte Belagerung im Mittel 6 min 16 s, auf Spiralwacht 25 min 17 s. Dort blieben im Mittel 2.957 LP übrig, am Zwillingspass 1.975 LP. Auf Schleifental und Kreuzpfade waren es jeweils rund 2.996 LP. Die lange Laufzeit ist also kein guter Indikator für Schwierigkeit. Die [Messwerte nach Karte](Castle-Carnage-2.md) gelten für diese KI-Aufstellung. Für Einzelspieler und menschliche Mannschaften ist ein eigener Test nötig.

**Erste Priorität:** Den Helden im Kurzspiel rechtzeitig aktivieren, dann den Waldläufer mit zwei Spielweisen und die Welle aus Wächter und Tempogeber auf Zwillingspass und Spiralwacht testen. Erst danach würde ich den Katalog auf mehr als zehn eigenständige Wellen erweitern.
