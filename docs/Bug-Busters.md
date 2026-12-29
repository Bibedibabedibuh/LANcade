# BUG BUSTERS

**LANcade · Kapselpuzzle für 1–12 Spieler inklusive Bots · Sprint und Kurzschluss**

> Noch drei Bugs. Über der rechten Spalte blinkt ein fremder Chip. Du könntest ihn einfach kassieren. Stattdessen trennst du deinen Doppelchip. Die blaue Hälfte rutscht in die Lücke, eine goldene fällt hinterher. Zweimal knackt es. Der Angriff verpufft und dein Automat springt wieder an.

**[Diesen Zug ausprobieren](Bug-Busters-Zug.html)** · Die lokale HTML-Studie zeigt beide Entscheidungen auf derselben Platine. Sie lässt sich im Browser ohne Server öffnen. Die Schritte sind vorgegeben. Spielsimulation, Netzbetrieb und Balance sind hier als Entwurf beschrieben.

## 1 · Die Idee in einer Minute

In einer nächtlichen Spielhalle haben sich kleine Käfer in die Automaten gefressen. Jeder Spieler klappt die Rückwand seines Geräts auf. Auf der Platine sitzen die Übeltäter zwischen den Leiterbahnen. Von oben kommt ein Doppelchip. Drehen, platzieren, vier gleiche Farben in eine Linie bringen. Wer den letzten Bug entfernt, schaltet seinen Automaten wieder ein.

**Der besondere Zug ist das Trennen.** Ein waagerechter Chip kann zwei unterschiedlich hohe Stapel überspannen. Lässt du ihn verbunden, baust du eine Brücke für später. Trennst du ihn, landen beide Teile sofort in ihren eigenen Spalten. Die Frage „Brauche ich die Brücke noch?“ soll auch nach fünfzig Runden interessant bleiben.

| Spiel | Was der Blick zuerst sucht | Was einen guten Zug ausmacht |
| --- | --- | --- |
| BRICKSTORM | Lücken in einer Reihe | Eine Form passend einbauen und Platz schaffen |
| Panel Panic | Tauschbare Nachbarn | Unter Zeitdruck eine Kette vorbereiten |
| Bug Busters | Einen fest sitzenden Käfer und den Raum darüber | Zwei Farben unterbringen und gezielt eine Verbindung lösen |

**Empfehlung für LANcade.** Ein gemeinsames Rätsel für alle, ein eigener Automat pro Person, höchstens gut zwei Minuten bis zur Entscheidung in der Standardeinstellung. Auch zu zwölft kann jeder den eigenen Spielstand lesen. Der erste Prototyp muss bereits allein Spaß machen. Erst danach kommen Angriffe dazu.

### Spielkarte

- **BUG BUSTERS** · Kapselpuzzle · 1–12 Spieler
- **Kurztext** „Dreh Doppelchips, knacke Viererreihen und fege die Bugs von deiner Platine. Wer bringt seinen Automaten zuerst wieder zum Laufen?“
- **Ziel im Spielraum** „Entferne alle Bugs vor deinen Mitspielern.“
- **Tipp** „Trenne einen waagerechten Chip über einer Stufe. Die freie Hälfte fällt in die Lücke.“
- **Englische Kurzfassung** “Rotate twin chips, line up four of a kind and clear every bug. Who gets their arcade cabinet running first?”

## 2 · Der erste Abend

Die Raumleitung startet mit den Standardregeln. Im Countdown sehen alle bereits dieselbe Platine und die ersten beiden Farbenpaare. Eine dünne Kontur zeigt, wo der aktive Chip landen würde. Ein Käferpaar mit Platz nach oben bietet einen gut sichtbaren Einstieg. Nach der ersten Viererreihe fliegen nur die entfernten Käfer zum Restzähler. So wird das Ziel ohne Erklärung verständlich.

Im Mittelspiel führt jemand mit vier verbleibenden Bugs. Ein anderer Spieler hat noch sechs, aber zwei Viererreihen vorbereitet. Die erste fällt, eine Verbindung reißt, drei weitere Bugs verschwinden. Der Überholvorgang ist sofort auf den kleinen Anzeigen zu erkennen. Bei einem verbleibenden Bug leuchtet die Münztaste des Automaten. Die anderen hören einmal ein kurzes Relaisklicken.

Der erste reparierte Automat zeigt wieder sein eigenes kleines Spiel auf dem Bildschirm. Zehn Sekunden bleiben, um weitere Plätze zu sichern. Wer fertig ist, kann zu einem knappen Duell schalten. Anschließend führt LANcade direkt in die gemeinsame Siegerehrung.

## 3 · Verbindliche Regeln für den Prototyp

Alle Zahlen sind Startwerte für Spieltests. Als Koordinaten dienen Spalten 1–9 von links und Reihen 1–14 von unten. Zwei verborgene Reihen über dem Feld dienen ausschließlich der Rotation.

| Element | Verhalten |
| --- | --- |
| Platine | 9 × 14 sichtbare Felder. Die ungerade Breite lässt eine mittige Drehachse und vier Spalten auf jeder Seite. |
| Bug | Fest verankertes Ziel in Koralle, Cyan oder Gold. Zählt für Farblinien. Bleibt auch ohne Unterstützung am Platz. |
| Doppelchip | Zwei orthogonal verbundene Farbteile. Gleiche Farben sind möglich. Start waagerecht auf (5,14) und (6,14). Der erste Teil ist der Drehpunkt. |
| Einzelteil | Fällt gerade nach unten, bis ein Hindernis oder der Boden erreicht ist. Verbindet sich nie erneut. |
| Vorschau | Die nächsten zwei Paare in der richtigen Reihenfolge. Alle sehen nur die eigene Vorschau. |
| Trenner | Startet voll. Eine Ladung, vier Segmente. Jeder entfernte Bug füllt ein Segment bis zum Maximum. |

### Bewegung und Ablegen

