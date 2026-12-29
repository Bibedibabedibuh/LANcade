# Pixel Plague – Wie retten wir die LANcade-Bibliothek?

**Meine Empfehlung ist ein Wettlauf um drei befallene Spiele.** Auf jedem Feld sind drei Viren als Infektionsherde markiert. Jeder gehört zu einem Spiel. Ein Blick verrät, welches Spiel sich schnell retten lässt und wo zuerst eine Kette vorbereitet werden muss. Das macht schon die erste Platzierung interessant.

[Aktueller Entwurf von Leuchttiefe](Pixel-Plague-Stile.html#8) · [Heutige Regeln](../README.md#pixel-plague)

## Was die einzelnen Ausgaben besser oder anders lösen

Die Auswahl bewertet, wie viel eine Ausgabe für kurze LAN-Partien, gemeinsames Spielen und langfristigen Solospaß hergibt. Die beschriebenen Netzwerkfunktionen gehören zum damaligen Funktionsumfang.

| Ausgabe | Erweiterung gegenüber dem NES | Unterschied zu Pixel Plague und Nutzen |
| --- | --- | --- |
| [Dr. Mario, NES](https://www.mariowiki.com/Dr._Mario_%28game%29) | Das Original verwendet drei Farben und waagerechte oder senkrechte Viererreihen. Im Solospiel steigt der Befall über die Stufen von 4 bis 84 Viren. Im Duell wählt jeder sein eigenes Startlevel und Tempo. Mehrere Linien in einem Zug schicken einzelne Teile zum Gegner. Drei Rundensiege entscheiden das Duell. | Bei uns starten alle mit identischem Feld und derselben Folge. Eine blockierte Startposition löst eine Sicherung aus und man spielt weiter. Das ist bei zwölf Leuten besonders wertvoll. Individuelle Startvorgaben fehlen für gemischte Gruppen. |
| [Tetris & Dr. Mario, SNES](https://www.mariowiki.com/Tetris_%26_Dr._Mario) | Drei Computerstärken im normalen Duell. Im exklusiven Mixed Match spielen zwei Menschen unter einer gemeinsamen Uhr erst auf ein Linienziel, dann gegen Viren und schließlich auf Tetris-Punkte. | Bots gibt es bei uns schon. Interessant wäre ein Wechsel des Ziels innerhalb derselben Partie, etwa erst einen Zugang freilegen, dann den Herd entfernen. |
| [Dr. Mario 64, N64](https://www.emulation64.fr/pdf/N64%20-%20Dr%20Mario%2064%20%28Anglais%29.pdf) | Story, Marathon mit neuen Virenreihen von unten, Score Attack über drei Minuten, bis zu vier Spieler und Zweierteams. Eine gemeinsame Reserve kann Angriffe verstärken. Im [Flash-Modus](https://www.mariowiki.com/Dr._Mario_64) genügt es, drei markierte Viren zu entfernen, einen je Farbe. | **Beste Vorlage für LANcade.** Wir können größere Gruppen bedienen. Flash verändert mit wenigen Regeln die Reihenfolge der Entscheidungen. Unser „Endlos“ lässt das Zeitlimit weg, ein Marathon liefert laufend neue Aufgaben. |
| [Dr. Mario & Bazillenjagd, Wii](https://www.nintendo.com/de-de/Spiele/WiiWare/Dr-Mario-Bazillenjagd-285018.html) | Online-Duelle und gemeinsames Spielen mit bis zu vier Wii-Fernbedienungen. Mehrere Menschen bewegen gleichzeitig Kapseln auf einem Feld. | **Stärkste Koop-Idee.** Auf dem LAN kann jeder sein vertrautes Feld behalten. Gemeinsam retten alle denselben Bibliotheksserver. |
| [Dr. Luigi, Wii U](https://www.nintendo.com/en-gb/Games/Wii-U-download-software/Dr-Luigi-845519.html) | Vier Felder große L-Formen verändern die Platzierung. Kombos können die Farben der nächsten gegnerischen Kapsel kurzfristig ändern. | Eine neue Form wäre ein guter Spezialauftrag. Die verlässlichen zwei Vorschauen in Pixel Plague sind für geplante Ketten zu wertvoll, um sie nachträglich zu verändern. |
| [Dr. Mario: Miracle Cure, 3DS](https://www.nintendo.com/de-de/Spiele/Nintendo-3DS-Download-Software/Dr-Mario-Miracle-Cure-1022623.html) | Vorgebaute Laboraufgaben und eine aufladbare Anzeige für Farb-, Linien- und Flächeneffekte. Im Duell sind [Eingriffe in Tempo, Drehung und Steuerung](https://www.nintendo.com/en-gb/Games/Nintendo-3DS-download-software/Dr-Mario-Miracle-Cure-1022623.html) möglich. | **Beste Solo-Vorlage.** Feste Aufgaben können zeigen, wie eine Kette durch nachrutschende Hälften entsteht. |
| [Dr. Mario World, Mobilgeräte](https://www.mariowiki.com/Dr._Mario_World) | In vielen Rätseln gibt es nur wenige Kapseln. Sie steigen auf, drei gleiche Farben reichen und freie Hälften lassen sich bewegen. Eis, Schlösser und Figurenfähigkeiten erweitern die Aufgaben. Der Dienst endete 2021. | Für uns ist das Zuglimit interessant. Es erlaubt ruhiges Planen mit denselben Viererreihen und derselben Schwerkraft wie im Wettkampf. |

## Was bereits gut funktioniert

Auf dem 9 × 14 Felder großen Brett helfen zwei Vorschauen und eine Landehilfe beim Planen. Nach dem Auflösen bewegen sich freie Teile alle 100 Millisekunden genau eine Zeile. Das hält eine Kette lesbar. Die [NES-Fallroutine](https://github.com/nostaljipi/dr-mario-disassembly/blob/HEAD/prg/drmario_prg_game_logic.asm#L60-L188) dient als Vorbild für die schrittweise Prüfung. Das Zeitintervall ist unsere eigene Abstimmung.

Sprint erlaubt eine bis zwölf Personen, Kurzschluss zwei bis zwölf. Der erste Abschluss lässt den Übrigen höchstens zehn Sekunden. Das verhindert langes Warten. In Kurzschluss gibt es zunächst zehn Sekunden Ruhe. Eine Zweierkette erzeugt zwei, eine Dreierkette vier, jede längere sechs Störchips. Mehrere Linien mit Viren in der ersten Welle bringen einen Bonus, die Obergrenze bleibt sechs. Zuerst wird abgewehrt. Der Rest geht an den nächsten aktiven Gegner im Ring, soweit dort Platz ist.

## Spielpsychologie und konkrete Änderungen

Eine [Studienreihe von Ryan, Rigby und Przybylski](https://selfdeterminationtheory.org/SDT/documents/2006_RyanRigbyPrzybylski_MandE.pdf) verbindet Freude am Spielen mit erlebtem Können, eigenen Entscheidungen und sozialer Verbundenheit. Für Pixel Plague leite ich daraus drei Prüffragen ab. Kann ich meinen Erfolg erklären? Habe ich eine echte Wahl? Merke ich, was meine Mitspieler tun? Die folgenden Vorschläge sind Hypothesen für Spieltests.

### Sofort spürbar in Sprint und Kurzschluss

1. **Jeder Treffer repariert ein Spiel.** In der Standardrunde verteilen sich 15 Viren auf drei Spiele. Eine Leiste füllt sich pro entferntem Virus. Nach je fünf Treffern startet ein beschädigtes Mini-Spielbild für einen Augenblick wieder. Beim letzten Treffer weicht das Grinsen des großen Virus einem erschrockenen Blick, dann zerfällt er. Die drei Karten im Entwurf zeigen sieben entfernte Viren, ein repariertes Spiel und acht offene Treffer. Für 9 oder 24 Viren gilt dieselbe Aufteilung in Drittel. Die echte LANcade-Auswahl bleibt jederzeit zugänglich.
2. **Ketten erklären sich während des Spiels.** Sobald eine Reihe aufleuchtet, leuchten kurz die Verbindungen auf, die sie löst. Beim nächsten Treffer wandert eine kleine Zahl neben der Kette von ×1 auf ×2. Erst nach dem letzten Fall erscheint am Rand die Bilanz. Bei einer Dreierkette und drei ankommenden Chips liest man „4 erzeugt · 3 abgewehrt · 1 an Nova“, sofern der letzte Chip tatsächlich zugestellt wurde. Die Anzeige lässt den Einstieg des nächsten Paares frei.
3. **Der Virus reagiert auf Können.** Er grinst beim Ankündigen eines Angriffs, hält beim ersten Konter inne und weicht bei einer Dreierkette zurück. Nach einem eigenen Überlauf bleibt er still. So darf er gemein sein, ohne Anfänger im schwächsten Moment zusätzlich vorzuführen. Eine kurze Tonfolge und klare Symbole vermitteln dasselbe bei abgeschalteter Bewegung.

### Allein spielen

| Vorschlag | So spielt es sich | Warum wiederholen? |
| --- | --- | --- |
| **Rettungsaufträge** | Drei kurze Missionen pro LANcade-Spiel. In Brickstorm entfernt man mit sechs vorgegebenen Paaren eine Blockade. In Cable Clash baut man eine Zweierkette. In Galaxy Brawl räumt man mit dem letzten Paar zwei Reihen gleichzeitig. Jede Aufgabe bekommt eine geprüfte Lösung. | Eine neue Fähigkeit pro Aufgabe. Nach einem Fehlschlag kann man sofort dieselbe Folge erneut versuchen oder sich gezielt den ersten Zug zeigen lassen. |
| **Persönliche Bestleistung** | Beim Neustart desselben Rätsels werden Zugzahl und Bestwert eingeblendet. Im Sprint lässt sich dasselbe Feld mit identischer Folge erneut starten. Beim fünften und zehnten Virus sieht man die Differenz zur eigenen Bestzeit. | Ein einzelner besserer Zug wird spürbar. Wer gerade das Spiel lernt, kann sich zunächst allein am Abschluss orientieren. |
| **Dauerbefall** | Nach jeweils zehn abgelegten Paaren steigt eine Virenreihe auf. Drei Paare vorher zeigt die Unterkante das Muster. Steigender Druck entsteht durch die Feldbelegung, fallende Einzelteile behalten ihren Takt. | Man kann vorausschauend Platz schaffen. Wertung nach überstandenen Wellen, dann nach entfernten Viren. Zehn Paare sind ein erster Testwert. |

### Gegeneinander spielen

**Priorität 1 – Drei Infektionsherde.** Auf dem normalen 15er-Feld tragen drei Viren die kleinen Symbole der Spiele. Man gewinnt, sobald alle drei weg sind. Die übrigen zwölf sind Hindernisse oder Werkzeug für Kombos. Die Zuordnung erfolgt unabhängig von der Farbe. Die Startfelder müssen mehrere sinnvolle Wege bieten. Ein Ziel ist schnell zugänglich, ein zweites liegt unter einer Blockade und das dritte lässt sich günstig per Kette erreichen. Im ersten Prototyp gibt es keine Angriffe. So lässt sich prüfen, ob die Zielwahl allein trägt.

**Priorität 2 – Konter mit einer echten Chance.** Die Warnung zeigt schon die betroffenen Spalten. Ergänzend zeigt ein Ring die Mindestwartezeit und ein Chip-Symbol die noch erforderliche Ablage. Gefährlich ist der Fall, in dem der Gegner sechs Chips sendet, während man selbst eine längere Kette beobachtet. Testweise beginnt die Warnfrist dann erst mit dem nächsten steuerbaren Paar. Das erhält den Wert großer Angriffe und gibt dem Verteidiger eine nachvollziehbare Entscheidung. Ein bestätigter Block sollte genauso befriedigend klingen wie ein Treffer.

**Priorität 3 – Revanche in gemischten Gruppen.** Nach der Runde kann die Gruppe dasselbe Feld nochmals spielen. In gewerteten Partien bleiben die Bedingungen identisch. Bei größeren Gruppen wechselt die Reihenfolge der Angriffsziele erst zur nächsten Runde. Jeder sieht, von wem der letzte Angriff kam. Das macht Begegnungen persönlich und verhindert, dass sich die ganze Gruppe auf eine Person einschießt.

### Gemeinsam spielen

**Serverrettung für zwei bis zwölf Personen.** Alle spielen auf eigenen Feldern gegen denselben Befall. Wer sein Feld fertig hat, wählt ein anderes beschädigtes Spiel aus und löst kurze Hilfsaufgaben für dessen Besitzer. Das Team gewinnt, wenn alle Spiele vor Ablauf der Zeit sauber sind. Im ersten Test spielen zwei Personen mit deutlich unterschiedlicher Erfahrung zusammen.

**Danach Zweierteams testen.** In einem 2-gegen-2 füllen abgewehrte Störchips eine gemeinsame Reserve. Zwei Punkte daraus fangen den nächsten Störchip eines Partners ab. Die Reserve fasst vier Punkte und lädt sich durch ihre eigene Abwehr nie wieder auf. Dadurch kann auch ein defensiv starker Spieler zum Erfolg beitragen. Das erste Team mit zwei sauberen Feldern gewinnt.

## So würde ich die Entwürfe testen

| Test | Beobachtung | Entscheidung |
| --- | --- | --- |
| Anfänger spielen drei Rettungsaufträge. | Können sie im Anschluss ohne Hinweis eine Kette auf einem anderen Feld bauen? Wollen sie freiwillig erneut spielen? | Bei Raterei zuerst die Ursache der Kette deutlicher markieren. |
| Dieselben Paare spielen Sprint und die drei Infektionsherde in wechselnder Reihenfolge. | Welches Ziel wählen sie zuerst, wie oft wechseln sie den Plan, welchen Modus wählen sie für die Revanche? | Wenn alle denselben Weg nehmen, die Platzierung der Herde variieren. |
| Im Kurzschluss die bisherige Warnfrist mit der verschobenen Frist vergleichen. | Nach einem Sechserangriff nachfragen, welche Abwehr möglich war. Überläufe, erfolgreiche Konter und Spielspaß beider Seiten getrennt ansehen. | Die spätere Warnung nur beibehalten, wenn sie sich fairer anfühlt und große Ketten ihren Wert behalten. |
| Erfahrene und neue Spieler retten gemeinsam den Server. | Wer entscheidet über die letzten Züge? Hat sich die Hilfe nützlich angefühlt? | Wenn ein Spieler nur noch Anweisungen befolgt, mehr unabhängige Hilfsaufgaben anbieten. |

**Reihenfolge für Prototypen.** Zuerst Bibliotheksfortschritt und verständliche Konter. Dann je ein kleiner Test für die drei Infektionsherde und die Soloaufträge. Koop folgt, sobald diese beiden Grundlagen Spaß machen. Dauerbefall und Teamduelle können warten.
