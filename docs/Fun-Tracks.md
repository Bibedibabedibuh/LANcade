# Turbo Rally in LANcade

Die Spielkarte **Turbo Rally** öffnet die gemeinsame Lobby. Windows x64 und Android ARM64 enthalten acht Strecken, elf wählbare Fahrzeuge und die Musik von der bereitgestellten CD. Beide Plattformen können Rennen hosten. Gäste fahren im Browser oder in der Android-App. Pro Raum gibt es bis zu zwölf Startplätze einschließlich Bots. Zuschauer belegen keinen Startplatz.

## Bot-Stärke

Die Raumleitung wählt für jeden Bot direkt unter **Spieler** zwischen **Leicht**, **Mittel** und **Schwer**. Der erste Bot fährt auf Mittel, weitere übernehmen die letzte Stufe. Die Zuordnung bleibt beim Partnerwechsel und über alle acht Cup-Rennen am Fahrer.

Die Simulation erhält die Stufen in der Reihenfolge der Botplätze über `LANCADE_BOT_LEVELS`. Auf den sieben klassischen Strecken bestimmen sie Lenkkorrekturen, Gas und Kurvenverhalten. Auf Alpine Overdrive ändern sie Zieltempo, Einlenken und den Einsatz des Turbos. Die Auswahl ändert keine Fahrzeugdaten.

Für den Vergleich über alle acht Strecken in PowerShell weise den drei Botfahrzeugen reihum jede Stufe einmal zu.

```powershell
$env:LC_FT_MIXED_GRID = '1'
node --test --test-name-pattern="Turbo Rally mixed grid" tests/funtracks-room.test.mjs
```

## Grafikpakete

Die beiden Paketvorschauen zeigen dieselbe Rennszene auf Snakebyte Island mit sechs Fahrzeugen. Mit `node tools/funtracks/previews.mjs --covers` lassen sie sich bei vorhandenem lokalem Paket und Playwright unter `out/funtracks/previews/` neu aufnehmen. Beide Vorschauen sind Teil des Release-Pakets. Ältere Pakete verwenden die jeweilige Streckenvorschau.

Unter **Deine Einstellungen → Rennansicht → Grafikpaket** ist **Retro Mix** voreingestellt. **Ignition** bleibt die einzige Alternative. Die Auswahl gilt pro Profil für die Vorschau und alle acht Strecken. Zurücksetzen wählt Retro Mix. Bereits gespeichertes Ignition bleibt erhalten. Beide Varianten verwenden intern 1280 × 800 Pixel. Ignition nutzt die Originaltexturen und -geometrie mit vereinfachter Beleuchtung. [Retro Mix](../app/public/funtracks/retro.js) überarbeitet die Streckentexturen anhand der ursprünglichen Farbverläufe und verbindet sie mit dezenteren Felsformen und zusätzlicher Vegetation. Auch nachgeladene Texturen werden beim Einlesen bearbeitet. Die Fahrzeugtexturen bleiben für die Lackmasken erhalten. Fahrzeugmodelle, Profilfarben, Rennregeln, Wetter und die separat schaltbaren Schattenkaskaden und Bewegungsunschärfe bleiben gemeinsam nutzbar.

### Strecken

| ID | Bisher | Turbo Rally | Neue Streckendetails |
| --- | --- | --- | --- |
| 0 | Moosejaw Falls | Moosebit Falls | Nadelwald, Felswände, Holzbrücken und Schotter |
| 1 | Gold Rush | Gold Rush ’88 | Sandstein, Kakteen und Staubpisten |
| 2 | Snake Island | Snakebyte Island | Palmen, Lagunen, Brandung und Startbanner |
| 3 | Lost Ruins | Lost Pixel Ruins | Dschungel, Steinsäulen und verwinkelte Pfade |
| 4 | Yodel Peaks | Yodel Peaks ’94 | Schneehänge, Tannen und Eisrillen |
| 5 | Cape Thor | Cape Thor 16-Bit | Basaltsäulen, Wiesenpfade und Küstenstraßen |
| 6 | Tokyo Bullet | Tokyo Bullet EX | Leuchtschilder, blaue Schatten und beleuchtete Leitplanken |
| 7 | Eigenentwicklung | Alpine Overdrive | Alpenpass mit Serpentinen, Holzviadukt, Wasserfall, Tunnel und Bergbahn |

### Alpine Overdrive

Auf 15 Wiesenabschnitten kannst du die Kurven über den Randstreifen schneiden. Dort folgen die vier Radkontakte dem sichtbaren Gelände. Gras kostet Grip. Auf der Wasserfallseite ist das Brückengeländer stellenweise offen, dort kannst du abstürzen.

Mit **Hindernisse** hat jede Abkürzung eine eigene Falle. Auf der Holzbrücke brechen die morschen Bretter links kurz nach dem ersten Kontakt für gut zwei Sekunden ein. Die abgebrochenen Enden bleiben an den Trägern hängen. Rechts bleibt die Brücke befahrbar. Beim Aufstieg rollen zwei Baumstämme nacheinander quer über den Weg. Am Schneepass schiebt eine kleine Lawine das Auto zur Seite. Staub, Schneewolken und ein anschwellendes Rumpeln kündigen die Bewegung an. Auf der Talabfahrt zieht sich eine Schlammrinne quer über den gesamten Weg. Sie bremst das Auto und erschwert das Lenken. Je mehr Räder im Schlamm sind, desto stärker sinkt das Tempo. Die Seitenangaben gelten für die normale Fahrtrichtung ohne Spiegelung.

Der Host übergibt der Simulation pro Fahrzeug die nahen Segmente der sichtbaren Leitplanken und Tunnelwände. Der [Adapter](../tools/funtracks/bridge.c) ruft in jedem Physikschritt dieselbe Kontaktberechnung wie auf den sieben anderen Kursen auf. Kontaktpunkt, Fahrzeugkontur, Drehung und Geschwindigkeit zur Bande bestimmen den Stoß. Das interne Eingabepaket für Alpine enthält 14 Grundwerte und Platz für fünf Segmente mit je vier Koordinaten. Beide Plattformen benötigen dazu die passende Simulation.

Der [Streckenverlauf](../app/public/funtracks/alpine.js) führt aus dem grünen Tal über die Schlucht und mehrere Kehren zum verschneiten Gipfel und zurück ins Tal. Auf Schnee haben die Reifen weniger Grip. Vier Nebenwege verzweigen sich ohne eigene Schilder. Der erste beginnt links vor dem Viadukt. Ziele bei geradem Anlauf auf mindestens 136 km/h an der Absprungkante. Die Flugbahn entscheidet, ob du die Landefläche erreichst. Bei einem verfehlten Sprung setzt dich das Spiel auf der Hauptstrecke wieder ein. Bleibt der Platz besetzt, sucht es dahinter einen freien Punkt derselben Runde. Die drei anderen Wege sind schmaler und bremsen das Auto. Ihre Einmündungen folgen der Höhe und Richtung der Hauptstraße. Die Spiegelung tauscht die Seiten. Zwei Steinschläge, die querende Bergbahn und zwei entgegenkommende Lieferwagen lassen sich über **Hindernisse** ausschalten.