1. Links und rechts verschieben um ein Feld. Bei Halten nach 150 ms alle 50 ms wiederholen. Die zuletzt gedrückte Richtung gewinnt. Loslassen gibt die andere gehaltene Richtung wieder frei.
2. Drehen setzt den zweiten Teil um 90° um den ersten. Bei Kollision nacheinander dieselbe Drehung um ein Feld von der betroffenen Wand weg, sonst nach links, rechts und oben testen. Doppelte Versuche auslassen. Keine gültige Position bedeutet unveränderte Lage. Nie durch ein Hindernis drehen.
3. Normaler Fall alle 650 ms um ein Feld, beschleunigt alle 50 ms. Bei Bodenkontakt bleiben 400 ms für Korrekturen. Erfolgreiches Verschieben oder Drehen setzt diese Frist höchstens sechsmal zurück. Ab dem ersten Kontakt bleiben insgesamt höchstens 1,6 Sekunden, dann sofort bis zur Auflage absenken und fixieren.
4. **Sofort ablegen** senkt das Paar als Einheit bis zum ersten Kontakt und fixiert es. Ein unterstütztes Ende trägt das andere. Die weiße Verbindung bleibt sichtbar.
5. **Trennen** ist eine zweite Art der Sofortablage. Nur bei vollem Vorrat, waagerechtem Paar und unterschiedlichen freien Fallstrecken zulässig. Die Verbindung löst sich vor dem Fallen. Beide Hälften landen unabhängig, erst dann wird gemeinsam ausgewertet. Ein ungültiger Versuch verbraucht nichts und lässt das Paar steuerbar. Trennen ist auch während der Kontaktfrist möglich.
6. Ein neues Paar erscheint nach vollständiger Auflösung. Beim Wechsel zum nächsten Paar müssen Drehen, Trennen und Sofortablage erneut gedrückt werden. Neutralstellung nach Fokusverlust verhindert hängende Eingaben.

### Auflösung in Wellen

- Suche alle maximalen waagerechten und senkrechten Linien ab **vier** gleichen Farben. Der Typ des Feldes spielt keine Rolle. Diagonalen zählen nicht. Eine Fünferlinie ist eine Linie. Ein Kreuz ergibt zwei Linien, seine Mitte wird einmal entfernt.
- Markiere und entferne die Vereinigungsmenge gleichzeitig. Jede betroffene Verbindung reißt. Entfernte Bugs laden den Trenner. Eine reine Chiplinie schafft Platz und gibt keine Ladung.
- Lose Teile und verbundene Paare fallen, bis alles stabil ist. Ein waagerechtes Paar braucht zwei freie Felder unter sich, ein senkrechtes nur eines unter dem unteren Teil. Pro Schwerkraftschritt von unten nach oben verarbeiten, jedes Objekt höchstens einmal. Zwei ineinander verschachtelte Brücken als Abhängigkeitsgruppe prüfen, falls sie sich gemeinsam bewegen können.
- Erst nach dem Stillstand erneut suchen. Jede weitere Löschung zählt als nächste Kettenstufe. Zwei Linien im selben Schritt sind eine Welle. Ein Teil, das an drei gleichfarbigen Nachbarn vorbeifällt, löst unterwegs nichts aus.
- Pro Welle 150 ms Markierung und 100 ms für Fall und Einrasten reservieren. Köpfe, Anzeigen und Partikel dürfen länger animieren. Die Simulation gibt den nächsten Zug frei. Bei null Bugs nach der letzten Welle ist die Platine repariert, auch wenn der Eingang belegt wäre.

### Beispiel aus der Zugstudie

Ein waagerechter Chip steht über den Spalten 4 und 5. In Spalte 4 sitzt ein goldener Bug auf Höhe 8. In Spalte 5 sind die Höhen 4 bis 6 cyanfarben. Das oberste Teil ist mit einem goldenen Teil in Spalte 6 verbunden. Dort liegen unten auf Höhe 1 bis 3 bereits drei goldene Felder.

| Entscheidung | Landung links / rechts | Ergebnis |
| --- | --- | --- |
| Am Stück | 9 / 9 | Die Brücke hält. Zwei freie Felder bleiben unter der rechten Hälfte. Alle acht Bugs bleiben, Trenner voll. |
| Getrennt | 9 / 7 | Cyan löscht die Höhen 4–7 mit einem Bug. Gold fällt von 6 auf 4 und löscht zwei weitere Bugs. Fünf bleiben, Trenner bei 3/4. |

Die zweite Welle wehrt im Duell einen ankommenden Störchip ab. In anderen Stellungen lohnt sich die Brücke, etwa wenn der nächste gleichfarbige Chip darauf eine waagerechte Reihe schließen kann. Wer reflexartig immer trennt, verpasst diese Gelegenheit.

## 4 · Modi und Rundenende

| Modus | Plätze | Spielziel und Einsatz |
| --- | --- | --- |
| **Sprint** · Standard | 1–12 | Dieselbe Platine und Chipfolge für alle. Schnellste Reparatur gewinnt. Allein zählt die eigene Zeit. Für die erste LAN-Runde und die Party-Session. |
| **Kurzschluss** | 2–12 | Sprint mit sichtbaren Störchips. Ketten dienen zuerst der Abwehr, dann dem Angriff. Für Gruppen, die bereits sicher drehen und trennen. |

### Sprint und Kurzschluss

- **Start.** Drei Sekunden Countdown, dann läuft die gemeinsame Uhr. Standard sind 15 Bugs und 120 Sekunden. Bis zum ersten abgeschlossenen Feld läuft jeder Versuch weiter, auch nach einem Fehler am Eingang.
- **Überlauf.** Ist beim Einsetzen mindestens ein Startfeld besetzt oder bleibt ein Teil oberhalb des sichtbaren Feldes liegen, springt die Sicherung. Drei Sekunden Pause für diese Platine. Die Rundenzeit läuft weiter. Die obersten vier sichtbaren Reihen und der Puffer werden von Chips befreit, angeschnittene Verbindungen gelöst. Bugs sitzen stets unterhalb dieses Bereichs. Der Trenner entlädt sich. Danach normal stabilisieren und am nächsten regulären Paar fortsetzen. Eine blockierte Ausgabe verbraucht kein Paar. Eingehende Angriffe bleiben vorgemerkt. Der Neustart selbst erzeugt keine Angriffe.
- **Zieleinlauf.** Der Server notiert den Tick der letzten Bug-Löschung. Sobald mindestens eine Platine fertig ist, endet die Runde spätestens zehn Sekunden danach oder am ursprünglichen Zeitlimit, je nachdem, was früher eintritt. Wenn alle gewerteten Plätze fertig sind, sofort beenden. Im Sololauf also ohne Wartezeit.
- **Schlusssignal.** Keine neue Eingabe oder neue Ablage nach dem letzten erlaubten Tick. Bereits fixierte Züge samt Ketten werden vollständig abgerechnet. Bei einer so vollendeten Reparatur gilt der tatsächliche Löschzeitpunkt auch jenseits der Sirene. Ausstehende Störchips entfallen. Unfixierte Paare zählen nicht.
- **Reihenfolge.** Zuerst reparierte Felder nach frühestem Ziel-Tick. Danach offene Felder nach weniger verbleibenden Bugs, bei gleicher Anzahl nach weniger Überläufen. Besteht weiter Gleichstand, teilen sich die Spieler den Platz, etwa 1, 2, 2, 4. Sitzplatz, Paketankunft, Botstatus und Ehrenpreise lösen keinen Gleichstand auf.
- **Abbruch.** Wer freiwillig vor dem Ziel aussteigt, erhält DNF. Eine bereits bestätigte Reparatur bleibt gültig. Bleibt nach Abgängen nur ein Spieler, darf er fertigspielen. Bleibt kein gewerteter Mensch, die bestehende LANcade-Abbruchlogik verwenden.

