# Throne Wars

**LANcade · Spielkonzept 1.0 · 2–12 Menschen und Bots insgesamt · Jeder gegen jeden oder freie Teams**

> „Wer hat gerade beide Rammen rausgeschickt?“
>
> Am Tisch wird es still. Dann läutet deine Torglocke.

Jeder Spieler herrscht über ein menschliches Königreich. Er baut sein Schloss aus, stellt Heere zusammen und bestimmt ihre Ziele. Soldaten wählen Weg und Gegner selbst. Nur Helden lassen sich mit einem Rechtsklick gezielt bewegen. Sämtliche Kämpfe und Fähigkeiten laufen automatisch auf der gemeinsamen Karte ab.

**Stand nach sieben Fragerunden.** Spielprinzip, Umfang und Optionen sind festgelegt. Alle konkreten Werte für Kosten, Zeiten, Radien, Schadenswerte und Grenzwerte dienen dem ersten Spieltest. Ausführbar sind das [Balancemodell](throne-wars/balance.js) und der [lokale Rechner](throne-wars/balance.html). Die folgenden Kapitel beschreiben das geplante Spiel.

## 1 · Der Moment, auf den es ankommt

Du spielst Blau. Dein Schloss hat Stufe III erreicht. Von 50 Soldaten bewachen je fünf die Goldmine, den Steinbruch, den Wachturm und die Ruine an der Furt. Die übrigen 30 stehen im Hof. Zwei deiner letzten Goldkarren haben die Burg nie erreicht.

Du schickst die Kundschafterin Nela per Rechtsklick auf den Hügel. Von dort aus sieht sie rote Reiter auf der Brücke. Dein Mitspieler hat gerade die Feldärztin verloren und bittet um Gold. Beide Burgen haben einen Markt. Du kannst helfen, aber der Karren müsste über dieselbe Brücke.

Dann kippt die Partie. Rot ruft die Wache am Nordpass heim, um eine Belagerung abzuwehren. Sein Einfluss auf die Karte fällt unter die Siegschwelle. Sieben Sekunden vor dem Sieg verliert Rot den gesamten Fortschritt des Countdowns. Wenn du jetzt den Pass besetzt, fehlen dir weitere Soldaten am eigenen Tor. Die Entscheidung dauert einen Klick. Ihre Folgen kann der ganze Tisch beobachten.

### Die vier Regeln im Warteraum

1. **Baue dein Schloss aus.** Höhere Stufen eröffnen Bauplätze, Forschungen und neue Einheiten.
2. **Schicke ein Heer.** Wähle ein Ziel und die Besetzung. Soldaten kämpfen allein. Nur Helden erhalten Bewegungsbefehle.
3. **Halte deine Wege offen.** Jede Wache fehlt zu Hause. Erst der eintreffende Karren bringt den Ertrag.
4. **Behalte das Spielziel im Blick.** Die letzte Burg, die meisten Punkte oder die Kontrolle über das Land entscheiden.

## 2 · Spielrhythmus und Sieg

Der Host bestimmt Dauer, Spielgeschwindigkeit und Burgfrieden. Die Beispielpartie dauert bei einfachem Tempo 20 Minuten. Die Uhr läuft in jedem Menü weiter. Die drei Endspielmarken liegen bei 50, 75 und 90 % der gewählten Dauer. Bau-, Forschungs- und Produktionsfaktoren gelten zusätzlich zum globalen Tempo. Der Warteraum zeigt die voraussichtliche reale Dauer an.

| Spielzeit | Was am Tisch passiert | Regel |
|---|---|---|
| 00:00–01:00 | Hof ausbauen, erste Trupps anwerben, Nachbarn ansehen | Burgfrieden bis 01:00. Angriffe lassen sich vorbereiten, der Ausmarsch muss danach bestätigt werden. |
| 01:00–05:00 | Erste Vorstöße und Kämpfe um die Rohstoffquellen | Alle Straßen öffnen. Wer Truppen zur Goldmine schickt, kann sie beim ersten Angriff auf die eigene Burg vermissen. |
| 05:00–10:00 | Belagerungen, Konter gegen entblößte Nachbarn | Das letzte Banner steht bis 10:00 unter Schutz. Bereits verlorene Banner bleiben verloren. |
| 10:00–15:00 | Erste Burgen fallen | Der Schutz des letzten Banners endet für alle gleichzeitig. |
| 15:00–18:00 | Die Sturmglocke läutet dreimal. Jeder sieht den Countdown. | Tore regenerieren nicht mehr. Die Schutzzeit nach einem Bannerverlust sinkt von 45 auf 20 Sekunden. |
| 18:00–20:00 | Die Entscheidung | Alle Tore fallen, auch verstärkte. Der Turm schweigt. Garnisonen kämpfen weiter. |
| 20:00 | Abrechnung | Nach der letzten gleichzeitigen Schadensrunde endet die Partie. |

**Drei Banner.** Jedes repräsentiert 150 dauerhafte Burgpunkte. Nur das vorderste ist angreifbar. Fällt es, endet die Belagerung sofort. Überschuss verfällt. Eine einzelne Belagerung kann höchstens ein Banner kosten. Wirtschaft, Forschungen und Ausbildungsplätze bleiben erhalten. Schlossausbau verbessert Tor und Turm. Die drei Banner haben bei allen Burgen denselben Wert.

**Atempause.** Beim Bannerverlust wird das Tor sofort vollständig erneuert, sofern es noch Tore gibt. Während des Schutzes ist die Burg als Ziel gesperrt. Eigene Ausmärsche beenden die Atempause vorzeitig. Bei 15:00 wird eine laufende Restzeit auf höchstens 20 Sekunden gekürzt. Der Schutz des letzten Banners vor 10:00 gilt dagegen nur für den Bannerschaden. Das Tor und die Wache können weiterhin fallen. Die Zielvorschau zeigt das deutlich.

### Drei wählbare Siegziele

Eine Partei ist ein Einzelspieler oder ein Team. Wer die letzte Burg verliert, scheidet als Spieler aus. Ein Team bleibt im Rennen, solange eine seiner Burgen steht. Die letzte verbliebene Partei gewinnt immer sofort. Das gewählte Ziel bestimmt, ob eine Partie früher endet und wer bei Zeitablauf vorne liegt.

| Ziel | Entscheidung |
|---|---|
| Letzte Burg | Alle gegnerischen Burgen zerstören. Beim Zeitlimit entscheiden zuerst die verbliebenen Burgen, dann die Summe ihrer Burgpunkte und zuletzt der verursachte Bannerschaden. |
| Punkte | Ein Punkt je tatsächlich abgezogenem gegnerischen Bannerpunkt. Kein Punkt für Überschuss, Tor- oder Truppenschaden. Bei Zeitablauf gewinnt unter den verbliebenen Parteien die höchste Summe, danach entscheiden verbliebene Burgpunkte. |
| Kartenkontrolle | Einen vom Host gewählten Flächenanteil ohne Unterbrechung für die eingestellte Haltezeit kontrollieren. Bei Zeitablauf entscheiden der aktuelle Anteil und danach der Bannerschaden. |

### Wie das Land die Farbe wechselt

**Gezählt wird die gesamte begehbare Landfläche einschließlich neutraler und unentdeckter Felder.** Wasser und unbespielbare Randfelder sind ausgenommen. Der Nenner steht bei Spielbeginn fest. Alle zwei Spielsekunden und bei einem Besitzwechsel berechnet der Server die Einflusskarte neu. Vor einem möglichen Sieg prüft er den aktuellen Stand erneut.

- Eine lebende Burg kontrolliert einen Radius von 12 bis 16 Feldern je nach Schlossstufe. Eine besetzte Quelle, Ruine oder ein Wachturm strahlt acht Felder weit aus. Mobile Heere, vorbeiziehende Helden und Karren beanspruchen keinen Boden.
- Der Radius folgt den begehbaren Verbindungen. Ein Fluss begrenzt das Gebiet bis zum Übergang. Der Einfluss an einem Feld entspricht eins minus Weglänge geteilt durch Radius, mindestens null. Portale übertragen keinen Einfluss.
- Für jede Partei zählt der stärkste positive Einzelwert. Mehrere eigene Kreise überschneiden sich ohne Mehrfachwertung. Das Feld geht an den höchsten Wert. Gleichstand verschiedener Parteien lässt es neutral. Ein umkämpfter Außenposten setzt seinen Einfluss bis zur Klärung aus.
- Beispiel mit 10.000 Landfeldern und 55 % Ziel. 5.500 kontrollierte Felder starten den Countdown. Bei 5.499 geht der Fortschritt verloren. Ein öffentlicher Balken warnt alle vor einem nahenden Sieg, auch bei Kriegsnebel. Er verrät keine versteckten Standorte.
- Der Kartengenerator prüft vor dem Start, ob die Schwelle mit einer verbleibenden Burg und allen einnehmbaren Standorten rechnerisch erreichbar ist. Unpassende Kombinationen müssen vor der Partie sichtbar korrigiert werden. Bei geringer Quelldichte helfen mehr neutrale Wachtürme.