Der native Prozess lädt die Fahrzeuge und berechnet die Fahrzeugbewegung auch auf Alpine Overdrive. Der [Host](../app/games/funtracks/alpine.mjs) übergibt die [Bodenwerte der vier Räder](../app/games/funtracks/alpine-contact.mjs) im 28-ms-Takt und berücksichtigt Streckenführung, Sprünge, Hindernisse und KI. Die Clients erstellen die [3D-Umgebung](../app/public/funtracks/alpine-art.js) lokal. Ignition zeigt eine vereinfachte Fassung des neuen Kurses. Die Vorschau zeigt Regen, Schnee oder Wüstenstaub abhängig von Strecke und Wetterschalter. Die Vorschaubilder für den neuen Kurs lassen sich mit `LC_FT_TRACK=7` und `node tools/funtracks/previews.mjs` erzeugen.

Die [Anzeigenamen](../app/public/funtracks/tracks.js) gelten für beide Grafikpakete. Die bisherigen Werte für das frühere Paket Turbo Rally und für Retro Mix führen beide zu Retro Mix. Strecken-IDs und die Zuordnung der Audiotitel bleiben erhalten.

## Rennen und Wertung

Mehrere Fahrer dürfen dasselbe Fahrzeug wählen. Die Vorschau und beide Renderer verwenden dieselben [Lackmasken](../app/public/funtracks/paint.js). Jeder Fahrer sieht die LANcade-Profilfarben aller Teilnehmer. Ohne Profilfarbe bleibt der ursprüngliche Lack erhalten. Die Startnummer bleibt über dem Fahrzeug sichtbar, auch wenn du Namen ausblendest. Die Raumleitung bestimmt Strecke, Hindernisse und die gemeinsame Stärke der Computerfahrer. Bei Grün beschleunigst du mit W, S bremst, A und D lenken. Alternativ funktionieren die Pfeiltasten. Die Leertaste zündet den Turbo. Q zeigt den Rückblick und Tab die Rangliste. Drehe das Mausrad über der Rennansicht vorwärts, um bis zur Fahrerperspektive heranzufahren. Rückwärts gelangst du über zwei Verfolgeransichten, die Standardkamera und die Übersicht bis zur Draufsicht. Die sechs Stufen gelten nur für deine Ansicht. In der Fahrerperspektive werden Karosserie und Räder des eigenen Wagens ausgeblendet. Die Tasten und das Gamepad sind über LANcade konfigurierbar.

Pro Strecke merkt sich der Raum bis zum Schließen die **Spiegelung**, die **Tageszeit** und die **Wettereffekte**. Die Raumleitung entscheidet vor dem Start. Die Streckenvorgabe zeigt Tokyo Bullet EX nachts und die übrigen sieben Kurse bei Tag. Der Spiegelmodus kehrt Bild und Lenkung gemeinsam um. Namen und Anzeigen bleiben lesbar. Die Streckenrichtung bleibt erhalten.

Mit Wetter fährt man auf Gold Rush ’88 durch Wüstenstaub, auf Yodel Peaks ’94 durch Schneefall und auf den anderen Strecken durch Regen. Diese visuellen LANcade-Varianten ändern weder Haftung noch Wertung. In Tokyo bleiben die beleuchteten Fenster der Originaltexturen auch bei Tag sichtbar.

**Tag → Nacht** beginnt bei Tageslicht, auch in Tokyo. Die weiteste erreichte Streckenposition über alle gewählten Runden bestimmt für alle denselben Verlauf. Himmel, Dunst, Lichtkegel, Spiegelungen und Farbtemperatur gehen über die Dämmerung in Nacht über. Ein Dreher dreht die Uhr nicht zurück. Jede Cup-Strecke beginnt neu.

Die Hinterräder hinterlassen auf Asphalt leichte Spuren, beim Bremsen und Driften dunklere Streifen. Schnee und lockerer Boden zeigen länger sichtbare Spuren. Jeder Client hält höchstens 1.800 Abschnitte. Wasser wäscht Schmutz ab. Der Host führt den Verschmutzungsgrad je Wagen, sodass die Fahrzeuge auch nach einem Kamerawechsel oder einer Neuverbindung gleich aussehen. Reifenabdrücke entstehen lokal und laufen nach acht bis sechzehn Sekunden aus.

### Nitro in Expanded

**N₂O × 7** bedeutet, dass du im aktuellen Rennen sieben Flaschen eingesammelt hast. Eine Flasche lädt den gelben Turbo um bis zu 35 Prozentpunkte auf. Ist der Tank bereits voll oder der Turbo aktiv, füllt sie die blaue Reserve über demselben Balken. Die Reserve fasst eine weitere volle Ladung. Nach dem Turbo wird die gespeicherte Energie automatisch gelb und steht für den nächsten Schub bereit. Sind beide Ladungen voll, bleibt die Flasche auf der Strecke.

### Windschatten und Zielfoto

Ab 65 km/h kannst du auf Geraden im Windschatten eines anderen Autos beschleunigen. Halte das Gas und folge in derselben Fahrtrichtung. Versatz, Höhenunterschiede und Abstand begrenzen den Effekt. Die türkise Anzeige über der Fahrbahn zeigt den Schub des verfolgten Fahrzeugs. Innerhalb von etwa 0,7 Sekunden baut er sich auf, beim Ausscheren klingt er in weniger als einer halben Sekunde ab. Bremsen, Kollisionen, Sprünge und Turbo unterbrechen den Schub. Das gilt auch für Bots und Teamkollegen.

Der Host berechnet den [Windschatten](../app/games/funtracks/draft.mjs) alle 28 ms. Nur der stärkste Effekt zählt. Die native Simulation begrenzt die zusätzliche Beschleunigung bei Vollgas auf 2,4 m/s² vor der Traktionsgrenze, dämpft sie bei aktiver Aufholhilfe und reduziert sie von 185 bis 205 km/h auf null. Die Eingaben der Spieler enthalten keine Windschattenwerte.

Liegen zwei Zielzeiten weniger als 200 ms auseinander, zeigt der Endstand ein vergrößerbares **Zielfoto** des engsten Zieleinlaufs. In den ersten sieben Cup-Rennen erscheint es im Zwischenstand. Die Aufnahme zeigt die beiden Autos im Simulationsschritt der ersten Überquerung aus der Vogelperspektive. Die Startnummern kennzeichnen die Autos. Der Host hält die Positionen auch für neu verbundene Zuschauer bereit. Jeder Client zeichnet das Bild mit seinem Grafikpaket. Die Zeiten der Simulation bestimmen die Reihenfolge. Bei Zeitgleichheit gibt es keine visuelle Stichentscheidung. Wertung, Titel und LANdash-Meldung bleiben unverändert.