**Beispiel für die Ergebnisliste.** Mina repariert nach 71,20 s, Jo nach 77,35 s. Kai und Lou haben beim Schluss nach 81,20 s beide noch zwei Bugs und keinen Überlauf. Die Plätze sind 1, 2, 3, 3. Es gibt keine zusätzlichen Spielpunkte für Tempo, Fallhöhe oder Angriffe. Die Session rechnet allein mit den übergebenen Platzgruppen.

### Kurzschluss im Detail

**Das Ziel ist sichtbar.** Vor dem Start mischt der Server aus dem Rundenschlüssel einmal die Sitzfolge. Jeder sendet an den nächsten aktiven Platz im Ring und erhält von genau einem Vorgänger. Im Duell ist das der jeweilige Gegner. Eine kleine gerichtete Leitung im HUD zeigt Sender und Empfänger. Fertige und ausgestiegene Plätze scheiden aus dem Ring aus. Bereits angekündigte Chips bei aktiven Empfängern bleiben. Keine Weiterleitung von Angriffen auf einen ausgeschiedenen Empfänger.

**Ein guter Zug ist die beste Verteidigung.** Ein Zug mit mindestens einem entfernten Bug liefert pro zusätzlicher Welle einen Impuls. Sind in der ersten Welle mindestens zwei verschiedene Linien enthalten, kommt einer hinzu. Die Obergrenze liegt bei drei Impulsen pro Zug. Reine Chipzüge liefern null. Der Server verrechnet erst alle schon angekündigten Angriffe beim Spieler, älteste zuerst. Jeder übrige Impuls erzeugt einen einzelnen Störchip am Ziel. Sind beide Spieler im selben Tick erfolgreich, erfolgt die Verrechnung gegen den alten Stand, dann werden neue Sendungen gemeinsam zugestellt. Ein Zielzug, der den letzten Bug entfernt, darf noch abwehren, sendet aber nichts mehr.

| Fall | Impulse | Ergebnis bei einem schon angekündigten Chip |
| --- | --- | --- |
| Eine Viererlinie | 0 | Ein Chip bleibt |
| Zwei Linien auf einmal mit Bug | 1 | Angriff neutralisiert |
| Drei Wellen mit Bug | 2 | Einen abwehren, einen senden |
| Vier Wellen und ein Kreuz mit Bug | 3 | Einen abwehren, zwei senden |

**Was genau kommt an?** Ein einzelnes normales Farbteil mit geriffeltem Rand. Farbe und Spalte werden bei Ankündigung festgelegt und angezeigt. Die Farbe folgt einem getrennten, gleichmäßig gemischten Vorrat der drei Farben. Der Server wählt aus den niedrigsten erreichbaren Spalten außerhalb der beiden Startspalten, bei Gleichstand per Rundenzufall. Pro Paket verschiedene Spalten. Oben müssen bei Ankündigung mindestens zwei freie Felder liegen. Gibt es kein Ziel, verfällt der Chip.

**Zeit zum Kontern.** Frühestens 2,5 s nach Ankündigung und erst nach mindestens einer eigenen, nach Ankündigung fixierten Ablage wird ein Chip fällig. Erst die gesamte Kette dieses Zugs verrechnen, danach höchstens zwei fällige Teile gleichzeitig einwerfen. Maximal vier angekündigte Teile pro Empfänger, Überschuss verfällt. Ist die markierte Spalte inzwischen oben belegt, verpufft der Chip. Einwürfe dürfen dem Empfänger sogar eine Linie schenken. Solche Wellen entfernen Bugs und laden den Trenner, erzeugen aber keine weiteren Impulse. Vor dem nächsten Paar wieder auf Sieg und Überlauf prüfen.

**Schutz vor Frust.** Die ersten zehn Sekunden erzeugen keine Angriffe. Kein Eingriff in Tasten, Kamerabild, Vorschau oder Farben des aktiven Chips. Wer hinten liegt, kann ohne Zusatzmenü mit seinem normalen Spielzug kontern.

## 5 · Schwierigkeit, Abwechslung und faire Starts

### Startfelder

| Besatz | Bugs | Höchste belegte Reihe | Zielgruppe |
| --- | ---: | ---: | --- |
| Locker | 9 | 5 | Erste Runde und kurze Duelle |
| Normal | 15 | 7 | Standard für gemischte Gruppen |
| Dicht | 24 | 9 | Erfahrene Spieler und längere Versuche |

Jede Farbe kommt gleich oft vor. Der Generator verteilt die Ziele über alle drei Drittel der Platine. Er verwirft fertige Viererlinien, vollständig gefüllte Reihen, vierseitig eingeschlossene Einzelziele und Starts ohne zugängliches gleichfarbiges Paar. Die oberen fünf Reihen bleiben selbst auf „Dicht“ frei. Einzelne schwebende Bugs sind beabsichtigt.

