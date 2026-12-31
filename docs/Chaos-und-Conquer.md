# Chaos & Conquer

**Konzept für ein Echtzeitstrategiespiel in LANcade · Schwerpunkt Mehrspieler**

**Ab drei Spielern** bietet die Lobby [Jeder gegen jeden und Teamspiel](#3-wer-spielt-mit-wem) an. Jeder Spieler startet mit einem eigenen Hauptquartier, eigenen Truppen und eigener Produktion. Eine Partie mit zwölf Spielern hat zwölf Hauptquartiere, auch im 6 gegen 6.

Mira schickt ihre Schützentrupps zur Fahrzeugfabrik am Nordkai. Jo erreicht den Kreis kurz danach. Im freien Gefecht verhindern die beiden gegenseitig die Übernahme. Im Teamspiel sichert Jo die Zufahrt, während Mira die Fahrzeugfabrik erobert und den ersten MG-Buggy baut. Dann meldet Jo einen Angriff auf sein Hauptquartier und Mira muss entscheiden, ob sie den MG-Buggy zurückschickt.

Die folgenden Startanweisungen gelten für die lokale Windows-Version. Die [Empfehlungen zum Wettbewerb](chaos-conquer/Wettbewerb.md) ergänzen die Spielregeln um Vorschläge für Spieltests.

## Spielbarer LAN-Prototyp mit persönlichen Hauptquartieren

**Kantenschrott**, Entwurf 09 aus der [Stilgalerie](chaos-conquer/index.html), ist die Grundlage für die 3D-Modelle von Stahlhafen. Das Szenario heißt **Wasteland Wreckers**. Das Spiel ist unter `chaosconquer` im freien LAN-Spiel registriert. Die folgenden Konzeptabschnitte beschreiben auch Ausbauziele.

[**Stahlhafen · Karte, Laufzeiten und Gefechtsfeedback**](chaos-conquer/Gefechte.md) dokumentiert die frühere Karte mit zwei gemeinsamen Hauptquartieren. [Animationen und Finale ansehen](chaos-conquer/stahlhafen-finale.webm) · [Wettbewerb und Wiederspielwert](chaos-conquer/Wettbewerb.md). Der Abschnitt enthält auch die Waffenwerte und die Regeln für Deckung, Treffer, Alarme und Ton.

![Stahlhafen im Windows-Build mit zwölf persönlichen Hauptquartieren](chaos-conquer/stahlhafen-stadt.jpg)

**Landschaft und Wetter.** Die Raumleitung wählt in der Lobby unter **Kartentyp** die Landschaft. **Wetter** und **Tag-Nacht-Wechsel** lassen sich unabhängig schalten. Standard ist die Wüste bei klarem Tageslicht. Alle drei Varianten haben dieselben Startplätze, Straßen, Deckungsflächen und Kampfregeln. Die Baumgruppen stehen auf vorhandenen Hindernissen.

| Kartentyp | Wetter | Vorschau aus dem 3D-Spiel |
| --- | --- | --- |
| Wüste | Sandsturm | [Tag](chaos-conquer/wueste-tag.jpg) · [Nacht](chaos-conquer/wueste-nacht.jpg) |
| Wald und Wiesen | Regen | [Tag](chaos-conquer/wald-tag.jpg) · [Nacht](chaos-conquer/wald-nacht.jpg) |
| Schneelandschaft | Schneefall | [Tag](chaos-conquer/schnee-tag.jpg) · [Nacht](chaos-conquer/schnee-nacht.jpg) |

**Nachtbeleuchtung.** Straßen, Werften und Wasser wechseln nachts in kräftige Blautöne. Auf Infanterie und Fahrzeuge wirkt die Nachtfärbung zu 50 Prozent. Fenster, Hafenlampen und Fabriktore beleuchten ihre Umgebung. Die [Helmlampen und Scheinwerfer](chaos-conquer/scheinwerfer.jpg) folgen der Ausrichtung der Figuren und Fahrzeuge. Für die vielen gleichzeitigen Lichtquellen wird das Licht auf die Szene projiziert. Einzelne Lampen werfen keine eigenen Schlagschatten.

**Wetter in Bewegung.** [Kameraschwenk und Zoom in allen drei Landschaften](chaos-conquer/stahlhafen-wetter.webm) zeigen die drei unterschiedlich schnellen Tiefenebenen. Die nahen Partikel bewegen sich beim Schwenken stärker als die fernen. Regenringe bleiben auf dem Boden verankert.

Ein Lichtzyklus dauert vier Spielminuten. Die Runde beginnt mittags, nach einer Minute dämmert es und nach zwei Minuten ist es Nacht. Nach drei Minuten geht die Sonne wieder auf.

Bei aktivem Wetter sind die ersten 15 bis 24 Spielsekunden klar. In jedem 80-Sekunden-Abschnitt zieht eine Wetterfront durch. Sie dauert 24 bis 34 Sekunden und baut sich jeweils fünf Sekunden lang auf und ab. Zwischen den Fronten bleibt die Sicht mindestens 37 Sekunden lang frei. Der Server bestimmt den Ablauf zu Rundenbeginn. Licht und Wetter folgen der gemeinsamen Spielzeit, auch beim Zuschauen und Wiedereinstieg.

Mit zunehmender Wetterstärke werden die Sandböen, das Prasseln der Regentropfen oder der gedämpfte Wind im Schnee lauter. Bei klarem Wetter verstummen sie. Bei zwei von drei Regenfronten hellt ein einzelner Blitz die Hafenstadt kurz auf. Nach 0,9 bis 2,2 Sekunden folgt der Donner. Die persönliche Option für reduzierte Effekte blendet Blitze und bewegte Wetterpartikel aus. **Ton an/aus** schaltet die Wettergeräusche zusammen mit den anderen Spieleffekten.

**Umgebungsgeräusche.** Auch bei klarem Wetter ist der Hafen zu hören. Kleine Wellen schlagen gelegentlich gegen den Kai. Dazu kommen je nach Landschaft und Tageszeit unterschiedliche Geräusche aus wechselnden Richtungen.

| Landschaft | Tagsüber | Nachts |
|---|---|---|
| Wüste | Trockener Wind und klirrende Hafenketten | Wasser am Kai und Grillenzirpen |
| Wald und Wiesen | Blätterrauschen und Vogelrufe | Insekten und Eulenrufe |
| Schneelandschaft | Kühler Wind und Rabenrufe | Tiefer Wind und knackendes Eis |

In der Dämmerung gehen die beiden Klangkulissen ineinander über. Ohne Tag-Nacht-Wechsel bleibt die Tageskulisse aktiv. Bei starkem Wetter wird der Hintergrund leiser und einzelne Rufe und Hafengeräusche setzen aus. Die Sounds entstehen lokal in Stereo und folgen **Ton an/aus**.

Der Kartenausschnitt bestimmt, was du hörst. Am Kai schlagen Wellen ans Ufer und tagsüber rufen Möwen. In der Nähe von Fabriken laufen Motoren und Pressen. Neutrale Gebäude sind leiser, zerstörte verstummen. In Baumgruppen treten die Naturgeräusche hervor. Beim Schwenken wandert der Ton im Stereobild mit den Geräuschquellen. Beim Herauszoomen wird die Umgebung leiser.

1. LANcade starten und im LAN eine Party öffnen. Die übrigen Spieler treten derselben Party bei. In der Spielauswahl **Chaos & Conquer** öffnen und die Mitspieler einladen.
2. Mit zwei Plätzen startet ein Duell. Ab drei Plätzen ist **Jeder gegen jeden** voreingestellt. Für ein **Teamspiel** die Anzahl der Teams auswählen und bei Bedarf in der Spielerliste einzelne Mitglieder zuordnen oder tauschen. **Neu verteilen** gleicht die Größen an. Für ein 2 gegen 2 mit zwei Menschen zweimal **+ Bot** und anschließend **Teamspiel** wählen. **Auffüllen** belegt alle zwölf Plätze.
3. Die Startplätze in der Vorschau prüfen und 4, 8 oder 12 Minuten wählen. Für die Revanche kann die Raumleitung **Startbuchten wechseln** aktivieren. Wenn alle bereit sind, startet sie das Gefecht.
4. Links auswählen oder einen Rahmen ziehen. Rechts auf einen Kreis klicken, um ihn einzunehmen. Für Angriffe auf das Hauptquartier direkt auf das Gebäude klicken. Die Schützentrupps können mit Rechtsklick einen freien MG-Buggy besetzen. **G** wählt die eigene Armee und **X** hält ausgewählte Trupps an.
5. Mit **WASD**, mittlerer Maustaste oder der Minikarte die Kamera bewegen. **M** öffnet die Übersicht und kehrt zum vorherigen Ausschnitt zurück. **H** springt zum eigenen Hauptquartier, **Leertaste** zur dringendsten Meldung. Das Mausrad zoomt. Mit **Strg + Mausrad** kippst du die Kamera von der Draufsicht bis 58°. Die Neigung bleibt auf diesem Gerät gespeichert. **Ton an/aus** schaltet die Spieleffekte um.
6. Mit **P** markieren. Linksklick bedeutet Angriff, Umschalt-Klick Gefahr, Rechtsklick Hilfe und ein Klick auf die Minikarte Halten. Im freien Gefecht bleiben Markierungen privat. Im Team ruft **F** Hilfe am eigenen Hauptquartier. **Bereich** zeigt an, welche Stelle du sicherst.
7. Eine eigene Fabrik anklicken und den nächsten Typ wählen. Ein Wechsel setzt die geleistete Arbeit zurück. Umschalt-Klick merkt Aufträge vor. Der Sammelpunkt gilt für neue Einheiten. Am Transportkran einen Fußtrupp im Kreis abstellen und beim ausgewählten Transportkran **Übersetzen** drücken. Bei einem verbündeten Transportkran muss der Besitzer die Überfahrt bestätigen.

**Stand der Erprobung.** Drei, vier, sechs und zwölf getrennte WebSocket-Spieler wurden lokal getestet, bei vier zusätzlich ein Zuschauer. Browser-Tests mit zwei Menschenplätzen und zwei oder zehn Bots prüfen das Gefecht, die Siegerehrung und die Rückkehr zur Aufstellung. Der Test auf mehreren physischen LAN-Geräten und das Balancing mit echten Teams stehen aus. Party-Serien, Live-Bewertungen und Live-Ergebnisse für LANdash sind für diesen Prototyp deaktiviert. Die Übertragung wurde mit synthetischen Profilen gegen eine simulierte Gegenstelle geprüft.

**Quellcode und Tests.** [Simulation](../app/games/chaosconquer/world.mjs), [Spielraum](../app/games/chaosconquer/index.mjs), [3D-Modelle](../app/public/chaosconquer/models.js), [Spielkamera](../app/public/chaosconquer/scene.js), [Regel- und Netzwerktests](../tests/chaosconquer.test.mjs), [Browser-Test](../tests/chaosconquer-browser.cjs).

## 1. Was wir aus den drei Projekten mitnehmen

| Referenz | Beobachtung | Entscheidung für Chaos & Conquer |
| --- | --- | --- |
| [z-rust](https://github.com/retro-gaming-tools/z-rust) und [Original-Spielguide, S. 2–3](https://www.lamaisonbleue.net/infos/z/Z-Single_Player_Game_Guide.pdf#page=2) | Schnelle Auswahl, sichtbare Fronten und die Übernahme fast fertiger Aufträge prägen die Gefechte. | Offene Karte, Minikarte mit Befehlen, sichtbarer Baufortschritt und sofortige Entscheidungen ab dem Start. |
| [OpenZ 1.7](https://github.com/playopenz/OpenZ/releases/tag/v1.7) | Eine vom Renderer getrennte Simulation macht Produktion, Wege und Kampf einzeln prüfbar. Die Reihenfolge von Fertigstellung und Eroberung entscheidet Grenzfälle. | Feste Serverzeitschritte, automatisierte Tests mit kleinen Karten und eine verbindliche Reihenfolge. |
| [Zod Engine](https://sourceforge.net/projects/zod/files/zod_engine/) | Mehrere Menschen teilen eine Armee. Das Team erhält Befehle, alle sehen die Bewegung. Gleichzeitige Eingaben und umkämpfte Flaggen können zu ständigem Wechsel führen. | Persönliche Armeen, getrennte Ansichten, eindeutige Eroberungsregel und vollständiger Wiedereinstieg. |

Die drei Projekte dienen als technische Referenzen. Spielcode, Karten, Namen der Figuren, Grafik und Ton entstehen eigenständig. Die konkreten Formeln von OpenZ und Zod sind kein gesicherter Nachweis für interne Regeln des Originals.

## 2. Stahlhafen an der Flussmündung

Im Westen zwängt sich der Fluss unter zwei alten Straßenbrücken hindurch. Weiter östlich haben die Werften tiefe Becken in die Ufer geschnitten. Auf vier Inseln stehen Maschinenhallen, die alte Panzerfabrik, der Quarantänekai und die Zollspeicher. Hinter dem letzten Kai beginnt das offene Meer.

**Wege durch die Stadt.** Wer von der Blechstadt am Südufer zur Rostwerft will, kann weit im Westen übersetzen und den Inselkämpfen ausweichen. Die Brücke an der Maschineninsel führt schneller zur Panzerfabrik. Von Osten erreicht man sie über den Quarantänekai. Kräne bieten weitere Überfahrten für einzelne Trupps. Sie sind neutral, eroberbar und bringen keine Sektorpunkte. Nur die Panzerfabrik baut Kampfpanzer.

**Duell am alten Fähranleger.** Auf 356 × 240 Metern liegen Hauptquartier West an der Rostwerft und Hauptquartier Ost an der Walzstraße. Zwei schmale Holzstege führen Fußtrupps direkt auf die Insel der Panzerfabrik. Fahrzeuge müssen über die Straßenbrücken der Nachbarinseln fahren. Wer den Transportkran Nord oder Süd erobert, kann einen Trupp am anderen Flussufer absetzen und die Panzerfabrik umgehen. Beide Hauptquartiere starten mit einer nahen neutralen Kaserne, einer Fahrzeugfabrik und einem herrenlosen MG-Buggy.

[Duell in der Übersicht](chaos-conquer/stahlhafen-duell.jpg) · [Holzstege und Straßenbrücken](chaos-conquer/stahlhafen-stege.jpg) · [Grundriss des Fährviertels](../app/public/chaosconquer/ferry.js)

**Spielerzahl.** Für jede Besetzung von zwei bis zwölf gibt es einen eigenen [Plan der HQ-Standorte](../app/public/chaosconquer/plots.js). Die Stadt wächst bis auf 932 × 628 Meter. Im Dreiergefecht starten die Parteien an der Rostwerft im Nordwesten, am Gleisfeld im Nordosten und auf der Funkhöhe im Süden. Bei zwölf Spielern kommen unter anderem Kalkbruch, Kohlerevier, Abwrackkai und Pumpwerk ins Spiel.

**Auftakt.** Jedes Hauptquartier hat direkte Zufahrten zu einer neutralen Kaserne und einer neutralen Fahrzeugfabrik. Diese liegen näher am eigenen Tor als an jedem gegnerischen. Auf der Zufahrt zur Fahrzeugfabrik wartet nach 72 Metern ein herrenloser MG-Buggy. Wer einen Schützentrupp zur Übernahme schickt, kann mit dem zweiten Trupp die Kaserne sichern oder um einen der Übergänge kämpfen. Mit der Panzerfabrik gibt es insgesamt zweimal so viele wertbare Sektoren wie Spieler plus einen.

**Anmarschzeiten zur Panzerfabrik** in Sekunden ab HQ-Tor, jeweils schnellster und langsamster Startplatz. Der [Kartentest](../tests/chaosconquer.test.mjs) nutzt die Wegsuche mit Straßenbonus, Fahrzeugbreite und den Bewegungsschritten der Simulation. Er misst freie Wege ohne Kampf, Gruppenbefehle oder Kranfahrt.

| Spieler | Schützentrupp | MG-Buggy |
| ---: | ---: | ---: |
| 2 | 25,10–26,00 | 19,00–19,15 |
| 3 | 43,70–45,80 | 31,90–32,20 |
| 4 | 46,05–47,90 | 33,40–34,20 |
| 5 | 50,55–51,80 | 36,75–37,75 |
| 6 | 56,35–58,20 | 40,80–42,00 |
| 7 | 59,65–61,85 | 42,95–44,15 |
| 8 | 63,40–65,70 | 46,45–47,85 |
| 9 | 68,15–71,45 | 48,85–50,70 |
| 10 | 72,05–74,40 | 51,40–53,05 |
| 11 | 77,85–79,65 | 55,95–57,95 |
| 12 | 81,85–84,80 | 58,60–60,80 |

Im Duell brauchen Schützentrupps von beiden Toren 11,80 Sekunden zur Kaserne und MG-Buggys 10,80 Sekunden zur Fahrzeugfabrik. Auf allen Stadtplänen brauchen Schützentrupps vom Tor zur Kaserne 11,70 bis 11,90 Sekunden und MG-Buggys zur Fahrzeugfabrik 10,75 bis 10,85 Sekunden. Die Spannweite zur Panzerfabrik bleibt je Karte und Einheit unter fünf Prozent. Die nächste fremde Hauptbasis liegt mindestens 25 Meter weiter von der jeweiligen Startkaserne und Fahrzeugfabrik entfernt als das eigene Tor, gemessen in Luftlinie. Die [erste Auswertung](chaos-conquer/Stahlhafen-Balancing.md) erfasst alle Spielerzahlen. Die [Nachmessung für 2, 5 und 8 Spieler](chaos-conquer/Stahlhafen-Nachmessung.md) zeigt die Ergebnisse nach der zweiten Anpassung der Fabrikstandorte.

**Kantenschrott.** Am alten Fähranleger und an der südlichen Bahnstrecke stehen mehrstöckige Arbeiterhäuser. In den Hafenbecken liegen Frachter und Schwimmkräne, auf den Kais stehen Werkhallen mit Sägezahndächern. Lager, Halden und Höfe blockieren Bewegung und direkte Schüsse. Gleise und Fahrspuren bleiben passierbar. Der Name des Viertels steht unter der Minikarte.

[Viererkarte](chaos-conquer/stahlhafen-vier.jpg) · [Zwölferkarte](chaos-conquer/stahlhafen-stadt.jpg) · [Blechstadt](chaos-conquer/stahlhafen-blechstadt.jpg) · [Innenhafen](chaos-conquer/stahlhafen-innenhafen.jpg)

## 3. Wer spielt mit wem?

**Pro belegtem Platz gibt es genau ein Hauptquartier, eine eigene Armee und eine eigene Produktion.** Das gilt auch für Bots. Eine Allianz regelt, wer sich unterstützt und gemeinsam gewinnt. Die Befehlsrechte bleiben beim jeweiligen Spieler.

| Modus | Besetzung | Gegner und Verbündete | Wertung |
| --- | --- | --- | --- |
| Duell | 2 | Zwei eigenständige Gegner | Einzelrang |
| Jeder gegen jeden | 3–12 | Jeder andere Platz ist feindlich. Es gibt keine festen Bündnisse. | Einzelrang für jeden Platz |
| Teamspiel | 3–12 | Zwei oder mehr feste Teams. Mindestens ein Team hat mehrere Mitglieder. | Gemeinsamer Rang je Team |

Ab drei belegten Plätzen ist **Jeder gegen jeden** die Vorauswahl. Die Raumleitung kann vor dem Bereitmelden auf **Teamspiel** umstellen, die Teams bilden und Bots ausdrücklich hinzufügen. Zuschauer belegen keinen Startplatz. Ein Platzwechsel setzt die Bereitschaft zurück. Mit dem Countdown stehen Startplätze, Besitzer und Bündnisse fest.

| Beispiel | Jeder gegen jeden | Teamspiel |
| --- | --- | --- |
| 3 Menschen | Drei Hauptquartiere, jeder hat zwei Gegner | 2 gegen 1 nach bewusster Wahl. Optional vierter Platz mit Bot für 2 gegen 2 |
| 4 Menschen | Vier unabhängige Parteien | 2 gegen 2 mit vier Hauptquartieren |
| 6 Menschen | Sechs unabhängige Parteien | Etwa 3 gegen 3 oder drei Zweierteams |
| 12 Menschen | Zwölf unabhängige Parteien | Etwa 6 gegen 6, drei Viererteams, vier Dreierteams oder sechs Zweierteams |

Die automatische Aufteilung strebt gleich große Teams an. Bei ungleichen Teams zeigt die Lobby die Zahl der Menschen, Bots und Hauptquartiere je Team. **Zwei gegen eins bedeutet tatsächlich zwei Hauptquartiere gegen eines.** Es gibt keinen versteckten Ausgleich. Wer eine symmetrische Runde möchte, kann die Seiten neu einteilen, einen Bot bestätigen oder das freie Gefecht wählen.

### Befehle und Zusammenarbeit

- **G** und **Meine** erfassen nur die eigenen Verbände. Ein Klick auf eine andere Einheit zeigt Besitzer, Zustand und Zugehörigkeit. Auch nach Ablauf beliebiger Zeit kann niemand fremde Trupps bewegen, stoppen oder übernehmen.
- Nur der Besitzer legt Bauliste, Sammelpunkt und Einsatz seines Krans fest. Ein verbündeter Fußtrupp kann per Ping eine Überfahrt anfragen. Der Truppbesitzer wählt den Transportkran mit seinem festen Ziel am anderen Ufer, der Kranbesitzer bestätigt die Fahrt. Für eigene Trupps genügt ein Befehl.
- Verbündete dürfen einander decken, Fahrzeuge und intakte oder stillgelegte Außenanlagen reparieren und eine Torbesetzung unterbrechen. Freundbeschuss und die Eroberung verbündeter Anlagen sind ausgeschlossen. Jeder behält seine eigenen Einheiten.
- Im Team stehen Angriff, Verteidigung, Gefahr und Hilfe als Pings bereit. Im freien Gefecht bleiben persönliche Kartenmarkierungen privat. Freiwillige Einsatzbereiche ergänzen die Absprache. Es gibt keine festen Rollen.
- **H** springt zum eigenen Hauptquartier. Die Leertaste priorisiert das eigene Tor, dann bedrohte verbündete Tore und schließlich andere Gefechte. Alle HQ-Symbole zeigen ein Spielerkürzel und eine Nummer. Ein zusätzlicher Ring kennzeichnet das Team. Eine eigene Kontur hebt die selbst steuerbaren Einheiten hervor. Im freien Gefecht wird der eigene Platz in der Rangliste fest angezeigt.

### Beispiel einer gemeinsamen Verteidigung

Mira und Jo spielen gegen Kim und Alex. Kim schickt Schützentrupps in Miras Tor. Jo fährt einen MG-Buggy in den Kreis und stoppt die Besetzung. Mira setzt den Sammelpunkt ihrer Kaserne vor ihr Hauptquartier. Jo kann ihren Auftrag weder ändern noch die neuen Schützentrupps abziehen. Fällt Miras Hauptquartier später trotzdem, läuft die Partie mit Jos Hauptquartier weiter. Das Duo kann weiterhin gemeinsam gewinnen.

## 4. Regeln für umkämpfte Sektoren

Jede Anlage hat zu jedem Zeitpunkt höchstens einen Besitzer. Das Team erhält die Sektorwertung, der einzelne Besitzer erhält die Produktion. Im freien Gefecht fallen beides und die Befehlsgewalt beim selben Spieler zusammen.

1. Ein Fußtrupp oder ein bemanntes Fahrzeug muss 1,5 Sekunden ununterbrochen am Mast stehen. Leere Fahrzeuge, transportierte Trupps und Geschütze zählen nicht. Mehr Verbände verkürzen die Zeit nicht.
2. Sind mehrere feindliche Parteien im Kreis, fällt der Fortschritt auf null. Auch wenn der Besitzer gar nicht vor Ort ist, blockieren sich zwei seiner Gegner gegenseitig. Besitz und Produktion bleiben bis zur tatsächlichen Übernahme erhalten.
3. Treffen Verbündete gemeinsam ein, zählt die längste ununterbrochene Anwesenheit **eines Spielers** seit Beginn des ungestörten Versuchs. Dessen Kürzel erscheint am Ring. Wer den Kreis mit allen eigenen Einheiten verlässt, verliert seinen Fortschritt. Der anwesende Partner behält seine selbst erreichte Zeit. Bei exakt gleichem Eintritt entscheidet ein vor der Runde festgelegter, zwischen Gleichständen rotierender Vorrang.
4. Eine eroberte Anlage gehört dem erfolgreichen Spieler. Ein Partner kann sie verteidigen und reparieren. Bloßes Betreten wechselt den Besitzer innerhalb eines Teams nie.
5. Die Anlage behält den aktuellen Typ und die geleistete Arbeit. Vorgemerkte Aufträge, Sammelpunkt und alte Bearbeitungsrechte entfallen. Ist eine Einheit im selben Simulationsschritt fertig, erhält sie der bisherige Besitzer. Bereits ausgegebene Einheiten behalten ihren Besitzer. Ein leerer MG-Buggy gehört nach dem Einsteigen dem Besitzer des Schützentrupps.

**Beispiel.** Mira erreicht eine neutrale Fahrzeugfabrik eine halbe Sekunde vor Jo. Im freien Gefecht blockieren sie sich, solange beide im Kreis stehen. Im selben Team erhält Mira die Fahrzeugfabrik nach insgesamt 1,5 Sekunden. Verlässt sie den Kreis nach einer Sekunde, muss Jo noch eine Sekunde vor Ort bleiben. Sein Team erhält dann den Sektor und er den nächsten MG-Buggy.

### Kartendetails

Im [Vorher-nachher-Vergleich](chaos-conquer/stahlhafen-boden.html) kannst du die Texturen in allen drei Landschaften bei identischem Bildausschnitt vergleichen. In der Nahansicht zeichnet das Spiel den Boden in bis zu neun Kacheln mit bis zu 64 Texturpixeln pro Meter. Markierungen enden an Einmündungen. Schienenbefestigungen, Fahrspuren, Betonkanten, Sand, Gras und Schnee bleiben beim Schwenken an ihrer Position. Die Übersicht verwendet eine eigene Textur. Die befahrbaren Flächen, Deckung und Wegfindung bleiben dabei gleich.

### Armeezusammenstellung und Produktion

![Die fünf Gebäude und fünf Einheitentypen von Stahlhafen](chaos-conquer/stahlhafen-modelle.png)

In der [Draufsicht](chaos-conquer/stahlhafen-modelle-oben.png) erkennst du das Hauptquartier an der Funkantenne und der Satellitenschüssel. Zwei Winkel markieren das gewölbte Dach der Kaserne. Die Fahrzeugfabrik trägt einen Schraubenschlüssel, die Panzerfabrik ein Kettenfahrwerk mit Turm zwischen den Schornsteinen. Am Transportkran hängt ein schwarz-gelb gestreifter Lastbalken. Die Modellübersichten zeigen die Spielfiguren zur besseren Lesbarkeit in unterschiedlichen Maßstäben.

| Einheit | Bezugsort | Grundzeit | Stärke und Gegenmittel |
| --- | --- | ---: | --- |
| Schützentrupp | Hauptquartier oder Kaserne | 12 s | Dreiertrupp zum Einnehmen und Besetzen leerer Fahrzeuge. Verwundbar auf offener Straße. |
| Flammenwerfer | Kaserne | 20 s | Infanterie mit kurzer Reichweite und hohem Schaden gegen Panzerung. MG-Buggys können Abstand halten. |
| MG-Buggy | Fahrzeugfabrik | 18 s | Offener Käfig, breite Reifen. Schnell, wirksam gegen Fußtrupps. Schwach gegen schwere Ziele. |
| Reparaturwagen | Fahrzeugfabrik | 22 s | Werkstattwagen mit gelbem Greifarm und Schraubenschlüssel auf dem Dach. Repariert Fahrzeuge und Gebäude vor Ort. Braucht Schutz. |
| Kampfpanzer | Panzerfabrik | 30 s | Breite Ketten, gepanzerter Turm und schwere Kanone. Langsame, sichtbare Geschosse gegen Gebäude und Fahrzeuge. Fußtrupps können seitlich ausweichen. |

**Startwerte.** Jeder Platz erhält ein Hauptquartier mit 1.500 LP, zwei Schützentrupps und einen MG-Buggy. Ein Spieler führt zunächst höchstens zwölf Verbände. Ein Dreiertrupp zählt einmal. Bei vollem Limit ruht die Ausgabe bis wieder Platz frei ist. Jede Fabrik wiederholt ihren aktiven Typ und hat zwei freie Vormerkplätze. Eine Produktion erzeugt immer einen Verband für den aktuellen persönlichen Eigentümer.

**Produktion.** Als erster Testwert gilt pro Sekunde `(1 + 0,30 × persönlich gehaltene Sektoren / alle wertbaren Sektoren) × (0,5 + 0,5 × verbleibender LP-Anteil)`. Bei null LP ruht die Produktion. Die Fabriken der Verbündeten zählen nur für die gemeinsame Wertung. Ein großes Team erhält keinen zusätzlichen Geschwindigkeitsbonus allein durch seine Größe. Für das Balancing vergleichen wir diese Kurve mit einer Variante ohne Tempobonus.

**[Produktion im Spiel ansehen](chaos-conquer/stahlhafen-produktion.webm)** · 16 Sekunden aus vorbereiteten Spielsituationen in Stahlhafen

Am Gebäude zeigen ein Symbol und ein geteilter Balken, was gerade entsteht und wie weit der Auftrag ist. Beim Heranzoomen oder Auswählen erscheinen der Einheitenname und die Prozentzahl. Vormerkungen sieht nur der Besitzer. Bei vollem Einheitenlimit läuft der Auftrag bis zum Ende. Dann stehen die Maschinen still und das Schild zeigt orange **Ⅱ LIMIT**, bis wieder Platz frei ist.

| Gebäude | Woran du den laufenden Auftrag erkennst |
| --- | --- |
| Hauptquartier | Die Radarschüssel dreht sich für den nächsten Schützentrupp. Kurz vor der Ausgabe öffnen sich die Stahltore. |
| Kaserne | Der Suchscheinwerfer schwenkt. Auf dem Dach fahren Gewehre für Schützentrupps oder Brennstoffflaschen für Flammenwerfer hoch. |
| Fahrzeugfabrik | Der Schweißkopf fährt über die Halle. Daneben bewegt sich das MG des Buggys oder der Greifarm des Reparaturwagens. |
| Panzerfabrik | Der Panzerturm schwenkt, der Ofen glüht und Funken fliegen aus dem Tor. |
| Transportkran | Während der Überfahrt zieht der Kran den Haken hoch und senkt ihn wieder. Danach zählt das Schild die Wartezeit bis zur nächsten Fahrt herunter. |

Bei reduzierten Effekten bleiben die Erkennungsmerkmale und die Fortschrittsanzeige sichtbar. Die Maschinen halten ihre Position und der Funkenflug entfällt.

**[Produktionsgeräusche mit Kamerafahrten](chaos-conquer/stahlhafen-werkstatt.webm)** · Die Hörprobe zeigt vorbereitete Auftragswechsel im Spiel. Für den Vergleich ist nur die Produktionsspur zu hören.

Im Hauptquartier und in der Kaserne hörst du für Schützentrupps erst die Gewehrverschlüsse und dann die Stiefel auf der Rampe. Bei Flammenwerfern folgen auf das Füllen der Druckflaschen kurze Brennertests. Beim MG-Buggy wechselt die Werkstatt vom Schweißen zum Motorprobelauf, beim Reparaturwagen vom Druckluftschrauber zur Hydraulik. Die Panzerfabrik wechselt von der Presse zum Kettenlauf. Am Transportkran hörst du beim Anheben und Absenken die Seilwinde.

Die Mischungsverhältnisse folgen dem Baufortschritt. Beim Scrollen wandert der Klang im Stereobild, beim Herauszoomen wird er leiser. Bis zu vier Anlagen sind gleichzeitig zu hören. Zerstörte und neutrale Gebäude sowie fertige Aufträge am Einheitenlimit bleiben stumm. Mit **Ton aus** verstummen auch die Maschinen.

### Bewegung und Kampf

**[Bewegungsgeräusche aller fünf Einheitentypen anhören](chaos-conquer/stahlhafen-bewegung.webm)** · Die Hörprobe zeigt die Einheiten einzeln auf derselben Straße. Beim Kampfpanzer fährt die Kamera heraus und wieder heran. Für den Vergleich ist nur die Bewegungsspur eingeschaltet.

Die drei Truppmitglieder laufen mit versetzten Schritten. Beim Flammenwerfer klappert das Tragegestell. Der MG-Buggy hat einen höher drehenden Motor als der Reparaturwagen, bei dem auf Unebenheiten Werkzeug scheppert. Beim Kampfpanzer schlägt jedes Kettenglied hörbar am Antriebsrad an.

Schrittfolge, Motordrehzahl und Kettenlauf folgen der tatsächlichen Geschwindigkeit. Beim Scrollen wandert der Klang im Stereobild und beim Herauszoomen wird er leiser. Bis zu acht bewegte Verbände sind gleichzeitig im Vordergrund zu hören. Beim Halt, während einer Kranfahrt und bei ausbleibenden LAN-Daten blenden die Bewegungsgeräusche aus.

Der Server berechnet die Wege mit A* auf vorberechneten, nach Fahrzeit gewichteten Rastern. Der Kartentest vergleicht von jedem Hauptquartier aus die Wege zu Kaserne, Fahrzeugfabrik und Panzerfabrik. Fußtrupps und Fahrzeuge haben getrennte Raster mit unterschiedlichem Randabstand. Straßen sind schneller. Ziele einer Gruppe verteilen sich auf benachbarte freie Felder. Für die ersten Tests bleiben Brücken intakt. Zerstörbare Brücken, zusätzliche Geschütze und gezielte Fahrertreffer kommen erst nach stabilen Wegfindungs- und Gefechtstests.

Trupps verteidigen sich selbst. Ein direkter Marsch zur Flagge hat Vorrang vor dem Verfolgen eines Gegners. Ein Angriffsbefehl verfolgt das Ziel bis zu einer begrenzten Entfernung. Schnelle Waffen prüfen Reichweite und Sichtlinie, schwere Geschosse treffen nach Flugzeit an einem vorher bestimmten Ort. Freundliche Einheiten verursachen einander im ersten Stand keinen Schaden. Einheiten auf der gesamten Karte sind sichtbar. Befehlslinien, Sammelpunkte und Baulisten sind nur für den Besitzer sichtbar. Pings gehen nur an Verbündete. Der aktuelle Bau und sein Fortschritt sind öffentlich.

## 5. Sieg, Zeitlimit und Ausstieg

**Ein Hauptquartier fällt** durch Zerstörung oder fünf Sekunden ungestörte Torbesetzung durch feindliche Infanterie. Nur ein angreifendes Bündnis darf dafür im Kreis stehen. Im freien Gefecht ist jeder Angreifer eine eigene Partei. Verteidiger, ihre Verbündeten oder eine weitere feindliche Partei unterbrechen die Besetzung. Ein geräumtes Tor beginnt wieder bei null.

**Ausscheiden.** Der Besitzer des gefallenen Hauptquartiers scheidet regulär aus. Seine Trupps werden entfernt, seine Außenanlagen werden neutral und pausieren bis zur nächsten Übernahme. Alle alten Aufträge verfallen. Der Angreifer erbt keine Armee. Ausgeschiedene dürfen zusehen. Bei einem Teamspiel bleiben sie für das gemeinsame Ergebnis berechtigt. Ein HQ-Verlust ist kein DNF.

**Lokale Explosion oder großes Finale.** Solange mehrere Parteien im Rennen sind, explodiert das betroffene Hauptquartier am Ort des Geschehens. Die übrigen Spieler behalten ihre Kamera und können weiter befehligen. Sie sehen eine kurze Meldung mit Besitzer und verbleibenden Gegnern. Erst die endgültige Entscheidung startet die gemeinsame Siegesanimation und Siegerehrung. Bei Zeitablauf oder Aufgabe explodiert kein intaktes Hauptquartier.

| Situation | Jeder gegen jeden | Teamspiel |
| --- | --- | --- |
| Sofortsieg | Genau ein Spieler hat noch ein aktives Hauptquartier. | Nur ein Team besitzt noch mindestens ein aktives Hauptquartier. |
| Zeitablauf nach 4, 8 oder 12 Minuten | Aktive Spieler nach eigenen Sektoren, dann HQ-Zustand in Prozent, dann eigenen Sektorsekunden ordnen. | Aktive Teams nach gemeinsam gehaltenen Sektoren, dann Anteil verbliebener an anfänglichen Hauptquartier-LP, dann gemeinsamen Sektorsekunden ordnen. Gefallene Hauptquartiere zählen mit null LP. |
| Schon ausgeschieden | Hinter den Überlebenden nach Ausscheidungszeit, späteres Ausscheiden steht höher. | Maßgeblich ist der Verlust des letzten Hauptquartiers im Team. Alle regulären Mitglieder teilen den Teamrang. |
| Gleichstand | Gleiche Werte oder Ausscheiden im selben Schritt ergeben denselben Rang. | Dieselbe Regel gilt zwischen den Teams. |

Alle Treffer, Torübernahmen und HQ-Verluste eines Schritts werden gemeinsam verrechnet. Fallen die letzten Hauptquartiere gleichzeitig, teilen sich die betroffenen Parteien Platz eins. Bleibt nach gleichzeitigen Verlusten eine dritte Partei übrig, gewinnt diese allein. Bei einem HQ-Verlust im letzten Schritt wird zuerst das Ausscheiden gewertet und dann die Zeitwertung angewendet.

**Abbruch und Rückkehr.** Bei Verbindungsverlust bleiben Sitz und Eigentum 60 Sekunden reserviert. Nach fünf Sekunden verteidigt ein Bot genau diesen Platz. Beim Wiedereinstieg erhält der Spieler seinen aktuellen Zustand und die alleinige Kontrolle zurück. Wird sein Hauptquartier in dieser Zeit zerstört, gilt das reguläre Ausscheiden. Endet die Partie vorher, gilt das reguläre Ergebnis.

**Aufgabe.** Bewusstes Verlassen eines aktiven Platzes oder Ablauf der Rückkehrfrist bedeutet persönliches DNF ohne Rang. Hauptquartier und Trupps gehen aus dem Spiel, Außenanlagen werden neutral. Die Partner spielen mit ihren eigenen Hauptquartieren weiter. Ein bereits regulär ausgeschiedener Spieler behält seinen Rang beim Verlassen der Zuschaueransicht. Ein von Beginn an als Bot besetzter Platz ist eine vollwertige Partei ohne menschliches Profil.

**Zuschauen und Abbruch.** Gäste und Ausgeschiedene haben nur die öffentliche Sicht und keinerlei Befehlsrechte. Sind keine Menschen mehr aktiv oder in der Rückkehrfrist, greift der gemeinsame Abbruchpfad. Die Raumleitung kann wechseln. Ein Ausfall des Serverprozesses erzeugt keinen erfundenen Sieger.

## 6. Umsetzung in LANcade

Das Spiel nutzt die bestehende Node- und WebSocket-Infrastruktur. Ein eigenes Modul unter `app/games/` führt die Simulation aus. Unter `app/public/` liegen Eingabe, Kamera, Darstellung und UI. Der Hostspieler schickt dieselben Befehle wie die Gäste. Die Simulation läuft unabhängig von der Bildrate einzelner Geräte.

**Eigentum und Bündnis trennen.** Jeder Sitz hat eine unveränderliche Spieler-ID, eine Hauptquartier-ID und eine Partei-ID. Im freien Gefecht bildet jeder Sitz eine eigene Partei. Im Teamspiel teilen sich Verbündete eine Partei-ID. Jede Einheit und jede Anlage trägt eine Besitzer-ID. Nur neutrale Anlagen und leere Fahrzeuge haben keinen Besitzer. Der Server prüft Befehle gegen den Besitzer und Feindschaft, Reparaturen und Sieg gegen die Partei. Zahlen für neutrale Objekte und Zuschauer dürfen sich mit keiner gültigen Spieler-ID überschneiden. Die Karte und die Parteien ergeben sich aus der Aufstellung.

| Bereich | Vorschlag |
| --- | --- |
| Raum | `index.mjs` mit `createGame`, `status`, `connect`, `watch`, `leave`, `leaderChanged` und `close`. Phasen `lobby`, `running`, `finished`. `playerIds` enthält echte Sitze. `lateJoin` bleibt aus. Ein zurückkehrender DNF-Sitz erhält auch bei bestehender Sitz-ID nur die öffentliche Sicht und keine Befehlsrechte. |
| Simulation | `world.mjs` verwaltet Zeit, Befehle, Gefechte, Produktion und Bots. `path.mjs` sucht Wege. `rules.js` enthält die gemeinsamen Kartendaten und Einheitenwerte. |
| Darstellung | Eine 3D-Engine rendert Gelände, Fahrzeuge, Menschen und Gebäude als räumliche Modelle. Three.js rendert lokal mit WebGL, orthografischer Schrägansicht und stufenlosem Zoom. Auswahlringe und Balken liegen über der Szene. Kamera und Effekte laufen lokal. |
| Netzwerk | Die Funktion `view` in `index.mjs` erstellt eine öffentliche Sicht, die Pings der eigenen Partei und eine private Ergänzung je Besitzer. Persönliche Befehlsquittungen gehen nur an den Absender. Orientierung an [Castle Carnage](../app/games/castle/index.mjs) und [view-broadcast.mjs](../app/view-broadcast.mjs). |

### Reihenfolge eines Simulationsschritts

1. Verbindungen und zulässige Befehle einsortieren, Konflikte auflösen. KI reicht ihre Aufträge über dieselbe Prüfung ein.
2. Einheiten bewegen, Kranfahrten abschließen, Geschosse und Schaden für alle Teams gemeinsam auswerten. Zerstörte Einheiten aus der Eroberungsprüfung entfernen.
3. Produktionsarbeit für den bisherigen Eigentümer buchen und fertige Einheiten ausgeben. Neu erzeugte Einheiten handeln ab dem nächsten Schritt.
4. Sektoren und HQ-Tore gleichzeitig auswerten. Besitzwechsel und neue Produktionsraten gemeinsam anwenden.
5. Sieg und Zeitlimit prüfen, Ergebnis gegebenenfalls einfrieren, Änderungen an Clients versenden.

**Startwerte für den Netzwerktest.** 20 Simulationsschritte pro Sekunde, zehn Zustandsmeldungen pro Sekunde bei Änderungen und alle zwei Sekunden ein vollständiger Abgleich. Bei 20 Schritten pro Sekunde entsprechen 1,5 Sekunden genau 30 Schritten. Der Server verwendet eine monotone Uhr mit Zeitakkumulator und begrenztem Nachholen. Unter Last sinkt zuerst die Versandhäufigkeit. Kampfschritte werden nicht übersprungen.

| Richtung | Inhalt | Verhalten |
| --- | --- | --- |
| Client → Server | Runde, Befehlsnummer, Aktion, Trupp-IDs, Ziel, optional Anhängen oder erwartete Fabrikversion | Spieler und Partei aus der aktiven Verbindung ableiten. Fremde Einheiten und Fabriken auch innerhalb des Teams ablehnen. Alte Runden, doppelte Befehle, unzulässige Ziele und Zuschauereingaben ablehnen. |
| Server → Absender | Befehlsnummer, angenommene und abgelehnte Trupps, Grund, wirksamer Schritt | Sofortiges lokales Zielzeichen, nach Bestätigung feste Befehlslinie. Abgelehnte Befehle verschwinden mit kurzer Erklärung. |
| Server → Besitzer | Befehlslisten, Sammelpunkte, Vormerkungen und Fabrikversionen | Keine fremden Auftragsdaten an Partner ausgeben. |
| Server → Verbündete | Pings und Hilferufe | Im freien Gefecht keine Übertragung an andere Spieler. |
| Server → alle | Runde, Schritt, Bezugsstand, Positionen, Geschosse, Schaden, Gebäude, Flaggen, Zeit und öffentliche Ereignisse | Client interpoliert die letzten Zustände mit etwa 100 ms Puffer. Effekte tragen Ereignis-IDs und laufen bei Wiederholung nur einmal. |
| Server → Rückkehrer | Kartenkennung und Version, aktueller vollständiger Zustand samt Geschwindigkeiten, Geschossen, Besitzfortschritt, Zeit, persönlichen Baulisten und eigenen gültigen Befehlen | Erst nach vollständigem Abgleich Eingaben erlauben. Alte Verbindung entwerten. Keine alten Klicks automatisch wiederholen. |

Bei fehlender Bezugsrevision, überlasteter Verbindung oder Wechsel der Perspektive folgt ein vollständiger Zustand. Die Endmeldung wird auch bei übersprungenen Zwischenbildern gesichert und beim erneuten Verbinden wiederholt. Ein ausbleibender Client darf den Simulationsfortschritt anderer Spieler nicht blockieren. Für den ersten kleinen Test sind vollständige Meldungen bei 10 Hz zulässig. Differenzmeldungen erst nach Messung ergänzen.

### KI und Bedienung

Jeder Bot führt ausschließlich seine eigene Basis und Armee. Er bewertet je nach Stärke alle 0,5 bis 4 Sekunden die Lage und reagiert im Team auf Hilferufe. Er teilt die ersten Trupps auf Kaserne und Fahrzeugfabrik auf und wartet im Eroberungskreis, bis die Flagge wechselt. Bei einem Angriff auf das eigene Tor hat dessen Verteidigung Vorrang. Bei Belagerungen berücksichtigt er die Zahl der gegnerischen Sektoren, den HQ-Zustand und die Entfernung. Starke Bots berücksichtigen auch fast fertige Bauaufträge und gegnerische Trupps am Ziel. Einfache und schwere Bots unterscheiden sich durch Reaktionszeit, Zahl paralleler Aufträge und Planung. Sie erhalten keine zusätzlichen Einheiten und keinen Produktionsbonus.

| Aktion | Maus und Tastatur | Touch und Handheld |
| --- | --- | --- |
| Auswahl | Linksklick, Rahmen ziehen, Umschalt zum Ergänzen | Trupp antippen oder **Meine** wählen |
| Auftrag | Rechtsklick auf Ziel, Umschalt zum Anhängen | Nach Auswahl Ziel antippen |
| Kamera | WASD, Kartenrand, Mausrad, Minikarte | Ziehen auf freier Fläche, Plus und Minus zum Zoomen, Minikarte |
| Teamhilfe | Team-Ping und Hilfe anfordern | Ping und Hilferuf als eigene Schaltflächen |

Auf dem Gamepad bewegt der linke Stick den Zeiger und der rechte die Kamera. A wählt aus, der rechte Trigger gibt den Auftrag. Die Schultertasten lösen Ping und Hilferuf aus. Die tatsächliche Belegung folgt den gemeinsamen Einstellungsmöglichkeiten. Wichtige Informationen sind ohne Hover, Ton und Farberkennung verständlich.

## 7. Lobby, Party-Session und LANdash

Die [gemeinsamen Oberflächen](Spielelobbys-und-Siegerehrung.md) übernehmen Bereitschaft, Anzeige und Revanche. Die Spielleitung wählt Format, Teamverteilung, Karte mit Vorschau und Dauer. Der erste Test verwendet Stahlhafen und acht Minuten. Persönlich einstellbar sind Kameratempo, Lebensbalken und Befehlslinien. Botstärke steht pro Bot in der Spielerzeile. Gemeinsame Regeln und Hilfetexte gibt es auf Deutsch und Englisch.

- **Start.** Die Lobby zeigt Modus, Teams, Zahl der Hauptquartiere und die Startplätze in der Vorschau. Die Raumleitung bestätigt jede Änderung an der Besetzung. `beforeStart` und `onStart` prüfen alle besetzten menschlichen Plätze. Die Revanche übernimmt die Konfiguration, verlangt erneut Bereitschaft und kann die Startpositionen rotieren.
- **Ergebnis.** Einmalig `onResult` mit `participants`, `places`, `dnfIds` und `presentationDone`. Bei einem Dreiergefecht mit zwei gleichzeitigen Verlusten etwa `places = [[mira], [jo, kim]]`. Beim Teamsieg etwa `places = [[mira, jo], [kim, alex]]`, auch wenn Miras Hauptquartier zuerst gefallen ist. Bots belegen Plätze ohne Profil. Ein reiner Botrang ergibt eine leere menschliche Platzgruppe.
- **Siegerehrung.** [Presentation](../app/presentation.mjs) zeigt den Sieger oder das Siegerteam, den Sieggrund und bei Gleichstand alle Erstplatzierten. HQ-Verluste im laufenden Spiel lösen keine Zwischenwertung aus. Ehrentitel bringen keine Zusatzpunkte.
- **LANdash.** Die Kennung bleibt `chaosconquer`. Der [geltende Vertrag](LANDashboard.md) beschreibt die lokalen Modi. Vor einer Freigabe alle Ranggruppen einschließlich gleichzeitiger Verluste, DNF und Boträngen mit synthetischen Profilen prüfen. Party-Session, Live-Übertragung und Bewertung bleiben deaktiviert. Ohne passende Vorabfreigabe entstehen keine Cup-Punkte.

## 8. Prüffälle und Ziele für den LAN-Test

| Test | Erwartetes Ergebnis |
| --- | --- |
| 3 Spieler, jeder gegen jeden | Drei feindliche Hauptquartiere, kein Pflichtbot. Nach dem ersten HQ-Verlust kämpfen zwei Spieler ohne Unterbrechung weiter. |
| 3 Spieler, Teamspiel | 2 gegen 1 wird ausdrücklich bestätigt. Mit bestätigtem Bot entsteht ein 2 gegen 2 mit vier Hauptquartieren. |
| 4 Spieler, 2 gegen 2 | Der Host kann auch nach langer Wartezeit keine fremden Truppen übernehmen. Verbündete retten einander am Tor. Der Verlust eines Hauptquartiers entscheidet die Runde noch nicht. |
| 6 Spieler, drei Zweierteams | Zwei Gegner blockieren einander am dritten Tor. Die letzte verbleibende Allianz gewinnt. |
| 2 bis 12 Spieler, alle Zwischenstufen | Ein Hauptquartier je Platz, erreichbare Fabriken, freie Ausgänge und vergleichbare Fahrzeiten. Die Vorschau entspricht der gespielten Geometrie. |
| 12 Spieler, freies Gefecht und 6 gegen 6 | Zwölf eigene Hauptquartiere und bis zu 144 Verbände. Baulisten bleiben privat und Pings erreichen nur die eigene Partei. Zielwerte sind 95 Prozent der Befehle binnen 150 ms bestätigt und mindestens 30 Bilder/s auf dem Zielhandheld. |
| Grenzfälle | Letzte Hauptquartiere fallen im selben Schritt, Zeitlimit während einer Eroberung, Wiederverbindung nach HQ-Verlust, Aufgabe und Zuschauerwechsel. Dieselbe Befehlsfolge erzeugt dieselben Ränge. |
| Integration | [Lobby- und Siegerehrungstests](Spielelobbys-und-Siegerehrung.md#3-abnahme-eines-neuen-spiels) und [synthetische Ergebnisprüfungen](../tests/dashboard-games.test.mjs) für beide Modi. |

**Nach dem LAN-Abend** vergleichen wir die Zeit bis zur ersten Begegnung, die Wartezeit früh ausgeschiedener Spieler bis zur nächsten Runde und die freiwillige Bereitschaft zur Revanche. Gerade im freien Gefecht mit zwölf Spielern ist langes Zuschauen nach einem frühen HQ-Verlust das größte offene Spielgefühl-Risiko.