**Nach dem Fall.** Am Standort bleibt eine neutrale besetzbare Ruine. Die letzte siegreiche Armee kehrt regulär heim. Eine neue Besatzung kann nach den Quellenregeln alle 20 Sekunden einen Karren mit 4 Gold und 4 Stein auf den Weg schicken. Die Ruine produziert keine Truppen und verleiht kein zweites Schloss.

Ausgeschiedene Parteien liegen hinter überlebenden. Wer später ausscheidet, steht höher. Gleichzeitig ausgeschiedene Parteien und bei allen Kriterien gleiche Parteien teilen ihren Platz. Fallen die letzten Burgen aller verbliebenen Parteien gleichzeitig, teilen sie den Sieg. Geteilte Plätze überspringen entsprechend viele Folgeplätze.

## 3 · Die prozedurale Weltkarte

Der Host wählt **Grünland und Wälder, Schneeland oder Wüste mit Oasen**. Eine Partie hat ein Landschaftsthema. Das Gelände wird aus einem wiederverwendbaren Startwert erzeugt. Kartengröße, Anteile von Wasser, Wald und Gebirge sowie Anzahl und Ergiebigkeit der Quellen sind einstellbar. Wetter, Tageswechsel und zufällige Weltereignisse entfallen.

### Gelände und Wege

| Gelände | Vorgeschlagene Gehzeit je Feld für Fußtruppen | Wirkung |
|---|---:|---|
| Wiese, Weg, Brücke | 1 s | Freie Passage |
| Wald | 1,5 s | Begehbar, langsam |
| Gebirge | 2 s | Begehbar, sehr langsam |
| Fluss, See | gesperrt | Umweg über Land, eine Brücke oder Furt |

Ein Ziel genügt. Die Wegsuche minimiert die gesamte Marschzeit einschließlich Gelände. Eine reine Reitergruppe benötigt zwei Drittel der Zeit, mit Ramme gilt ohne Zugpferde das Vierdrittelfache. Beispiel für zwei mögliche Wege zu einem Bergwerk. Acht Bergfelder kosten 16 Sekunden. Der Umweg über zwölf Wiesenfelder dauert zwölf Sekunden und wird automatisch gewählt. Es gibt keine Wegpunkte. Der Auftrag bleibt auch bei einer Feindbegegnung bestehen. Nach Verlusten ändert sich das Tempo entsprechend den Überlebenden.

**Fairer Start.** Der Generator prüft vor Freigabe, ob alle Burgen und Quellen erreichbar sind. Jede Burg braucht mindestens zwei Ausgänge. Die Marschzeiten zur nächsten Quelle und nächsten feindlichen Burg dürfen jeweils höchstens 20 % vom Median aller Startplätze abweichen. Ungeeignete Karten werden neu erzeugt. Ein Test über viele Startwerte soll zeigen, ob die Grenzen auch bei zwei und zwölf Burgen funktionieren.

**Gegenmarsch.** Ein gemeinsamer Wegabschnitt zwischen zwei Burgen entspricht 18 Wiesenfeldern. Rot braucht mit Ramme 24 Sekunden. Blau startet sechs Sekunden später in Gegenrichtung mit Reitern, die zwölf Sekunden benötigen. Ohne Kampfhalt treffen sich ihre Marschlinien bei Sekunde zwölf auf halbem Weg. Der Sieger setzt seinen Auftrag fort. Auf einer schmalen Brücke kann so eine kleine Wache Zeit gewinnen.

### Drei Sichtmodi des Hosts

- **Offen.** Gelände, Orte und Heere sind sichtbar. Die privaten Vorräte und Aufträge anderer bleiben geheim.
- **Bekannte Karte.** Gelände und Orte sind aufgedeckt. Besatzungen, Karren und Heere sieht man nur in Reichweite eigener oder verbündeter Burgen, Wachen und Truppen. Alte Meldungen tragen einen Zeitstempel.
- **Erkundung.** Zunächst ist nur das Umfeld der eigenen Partei bekannt. Aufgedecktes Gelände bleibt sichtbar. Bewegliche Gegner verschwinden außerhalb der Sichtweite. Helden erkunden per Rechtsklick. Bei ausgeschalteten Helden entsendet der Spieler reguläre Verbände zu vom Spiel markierten Erkundungszielen am bekannten Kartenrand. Sie kehren nach Erreichen automatisch um. Die Wegvorschau verrät keine verdeckten Hindernisse.

Der Host sendet jedem Gerät nur freigegebene Informationen. Unentdeckte Orte sind keine direkt auswählbaren Angriffsziele. Für verdeckte Angriffe gibt es erst beim Entdecken eine Warnung. Auch Bots erhalten nur die Informationen ihres Sichtmodus.

### Neutrale Orte und Gegner

| Ort | Was der Spieler tun kann |
|---|---|
| Schatztruhe | Die erste eintreffende Gruppe nimmt einen einmaligen Rohstofffund auf und bringt ihn nach Hause. |
| Verlassene Burg | Die vorhandene Ruine wie einen Außenposten besetzen. |
| Söldnerlager | Gegen Gold sofort einige reguläre Einheiten unter dem eigenen Bevölkerungslimit anwerben. Die Gruppe marschiert automatisch zur Burg. |
| Magischer Schrein | Mit aktivierter Magie einen zeitlich begrenzten Bonus für die ankommende Gruppe auslösen. Ohne Magie wird hier eine Truhe erzeugt. |
| Wachturm | Wache dauerhaft stationieren, Sicht vergrößern und Land beanspruchen. |
| Heilbrunnen | Verwundete einer eintreffenden Gruppe über einige Sekunden heilen. Gefallene bleiben tot. |
| Portalpaar | Nach Entdeckung beider Enden automatisch als Abkürzung für Heere nutzbar. Helden können den Eingang direkt ansteuern. Karren bleiben auf Landwegen. |

Wertvolle Quellen haben neutrale Bewacher. Monsterlager belohnen ihre einmalige Räumung mit Vorräten. Wandernde Kreaturen folgen bei Kartenerzeugung festgelegten Patrouillen. Sie können in Kämpfe geraten, geben aber weder Spielerbefehle noch Gebietseinfluss. Diese Gegner sind Teil der Karte. Die erste sichere Versorgung einer Burg darf nicht von einem zufälligen Monsterzug abhängen.

## 4 · Der Burghof und seine Wirtschaft

Hinter dem eigenen Wappen öffnet sich ein Hof mit festen Bauplätzen. Eine kleine Baustelle zeigt den laufenden Ausbau. Die Lage der Gebäude beeinflusst die Verteidigung nicht. Jedes Gebäude ist direkt über sein Symbol erreichbar. Das vermeidet freies Platzieren auf kleinen Displays.

| Rohstoff | Start | Pro Minute | Quelle | Wichtigste Ausgaben |
|---|---:|---:|---|---|
| Gold | 90 | 60 | Münzhaus | Sold, Forschung, Spezialgebäude |
| Holz | 75 | 45 | Sägewerk | Bögen, Rammen, Gebäude |
| Stein | 45 | 30 | Steinbruch | Befestigungen, Werkstatt, Ausbau |
| Nahrung | 70 | 60 | Bauernhof | Anwerbung, besonders Reiterei |

Alle vier Quellen starten auf Stufe I. Die Produktion läuft stetig. Alle vier Sekunden werden zum Beispiel 4 Gold, 3 Holz, 2 Stein und 4 Nahrung gutgeschrieben. Intern bleiben Bruchteile erhalten. Die Anzeige rundet ab. Das Lager fasst je 300. Überschüsse verfallen, eine volle Leiste blinkt einmal auf. Nahrung wird nur bei Anwerbung bezahlt. Es gibt keinen laufenden Unterhalt.

### Fünf Schlossstufen