**Die ersten Züge sind entworfen.** Für die erste Version je zwölf vorgeprüfte Grundstellungen pro Besatz anlegen. Spiegelung und eine Permutation der drei Farben sorgen für Abwechslung. Zu jeder Variante gehört eine geprüfte Eröffnung, die innerhalb von drei Paaren den ersten Bug entfernen kann. Ein automatischer Test spielt für jede freigegebene Kombination mindestens einen vollständigen Lösungsweg mit legalen Eingaben ab. Neue prozedurale Felder gehen erst nach dieser Prüfung in den Vorrat. Bei einem fehlenden gültigen Kandidaten greift eine mitgelieferte geprüfte Kombination.

**Chipfolge.** Die neun geordneten Paare der drei Farben bilden einen Beutel. Jedes kommt einmal vor, dann wird neu gemischt. Keine drei identischen Paare nacheinander. Das erste Beutelmuster gehört zur geprüften Eröffnung. Für reproduzierbare Runden speichert man Layout, Farbtausch, Spiegelung, Regeln und den Schlüssel der Folge. Alle erhalten das n-te Paar bei ihrer n-ten Ausgabe, unabhängig von Tempo und Angriffen. Der Zufall für Störchips greift nie auf die Paarfolge zu.

### Tempo

„Gemütlich“ beginnt mit 900 ms, „Normal“ mit 650 ms und „Turbo“ mit 425 ms pro Feld. Alle 30 Sekunden sinkt der Abstand um 50 ms bis mindestens 250 ms. Die Kontaktfrist bleibt gleich. Für die ersten Tests stehen Tempo und Besatz getrennt zur Wahl. So kann eine erfahrene Gruppe in Ruhe an einem dichten Feld tüfteln.

### Wiederspielwert

Die eigentliche Langzeitmotivation sind effizientere Reparaturen, bessere Brücken und knappe Duelle. Die Revanche verwendet dieselben Regeln und eine frische geprüfte Kombination. Ein späterer Solomodus könnte eine Serie zunehmend beschädigter Automaten bieten. Für den ersten Release bleiben Kampagne, Gegenstandsladen, Teams und dauerhafte Boni außerhalb des Umfangs.

## 6 · Gestaltung und Spielgefühl

### Ein Automat mit Persönlichkeit

Das Titelbild zeigt eine geöffnete Arcade-Rückwand im Dreiviertelprofil. Zwischen dicken Kabeln und kupfernen Leiterbahnen ziehen zwei kleine Käfer an den Enden eines leuchtenden Chips. Ein dritter schaut durch die ausgesparte Münzöffnung. Das schräge zweifarbige Logo sitzt links oben, die Handlung rechts. Unten links bleibt Platz für die Informationen der gemeinsamen Spielkarte. Als Ausgangsformat dient eine 960 × 494 große Komposition mit sicheren Beschnittzonen. Beim Überfahren der Karte springt die Verbindung auseinander und der goldene Käfer blinzelt.

Im Spiel ist die Kamera fest über der geöffneten Platine. Dunkles Indigoblau lässt die drei Signalfarben leuchten. Plastikkanten, gedruckte Symbole, metallische Kontakte und kleine Schrauben geben dem Automaten Tiefe. Die Leiterbahnen bleiben außerhalb des Rasters. Das Profilbild erscheint als Aufkleber am Gehäuse. Farbe und Name des Spielers markieren den Rahmen, niemals die Spielfarben.

| Farbe | Zeichen auf jedem Teil | Silhouette und Reaktion des Bugs |
| --- | --- | --- |
| Koralle · `#FF7889` | Raute | Breiter Kneifer. Klappt bei einer nahen Viererreihe die Scheren hoch. |
| Cyan · `#52DCFF` | Kreis | Runder Kugelkäfer. Schaut zur fallenden Hälfte und zieht die Fühler ein. |
| Gold · `#FFDA65` | Dreieck | Spitz zulaufender Hüpfer. Federt beim Lösen seiner Befestigung kurz nach oben. |

Große Augen kennzeichnen feste Ziele. Chips tragen große, dunkle Zeichen. Eine helle Metalllasche überspannt ausschließlich die Fuge verbundener Teile. Lose Hälften haben eine geschlossene Außenkante. Die Zeichen bleiben auch bei abgeschalteten Effekten erhalten. Die Zugstudie zeigt die Farbcodierung mit vereinfachten Käfern.

### Bildaufteilung

| Teilnehmer | Darstellung am eigenen Gerät |
| --- | --- |
| 1 | Platine mittig, links Restzähler je Farbe und Zeit, rechts zwei Vorschaupaare, Trenner und letzter Zug. |
| 2 | Beide Platinen nebeneinander, eigene immer links mit heller Umrandung. Vorschau und Trenner direkt am eigenen Feld. |
| 3–4 | Eigenes Brett groß, rechts bis zu drei kleinere vollständige Bretter mit Portrait und Restzahl. |
| 5–12 | Eigene Platine bleibt groß. Ein verfolgter Gegner erhält eine Detailansicht. Alle anderen als kompakte Liste mit Restzahl, Platz und Gefahr am Eingang. Standardfokus auf das Angriffsziel bzw. den nächsten Konkurrenten. |
| Zuschauer | Freie Auswahl eines Bretts oder Übersicht in bis zu 4 × 3 Kacheln. Bei kleinen Fenstern seitenweise durchschalten. Keine Steuerung aktiver Plätze. |

Die Uhr steht an einer festen Position. Eine fallende Zahl darf keine Nachbaranzeige verschieben. Im schmalen Fenster wandern Vorschau und Ladezustand über und unter die Platine. Die Gegnerliste lässt sich einblenden. Bei zwölf Spielern bleiben eigener Eingang und unterste Reihe vollständig sichtbar. Ziel sind mindestens 24 Pixel Zellgröße auf 960 × 520 verfügbarer Spielfläche. Im Hochformat hat die eigene Platine Vorrang.

**Rückmeldung je Aktion.** Eine schwache durchgehende Kontur zeigt die normale Landung. Bei verfügbarem sinnvollem Schnitt erscheinen zwei kleine gestrichelte Markierungen für die getrennte Landung. Nach einer Eingabe bewegt sich der aktive Chip sofort. Erst bei bestätigter Löschung platzt die Befestigung. Ein kurzer Lichtlauf entlang des Randes führt zum Restzähler oder bei einer Kette zum Angriffsziel. Keine Meldung verdeckt die nächste Ablage.