### Sprints

Im freien Spiel fährt jeder für sich auf einer der acht Strecken. Die Raumleitung wählt 3, 5 oder 8 Minuten Fahrzeit, voreingestellt sind 5 Minuten. Classic und Expanded bleiben verfügbar. Die Zeit läuft ab Grün für alle gemeinsam. Es gibt keine feste Rundenzahl und keine Nachlaufzeit.

Gewertet wird die schnellste vollständig gefahrene Runde bis zum Zeitlimit. Die erste Runde zählt ab Grün. Die Rangliste zeigt die persönlichen Bestzeiten einschließlich der Bots. Gleiche Bestzeiten teilen sich einen Platz. Wer aufgibt oder keine Runde vollendet, erhält keinen Platz. Die Statistik zeigt die Zahl der vollständigen Runden, die Nummer der besten Runde sowie die letzte und die schnellste Rundenzeit.

### Cup und Last Car Driving

Im **Cup** fahren alle acht Strecken mit je 1, 3 oder 5 Runden. Die gewählte Strecke ist der Auftakt, auf Tokyo folgt Alpine Overdrive und danach bei Bedarf Moosebit Falls. Die gewählten Schalter gelten für den ganzen Cup. Die Streckenvorgabe richtet sich weiterhin nach der jeweiligen Strecke. Fahrzeuge und Fahrer bleiben erhalten. Nach jedem Lauf zeigt der Zwischenstand acht Sekunden lang Punkte, Titel und nächste Strecke. Die Pause und der nächste Countdown zählen nicht zur gemeldeten Fahrzeit.

Alle acht Rennwertungen einschließlich der Boni werden addiert. Bei Gleichstand entscheiden zuerst mehr Streckensiege vor Boni und danach mehr Zielankünfte. Bleibt Gleichstand, wird der Rang geteilt. Aufgeben gilt nur für die aktuelle Strecke. Ohne Zielankunft im gesamten Cup oder bei dauerhaftem Verlassen gibt es keinen Gesamtrang. Die gemeinsame Siegerehrung zeigt die letzten Titel und den Gesamtstand. Die Statistik listet die Punkte aller Strecken. Eine Revanche startet den ganzen Cup erneut. Das persönliche Duell vergleicht im Cup die Gesamtränge.

Bei **Last Car Driving** gewinnt im Team das letzte verbliebene Paar oder das Team des ersten Zielankömmlings. Ein einziger aktiver Wagen vertritt das Team weiter. Das beste Fahrzeug bestimmt den gemeinsamen Platz und die Punkte. Im Solomodus ergänzt bei nur einer Person ein Bot das Feld. Nach 20 Sekunden scheidet der letzte aktive Wagen aus, danach alle acht Sekunden ein weiterer. Die Anzeige nennt den gefährdeten Fahrer und die Restzeit. Ausgeschiedene Wagen verschwinden und können die anderen nicht mehr rammen. Die Fahrer behalten einen regulären Platz und sehen im Zuschauer-TV zu. Es gewinnt, wer übrig bleibt oder zuerst die gewählte Rundenzahl schafft. Der Ausscheidungszeitpunkt bestimmt die weiteren Plätze, bei vorzeitiger Zieldurchfahrt zählt für aktive Fahrer ihre aktuelle Reihenfolge. Eine Aufgabe bleibt DNF. Es gibt keine Titelboni.

### Einzelrennen und Teamrennen

Die Raumleitung wählt Rennmodus, Teammodus und Rundenzahl unabhängig voneinander. Die Voreinstellung ist ein Einzelrennen über drei Runden mit Einzelwertung. Die Teamzuordnung bleibt im Cup über alle acht Strecken erhalten. Beide Fahrer sammeln gemeinsam Rennpunkte, Siege und Zielankünfte. Im Teamrennen bilden zwei bis sechs Paare das Feld. Bots füllen bis zum nächsten geraden Feld mit mindestens vier Plätzen auf. Die Raumleitung kann in der Spielerzeile einen anderen Partner wählen. Die beiden betroffenen Teams tauschen dann je einen Fahrer. Ein Wechsel der Besetzung kann eine neue Aufteilung auslösen. Startnummer und Profilfarbe hängen nicht vom Team ab. Die Anzeige am Fahrzeug und die Rangliste enthalten die Teamnummer.

Nach der gewählten Rundenzahl legt die Zielzeit in Millisekunden die Grundwertung fest. Der erste Zieleinlauf verkürzt die Restzeit auf höchstens 30 Sekunden. Für eine oder drei Runden gilt ein Zeitlimit von sechs Minuten, für fünf Runden zehn Minuten. Wer aufgibt, länger als 15 Sekunden getrennt bleibt oder die Zielfrist verpasst, bleibt ohne Platz und ohne Punkte.

### Wertung und Titel

Der [Server](../app/games/funtracks/results.mjs) vergibt drei Punkte je Platz, vom Ende des Starterfelds an gerechnet. Bei sechs Fahrzeugen sind das 18, 15, 12, 9, 6 und 3 Punkte. Zeitgleiche Fahrer erhalten denselben Grundwert. Bots belegen Plätze, nehmen aber nicht an der Titelvergabe teil. Für einen Titel braucht es mindestens zwei menschliche Zielankünfte mit vergleichbaren Werten und einen eindeutigen Bestwert.

| Titel | Leistung | Rennpunkte |
| --- | --- | ---: |
| Rundenblitz | Schnellste Runde | +2 |
| Aufholjagd | Größter positiver Platzgewinn vom Ende der ersten Runde bis ins Ziel | +2 |
| Bleifuß | Höchste gemessene Geschwindigkeit | +1 |
| Uhrwerk | Kleinste Zeitdifferenz zwischen Runde zwei und drei | +1 |

Im Einzel entscheidet die Summe, danach die Zielzeit. Im Team liegen zwei Zielankünfte vor einer. Danach zählen die gemeinsamen Rennpunkte und bei Gleichstand die bessere Platzierung des zuletzt angekommenen Partners. Wer ausgefallen ist, bleibt auch bei einem Teamsieg ohne Platz. Vollständige Gleichstände teilen sich einen Rang.

Die gemeinsame [Siegerehrung](Spielelobbys-und-Siegerehrung.md) zeigt zuerst die Grundwertung und dann die Wirkung jedes Titels. Überspringen und Wiederverbinden ändern das Ergebnis nicht. Die Statistik trennt Zielplatz, Grundwert, Boni und Endstand.