Kosten folgen überall der Reihenfolge **Gold / Holz / Stein / Nahrung**. Schloss I steht bei Spielbeginn. Das Schloss belegt beim Ausbau den Bautrupp. Zwei Wohnhäuser erhöhen die Bevölkerung um jeweils zwölf Plätze. Die Hostgrenze gilt zum Schluss. Helden haben eigene Plätze. Zusätzliche Lebenspunkte beim Ausbau erhöhen das aktuelle Tor einmalig um den Unterschied der Maxima.

| Stufe | Kosten · Dauer | Bevölkerung ohne Häuser | Helden | Torpunkte · Turmschaden | Neu im Burghof und sichtbare Veränderung |
|---|---|---:|---:|---|---|
| I · Holzburg | Start | 24 | 0 | 90 · 6 | Palisade, Kaserne, Schreibstube, Hofgebäude, Miliz, Speere und Hofausbau |
| II · Steinburg | 35 / 35 / 20 / 0 · 30 s | 40 | 1 | 120 · 7 | Steinsockel, Heldenhalle, Markt, Bögen, Schwertkämpfer |
| III · Festung | 60 / 45 / 40 / 0 · 45 s | 64 | 1 | 155 · 8 | Doppeltor, Stall, Werkstatt, Reiter und Ramme |
| IV · Zitadelle | 85 / 65 / 60 / 0 · 60 s | 96 | 2 | 195 · 10 | Ecktürme, Armbrüste, Katapulte, zweite Ausbildungsreihe |
| V · Königsschloss | 120 / 95 / 90 / 0 · 75 s | 120 | 3 | 240 · 12 | Hoher Bergfried, vergoldete Fahnen, letzte Forschungsstufe |

Die Burg beginnt mit acht Speeren und vier Milizionären. Ihr Bautrupp, ihre Kaserne, die Schreibstube und später die Heldenhalle arbeiten parallel. Pro Reihe lassen sich mehrere Einheiten in Blöcken zu 1, 5 oder 10 bestellen. Bereits vorgemerkte Einheiten reservieren Rohstoffe und Plätze. Nur wartende Aufträge sind stornierbar. Der Client zeigt den Zeitpunkt der nächsten fertigen Einheit.

### Bauplätze und Kosten

| Gebäude | Kosten | Dauer | Wirkung |
|---|---:|---:|---|
| Ein Hofgebäude für Rohstoffe auf II | 15 / 20 / 10 / 0 | 20 s | Diese Quelle liefert 50 % mehr als zu Beginn. |
| Dieselbe Quelle auf III | 30 / 30 / 20 / 0 | 35 s | Diese Quelle liefert das Doppelte des Startwerts. |
| Wohnhaus, zweimal möglich | 15 / 25 / 10 / 0 | 20 s | Je zwölf zusätzliche Plätze bis zur Hostgrenze. |
| Heldenhalle | 30 / 25 / 20 / 0 | 25 s | Rekrutierung und Ersatz von Helden ab Schloss II. |
| Marktplatz | 20 / 30 / 10 / 0 | 25 s | Dynamischer Tausch und Lieferungen im Team ab Schloss II. |
| Stall | 25 / 30 / 10 / 0 | 25 s | Reiter werden verfügbar. |
| Werkstatt | 30 / 30 / 25 / 0 | 35 s | Rammen werden verfügbar. |
| Kaserne II | 35 / 35 / 30 / 0 | 35 s | Neue Ausbildungen dauern 20 % kürzer. |
| Ringmauer | 25 / 20 / 60 / 0 | 40 s | Ab III zusätzlich 30 Torpunkte. |
| Wachturm II | 40 / 25 / 50 / 0 | 40 s | Ab III zusätzlich 3 Schaden pro Pfeil. |

Die zweite Produktionsreihe ab IV ändert die Dauer je einzelner Ausbildung nicht. Die beiden Verteidigungsausbaustufen entfallen nach dem endgültigen Fall der Tore. Unerledigte Aufträge dafür werden erstattet.

### Marktplatz

Alle Märkte nutzen gemeinsame Kurse. Zum Start kostet eine Einheit Holz, Stein oder Nahrung jeweils ein Gold vor Gebühren. Jeder Nettokauf von zehn Einheiten erhöht den jeweiligen Kurs um 5 %, ein Verkauf senkt ihn entsprechend. Kurse liegen zwischen 0,5 und 2 Gold. Alle 30 Sekunden nimmt die Abweichung vom Startpreis um ein Zehntel ab. Eine Gebühr von 10 % pro Geschäft und die Abrechnung in kleinen Schritten verhindern Gewinn durch sofortiges Zurücktauschen. Beim Bestätigen gilt das angezeigte Preislimit.

Verbündete können Rohstoffe nur zwischen zwei gebauten Marktplätzen verschicken. Der Sender zahlt beim Aufbruch. Der Karren kann unterwegs geplündert werden. Ankunft erhöht den Vorrat des Empfängers. Diese Transfers und Marktgeschäfte verändern die Wirtschaftsleistung für die Landwehr nicht.

### Drei unabhängige Forschungsbereiche

Alle sieben gewünschten Themen sind auf drei Bereiche verteilt. Keine Wahl sperrt eine andere Richtung. Die Schreibstube bearbeitet pro Burg jeweils ein Projekt. Die Stufen I bis V des Schlosses öffnen nacheinander weitere Projekte. Testkosten pro Projekt auf Stufe II bis V sind 25 / 15 / 5 / 0, 40 / 25 / 15 / 0, 60 / 35 / 25 / 0 und 85 / 50 / 40 / 0. Die Dauer steigt von 25 auf 40, 55 und 70 Sekunden.

| Bereich | II | III | IV | V |
|---|---|---|---|---|
| Wirtschaft und Logistik | Erntewerkzeuge, +10 % Hofproduktion | Achsen, +20 % Karrentempo | Zugpferde, Rammen bremsen weniger | Wegebau, 25 % kürzere Heimwege |
| Militär und Verteidigung | Widerhaken, +1 Bogenschaden | Schildwall, +10 % Leben für Fußsoldaten | Armbrustwinden, 10 % kürzere Nachladezeit | Torbeschläge, +15 % Tormaximum bis zum Endspiel |
| Helden, Magie und Aufklärung | Signalfeuer, +2 Sichtfelder für Türme | Ausbildung, +10 % Heldenerfahrung | Runen, 10 % kürzere magische Abklingzeiten | Fernsicht, +2 Sichtfelder für Wachen |

Ohne Helden ersetzt ein schnellerer Aufbau der Wachturmsicht die Heldenausbildung. Ohne Magie verbessert die Runenstufe stattdessen die Reichweite der Warnlichter. Aufklärung nutzt Sicht und Erkundung. Es gibt kein separates Spionage-, Diebstahl- oder Sabotagesystem.

## 5 · Außenposten und Nachschub

Jede Burg darf beliebig viele Orte halten, solange sie Truppen entbehren kann. Einige ergiebige Quellen werden von neutralen Kämpfern bewacht. Jeder besetzte Ort bindet dauerhaft mindestens einen Soldaten aus dem eigenen Bevölkerungslimit.

| Ort | Ladung pro Karren | Bruttoertrag je Spielminute bei freier Strecke |
|---|---:|---:|
| Goldmine | 10 Gold | 30 Gold |
| Holzfällerlager | 8 Holz | 24 Holz |
| Steinbruch | 6 Stein | 18 Stein |
| Kornfelder | 10 Nahrung | 30 Nahrung |
| Burgruine | 4 Gold und 4 Stein | 12 Gold und 12 Stein |

Diese Erträge kommen zur sicheren Produktion der Burg hinzu. Erst ein eingetroffener Karren erhöht den Vorrat bis zum Lagerlimit. Der Hofausbau beeinflusst nur die eigene Produktion.

### Die einzige Ausnahme für reguläre Marschbefehle