**Barrierearmut.** Feste Formzeichen, Konturen und Zahlen tragen alle spielrelevanten Informationen. Kontrastmodus mit verstärkten Außenlinien, sichtbarer Tastaturfokus, ausgeschalteter Ton und reduzierte Bewegung sind Teil der Abnahme. Bei `prefers-reduced-motion` ersetzen kurze Helligkeitswechsel Flugbahnen und Federbewegungen. Die Spielzeiten bleiben identisch.

### Ton und Musik

Eine eigene, federnde Arcade-Musik mit trockenem Schlagzeug, kurzem Synth-Bass und hellen, sparsamen Akzenten begleitet die Reparatur. Im letzten Abschnitt wird eine zusätzliche rhythmische Spur eingeblendet. Das Tempo bleibt konstant. Beim Zieleinlauf springt der eigene Automat hörbar an, dann übernimmt die gemeinsame Siegerehrung. Die Konzeptphase enthält keine Musikdateien.

- **Bewegen und drehen** klingt wie ein leichtes Kunststoffrasten. Bei gehaltenen Tasten höchstens fünf Klicks pro Sekunde.
- **Landung und Trennen** unterscheiden sich durch einen satten Kontakt oder zwei kurze, räumlich getrennte Schnapper.
- **Löschen** kombiniert ein weiches Ploppen mit dem Ausrasten einer Feder. Jede weitere Welle klingt etwas heller. Nur ein Hauptakzent pro Welle, unabhängig von der Anzahl der Bugs.
- **Angriff** kündigt sich mit einem kurzen, rauen Summen an. Die erfolgreiche Abwehr klingt wie das Einrasten eines Schalters. Visuell erscheinen immer auch Spaltenmarkierung und Zähler.
- **Mischung** priorisiert das eigene Feld. Die elf anderen Automaten bleiben bis auf relevante Warnungen stumm. Nach Wiederverbindung keine alten Töne erneut abspielen. Lautstärke und Stummschaltung folgen LANcade.

### Benötigte Grafiken und Sounds

Für den ersten spielbaren Stand reichen ein Gehäuse, ein Raster, drei Chipfarben mit vier Anschlussrichtungen und loser Variante, drei Bug-Sprites mit je vier Zuständen, eine Vorschaugrafik, ein Trenner mit fünf Füllständen und die Effekte für Kontakt, Welle, Angriff, Abwehr und Reparatur. Für die fertige Version kommen Poster, Kartenanimation, drei kleine Bildschirmmotive für reparierte Automaten, ein eigener Musikloop mit Schlussphase und die genannten Aktionsgeräusche hinzu. Varianten verwenden dasselbe Kollisionsraster und dieselben Farbwerte.

## 7 · Bedienung und gemeinsamer Spielraum

| Aktion | Tastatur | Gamepad |
| --- | --- | --- |
| Schieben | A / D oder ← / → | Steuerkreuz oder linker Stick |
| Schneller fallen | S oder ↓ | Unten |
| Rechts / links drehen | W / E, alternativ Z für links | Untere / rechte Aktionstaste |
| Sofort ablegen | ↑ oder Leertaste | Steuerkreuz hoch oder linker Trigger |
| Trennen und ablegen | C | Linke Aktionstaste |
| Gegneransicht wechseln | Q | Obere Aktionstaste |
| Rangliste einblenden | Tab im Spiel | Ansichtstaste |
| Belegung / Menü | F2 / Esc | Gemeinsames LANcade-Menü |

Die Blickrichtung zum Gegner hat keine Auswirkung auf das Angriffsziel. Tasten sind in `keys.js` umbelegbar. Ein Wechsel zu Hilfe, Resultat oder Zuschaueransicht darf keine Ablage auslösen. Für Touchgeräte sind links und rechts wiederholbare Pfeile, zwei Drehflächen und klar getrennte Tasten für Ablage und Schnitt vorgesehen. Kein sofortiger Fall durch versehentliches Antippen des Bretts.

### Einstellungen und Rechte

| Bereich | Inhalt | Vorgabe und Abhängigkeiten |
| --- | --- | --- |
| Einstellungen | Modus, Besatz, Tempo | Sprint, Normal, Normal. Kurzschluss braucht mindestens zwei aktive Plätze. |
| Regeln | Zeitlimit 90 / 120 / 180 s, Trenner an / aus | 120 s, an. Ausgeblendete Schnittmarken und keine Ladeanzeige bei „aus“. |
| Deine Einstellungen | Landehilfe, verstärkte Konturen | Landehilfe an, Konturen normal. Persönlich speichern. |
| Spieler | Portrait, Name, Bereitschaft, Bots und Stärke | Maximal zwölf aktive Plätze. Bei Moduswechsel keine Menschen verdrängen. |
| Hilfe | Spielziel, Beispielzug, Modusregel, Steuerung und Musik | Für Kurzschluss zusätzlich die Abwehr erklären. Den ersten Hilfesatz an den Trenner-Schalter anpassen. |

Nur die Raumleitung ändert Regeln, verwaltet Bots und startet. Gäste sehen den bestätigten Stand. Zuschauer können zuschauen und keine Bereitschaft abgeben. Bei nur einem Platz im Kurzschluss lautet der Hinweis „Füge einen Bot hinzu oder wechsle zu Sprint.“

„Standard“ und „Letzte Runde“ betreffen ausschließlich die gemeinsamen Regeln. Es gibt einen Startknopf und einen Bereitschaftsstreifen. „Alle bereitstellen“ startet keine Partie. Die Revanche führt im freien Spiel mit unveränderten Regeln direkt in den Countdown. „Aufstellung“ führt in den Spielraum zurück. Gemeinsame Texte, Hilfen und Warnungen werden auf Deutsch und Englisch ausgeliefert.

### Siegerehrung

Die drei Ergebnisspalten heißen **Restbugs**, **Zielzeit** und **Überläufe**. Ein offener Versuch zeigt einen Strich in der Zeitspalte. Bei Bedarf zusätzliche Zehntelsekunden bis zur eindeutigen Darstellung der Tickreihenfolge ausgeben. Die Rangliste steht vor der Ehrung fest. Bis zu drei optionale Titel erscheinen nur bei eindeutiger Bestleistung. Unentschiedene oder unpassende Kategorien entfallen.