### Zuschauerkamera und Revanche

In den beiden nahen Verfolgeransichten und in der Fahrerperspektive zeigt die Rangliste ab vier Wagen deinen Platz und die direkten Nachbarn. Mit **Tab** oder einem Klick auf den eigenen Rang öffnest du das gesamte Feld.

**Zuschauer-TV** ist für Zuschauer sowie nach Aufgabe, Ausscheiden oder Zieleinlauf automatisch aktiv. **TV** schaltet die Einblendungen lokal um. Die Tabelle zeigt das Feld, die Kamera markiert den verfolgten Wagen. Zeitabstände beziehen sich auf die erste Durchfahrt am zuletzt erreichten Messpunkt, zehn Messpunkte pro Runde. Bei Paaren zeigt die Prognose die führende Mannschaft vor den Titelboni.

Nach dem eigenen Zieleinlauf, nach einer Aufgabe und als Zuschauer folgt die Kamera einem engen Duell auf derselben Runde. Bei freier Strecke wechselt sie durch die aktiven Fahrer. Das Menü **Kamera** erlaubt die feste Wahl eines Fahrers und die Rückkehr zur Automatik. Die Blickhöhe bleibt mit dem Mausrad verstellbar.

Im freien Spiel wählen zwei Menschen am Endstand auf Wunsch einander unter **Duell bei Revanche**. Nur gegenseitige Zusagen zählen. Teamkollegen können sich nicht herausfordern. Die gelbe Flagge kennzeichnet den Rivalen. Die Reihenfolge im Ziel entscheidet dieses zusätzliche Duell, das keine weiteren Punkte bringt. Nach einer neuen Bereitschaftsabfrage startet die Raumleitung mit **Revanche** dieselbe Strecke oder kehrt mit **Aufstellung** zu den Einstellungen zurück. In Party-Sessions geht es nach der Siegerehrung im Spielplan weiter.

Eine Party-Session mit Turbo Rally ist auf zwölf aktive Teilnehmer begrenzt. Es gelten die üblichen Session-Punkte und Prio-Regeln. Bots belegen Ränge, erhalten aber keine Punkte. Freies Training mit einem Menschen bleibt lokal. Für andere Rennen gilt der [LANdash-Vertrag](LANDashboard.md). Cup-Punkte erfordern eine passende Freigabe vor dem Start.

## Technischer Aufbau

[Der Spielraum](../app/games/funtracks/index.mjs) startet je Rennen einen eigenen Windows-Prozess mit temporärem Datenordner. [Der Adapter](../tools/funtracks/adapter.cmake) verändert nur generierte Build-Kopien. [Die Brücke](../tools/funtracks/bridge.c) liefert nach jedem Simulationsschritt Zeiten, Runden, Position und die Kameraparameter pro Fahrer. Nur der Spielprozess bestimmt die Ergebnisse. Browser melden ausschließlich Bedieneingaben und Lobbyaktionen.

Der Host springt direkt in die Rennsimulation. Intro und Originalmenü werden übersprungen. Die gemeinsame LANcade-Lobby übernimmt alle Einstellungen. Zu Beginn und beim Wiederverbinden erhält jeder Client die Originalmodelle, Texturen und Ausgangspositionen. Neue Objekte werden bei Bedarf ergänzt. Danach überträgt der Host Kameradaten und Änderungen gegenüber dem Startzustand. Ein ausgelassenes Bewegungspaket beeinflusst das folgende Bild dadurch nicht.

Der [Client](../app/public/funtracks/scene.js) zeichnet seine eigene Ansicht. **Widescreen** nutzt bei mehr als 16:10 automatisch die zusätzliche Breite im Spielfeld. Der vertikale Blickwinkel bleibt gleich. Die Ausgabe passt sich auch beim Ändern der Fenstergröße an, etwa auf 1280 × 720 bei einem Spielfeld mit 16:9. Die sechs Mausradstufen gehen weich ineinander über. Die Rangliste steht rechts. Links unten zeigt die Karte den Verlauf mit Abzweigungen und die Fahrer in den Farben der Rangliste. Ein weißer Ring markiert das verfolgte Auto. Die Streckenpunkte werden einmal pro Rennen übertragen, danach nutzt die Karte die vorhandenen Fahrzeugpositionen. [WebGPU](../app/public/funtracks/gpu.js) verwendet vierfache Kantenglättung. Nutze dafür einen unterstützten Browser über localhost oder vertrauenswürdiges HTTPS. Über eine unverschlüsselte LAN-Adresse oder auf Geräten ohne WebGPU wird lokal mit WebGL 2 in derselben Auflösung gerendert. Die Texturen werden pixelgenau abgetastet. Die Transparenzeffekte der Farbtabellen werden in RGBA angenähert. Zuschauer können zwischen automatischer Regie und freier Fahrerwahl wechseln. Der Browser spielt die Musik und die ausgewählten Motor- und Turbo-Samples vom Medium. Das HD-Paket wird nicht benötigt.

### Darstellung und Effekte

Der Host rechnet weiter in Schritten von 28 ms. Die [Zwischenbilder](../app/public/funtracks/motion.js) nutzen rund 40 ms Puffer und folgen der lokalen Bildwiederholrate. Die Kamera springt beim Rückblick direkt um. Die Simulation, die Rundenzeiten und LANdash verwenden weiter den unverzögerten Hostzustand.

- Der [Client](../app/public/funtracks/island.js) erzeugt Low-Poly-Geometrie und Materialien für Snakebyte Island und [die sechs weiteren Kurse](../app/public/funtracks/courses.js). Die Zuordnung verwendet den Inhalt der indizierten Texturseiten. Andere Startaufstellungen ändern diese Zuordnung nicht. Auch unbekannte Texturseiten erhalten in Retro Mix eine Farbüberarbeitung. Wegweiser behalten ihre Konturen. Am Client entstehen [Mipmaps, Normalen und Rauigkeit](../app/public/funtracks/materials.js) aus den Farbwerten. Das sind Näherungen. Die Spiegelungen stammen aus einem pro Strecke berechneten Umgebungspanorama.
- Beide Grafikpfade verwenden [gemeinsame Shader](../app/public/funtracks/shading.js). Eine mit der Kamera wandernde Schattenkarte von 1024 × 1024, Tiefenvergleiche für die Umgebungsverschattung, Lichtstreuung entlang des Sehstrahls, Bloom und eine eigene Farbkorrektur je Strecke ergänzen die Texturen. Die vier nächsten Fahrzeuge können gleichzeitig die Umgebung beleuchten. Die Landschaft erhält ortsfeste Detailvariation, bewegtes Wasser und Wind in der Vegetation.
- Die Rennbrücke übermittelt im bisherigen Fahrzeugdatensatz Oberfläche, Geschwindigkeit, Fahrzeugtyp und Zustände wie Sprung, Schlupf, Turbo oder Aufprall. Die [Effekte](../app/public/funtracks/effects.js) entstehen nur lokal. Pro Client bleiben maximal 512 Partikel und 384 Spurabschnitte aktiv. Bei einer Neuverbindung beginnen sie leer.