1. **Losschicken.** Nach dem Burgfrieden wählen Spieler eine bekannte Quelle, Ruine oder einen Wachturm und ein bis acht reguläre Soldaten. Belagerungsgeräte bleiben zu Hause.
2. **Halten.** Ein freier Ort wird sofort besetzt. Die Wache bleibt bis zur Niederlage oder zum Rückruf. Ein überlebender Soldat ermöglicht die volle Förderung. Die Wache zählt zum Truppenlimit, belegt aber keinen Marschplatz mehr. Eigene und verbündete Spieler dürfen weder zusätzliche Soldaten schicken noch die Garnison direkt austauschen.
3. **Angreifen.** Kämpfe folgen denselben Echtzeitregeln wie auf freiem Feld. Währenddessen ruhen Förderung und Einfluss. Der letzte anwesende einsatzfähige Besatzungsverband übernimmt. Bei Abwehrsieg läuft die alte Produktion weiter. Gewinnt ein Angreifer, wechselt die Fahne und seine Produktion beginnt bei null. Verlieren alle Seiten ihre Soldaten, wird der Ort neutral.
4. **Rückruf.** Nur die komplette stationierte Wache darf unmittelbar zur eigenen Burg zurückgerufen werden. Der Ort wird mit dem Abmarsch frei und angefangene Ladungen verfallen. Bei Feindkontakt ist der Rückruf bis zum Gefechtsende gesperrt. Es gibt keinen direkten Marsch einer Wache zum nächsten Ziel. Fällt die Heimat, werden alle ihre Orte neutral.
5. **Konfliktfälle.** Eine feindliche Ankunft hat im selben Zeitschritt Vorrang vor einem Rückruf. Ist der Ort beim Eintreffen inzwischen verbündet, kehrt die Gruppe um. Ein Held kann einen Posten erkunden oder an seiner Eroberung teilnehmen. Er kann ihn nicht allein halten oder als nachträgliche Verstärkung einer bestehenden Wache dienen.

### Der Weg der Karren

Nach jeweils 20 ungestörten Produktionssekunden fährt ein sichtbarer Karren automatisch auf dem günstigsten Weg zur Heimatburg. Vorschlag für das Tempo ist das von Fußtruppen. Karren sind unbewaffnet, benötigen keinen Marschplatz und kämpfen nie. Auch nach einem Besitzwechsel bleibt ein bereits gestarteter Karren seinem ursprünglichen Besitzer zugeordnet. Fällt dessen Burg, verschwindet er.

Trifft ein einsatzfähiges feindliches Heer auf den Karren, plündert es automatisch die Hälfte der Ladung. Der Rest verfällt. Die Beute wird dem Plünderer bei eigener Heimkehr gutgeschrieben und geht verloren, wenn das Heer fällt. Ein Heer kann höchstens eine Karrenladung Beute tragen. Verbündete lassen Karren passieren. Ein stationierter Posten oder ein in eine Schlacht verwickeltes Heer kann keine Wagen aus der Ferne abfangen.

**Beispiel.** Blau übernimmt um 01:15 das Holzfällerlager. Bei zwölf Sekunden Wegzeit erreichen die Karren von 01:35 und 01:55 die Burg um 01:47 und 02:07. Grün überfällt den um 02:15 gestarteten dritten Karren auf einer Brücke. Blau hat 16 Holz erhalten. Grün kann 4 Holz heimbringen. Jetzt kann Blau die Wache zurückrufen und das Lager preisgeben oder ein Heer zu einem Ziel jenseits der Brücke schicken, um den Weg freizukämpfen.

## 6 · Acht reguläre Einheiten

Alle Parteien spielen Menschen und erhalten dieselben Werte. Jede Bestellung erzeugt genau eine sichtbare und eigenständig simulierte Figur oder Kriegsmaschine. Es gibt keine laufenden Unterhaltskosten. Jede reguläre Einheit beansprucht einen Platz. Als Testgrenze gelten höchstens zwei Belagerungsgeräte je Schlossstufe.

| Einheit | Ab | Kosten G / H / S / N | Zeit | Leben | Schaden · Intervall | Reichweite | Aufgabe |
|---|---|---|---:|---:|---|---:|---|
| Miliz | I | 3 / 1 / 0 / 3 | 3 s | 22 | 4 · 1,2 s | 1 | Günstige Wache und Lückenfüller |
| Speerträger | I | 4 / 2 / 0 / 4 | 4 s | 36 | 6 · 1,8 s | 1,5 | Doppelter Schaden gegen Reiter |
| Schwertkämpfer | II | 5 / 1 / 1 / 4 | 5 s | 52 | 7 · 1,6 s | 1 | Schwere Infanterie, reduziert Pfeilschaden um 2 |
| Bogenschütze | II | 5 / 3 / 0 / 3 | 4 s | 22 | 6 · 1,8 s | 5 | Beginnt zu schießen, bevor die Fronten aufeinandertreffen |
| Reiter | III | 9 / 0 / 0 / 7 | 7 s | 48 | 10 · 1,6 s | 1 | Schnell, +50 % gegen Fernkämpfer |
| Ramme | III | 8 / 12 / 2 / 0 | 10 s | 65 | 2 · 2,5 s | 1 | 22 Schaden gegen Tor oder Banner |
| Armbrustschütze | IV | 6 / 4 / 1 / 3 | 6 s | 25 | 13 · 2,8 s | 5 | Durchschlägt den Pfeilschutz schwerer Infanterie |
| Katapult | IV | 12 / 16 / 5 / 0 | 14 s | 40 | 8 · 4 s | 3–8 | Schweres Einzelgeschoss, 18 Bauwerksschaden, tote Zone im Nahbereich |

Stall und Werkstatt sind zusätzliche Voraussetzungen. Normale Nahkämpfer verursachen 3 und Fernkämpfer 2 Bauwerksschaden pro Treffer. Flug, Heilung, Magie, Beschwörungen und spielbare Monsterformen bleiben Helden vorbehalten.

### Ausmarsch und Heimkehr

**Ziel wählen → Anzahl je Typ festlegen → Restwache prüfen → bestätigen.** Der Knopf nennt Ziel und Truppenzahl. Die letzte Zusammenstellung lässt sich erneut auswählen, eine leere Wache erzeugt einen Warnhinweis. Ändert sich die Verfügbarkeit, bleibt der Plan offen. Der Host schickt niemals ungefragt weniger Einheiten los.

- Zwei gleichzeitige ausgehende Heere sind der erste Testwert. Pro Ziel darf nur ein eigener Verband unterwegs sein. Angriffe belegen ihren Platz bis zur Heimkehr, Expeditionen bis zur Stationierung. Ein späterer Rückruf einer Wache ist auch bei zwei belegten Plätzen möglich.
- Reguläre Soldaten erhalten keine Wegpunkte, Rückrufe während des Marsches, Fokusziele oder Befehle zum Halten. Sie halten am Ziel Wache, erfüllen ihren Auftrag oder kommen automatisch zurück. Heimkehrer können erneut angegriffen werden.
- Unter Belagerung sind neue Ausmärsche der Garnison gesperrt. Ausbau, Ausbildung und Forschung laufen weiter. Fällt die Zielburg vor Eintreffen, kehren die Angreifer um. Fällt die Heimat, lösen sich ihre Heere und Wachen nach der gleichzeitigen Schadensauswertung auf.

### Echtzeitkampf mitten auf der Weltkarte

Jede Figur hat Position, Lebenspunkte, Ziel, Reichweite, Bewegungstempo und eine eigene Angriffszeit. Die erste Reihe sammelt sich am Gegner. Hintere Reihen suchen freie Nachbarfelder. Bogenschützen schießen aus der Distanz. An einer Brücke können weniger Nahkämpfer gleichzeitig zuschlagen. Ein physisch blockierter Soldat verursacht keinen Schaden durch andere hindurch.

1. Feinde in Sicht werden anhand von Reichweite, Erreichbarkeit, unmittelbarer Bedrohung und Typpriorität gewählt. Bei gleicher Eignung entscheiden Distanz und anschließend eine stabile Einheitenkennung. Der aktuelle Gegner bleibt gebunden, solange er gültig ist. Eine kurze Verfolgungsgrenze hält reguläre Heere auf ihrem Auftrag.
2. Figuren bewegen sich in Angriffsreichweite, führen ihre Animation aus und schlagen zu oder erzeugen ein Projektil. Pfeile und Steine besitzen Flugzeit. Ein Geschoss auf einen bereits gefallenen Gegner trifft keinen beliebigen Ersatzmann.
3. Alle im selben Zeitschritt eintreffenden Treffer werden gemeinsam verrechnet. Die Reihenfolge lautet Grundwert, Typbonus, Forschung, Frontbreite, Heldenwirkung und Rüstung. Bruchteile bleiben intern erhalten. Gefallene können im selben Schritt noch einen bereits ausgelösten Treffer landen.
4. Der Sieger setzt seinen Auftrag fort. Neu ankommende Armeen können direkt in laufende Kämpfe eingreifen. Verbündete fügen einander keinen Schaden zu. Trifft eine dritte Partei ein, gelten dieselben Zielregeln für alle.
5. Aus dem sichtbaren Gefecht entsteht ein Bericht mit Verlusten, Zeitpunkt des Torbruchs und entscheidenden Effekten. Es gibt keine globale Salvenrunde und keinen Wechsel in eine zweite Kampfansicht.