| Titel | Bedingung |
| --- | --- |
| Kettenkönig | Längste selbst ausgelöste Kette mit mindestens drei Wellen |
| Feinarbeit | Wenigste abgelegte Paare unter den Spielern mit abgeschlossener Reparatur ohne Überlauf, mindestens zwei vergleichbare Abschlüsse |
| Firewall | Im Kurzschluss mindestens drei abgewehrte Teile und die meisten Abwehrerfolge |

Alle Titel haben `points: 0` und `honor: true`. Die gemeinsame Präsentation steuert Podium, Blättern, Überspringen und Session-Fortschritt. Die letzte Bildschirmanimation des Automaten endet vor dem Podium.

## 8 · Umsetzung in LANcade

**Modulkennung** `bugbusters`. Die vorhandenen Räume [BRICKSTORM](../app/games/brickstorm/index.mjs) und [Panel Panic](../app/games/panic/index.mjs) liefern Muster für Raumleben, Bot-Plätze und Ergebnisübergabe. Die spezifische Physik mit gehaltenen Brücken und getrennten Hälften erhält eine eigene, deterministische Simulation. Für Lobby und Ehrung gilt das [gemeinsame Regelwerk](Spielelobbys-und-Siegerehrung.md).

### Bausteine

| Ort | Aufgabe |
| --- | --- |
| `app/games/bugbusters/index.mjs` | `createGame`, Verbindungen, Raumleitung, Startprüfung, Bot-Plätze, Zuschauer, Zeitgeber, Abbruch, Ergebnisübergabe |
| `app/games/bugbusters/board.mjs` | Raster, Belegung, Verbinder, Linien, Schwerkraft, Überlauf, Wellen und Statistiken je Brett |
| `app/games/bugbusters/match.mjs` | Gemeinsame Uhr, Spielphasen, Paarfolgen, Angriffspakete, Zieleinlauf, Ranggruppen und Ehrenpreise |
| `app/games/bugbusters/layouts.mjs` | Geprüfte Grundstellungen, Varianten, reproduzierbare Auswahl |
| `app/games/bugbusters/cpu.mjs` | Erreichbare Züge suchen, Stellungsbewertung, zeitversetzte Eingaben |
| `app/public/bugbusters/rules.js` | Reine Konstanten und Berechnungen für Bewegung, Drehproben und Landung. Server und Vorschau verwenden dieselben Funktionen. |
| `app/public/bugbusters/index.html`, `style.css`, `game.js` | Spielraum, Zustandswechsel, Eingabepuffer, Netzempfang, Fokus |
| `app/public/bugbusters/render.js`, `art.js`, `audio.js` | Canvas 2D, vorgezeichnete Sprites, Animationen, Tonereignisse und lokaler Audiomix |
| `app/public/bugbusters/game.js`, `../pad-navigation.js` | Anbindung der gemeinsamen Siegerehrung und der Belegungsprofile |
| `tests/bugbusters*` | Regel-, Bot-, LAN-, Browser-, Last- und Sessiontests samt Lösungswegen |

**Datenmodell.** 144 Felder einschließlich Puffer pro Brett. Jedes Feld enthält Typ, Farbe und ggf. Richtung zum Partner. Die Gegenrichtung muss auf das Ausgangsfeld zeigen. Das aktive Paar ist getrennt gespeichert. Pro Platz kommen Paarindex, Position, Orientierung, Fall- und Kontaktuhr, Anzahl der Fristverlängerungen, Ladezustand, Restbugs je Farbe, offene Angriffe, aktuelle Welle und Statistik dazu. Alle Zeitwerte sind ganzzahlig. Aus einem Rundenschlüssel und einer Eingabefolge muss derselbe Endstand entstehen.

### Ablauf auf dem Server

Ein fester Simulationsschritt von 10 ms bildet die vorgeschlagenen Zeiten exakt ab. Die Host-Schleife holt ausstehende Schritte mit begrenzter Arbeit je Aufruf nach. Darstellung und Netzwerkversand laufen unabhängig davon.

1. Eingaben aus aktiven Verbindungen nach Spieler und Sequenznummer annehmen. Runde, Paar-ID, Aktion und zulässige Frequenz prüfen. Nie Positionen, Treffer oder Zeiten vom Client übernehmen.
2. Alle Bretter bis zum Ende desselben Ticks fortschreiben. Änderungen an fremden Brettern als Ereignisse sammeln. Keine Angriffe während der Spielerschleife zustellen.
3. Pro abgeschlossenem Zug die eigene Abwehr gegen die bereits bekannte Warteschlange rechnen. Fällige Einwürfe auflösen. Abschlüsse und Ausstiege sammeln, Ring gemeinsam aktualisieren, übrige neue Angriffe gegen den aktualisierten Ring senden.
4. Schlussfrist und Platzierungen prüfen. Vorhandene Resultate höchstens einmal melden. Neuen Zustand und visuelle Ereignisse mit fortlaufenden IDs veröffentlichen.
5. Beim Zurücksetzen Timer, Eingaben, unfertige Animationen und Präsentation beenden. Ein altes Paket darf den nächsten Countdown nicht beeinflussen.

**Netz und Anzeige.** Ziel sind 20 Zustandsmeldungen pro Sekunde und 60 Bilder pro Sekunde auf dem Client. Die lokale Vorschau berechnet sofort Bewegungen und Landepositionen. Der Server bestätigt die letzte Eingabefolge. Bei Abweichungen setzt der Client auf den bestätigten Stand zurück und spielt nur offene, noch gültige Eingaben erneut ein. Wellen, Angriffe, Statistik und Ergebnis erscheinen erst nach Bestätigung. Der Server sendet kompakte Brettstände bei Änderungen, regelmäßige Vollstände und einen vollständigen Stand beim Einstieg. Bei langsamen Verbindungen Zwischenbilder verwerfen und anschließend einen vollständigen Stand liefern. Den Spielverkehr für zwölf aktive Clients und Zuschauer messen, bevor weitere Kompression eingeführt wird.