### Lokale Erweiterungen

- Das Rennen nutzt vier dynamische Ansichten der Umgebung am verfolgten Fahrzeug für Lack, Glas, Wasser und nassen Asphalt. Für den Himmel und den Bereich außerhalb der Ansichten bleibt das Panorama erhalten.
- [Zusätzliche Geometrie](../app/public/funtracks/scenery.js) nutzt die Originaltexturen der Streckenränder. Aus Position, Modell und Strecke entstehen reproduzierbare Grasbüschel, Gestein und kleine Aufbauten. Sie besitzen keine Kollision. Blätter lassen Licht durch, der Schattenverlauf bestimmt die Lichtstrahlen im Wald.
- Wasserkontakt löst abklingende Wellen aus. Bis zu 24 Wellenfronten überlagern sich gleichzeitig in der Nähe der Kamera. Turbo erzeugt Hitzeflimmern am Auspuff. Im Tageslicht von Gold Rush ’88 flimmert auch die Ferne.
- Unter **Deine Einstellungen → Rennansicht** lassen sich **Schattenkaskaden** und **Objektbewegungsunschärfe** unabhängig einschalten. Beide Optionen sind standardmäßig eingeschaltet. Gespeicherte persönliche Einstellungen haben Vorrang. Die Kaskaden teilen den Schattenbereich in einen scharfen Nahbereich und einen größeren Fernbereich. Die Unschärfe betrifft Reifen und rotierende Streckenteile. Die Karosserie, der Untergrund und die Beschriftung bleiben scharf.
- Die [Audioausgabe](../app/public/funtracks/audio.js) dekodiert die Musik der lokalen CD-Kopie und spielt sie in einer Schleife über denselben Web-Audio-Kontext wie die Effekte ab. Alle elf Fahrzeugtypen verwenden je zwei Motorsamples (WAV oder GF1-Patch) und ihre vier Kennlinien aus ENGINE.INF. Die Simulation überträgt den Drehzahlindex und einen Zähler für das originale Explosionsereignis im bisherigen Datenfeld des ersten Rads. Explosionen zeigen Feuer, Funken und Rauch. Leichte Kontakte lösen keine Explosion aus. Die Schalter für Musik und Effekte in der Party-Lobby bleiben wirksam.
- Unter **Deine Einstellungen** zeigt die Lobby das gewählte Auto über der Strecke. [Die Vorschau](../tools/funtracks/garage.mjs) rendert Karosserie und Räder aus dem lokalen Datensatz. Tempo nach rund einer Sekunde (36 Schritte), Zeit bis 60 km/h und Fahrzeugmasse sind Spielwerte. Die Messung erfolgt beim Einzelstart auf Gold Rush ’88 ohne Turbo und Hindernisse. Das Gewicht stammt aus g_app_vehicle_initial_motion_values.

## Prüfung der Streckeneffekte

Die sieben CD-Kurse laufen durch die Simulation der lokalen Recompilation. Für die Prüfung wurden die Platzierungen der Streckendaten mit `update_car_race_state.c`, `update_track_effect_emitters.c`, `dynamic_world_simulation.c`, `update_super_plot_object.c` und `level_mesh_processing.c` verglichen. Die Zahlen in der Tabelle sind Objektarten der Streckendaten. Sie geben keine Anzahl gleichzeitig sichtbarer Hindernisse an.

| Strecke | Platzierungen und Darstellung |
| --- | --- |
| Moosebit Falls | 300, 351 und 358. Der Mähdrescher besitzt nur Dekorflächen. Der Host prüft seinen bewegten Umriss und die Höhe bei eingeschalteten Hindernissen. Sieben Animationsfolgen für Fluss und Umgebung. |
| Gold Rush ’88 | 300, 302, 303 und 351. Bewegliche Hindernisse, Wirbel und Überrollen. Drei Animationsfolgen. Langsameres, schwächeres Hitzeflimmern. |
| Snakebyte Island | 300. Bewegte Boote und transparente, animierte Meeresoberfläche. Brückenstützen reichen unter die Wasserlinie. Fünf Flaggen tragen das LANcade-Logo. |
| Lost Pixel Ruins | 303, 351, 358 und 359. Rollsteine, Umgebungsereignisse und sieben Animationsfolgen. Beim Überrollen bleiben Karosserie, Texturen und Profilfarbe sichtbar. |
| Yodel Peaks ’94 | 304, 353 und 357. Schnee und bewegliche Streckenobjekte. Weiße Nebelvolumen ersetzen die gestapelten Nebelflächen. |
| Cape Thor 16-Bit | 300, 305, 351 und 359. Drei Wasserfallfolgen, Kraterglut und Funken. Die fünf Geysir-Kontaktflächen bleiben in der Simulation und verdecken den Boden nicht mehr. |
| Tokyo Bullet EX | 300 und 354. Verkehr und Stadtobjekte. Die Drahtmaschen bleiben sichtbar, der Bereich dazwischen ist transparent. |
| Alpine Overdrive | Eigenständige Strecke mit Bergbahn, Steinschlag, Gegenverkehr, Sprung, Schneerutsch und heißen Quellen. Die CD enthält keine Vorlage für diesen Kurs. |

Beide Grafikvarianten nutzen dieselbe Kantenreparatur und denselben Himmel. Die Blickrichtung bestimmt die Lage von Horizont, Wolken und Sternen. Die Nachttönung wirkt vor den Lichtkegeln der Fahrzeuge. WebGL 2 und WebGPU berechnen bis zu vier Scheinwerferpaare auf den sichtbaren Oberflächen. Zusätzlich beleuchten bis zu acht kurze Lichtquellen bei Explosionen, Einschlägen und Blitzen die Umgebung. Die Lawine trägt wie in der Recompilation die Tonquelle 144 am ersten bewegten Objekt des Typs 357. Beim Streckenwechsel bleibt das alte Bild verborgen, bis der neue Kurs gezeichnet wurde.