### Am Burgtor

Die Garnison und verbündete Hilfstruppen rücken in den Verteidigungsbereich. Soldaten bekämpfen erreichbare Verteidiger, Rammen und Katapulte suchen bevorzugt das Tor. Nach dem Durchbruch ist das aktive Banner angreifbar. Der Turm feuert alle zwei Sekunden auf einen Gegner in Reichweite. Neu fertiggestellte Soldaten treten sofort der Verteidigung bei.

Eine Belagerung beginnt mit dem ersten Feindkontakt im Burgbereich. Bis zum Endspiel endet sie spätestens nach 30 Spielsekunden. Neuankömmlinge setzen diese Frist nicht zurück. Bei Bannerverlust oder Zeitablauf treten alle beteiligten Angriffsverbände den Heimweg an. Der Bannerschutz verdrängt angreifende Helden aus dem Burgbereich. Ab 90 % der Spielzeit entfällt das Zeitlimit der Belagerung. Die Grenze von einem Banner pro Angriff bleibt erhalten.

Nach 30 Sekunden ohne Belagerung regeneriert das Tor 2 Punkte pro Sekunde bis zum Maximum. Die Sturmglocke beendet diese Reparatur. Überlebende erhalten im eigenen Hof nach 20 friedlichen Sekunden volle Lebenspunkte. Bannerschaden bleibt dauerhaft.

## 7 · Heldenhalle und Helden

**Nur ein ausgewählter Held kann per Rechtsklick zu einem Bodenpunkt laufen.** Auf dem Handy dieselbe Aktion über Porträt und Ziel antippen. Der Bewegungsbefehl wirkt nur auf diese Figur. Soldaten folgen keinem versetzten Helden. Außerhalb des Kampfes kann ein Held vor dem Ausmarsch einem Heer zugeordnet werden. Ein neuer individueller Marschbefehl löst die Begleitung.

Helden wählen Gegner, Heilziele und Fähigkeiten selbst. Während einer laufenden Angriffsanimation bleibt ein neuer Bewegungswunsch vorgemerkt. Fähigkeitsknöpfe und manuell gezielte Zauber entfallen. Ein Held, der allein auf eine Wache trifft, kann kämpfen, aber weder ein Banner brechen noch Gebiet beanspruchen.

| Held | Rolle | Automatischer Effekt auf Stufe 1 |
|---|---|---|
| Mara, Bannerträgerin | Armee stärken | +15 % Truppenschaden für Verbündete im Umkreis von vier Feldern |
| Veit, Kriegstrommler | Feinde schwächen | −20 % Angriffstempo für nahe Feinde für vier Sekunden, frühestens alle zwölf Sekunden |
| Jorun, Feldärztin | Heilen und wiederbeleben | Alle vier Sekunden acht Lebenspunkte für einen Verwundeten. Mit Magie einmal je Gefecht einen gefallenen Soldaten innerhalb von fünf Sekunden zurückholen. |
| Rurik, Schildmeister | Verteidigen | Fängt alle drei Sekunden bis zu acht Schaden eines benachbarten Verbündeten ab |
| Nela, Falknerin | Aufklären | +50 % Sicht, halbierter Geländemalus. Mit Magie kurzer automatischer Flug über schweres Gelände, kein Überqueren von Wasser. |
| Alva, Verwalterin | Wirtschaft | Im eigenen Burghof +15 % für die aktuell knappste Hofressource, Neubewertung alle 20 Sekunden |
| Edda, Ruferin | Beschwören | Mit Magie im Gefecht einen Steingolem für zwölf Sekunden rufen, frühestens alle 30 Sekunden |
| Tarek, Feuerseher | Flächenschaden | Mit Magie alle zehn Sekunden einen Feuerkreis auf eine Gruppe von mindestens drei Gegnern legen |

**Rekrutierung.** Ab II sind Mara, Veit, Jorun und Rurik verfügbar. III ergänzt Nela und Alva. IV ergänzt Edda und Tarek. V schaltet den dritten gleichzeitigen Helden frei. Je Typ und Spieler ist nur ein Exemplar zulässig. Testkosten sind 35 Gold und 20 Nahrung bei 20 Sekunden Rekrutierungsdauer. Identische Auren addieren sich nicht. Für den ersten Test gilt nur der stärkste gleichartige Effekt in Reichweite.

**Erfahrung.** Ein Held erhält für nahe Kämpfe, Heilung, aufgeklärte neue Felder oder erfolgreiche Wirtschaftslieferungen rollenspezifische Erfahrung. Dieselbe Aufdeckung oder Lieferung zählt höchstens einmal. Für Stufe 2 bis 5 sind kumuliert 40, 100, 180 und 280 Erfahrung nötig. Jede Stufe erhöht maximale Lebenspunkte um 10 % des Basiswerts und die Stärke der Hauptfähigkeit um 5 % ihres Grundwerts. Keine manuelle Talentwahl oder Ausrüstung.

**Tod.** Die Figur verschwindet und verliert ihre gesamte Erfahrung. Derselbe Typ wird nach 60 Spielsekunden in der Halle wieder kaufbar. Der Spieler muss ihn zum vollen Preis neu anwerben. Andere verfügbare Typen können einen freien Platz früher füllen. Beschworene Wesen verschwinden beim Tod ihres Helden. Sie besetzen weder Standorte noch erhalten sie Landwehransprüche.

**Optionen.** Ohne Magie entfallen die beiden reinen Zauberhelden, Flug, Wiederbelebung und magische Schreinwirkungen. Heilkunst und Aufklärung bleiben verfügbar. Ohne Helden entfallen Heldenhalle und Heldenbefehle. Aktivierte Magie kann dann noch neutrale Schreine betreffen. Es gibt keine Spionageaufträge oder Sabotageaktionen.

## 8 · Drei Regeln gegen einen uneinholbaren Vorsprung

Die drei Regeln wirken an verschiedenen Stellen. Große Verbände gewinnen weniger zusätzliche Schlagkraft pro Kämpfer. Besetzte Gebiete binden Personal. Nach einer Niederlage erleichtert die Landwehr den Wiederaufbau. Der Host bestimmt die Stärke der Landwehr. Die beiden anderen Regeln gehören zum Grundspiel.

### 8.1 · Frontbreite

Bis zehn aktive Soldaten wirken voll. Jeder weitere trägt rechnerisch die Hälfte zum Truppenschaden bei. Das Modell verteilt die Verringerung gleichmäßig auf alle Beteiligten. Keine Figur muss künstlich warten und alle Lebenspunkte bleiben erhalten.

```text
Wirksame Zahl = min(N, 10) + 0,5 × max(0, N − 10)
Schadensfaktor = wirksame Zahl / N       für N > 0
```

| Gleichzeitig angreifende Soldaten | 8 | 10 | 16 | 30 | 50 | 100 | 120 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Wirkung gleich starker Soldaten | 8 | 10 | 13 | 20 | 30 | 55 | 65 |

N zählt nur tatsächlich angreifende reguläre Einheiten derselben Partei im lokalen Gefecht. Räumlich zusammenhängende Angriffsgruppen gegen dieselbe Front werden gemeinsam gezählt, auch wenn sie in verschiedenen Befehlen ankamen. Ein zweites Gefecht am anderen Ende der Karte hat einen eigenen Wert. Im Prototyp werden benachbarte Angriffsziele bis vier Felder Abstand zu einer Front zusammengefasst. Ausschlaggebend ist der Stand beim Auslösen des Treffers. Einheiten, die noch außer Reichweite hinter der Brücke warten, zählen nicht zusätzlich. Helden, Turmfeuer und direkter Bauwerksschaden sind ausgenommen.

### 8.2 · Überdehnung

Von 50 Soldaten bewachen viermal fünf die Außenposten. Nur 30 bleiben für den Ausfall. Schickt der Spieler alle 30 los, erzielen sie im selben Gefecht die Angriffskraft von 20 gleichartigen Kämpfern. Die Heimat liegt offen. Eine zurückgerufene Wache würde den Standort, dessen Ertrag und den dortigen Einfluss gleichzeitig aufgeben.