**Verbindungsabbruch.** Wie bei BRICKSTORM den Sitz 15 Sekunden für dieselbe Identität reservieren. Alle gehaltenen Tasten freigeben. Die Platine und die globale Uhr laufen weiter. Kein Bot springt ungefragt ein. Bei Wiederverbindung aktuellen Stand, nächste gültige Eingabe-ID, Uhr, Warteschlange und ggf. Präsentationsschritt liefern. Nach Ablauf der Frist gilt ein offenes Brett als DNF. Endet die Partie vorher, zählt der an der Sirene erreichte Stand. Beim Wechsel der Raumleitung wechseln nur die Rechte. Neue Zuschauer erhalten keine Steuerrechte.

### Bots

Ein Bot bewertet erreichbare Eingabefolgen. Eine Suche über Position und Orientierung verwirft Kollisionen und berücksichtigt die verbleibende Zeit. Am Ende jeder erreichbaren Landung simuliert er die normale Ablage und, falls legal, den Schnitt. Er bevorzugt in dieser Reihenfolge einen sofortigen Sieg, einen freien Eingang, entfernte Bugs, erreichbare Farbpärchen und niedrige Stapel. Überdeckte Ziele, isolierte Löcher, unnötig verbrauchte Ladungen und hohe Eingangsspalten kosten Wert. Bei einem fälligen Angriff steigt der Wert einer Abwehr.

| Stufe | Denkpause je Paar | Vorschau und Spielweise |
| --- | ---: | --- |
| Locker | 650–950 ms | Aktuelles Paar. Wählt unter den drei besten sicheren Zügen. Trennt bei unmittelbarem Vorteil. |
| Normal | 350–550 ms | Bewertet zusätzlich das nächste Paar für die sechs besten Stellungen. Sucht aktiv nach Ketten. |
| Profi | 180–320 ms | Verwendet beide sichtbaren Vorschaupaare mit begrenzter Suche. Spart Ladung für einen besseren Folgezug. |

Auch Profi-Bots senden einzelne zulässige Befehle mit mindestens 70 ms Abstand. Sie sehen weder weitere Paare noch künftige Gegneraktionen. Bei geänderten Hindernissen neu planen. Sucharbeit über mehrere Ticks verteilen, Zwischenergebnisse speichern und bei knappem Zeitbudget den besten bereits bekannten legalen Zug ausführen. Fehler und Denkpausen folgen einem getrennten Zufallsstrom. Für Lasttests sind elf Profi-Bots und ein menschlicher Platz der wichtigste Fall.

### Gemeinsame Module und Übergaben

- **Registrierung.** `app/server.mjs`, Spielkarte in `app/public/index.html`, Metadaten in `lobby.js`, Kartenmotiv in `art.js`, einheitlich `data-game="bugbusters"` und `data-ui="bugbusters"`. Solo-Sprint zulassen. Die Mindestzahl in Kurzschluss dynamisch prüfen.
- **Spielraum.** `language.js`, `ui.css` und `ui.js` laden. Eine `.lc-setup` und genau eine `.lc-start` verwenden. Die Originalelemente über `room-layout.js` zuordnen. In `room-menu.js` die Spielerzeilen mit stabiler ID erfassen. Profilportrait und Farbe aus den gemeinsamen Party-Funktionen beziehen.
- **Optionen.** Pro Option ein Eintrag mit beiden Sprachen in `options-arcade.js`. Hinweise in `room-help.js`, Texte in `english.js`, Standardwerte in `room-settings.js`. Musik über `room-tools.js`, Tasten und Gamepad über `keys.js`, Bots über `bot-controls.js`. Die Serverbestätigung bestimmt den sichtbaren Regelstand.
- **Start und Session.** Start über `beforeStart` und gemeinsame Bereitschaft. `onStart` nennt die menschlichen Teilnehmer. Den direkten Revanchepfad in `readiness.mjs` berücksichtigen. Sitzungen unter `series.mjs` sowie die vorhandene Statistik- und Dashboard-Zuordnung für die neue Kennung prüfen.
- **Ergebnis.** Ein `Presentation(session)` je Raum, genau ein `begin` je Abschluss. `report: show.snapshot()` auch an Wiederverbundene senden. `skipReport`, `nextAward` und `finishReport` an `show.handle` leiten. `onResult` erhält `places`, `participants`, `dnfIds` und `presentationDone: show.finished`. Clientseitig `gameReport` aus `ceremony.js` verwenden. Bei Abbruch und Neustart `show.stop()`. Ein Session-Wechsel wartet auf die gemeinsame Freigabe.
- **Lieferung.** Zähllisten, Spielstarter, Hilfetexte und Tests für den zum Integrationszeitpunkt aktuellen Spielebestand erweitern. Offline-Ressourcen im Paket prüfen. Die bestehende Runtime bleibt während der Konzeptphase unverändert.

## 9 · Bauplan, Risiken und Abnahme

### Reihenfolge der Entwicklung

| Etappe | Spielbares Ergebnis | Entscheidung vor dem Weiterbau |
| --- | --- | --- |
| 1 · Spielgefühl | Ein lokales Brett, Drehung, Vorschau, Brücken, Trennen, Wellen, Wiederholung | Können Neulinge nach zwei Minuten beide Ablagen erklären und gezielt einsetzen? |
| 2 · Sprint | Identische Starts, vollständige Runde mit zwei Browsern, Uhr, Überlauf, Ergebnis und Revanche | Sind Zielzeiten und Endstände auf beiden Geräten identisch, auch bei gleichzeitigem Abschluss? |
| 3 · Party | Bis zu zwölf Plätze, Bots, Zuschauer, Raumleitung, Profile, Lobby und Session | Bleibt das eigene Feld jederzeit gut lesbar und die Steuerung unter Last direkt? |
| 4 · Kurzschluss | Angriffsring, Vorschau, Konter, Einwürfe und letzte zehn Sekunden | Verstehen Betroffene, von wo ein Teil kommt und wie sie es abwehren können? |
| 5 · Fertigstellung | Finale Grafik, Audio, Übersetzung, überprüfte Startfelder, Paket und Runtime | Bestehen alle gemeinsamen und spielspezifischen Tests im Windows-Build? |

**Erste Freigabeentscheidung.** Zuerst eine kleine spielbare Fassung mit einem Automaten und zwei absichtlich gegensätzlichen Aufgaben bauen. Einmal muss der Schnitt die Kette erzeugen, einmal muss die Brücke eine Reihe retten. Wenn die Gruppe nach kurzer Einführung von selbst beide Wege ausprobiert, lohnt sich der Ausbau auf zwölf Plätze.