Der Host erfasst die einmaligen Ereignisse aus `positional_sound.c` vor der Entfernungsdämpfung und sendet ihre Position und eine laufende Nummer. Der Client mischt die Effekte aus Sicht des verfolgten Fahrzeugs. Gleichzeitig spielen höchstens vier Umgebungsquellen und zwei benachbarte Motoren zusätzlich zum eigenen Motor. Bei der Zerstörung folgt der Hörpunkt weiter dem simulierten Fahrzeug. Die zehn blauen Funken beim Wiedereinsetzen bewegen sich mit den Winkeln und Abständen der Recompilation. Die Umgebungsgeräusche laufen beim erneuten Annähern mit der Rennzeit weiter. Wie in `update_participant_speed_range_flags.c` hört jeder Fahrer auf Moosebit Falls zwischen den Segmenten 46 und 119 Regen und auf Gold Rush ’88 zwischen den Segmenten 1 und 29 einschließlich der Nebenwege Wind. Der Wetterschalter regelt weiterhin die zusätzlichen visuellen Effekte. Die CD enthält für zwei Positionsmarken in Brasilien und Japan keine gleich nummerierten Samples (136 und 183). Sie bleiben stumm. Die 105 vorhandenen Effektdateien und 22 Motorsamples lassen sich mit `tests/funtracks-browser.cjs` im Browser prüfen.

Der [Kontakttest](../tools/funtracks/contacts.mjs) verwendet eine getrennte Testversion der Simulation. Der normale Build enthält keine Möglichkeit, Fahrzeugkoordinaten vorzugeben. Für die sieben CD-Strecken ermittelt der Test aus der Objektliste 38 Gefahrenstellen (14 zerstörende Kontakte, ein Wirbelsturm, vier Rollsteine, 14 Lawinenteile und fünf Geysire) und 148 bewegliche Objekte. Zusätzlich fährt er in den dynamischen Blitz. Er prüft je nach Typ Bewegung, Fahrzeugzustand, Wiederherstellung, Effekte und Tonereignisse. Bei den beweglichen Objekten zählt die Verschiebung, weil das Aufprallgeräusch von der Stärke abhängt. Bei den Geysiren kommen die Töne von der Landung. Der Kontakttest prüft die Simulation. Der zusätzliche Bild- und Tonvergleich nutzt den Software-Renderer und den Mischer der lokalen Recompilation mit demselben Testadapter. Eine unabhängig gestartete Windows-Originalversion ist dabei nicht beteiligt.

```powershell
cmake -S tools/funtracks -B out/funtracks/audit-engine -G "Visual Studio 17 2022" -A x64 -DLC_CONTACT_TEST=ON
cmake --build out/funtracks/audit-engine --config Release --target funtracks_dev --parallel 6
node tools/funtracks/contacts.mjs | Tee-Object -FilePath out/funtracks/contacts-final.log
node --test tests/funtracks-alpine.test.mjs tests/funtracks-render.test.mjs
```

[Die Alpine-Tests](../tests/funtracks-alpine.test.mjs) fahren alle vier Nebenwege bis hinter die Einmündung und lösen die fünf bisherigen Hindernisse sowie die vier Schneebrocken und zwei heißen Quellen mit und ohne Kollision aus. Der Schneerutsch quert die Fahrbahn hinter dem Tunnel in vier Schüben. Die beiden Quellen kündigen ihren Ausbruch mit Dampf an und schleudern das Fahrzeug bei einem Treffer in die Luft. Die Option „Hindernisse“ schaltet beide Ereignisse ab. Die Tests im Spielraum prüfen zusätzlich den zu kurzen Sprung und die sichere Landung. Die Kamera übernimmt Projektion und Nachlauf der bisherigen Kurse. Für den eigenen Kurs berechnet der Host die Vorschau aus dem kommenden Kurvenverlauf.

### Bild und Ton vergleichen

Nach dem Kontakttest lassen sich die 187 Fälle lokal aufzeichnen. Der Browserlauf benötigt Playwright mit Chrome und der Messlauf Python mit NumPy und Pillow. Die Rohdaten, Bilder, WAV-Dateien und der HTML-Bericht bleiben unter `out/funtracks/`. Die Schalter für die Referenzaufzeichnung gibt es nur im Testbuild.

```powershell
node tools/funtracks/compare.mjs reference
node tools/funtracks/compare.mjs browser
python tools/funtracks/measure.py
node tools/funtracks/compare.mjs report
```

Die beiden Aufnahmeschritte akzeptieren auch einzelne Fälle wie `0-208-300` für den Mähdrescher. Nummern stehen für Strecke, Objekt und Ereignistyp. Beim dynamischen Blitz ist die Objektnummer ein Platzhalter. Die Referenz verwendet einen Fahrer mit Modell 0. Die Simulation setzt ihn gezielt an den Kontaktpunkt. Die Aufzeichnung vergleicht 13 Zeitpunkte je Falle und drei je beweglichem Objekt. Das ergibt 951 Bildpaare. HUD, zusätzliche Beleuchtung, sichtbare Fahrzeuglackierung beim Überrollen und die unterschiedliche Rasterung bleiben im Vergleich sichtbar.

`Fallenvergleich.html` zeigt die Bildpaare und schaltet zwischen den Tonspuren um. Der Vergleich misst für jeden Fall fünf Zeitfenster mit Motoren und Geräuschen ohne Musik. Die Web-Audio-Mischung wird offline auf Mono mit 22.050 Hz gebracht. Gleiche Pegel allein belegen keine Klanggleichheit. Aufnahme und Messung decken weder jede mögliche Fahrzeugkombination noch jede Kameraposition ab.

## Lokalen Testbuild erstellen

Nach einem Build von **funtracks_dev** mit den unten aufgeführten CMake-Befehlen einmal die Daten extrahieren und die Vorschauen erzeugen. Für Vorschauen und Browsertests werden Chrome und das Node-Modul Playwright benötigt. Das Extraktionsskript liest die geprüfte CUE/BIN-Ausgabe direkt, ohne das Abbild einzubinden. FFmpeg wird über die Umgebungsvariable FFMPEG oder die lokale File-Converter-Installation gefunden.

```powershell
node tools/funtracks/extract.mjs
node tools/funtracks/previews.mjs
./Build.ps1
$env:LC_FT_FULL_GRID='1'
node --test tests/funtracks*.test.mjs tests/dashboard-games.test.mjs tests/series.test.mjs
node tests/funtracks-browser.cjs ./runtime/LANcade.exe
$env:LC_FT_BENCH='leistung'
$env:LC_FT_TRACK='2'
node tests/funtracks-grid.cjs ./runtime/LANcade.exe 6
node tests/funtracks-grid.cjs ./runtime/LANcade.exe 12
$env:LC_FT_BENCH='original'
$env:LC_FT_REFERENCE='1'
node tests/funtracks-grid.cjs ./runtime/LANcade.exe 6
node tests/funtracks-grid.cjs ./runtime/LANcade.exe 12
Remove-Item Env:LC_FT_REFERENCE
```