Die Wachen behalten ihren gesamten Heerwert für die Landwehr. Das Verlegen von Soldaten löst daher keine künstliche Aufholhilfe aus. Auch die 20 Wachen eines reichen Gegners können geschlagen werden, bevor der Hauptverband zurückkehrt.

### 8.3 · Landwehr

Ab 02:00 berechnet der Server alle zehn Sekunden drei Werte. Für jede Größe dient der Median der anderen noch aktiven Parteien als Vergleich. Im Duell ist das der direkte Gegner. Im Teammodus werden jeweils die Summen der Partei durch ihre ursprüngliche Spielerzahl geteilt. Dadurch lösen einzelne schwache Teammitglieder bei einem insgesamt führenden Team keinen Sonderbonus aus.

| Größe | Gewicht | Messung |
|---|---:|---|
| Heer | 60 % | Summe der regulären Grundkosten aller lebenden und bereits bestellten Soldaten. Garnisonen, Quellenwachen und Rückkehrer zählen mit. |
| Wirtschaft | 25 % | Reguläre Hofproduktion plus tatsächlich zugestellte Ladungen der letzten 60 Sekunden vor Lagerbegrenzung. Ausgeben oder Horten verändert den Wert nicht. |
| Burg | 15 % | Summe der verbliebenen Bannerpunkte einschließlich noch unbeschädigter Banner. |

Ein Punkt jeder Ressource zählt im ersten Test gleich viel. Der Vergleich je Größe ist der eigene Wert geteilt durch den Vergleichswert. Ist der Vergleichswert null, wird dieses Verhältnis auf eins gesetzt. Überlegenheit in einer Größe gleicht Schwächen in einer anderen aus.

```text
Stärke = 0,60 × Heerverhältnis + 0,25 × Wirtschaftsverhältnis + 0,15 × Burgverhältnis
Anteil der Hilfe = begrenze((0,90 − Stärke) / 0,50, 0, 1)
Rabatt = Anteil der Hilfe × Höchstsatz der Hoststufe
```

Die Höchstsätze sind **Aus 0 %, Leicht 12,5 %, Normal 25 %, Stark 30 %**. Höchstens 10 % Rückstand bleiben ohne Auswirkung. Bei mindestens 60 % Rückstand ist der Höchstsatz erreicht. Es gibt weder zusätzliches Gold noch einen versteckten Kampfbonus.

| Eigene Stärke | Rabatt auf Normal | Ausbildung eines Speerträgers |
|---|---:|---:|
| 100 % | 0 % | 4 s |
| 90 % | 0 % | 4 s |
| 70 % | 10 % | 3,6 s |
| 60 % | 15 % | 3,4 s |
| 40 % oder weniger | 25 % | 3 s |

**Rechenprobe.** Blau hat 50 Speerträger einschließlich 20 Wachen. Rot hat 100. Blau erwirtschaftet 60 % des roten Ertrags und beide besitzen gleich viele Bannerpunkte. Blau erreicht damit 30 + 15 + 15 = 60 % Stärke. Auf Normal kostet der Ersatz von drei gefallenen Speerträgern 10,2 Gold, 5,1 Holz und 10,2 Nahrung. Die Ausbildung in einer Reihe dauert 10,2 statt 12 Sekunden.

**Begrenzung.** Pro Burg und gleitenden 60 Sekunden sind höchstens 10 % des aktuellen Bevölkerungslimits aufgerundet, mindestens aber drei vergünstigte Bestellungen erlaubt. Bei 24 Plätzen sind das drei, bei 120 zwölf. Ein durch Feinde getöteter regulärer Soldat hinterlässt für 90 Sekunden einen Ersatzanspruch desselben Typs. Erst nach Ablauf des Wiederbelebungsfensters wird sein Tod endgültig gemeldet. Keine Ansprüche für Maschinen, Helden, Beschwörungen, Rückruf oder Entlassung. Neutraler Monsterschaden zählt im ersten Test nicht als feindlicher Spielerverlust.

Vorgemerkte Aufträge reservieren Anspruch, Rabatt und Quote sofort. Beim Storno erhält der Spieler nur die gezahlten Kosten zurück. Die ursprüngliche Frist verlängert sich nicht. Die Berechnung verwendet intern Bruchteile von Rohstoffen, damit der Nachlass bei preiswerter Infanterie spürbar bleibt. Die Dauer wird auf den nächsten Zehntelsekundenschritt aufgerundet. Die gemeinsame Teamstärke bestimmt den Prozentsatz. Ansprüche bleiben persönlich.

**Herleitung der Werte.** Der [Rechner](throne-wars/balance.html) hält für den Vergleich die bisherige Wirtschaftsleistung konstant. Verändere zuerst nur die Wachen, danach den Ertrag. Die erste Änderung verkleinert sofort das Feldheer. Erst eintreffende Lieferungen ändern die gemessene Wirtschaftsleistung.

## 9 · Bild, Bedienung und Ton

**Isometrische 16-Bit-Pixelgrafik.** Die frühen Fantasy-Strategiespiele der 1990er, besonders die Lesbarkeit von Warcraft I, dienen als Stilreferenz. Throne Wars erhält eigene Figuren, Wappen, Gebäude, Animationen, Stimmen und Musik. Dunkle Konturen, kräftige Stofffarben und klar erkennbare Silhouetten unterscheiden Soldaten auf Schnee, Sand und Gras. Beim Ausbau ersetzt jede Schlossstufe sichtbar Teile des Bauwerks.

Die Kamera lässt sich frei verschieben und zoomen. Die Minimap zeigt das Kamerarechteck, bekannte Ziele und sichtbare Gefahren. Ein Klick springt zu einem Ort. Bei maximalem Abstand bleibt jede sichtbare Spielfigur als einzelnes Pixelzeichen erhalten. In der Nähe sieht man Laufphasen, Waffenbewegung, Spannanimation, Geschosse und Treffer. Überfüllte Stellen zeigen Namen und Gesundheit erst bei Auswahl. Der Kampf läuft durchgehend auf der Weltkarte.

### Beispiel für die Hauptansicht

~~~~text
  07:42    Gold 86   Holz 71   Stein 42   Nahrung 39      Heer 50 / 64
  ─────────────────────────────────────────────────────────────────────
  RABE → DU     15 s    12 Speere · 6 Bögen · 1 Ramme        [Zum Tor]

      Wachturm            Brücke                HELDENHALLE
         ╲                  ╱                   Nela · Stufe 2
          ╲    Goldkarren  ╱                    [Auswählen]
        Goldmine         Schloss III            [Zum Helden]
                                                Gebiet 41 % / 55 %
      [Minimap]                                 4 Wachen · 20 Soldaten
  ─────────────────────────────────────────────────────────────────────
  [Karte]    [Burghof]    [Ausbildung]    [Forschung]    [Berichte]
~~~~

### Bedienung

- **Maus und Tastatur.** Links anklicken wählt ein Ziel, Esc schließt die oberste Ansicht. 1 bis 5 öffnen die Hauptansichten. Leertaste zentriert auf die eigene Burg. Eingabetaste bestätigt nur im aktiven Planer. Tasten lassen sich über die LANcade-Belegung ändern.
- **Handy.** Im Hochformat liegt die Karte oben. Ein Blatt fährt von unten bis zur Bildschirmmitte. Fünf große Symbole ersetzen die Textleiste. Antippen öffnet Werte und Kosten, Plus und Minus ändern die gewünschte Stückzahl. Keine Aktion setzt Ziehen, Rechtsklick oder Überfahren mit der Maus voraus. Bedienelemente bekommen mindestens 44 × 44 CSS-Pixel.
- **Schutz vor Fehlklicks.** Ein Zielwechsel verwirft die Bestätigung. Springt die Ansicht wegen eines Alarms, bleibt der Entwurf erhalten. Nur die eigens beschriftete Schaltfläche löst den Marsch aus. Gedrückthalten erhöht eine Menge, wiederholt aber keinen Marschbefehl.
- **Informationen.** Im Lager steht neben jedem Rohstoff die Rate pro Minute. Fehlende Kosten erscheinen mit Wartezeit, etwa „Noch 9 Holz · 12 s“. Das nächste Ausbildungsende steht direkt unter der Ankunftszeit des nächsten Feindes.
- **Quellen.** Jeder bekannte Standort trägt sein Rohstoffsymbol. Im Sichtbereich zeigt er Wappen, Besatzung und ausfahrende Karren. Gekreuzte Schwerter und „Förderung ruht“ kennzeichnen Kämpfe. Der eigene Lagerstand trennt sichere Hofproduktion und unterwegs befindliche Lieferungen. Eine Bauprognose kennzeichnet unsichere Lieferungen.