### Balance als messbarer Spieltest

Die folgenden Werte sind Ziele, keine gemessenen Ergebnisse. Zunächst fünf Neulinge und fünf erfahrene Puzzlespieler jeweils drei normale Sprints spielen lassen. Danach gleich besetzte Kurzschlussrunden auf denselben Grundstellungen testen, Reihenfolge zwischen den Gruppen wechseln. Zusätzlich mindestens 500 automatisierte Runden pro Bot-Stufe über alle Besatzvarianten laufen lassen. Nur anonyme Rundendaten und Eingabefolgen für reproduzierbare Testfälle verwenden.

| Beobachtung | Ziel für die erste Abstimmung | Erste Änderung bei Abweichung |
| --- | --- | --- |
| Zeit bis zum ersten entfernten Bug | Median höchstens 12 s bei Neulingen | Eröffnung verbessern und erreichbare Ziele klarer zeigen |
| Erste Reparatur im normalen Sprint | Meist 60–105 s, mindestens 7 von 10 Gruppen vor dem Zeitlimit | Besatz und Verteilung der unteren Ziele anpassen |
| Trenner-Nutzung | In mindestens zwei Dritteln der normalen Partien wird mindestens einmal sinnvoll getrennt | Landemarkierungen prüfen, danach Bedarf von vier auf drei Bugs senken |
| Entscheidung zwischen Brücke und Schnitt | Beide Lösungen werden in der jeweils passenden Beispielstellung von mindestens 8 von 10 Personen verstanden | Verbindungen und getrennte Landestellen deutlicher zeichnen |
| Überlauf | Weniger als ein Viertel der normalen Versuche benötigt mehr als einen Neustart | Tempo und Eingangshöhe überprüfen |
| Kurzschluss gegenüber Sprint | Mittlere Reparaturdauer steigt um höchstens 20 Prozent | Warteschlange verkleinern oder Vorwarnung verlängern |
| Botstärke | Über identische Starts geordnete Abschlussquoten und sinkende Medianzeiten von Locker bis Profi | Denkzeit und Tiefe getrennt justieren |

**Größtes Designrisiko** ist die Suche nach der letzten passenden Farbe. Deshalb werden Restfarben, Beutelfolge und Vorschau von Anfang an gemeinsam getestet. Wenn sich das Ende regelmäßig zieht, zuerst die letzten Stellungen und ihre Zugänglichkeit prüfen. Eine individuell manipulierte Chipfolge würde den direkten Vergleich zerstören.

**Zweites Risiko** ist ein absichtlich herbeigeführter Überlauf als Aufräumtrick. Für dieselben Stellungen normale Rettung und vorsätzlichen Neustart vergleichen. Wenn ein Neustart häufig schneller ist, weniger Reihen entfernen oder den Zeitverlust erhöhen. Bei einer einzigen blockierten Startzelle muss die Partie danach stets weitergehen können.

### Mindesttests vor Auslieferung

- **Regeln.** Drehungen an beiden Wänden und unter Überhängen, volle Fristverlängerungen, ungültiger Schnitt, gleiche Fallhöhe, einzelne schwebende Hälfte, zwei gestapelte Brücken, parallele Linien, Kreuz, Fünferlinie, Ketten über mehrere Ebenen, keine Treffer während des Falls.
- **Referenzzug.** Den Aufbau aus der HTML-Studie als festen Test in die Simulation übernehmen. Ohne Schnitt bleiben acht Bugs. Mit Schnitt bleiben fünf, der Trenner steht bei 3/4 und ein vorgemerkter Angriff verschwindet. Diese Erwartung gegen die echte Simulation prüfen.
- **Eigenschaften.** Nach jeder Welle sind alle Verbinder wechselseitig. Keine doppelt belegte Zelle, kein frei fallendes Teil im stabilen Zustand, kein verlorener Bug ohne Löschung. Gleicher Start und gleiche Befehle führen zur gleichen Rangfolge, auch nach Vertauschen der Spieleriteration.
- **Grenzfälle.** Letzter Bug und Überlauf im selben Zug, Kette an der Sirene, zwei identische Zielzeiten, Gleichstand ohne Abschluss, fehlende Auszeichnungen, DNF, letzter aktiver Platz.
- **Netz.** Zwei bis zwölf Plätze, elf Profi-Bots, Zuschauer während des Countdowns, Wiederverbindung nach 5 und 16 Sekunden, Leitungswechsel, verspätete Eingaben aus der Vorrunde, gleichzeitige Angriffe, Ringwechsel und volle Warteschlangen. Testziel bei 50 ms simulierter Umlaufzeit ist eine sofort sichtbare eigene Bewegung ohne doppelte Ablage.
- **Oberfläche.** Deutsch und Englisch, 1920 × 1080, 1366 × 768, 960 × 520 und schmales Hochformat. Tastatur, Gamepad, Touch, Fokuswechsel, reduzierte Bewegung, stummer Betrieb und Farbunterscheidung in Graustufen. Keine abgeschnittene letzte Reihe.
- **Gemeinsamer Ablauf.** Host, Gast und Zuschauer von der Spielkarte bis zur Revanche. Standardwerte, letzte Runde, gemeinsame Bereitschaft, Statistik, Präsentation mit und ohne Titel, manuelles Überspringen und automatischer Session-Wechsel.
- **Paket.** Bei Umsetzung der Anwendung die [gemeinsamen Prüfbefehle](Spielelobbys-und-Siegerehrung.md#3-abnahme-eines-neuen-spiels) um einen echten Bug-Busters-Rundentest ergänzen. `./Build.ps1` ausführen, Version der `runtime/LANcade.exe` mit `app/package.json` vergleichen, `Start-hier.txt` und Offline-Start prüfen.

**Lieferstand dieses Konzepts.** Der [interaktive Beispielzug](Bug-Busters-Zug.html) veranschaulicht die Kernentscheidung. Die spielbare Version liegt unter `app/games/bugbusters` und `app/public/bugbusters`. Die Tests stehen in `tests/bugbusters.test.mjs` und `tests/bugbusters-browser.cjs`. Die Balanceziele bleiben Richtwerte für Spieltests.