Die Leistungsmessung schreibt `out/funtracks/leistung-6.json` und `leistung-12.json`. Sie misst pro Browser zwölf Sekunden lang die Abstände der an die Grafik-API übergebenen Rennbilder, die empfangenen Simulationsschritte und die Größe der Bewegungspakete. Die Eingabefolge enthält Gas, Turbo, Lenkung und Bremsen. Alle Browser teilen dieselbe GPU. Die Messung erfasst weder die Ausgabe am Monitor noch die Verzögerung eines physischen Netzwerks.

Für den [Streckenvergleich](../tools/funtracks/benchmark.mjs) alle acht Kurse nacheinander messen. Die Testprofile verwenden die Voreinstellung Retro Mix. Die Schalter für Schattenkaskaden und Objektbewegungsunschärfe sind aktiv. Den Build während der Messreihe unverändert lassen.

```powershell
$env:LC_FT_REFERENCE='0'
$env:LC_FT_MIXED=''
$env:LC_FT_GL=''
$env:LC_FT_SHOTS='1'
$env:LC_FT_OPTIONS='cascades,objectBlur'
$stamp=(Get-Item runtime/LANcade.exe).LastWriteTimeUtc
foreach ($track in 0..7) {
  $env:LC_FT_TRACK="$track"
  $env:LC_FT_BENCH="retro-standard-$track"
  foreach ($n in 6,12) {
    if ((Get-Item runtime/LANcade.exe).LastWriteTimeUtc -ne $stamp) { throw "Runtime wurde gewechselt" }
    $base="out/funtracks/retro-standard-$track-$n"
    node tests/funtracks-grid.cjs ./runtime/LANcade.exe $n *> "$base.log"
    if ($LASTEXITCODE) { throw "Messung fehlgeschlagen für $track mit $n Fahrern" }
    Copy-Item "out/funtracks/start-$n.png" "$base.png"
  }
}
node tools/funtracks/benchmark.mjs
```

Der lokale Bericht unter `out/funtracks/Turbo-Rally.html` zeigt alle acht Strecken mit verschiebbarem Bildvergleich zwischen Ignition und Retro Mix. Alle 16 Messungen beziehen sich auf Retro Mix. Die Testbilder und Daten bleiben im lokalen Ordner.

Der Browsertest mit sechs oder zwölf getrennten Profilen prüft die Kameras, Eingaben, Auflösung und gemeinsame Siegerehrung nach Aufgabe. Mit `LC_FT_GL=1` prüft der letzte Fahrer WebGL 2. Die Tests mit `LC_FT_FULL_GRID=1` fahren zusätzlich mit sechs automatisierten Fahrern im Spielraum und mit zwölf in der Simulation auf allen acht Strecken bis ins Ziel.

Der Test auf Cape Thor 16-Bit mit einem Host und elf Bots prüft in Expanded auch das Wiedereinsetzen eines Fahrzeugs. Diesen Fall nach Änderungen an der Simulation auf Android ARM64 wiederholen. Die gespeicherten Steuerbefehle brauchen einen Eintrag je Startplatz, also zwölf Einträge bei elf Fahrzeugmodellen. Ein Überlauf an Platz zwölf beschädigte auf ARM64 die Streckendaten und brach das Rennen beim nächsten Wiedereinsetzen ab.

## Reguläre Windows- und Android-Builds

Beide Builds prüfen `resources/turbo-rally/sha256.json` und verwenden ausschließlich das gemeinsame Laufzeitpaket in diesem Verzeichnis. Es enthält 261 Spieldateien, das Datenmanifest, 29 Vorschauen und sechs Ogg-Dateien. Windows bettet die x64-Simulation in die EXE ein. Android packt die ARM64-Simulation als `lib/arm64-v8a/libturborally.so` in die APK. CD-Abbild, Quellarchive, Spielstände, HD-Paket und Entwicklungswerkzeuge bleiben außerhalb der Runtime.

Für normale Builds genügen `./Build.ps1` und `./android/Build.ps1 -Release`. Die Prüfung `node build/turbo-rally.cjs` funktioniert ohne lokale Spieldaten unter `out/`. Der Windows-Test `tests/turbo-rally-release.test.mjs` startet mit `LANCADE_TEST_EXE` ein Rennen für zwei Spieler. `android/Test-RallyPackage.ps1 -Apk <Pfad>` prüft die APK auch nach dem Signieren.

Nur für die Pflege des Pakets die beiden Simulationen mit den LANcade-Anpassungen bauen. Für ARM64 dazu `node tools/funtracks/portable.cjs <NDK-Pfad>` aufrufen. Die Lizenz von wgpu-native aus der zum Windows-Build passenden Version unter `out/funtracks/wgpu-LICENSE-MIT.txt` ablegen. Mit `node tools/funtracks/stage-release.cjs <Pfad-zu-llvm-strip.exe>` eine neue Kopie in einem noch nicht vorhandenen Verzeichnis `out/funtracks/release-candidate/` erzeugen. Versionsstand, Abhängigkeiten, Hinweise, Dateiänderungen und Prüfsummen vor Übernahme in `resources/turbo-rally/` abgleichen. Nur die geprüften Dateien übernehmen.

### Freigabe der Spielressourcen