**Burghof.** Antippen des eigenen Schlosses öffnet die eigene detaillierte Ansicht mit festen Bauplätzen. Arbeiter, Baustellen und Produktionsanzeigen zeigen den Fortschritt direkt am Gebäude. Die Warnleiste und die Minimap bleiben erreichbar. Ein Alarm wechselt erst nach Bestätigung zurück zum bedrohten Ort.

### Dynamische Orchestermusik und Sprachausgabe

Streicher und leise Holzbläser begleiten den Ausbau. Nähert sich eine sichtbare feindliche Armee, kommen tiefe Trommeln hinzu. Im Kampf setzen Blechbläser ein. Nach acht ruhigen Sekunden klingt die zusätzliche Ebene aus. Das Endspiel erhält eine eigene Steigerung. Alle Abschnitte verwenden dieselbe Taktbasis für weiche Übergänge.

| Auslöser | Akustische Antwort | Sichtbare Entsprechung |
|---|---|---|
| Bestätigter Marsch | Horn und „Wir brechen auf!“ | Zielwappen und geschätzte Ankunft |
| Held erhält ein Bewegungsziel | Kurze individuelle Bestätigung | Zielmarke am Boden |
| Überfall auf Karren | „Der Nachschub ist abgeschnitten!“ | Symbol am letzten bekannten Ort |
| Sichtbarer Angriff auf die eigene Burg | Zwei Glockentöne und „Feinde vor den Toren!“ | Warnleiste mit bekannten Angreifern |
| Banner fällt | Stoffriss und Trommel | Wappen und Name für zwei Sekunden |
| Gegner hält die nötige Fläche | „Sie beanspruchen den Thron!“ | Öffentlicher Countdown |

Sprachausgabe, Musik, Effekte und Warnungen besitzen getrennte Regler. Wiederholte Bestätigungen werden gedrosselt. Warnungen haben Vorrang. Untertitel und Wappen halten die Informationen auch ohne Ton und unabhängig von Farbwahrnehmung verständlich.

## 10 · LAN-Party und Hostoptionen

### Einrichtung

| Bereich | Auswahl des Hosts · vorgeschlagene Startwerte |
|---|---|
| Teilnehmer | 2–12 Plätze einschließlich KI, jeder gegen jeden oder freie Teams. Ein Mensch kann gegen Bots spielen. |
| Sieg | Letzte Burg, Punkte oder Einflussfläche. Beispiel 55 % und 60 s ununterbrochene Kontrolle. |
| Zeit | Dauer in Minuten, globales Tempo und anfänglicher Burgfrieden. Startwerte 20 Minuten, 100 % und 60 s. |
| Landschaft | Kartengröße, Grünland, Schneeland oder Wüste, Anteile von Wasser, Wald und Gebirge |
| Wirtschaft | Zahl und Ergiebigkeit der Quellen, Startvorräte und Produktionsgeschwindigkeit |
| Entwicklung | Bau- und Forschungsgeschwindigkeit, Obergrenze für das Heer. Startwert 144 einschließlich Wohnhäusern. |
| Sicht | Offen, bekannte Karte mit beschränkter Sicht oder vollständige Erkundung |
| Sonderregeln | Helden und Magie getrennt ein- und ausschalten, Landwehr Aus, Leicht, Normal oder Stark |
| Bots | Leicht, Mittel oder Schwer je Sitz |

Der globale Geschwindigkeitsregler verändert die gesamte Simulationsuhr. Der Produktionsregler verändert Rohstoffproduktion und Ausbildung, der zweite Regler nur Bau und Forschung. Alle zeigen im Warteraum ihre gemeinsame Wirkung auf einen Beispielauftrag. Ungültige Kombinationen wie ein Schutz über die ganze Partie lassen sich nicht starten. Der Startwert der Landschaft wird intern für Fehlerberichte gespeichert. Zufallsereignisse, Wetter und eine manuelle Eingabe des Startwerts gehören nicht zum Hostmenü.

### Teamspiel und Ausscheiden

Jeder regiert seine Burg. Verbündete teilen ihre Sicht, können nach Bau beider Märkte Ressourcen senden und einander reguläre Soldaten zur Verteidigung einer Burg schicken. Ausbildung, Vorräte und Forschung bleiben persönlich. Verstärkung fremder Außenposten ist ausgeschlossen.

**Entsatz.** Der Empfänger sieht die Ankunft der Hilfstruppe. Sie verteidigt automatisch das Tor, bleibt dem Absender zugeordnet und zählt zu dessen Bevölkerung und Heerwert. Ist die Burg nach einer Belagerung wieder sicher, kehren die Helfer nach 20 friedlichen Sekunden heim. Trifft eine Hilfstruppe in Friedenszeiten ein, läuft dieselbe Frist ab Ankunft. Die verteidigende Partei teilt sich die Frontbreite. Verluste erzeugen Ansprüche beim ursprünglichen Besitzer.

**Ausscheiden.** Im Teammodus wechselt die Ansicht zur verbliebenen verbündeten Perspektive. Ausgeschiedene dürfen weder fremde Burgen verwalten noch durch freie Aufklärung helfen. Im Einzelspiel bleiben eigener Bericht und öffentlicher Zwischenstand sichtbar. Nach Ende der Partie wird die ganze Karte für die Auswertung aufgedeckt.

**Verbindungsabbruch.** Aufträge laufen weiter. Nach 15 Sekunden übernimmt eine defensive Vertretung mit dem gleichen Sichtbereich. Sie ersetzt Verluste und beginnt keine neuen Feldzüge. Ein Wiedereinstieg im selben Browser erhält Sitz, Wachen, Helden und bestehende Befehle. Wenn nur noch Bots spielen, kann der Host die Uhr beschleunigen.

**Bots mit erkennbaren Gewohnheiten.** Die KI nutzt dieselben öffentlichen Daten, Kosten, Befehle und Marschzeiten wie Menschen. Sie darf weder die unsichtbare Reserve auslesen noch eine eigene Niederlage rückgängig machen.

| Stärke | Entscheidungstakt | Verhalten |
|---|---:|---|
| Leicht | 8 s | Wechselt Wirtschaft und Ausbildung ab. Greift den nächsten erreichbaren Nachbarn mit mindestens zwölf Soldaten an und lässt zwei zurück. |
| Mittel | 4 s | Reagiert auf sichtbare Rammen, hält gegen eintreffende Heere Reserven und setzt nach fremden Ausmärschen nach. |
| Schwer | 2 s | Vergleicht Ankunft mit sichtbaren Rückkehrern, merkt sich frühere Garnisonen samt Zeitstempel und plant Gegenmärsche. |

Bei Rohstoffmangel schickt eine leichte KI zwei Soldaten zu einer freien Quelle. Die mittlere KI berücksichtigt die Sicherheit des Transportwegs. Die schwere KI nutzt sichtbare Karren und bekannte Engpässe für Überfälle oder greift eine schwach bewachte Heimat an.

**Abschluss.** Der Ergebnisbildschirm zeigt die Platzierung, verursachten Bannerschaden und den Zeitpunkt des eigenen Falls. Dazu kommt eine kleine Zeitleiste mit den Bannerverlusten. Ein Höhepunkt wie „Schlüssel hielt mit 4 Burgpunkten“ macht den Verlauf am Tisch erzählbar. Kein Extra verändert die Rangfolge.

**Party-Session.** Die bestehende Wertung vergibt 5, 3 und 1 Punkt, bei persönlicher Prio doppelt. Bots können Plätze blockieren. Teammitglieder erhalten den Rang ihres Teams, auch wenn ihre Burg bereits gefallen ist. Burgkrach erlaubt zwölf Plätze. In gemischten Sessions bleibt die niedrigere Grenze anderer Spiele bestehen.

## 11 · Bauplan für LANcade

Vorgeschlagene interne Spielkennung **thronewars**. Die vorhandene Kennung **castle** bleibt bei Castle Carnage. Alle Grafiken, Klänge und Regeln müssen offline verfügbar sein. Der Windows-Host führt die Simulation aus. Browser und Handy stellen den Zustand dar und schicken Entscheidungen.