Der Projektinhaber bestätigt die Freigabe des ehemaligen Entwicklers für die Verwendung und öffentliche Weiterverteilung der Assets von **Ignition / Bleifuß Fun** in LANcade über GitHub, einschließlich aller sechs Originalmusikstücke. Die separate Rennsimulation basiert auf [fun-tracks-recomp](https://github.com/Karlos-fr/fun-tracks-recomp). Der verwendete Quellstand und die Hinweise zu den Bibliotheken stehen in `resources/turbo-rally/NOTICES.txt`. Der Projektinhaber bestätigt außerdem die persönliche Freigabe des Programmierers für die Weiterverteilung des Simulationscodes mit LANcade. Die Bestätigung gilt für die Windows- und Android-Versionen. Ein gesonderter Lizenztext für das Hauptprojekt liegt dem verwendeten Checkout nicht bei.

## Separate Entwicklungsstarts

- [Spielen.cmd](../tools/funtracks/Spielen.cmd) startet den Entwicklungsbuild mit der privaten Datenkopie. Wähle ein **Einzelrennen** und bleibe auf dem Ergebnisbildschirm, bis alle Fahrzeuge das Ziel erreicht haben. Nach dem Beenden des Spiels öffnet sich die gemeinsame LANcade-Siegerehrung für das letzte vollständige Rennen. Sie lässt sich über `out/funtracks/Siegerehrung.html` erneut ansehen. Ohne vollständiges Ergebnis bleibt die letzte Vorschau erhalten.
- `out/funtracks/play/FunTracks.exe` startet das unveränderte [Windows-Release 0.10.0-alpha](https://github.com/Karlos-fr/fun-tracks-recomp-releases/releases/tag/v0.10.0-alpha). Für ein natives Netzwerkspiel auf allen PCs dieselbe Version verwenden. Im Mehrspielermenü das Netzwerkspiel wählen und eine Partie erstellen oder beitreten. Der native Netzwerkmodus für zwei bis sechs PCs hat seine eigene Lobby und keine LANcade-Wertung.
- Beide Starts verwenden denselben lokalen Spielstand. Die Ersteinrichtung wählt Deutsch, 3D und deaktiviert die automatische Updatesuche für den reproduzierbaren Teststand. F11 wechselt den Renderer.

## Herkunft und Wiederaufbau

| Bestandteil | Stand |
|---|---|
| [Quellcode](https://github.com/Karlos-fr/fun-tracks-recomp/tree/c8aa96a3d15e2e424f6b630b67929f3e05d8de40) | `C:\Temp\FUNTRACKS-SRC`, Branch `main`, Commit `c8aa96a3d15e2e424f6b630b67929f3e05d8de40` |
| Standardbuild | `C:\Temp\FUNTRACKS-SRC\build\windows-x64\Release\fun_tracks_recomp.exe` |
| Originalmedium | `C:\Temp\IGNITION\BLEIFUSSFUN.CUE` und `.BIN`, eine Datenspur und sechs Audiospuren |
| Windows-Paket | `out/funtracks/FunTracks-0.10.0-alpha-windows-x64.zip`, SHA-256 `324bb03113f9d734e40d57d98bba15297692869c211408f38687c418c7e163b7` |
| Lokaler Eigenbau | `out/funtracks/build/engine/Release/fun_tracks_recomp.exe` |

Der Klon enthält den vollständigen Quellstand des Hauptprojekts. Das optionale HD-Paket ist nur teilweise heruntergeladen. Die übrigen Bilder sind Git-LFS-Verweise. Das Referenz-Submodul `reference/decomp` war bei GitHub nicht abrufbar. Beide Windows-Builds funktionieren ohne diese Zusätze.

Die folgenden Befehle laufen vom LANcade-Projektverzeichnis aus. Der Entwicklungsbuild benötigt Visual Studio 2022 mit C++ und Windows-SDK, CMake ab 3.28 und beim ersten Konfigurieren Zugriff auf die vom Quellprojekt festgelegten Abhängigkeiten. Für die Tests und den Starter wird Node.js benötigt.

```powershell
./tools/funtracks/Prepare.ps1 -Download
cmake -S tools/funtracks -B out/funtracks/build -G "Visual Studio 17 2022" -A x64
cmake --build out/funtracks/build --config Release --target funtracks_dev --parallel 6
node --test tests/funtracks.test.mjs tests/dashboard-games.test.mjs tests/dashboard.test.mjs tests/presentation.test.mjs tests/readiness.test.mjs tests/room-options.test.mjs
node tools/funtracks/check.mjs start
node tools/funtracks/check.mjs 3d
node tools/funtracks/check.mjs lan
node tools/funtracks/check.mjs finish
```

[Prepare.ps1](../tools/funtracks/Prepare.ps1) prüft das ZIP, beide Dateien der mitgelieferten CD-Ausgabe und die ausführbaren Komponenten. Bei vorhandenem ZIP entfällt der Download. Einstellungen, Spielstände und Packs bleiben erhalten. Die Quell-EXE lässt sich unabhängig im Quellordner mit `cmake --preset windows-x64` und `cmake --build --preset windows-x64 --target fun_tracks_recomp` bauen.

## Was die Tests nachweisen

- **start** vergleicht die Simulationszeit, Fahrzeugzahl und Koordinaten aller 1.620 Bilder mit der mitgelieferten Referenz. Menü- und Palettenprüfsummen sind editionsabhängig.
- **3d** verlangt echte WebGPU-Bilder aus dem laufenden Rennen. **lan** prüft zwei Prozesse auf einem PC über 127.0.0.1 und unterschiedliche empfangene Positionen des jeweils anderen Fahrzeugs. Für die CD-Ausgabe bestätigt auch der Gast die Strecke. Der Host wartet entsprechend länger.
- **finish** fährt mit sechs automatisch gesteuerten lokalen Plätzen drei Runden auf Snakebyte Island. Die ersten Zeilen der Ergebnistafel können erscheinen, während noch Fahrzeuge unterwegs sind. [results.c](../tools/funtracks/results.c) wartet auf sechs vollständige Zieleinläufe bei sechs Startern. Der Beobachter ist auf lokale Einzelrennen beschränkt und protokolliert nur mit `LANCADE_FUNTRACKS_REPORT=1`. Das Quell-Repository bleibt unverändert.
- [report.mjs](../tools/funtracks/report.mjs) prüft die Sitzfolge und Platzierungen und erzeugt eine lokale HTML-Vorschau mit `Presentation` und `gameReport`. KI-Plätze bleiben bei der Platzvergabe erhalten. Profile, Anzeigenamen und Punkte werden aus der protokollierten Datei nicht übernommen. Ein Abbruch erzeugt keine erfundene Platzierung. Das Protokoll ist kein vertrauenswürdiger Nachweis für eine Online-Wertung.

## Eigene Inhalte im separaten 3D-Entwicklungsstart

In der integrierten Rennansicht ersetzt Snakebyte Island lokal Asphalt, Randmarkierungen, Startbanner, Teile der Küste, Wasser und Palmen durch prozedural erzeugte Materialien und Geometrie. Kollisionsflächen, Streckenverlauf und Originaldateien bleiben unverändert. Unbekannte Texturbelegungen, Gebäude, Fahrzeuge und weitere Objekte verwenden weiterhin Originaldaten. Das nachfolgende 3D-Texturpaket wirkt nur im separaten Renderer.

Das leere Austauschverzeichnis liegt unter `out/funtracks/play/packs/LANcade/`. Verwende bei aktiviertem 3D-Renderer die Texturauswahl in den Grafikoptionen oder setze bei geschlossenem Spiel `texture_pack=LANcade` in `fun_tracks_recomp.ini`. Mit `texture_pack=none` kehrst du zu den Originalen zurück. Fehlende Grafiken stammen weiter vom lokalen Medium.

Für einen ersten Austausch eignet sich eine eigene PNG-Texturseite unter `CARS/Cars.tex/00.png`. Für einzelne Teilflächen sind Lage und Größe im Dateinamen kodiert. Das Quellprojekt dokumentiert die Struktur in `docs/TEXTURE_PACKS_PLAN.md` und liefert `tools/dump_textures.py` und `tools/dump_interface.py` für die lokale Zuordnung. Referenzexporte bleiben privat. Für eigene Dateien Herkunft und Freigabe einzeln dokumentieren. Modelle, Streckengeometrie, Kollisionen, Audio und Videos brauchen separate Austauschwege. Ein Texturpaket allein hebt die Abhängigkeit von der CD nicht auf.