| Bereich | Vorschlag |
|---|---|
| Spielraum | Eigenes Modul in `app/games/thronewars/` mit Raumverwaltung, Simulation und Botentscheidungen. Die Schnittstelle folgt den vorhandenen Spielräumen mit `createGame`, `connect`, `status`, `leave`, `updateUser` und `close`. |
| Darstellung | `app/public/thronewars/` für Karte, Menüs, Wappen und Ton. Regeln und Kosten als gemeinsam lesbare Daten für Host und Vorschau. |
| Lobby | Spiel in `app/server.mjs` registrieren. Spielkarte, Startdialog, Tastenzuordnung und Rückweg zur Lobby ergänzen. |
| Session | Aufnahme vor dem Erstellen der Liste der Session-Spiele. Einmalig `onResult` mit `places` und `participants` anhand der Lobby-IDs melden. |
| Tests | Regeltests ohne Browser, Geräteprüfung im Browser, anschließend eine WLAN-Runde mit Host und mehreren echten Handys. |

### Server und Lastgrenzen

- Der Host prüft Auftrag, Besitzer, Vorräte, Kapazität, Sicht und Ziel. Jede Befehlsnummer gilt einmal. Das gilt auch beim Wiedereinstieg während eines Kaufs.
- Die Simulation arbeitet zunächst mit 20 festen Schritten je Spielsekunde. Die Ausbildungszeit der Regelreferenz wird auf Zehntelsekunden aufgerundet. Eingaben, Bewegung und Kontakte, Geschosse, gleichzeitiger Schaden, Todesfälle, Besitz, Gebiet und Sieg folgen in reproduzierbarer Reihenfolge.
- Eine räumliche Unterteilung beschränkt die Zielsuche auf nahe Zellen. Gemeinsame Routen und lokale Ausweichbewegung halten große Märsche bezahlbar. Die Simulation behält alle Einzelfiguren. Für zwölf volle Burgen sind bis zu 1.728 reguläre Einheiten, 36 Helden, neutrale Gegner, Karren und Geschosse zu prüfen.
- Der Host überträgt sichtbare Änderungen statt vollständiger Karten in jedem Schritt. Der Client interpoliert die Bewegung. Kriegsnebel begrenzt bereits die Datenübertragung. Wiedereinstieg liefert einen neuen gefilterten Zustand.
- Der Regelkern in diesem Konzept ist eine Referenz für die spätere Serversimulation. Er berücksichtigt die drei Balanceregeln, das Ersatzkonto, Bevölkerung und Karrenbeute. Er enthält keine Netzwerksimulation und keine Wegsuche.

## 12 · Abnahme und Spieltests

### Bereits ausführbar

Im Projektordner startet `node --test tests/throne-wars-balance.test.mjs` die Tests der drei Balanceregeln. Der [Rechner](throne-wars/balance.html) lässt sich lokal ohne Server öffnen. Die danebenliegende Datei `balance.js` gehört dazu. Die Testfälle prüfen Rechenregeln. Erst Partien können zeigen, ob das Spiel länger spannend bleibt.

### Reihenfolge für den spielbaren Prototyp

1. **Feldschlacht.** Vier Burgen, eine Brücke, Speere, Bögen, Reiter und echte Geschosse. Kamera, Bewegungslogik, Frontbreite und automatische Zielwahl testen. Die wichtigste Beobachtung ist, ob der Verteidiger rechtzeitig erkennt, warum ein Gegenmarsch sinnvoll ist.
2. **Versorgung.** Alle acht Einheiten, Wirtschaft, Markt, Schlossstufen, Forschung, Wachen, Karren und Landwehr. Erste Partien mit zwei und vier Spielern auswerten.
3. **Kartenkontrolle.** Einflussradien, alle drei Sichtmodi, Helden, neutrale Orte, Monster, Portale und Teamhilfe ergänzen. Karten mit zwölf Burgen und vollständigen Armeen prüfen.
4. **LANcade.** Hostmenü, Bots, Lobby, Touch-Steuerung, Wiedereinstieg und Session-Wertung testen. Mehrere echte Handys im WLAN und das Windows-Hostfenster gleichzeitig verwenden.

### Abnahmefälle für die spätere Spielversion

| Test | Erwartetes Ergebnis |
|---|---|
| Rammenzug gegen Reiter mit sechs Sekunden Abstand auf 18 Wiesenfeldern | Ohne Halt läge der Schnittpunkt bei Sekunde zwölf in der Straßenmitte. Der erste Treffer hängt von Reichweite und Angriffszeit ab. |
| Eine Armee muss einen Fluss überqueren | Sie wählt die schnellste legale Route über eine Brücke oder Furt. |
| Dritter Karren im Beispiel aus Abschnitt 5 wird geplündert | Blau erhält 16 Holz, Grün erst bei Heimkehr 4 Holz. |
| Zweite Quelle bei bestehender Wache | Erlaubt. Eine zusätzliche Wache für dieselbe Quelle wird abgelehnt. |
| Rückruf bei zwei belegten Marschplätzen | Besatzung geht heim. Der Ort ist neutral. Beide Angriffsplätze bleiben belegt. |
| Zwei eigene Einflussradien überlappen sich | Jede Landzelle zählt nur einmal. Gleich starke Feinde neutralisieren das Feld. |
| 55 % von 10.000 Feldern gefordert | Bei 5.500 startet die Uhr. Bei 5.499 geht der Fortschritt verloren. |
| Held wird per Rechtsklick versetzt | Nur der Held bewegt sich zum Punkt. Soldaten behalten ihren Auftrag. |
| Held stirbt auf Stufe fünf | Nach Wartezeit kostet er erneut den vollen Preis und startet auf Stufe eins. |
| Eine Wache wird nachträglich verstärkt | Der Server lehnt eigene und verbündete Verstärkung am Außenposten ab. Entsatz für eine verbündete Burg ist zulässig. |
| Ein Teammitglied scheidet im Erkundungsmodus aus | Nur verbündete Sicht bleibt. Es entstehen keine neuen Sichtkreise durch den Zuschauer. |
| Kauf bei verändertem Marktkurs | Der Preis überschreitet nicht das bestätigte Limit. |
| Helden aus, Karte unbekannt | Die Erkundung über vorgegebene Randziele hält die Karte spielbar. |
| Beide letzten Burgen verlieren im selben Schritt ihr letztes Banner | Zwei Sieger, Platz zwei bleibt leer. Die Session erhält genau ein Ergebnis. |
| Handy lädt nach Bestätigung neu | Genau ein Heer ist unterwegs. Vorräte, Restwache und Timer stimmen. |
| Unbeteiligter Zuschauer öffnet eine Burg | Keine privaten Lager- oder Forschungsdaten werden übertragen. |

### So lässt sich die Spannung messen

Auf identischen Karten die Startseiten wechseln. Je Vergleich eine Partie ohne Aufholhilfe und eine auf Normal spielen. Im separaten Entwicklervergleich zusätzlich die Frontbreite abschalten. Die übrigen Regeln und Botstärken bleiben gleich. Duelle, Viererrunden und volle Zwölferrunden getrennt betrachten.

| Beobachtung | Erstes Prüfziel | Reaktion bei Abweichung |
|---|---|---|
| Wer nach einem Viertel der Spielzeit den größten Heerwert hat | Die frühe Führung soll helfen, ohne den Sieg vorwegzunehmen. | Bei fast sicheren Siegen Truppenbindung und Frontbreite einzeln prüfen. |
| Zeit zwischen erstem Bannerverlust und nächstem eigenen Angriff | Ein Gegenangriff innerhalb von zwei Spielminuten soll realistisch sein. | Ersatzquote und Rabatt vergleichen. Die Hilfe darf keinen absichtlichen Selbstmordangriff rentabel machen. |
| Wiederholte Besitzerwechsel | Auch die zweite Hälfte soll umkämpfte Quellen und unterbrochene Kontrolluhren zeigen. | Radien, Haltezeit und Weglängen prüfen. |
| Wartezeit nach Ausscheiden | Möglichst unter fünf realen Minuten beim Standardtempo. | Späteren Bannerschutz und früheren Endspurt gegeneinander testen. |
| Verständlichkeit | Spieler können nach einer Niederlage den entscheidenden Moment benennen. | Im Bericht die erste verlorene Formation, blockierte Ramme oder abgefangene Lieferung zeigen. |

Der stärkste Hinweis auf eine spannende Partie ist eine veränderte Entscheidung. Ein Spieler sieht, wie sein Nachbar die Wache aus der Goldmine abzieht, und bricht die geplante Rekrutierung ab, weil plötzlich ein ganz anderer Angriff möglich wird.
