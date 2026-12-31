# Stahlhafen · Auswertung der Bot-Partien

Für 2, 5 und 8 Spieler gibt es inzwischen eine [zweite Auswertung mit den aktuellen Karten](Stahlhafen-Nachmessung.md). Dieser Bericht dokumentiert die erste Anpassung für alle Spielerzahlen.

Die Werte links vom Pfeil stammen aus dem Ausgangsstand. Rechts steht das Ergebnis mit den geänderten Startgebieten und der überarbeiteten KI.

## Ergebnisse und Änderungen

In den 382 freien Gefechten je Stand mit vier oder acht Minuten Zeitlimit rückten die mittleren Platzierungen bei jeder Spielerzahl zusammen. Über alle elf Kartengrößen sank die Rangstreuung von 22,6 auf 7,2 Punkte, also um rund 68 Prozent. Jede Größe zählt dabei gleich viel. Die längeren Kontrollpartien zeigen im Mittel ebenfalls einen Rückgang von 20,8 auf 13,3 Punkte.

- **Salzpfannen** war bei acht, neun und zwölf Spielern besonders stark. Das Werk gewann dort ursprünglich 22 von 43, 23 von 36 und 23 von 45 Partien. Jetzt sind es 6, 3 und 5 Siege. Bei zwölf Spielern liegt sein mittlerer Rang nun bei 6,64 statt 2,02.
- **Rostwerft, Gleisfeld und Funkhöhe** teilen sich die Siege im Dreiergefecht mit 6, 7 und 5 deutlich gleichmäßiger als zuvor mit 7, 9 und 2. Die Presse der Rostwerft steht jetzt westlich des Werks, die Garage am Nordkai.
- **Startgebiete** behalten ihre Hauptquartiere. Die neu verteilten Pressen und Garagen haben mindestens 25 Meter Vorsprung in Luftlinie zum nächsten fremden Werk. Die Anmarschzeiten zur Gießerei liegen je Einheit und Karte weniger als fünf Prozent auseinander. Der Stadtplan im Duell blieb unverändert.
- **Bots** teilen ihre Trupps beim Auftakt auf Presse und Garage auf und halten während der Übernahme die Stellung. Bei der Zielwahl berücksichtigen sie unter anderem die Sektoren der Gegner. Der gemeinsame Ereigniszähler entscheidet nicht mehr über die Auswahl der Angreifer. Bei exakt überlappenden Einheiten hängt das Ausweichen von der Bewegungsrichtung ab. Ein Wechsel der Teamnummer gab früher die Seite vor.

## Grenzen der Auswertung

Die Vier- und Achtminutenserien dienten auch zur Abstimmung. Die Zwölfminutenserie verwendet andere Aufstellungen und teilweise dieselben Paarungen. Die Änderungen an Karte, KI und Bewegung wirken gemeinsam. Aus dem Vergleich lässt sich ihr jeweiliger Anteil nicht isolieren. Die Ergebnisse beziehen sich auf die getestete Bot-KI. Menschliche Spieler können andere Wege und Taktiken wählen.

- **Lange Duelle** bleiben auffällig. Bei vier und acht Minuten zusammen verbesserte sich die Verteilung von 10 zu 3 auf 7 zu 6. Bei zwölf Minuten gewann die Rostwerft dagegen 7 von 9 statt zuvor 5 von 9.
- **Bei fünf Spielern** führt in der Hauptserie jetzt das Kohlerevier mit 12 von 28 Siegen. **Bei acht Spielern** blieben Funkhöhe und Blechstadt in 43 Partien sieglos. Bei neun Spielern gewann das Gleisfeld keine der 36 Partien. Eine geringere Rangstreuung allein garantiert keine gleichen Siegchancen.
- **Teams** teilen die Siege bei gleicher Mannschaftsgröße nun 20 zu 20 statt 17 zu 23. Die beiden Farben durchlaufen dabei auch vertauschte Aufstellungen. Einzelne Kombinationen von Startplätzen bleiben stark. Bei zehn Spielern etwa gehörte Werk 1 in allen zehn Spielen zum Siegerteam. Bei ungleichen Teams gewann die größere Mannschaft 26 von 35 Partien. Für den Wettbewerb empfehlen sich gleich große Mannschaften und wechselnde Startplätze.

## Spielplan

Pro Stand liefen 244 freie Gefechte mit vier Minuten Zeitlimit, 138 weitere mit acht Minuten, 108 Kontrollpartien mit zwölf Minuten und 75 Teamspiele mit vier Minuten. Die Server-Simulation lief mit 20 Schritten pro Spielsekunde bis zum regulären Rundenende. Ein vorzeitiges Ende durch Werkverlust zählt mit. Alle Profile waren synthetisch.

Die KI spielt deterministisch. Für die erste Serie traten alle drei Schwierigkeitsstufen jeweils unter sich an. Dazu kamen normale Bots mit einem leichten oder schweren Gegner und eine wiederholte Folge aus leicht, normal und schwer. Die Achtminutenserie kombiniert schwere Bots mit einem normalen Gegner sowie die Folge schwer, leicht und normal. Im Duell kommt leicht gegen normal dazu. Der Spielplan dreht jede Aufstellung durch alle Plätze und entfernt identische Belegungen innerhalb einer Serie. Jede Stufe kommt auf jedem Platz gleich oft vor. Die Partien sind keine unabhängigen Zufallsstichproben.

Die Zwölfminutenserie prüft im Duell und im Dreiergefecht alle Kombinationen der drei Schwierigkeitsstufen. Bei größeren Partien rotieren ein leichter und ein schwerer Bot zwischen normalen Gegnern. Diese Ergebnisse werden separat ausgewiesen.

## Vergleich nach Spielerzahl

Die Hauptauswertung fasst die Vier- und Achtminutenserien zusammen. Die Rangstreuung misst die Unterschiede zwischen Startplätzen. Dazu wird jeder Rang auf eine Skala von 0 für den ersten bis 100 für den letzten Platz umgerechnet. Angegeben ist die Standardabweichung der mittleren Ränge aller Werke. Bei null hätten alle Werke denselben Durchschnittsrang. Der höchste Sieganteil ist der Anteil des jeweils erfolgreichsten Werks in Prozent. Geteilte Siege zählen anteilig, Gleichstände mit dem mittleren Rang.

| Plätze | Partien | Streuung 4 min | Streuung 8 min | Streuung gesamt | Höchster Sieganteil (%) |
| --- | --- | --- | --- | --- | --- |
| 2 | 13 | 21,4 → 7,1 | 33,3 → 16,7 | 26,9 → 3,8 | 76,9 → 53,8 |
| 3 | 18 | 15,6 → 3,4 | 35,4 → 6,8 | 21,9 → 2,3 | 50,0 → 38,9 |
| 4 | 23 | 16,7 → 12,4 | 23,0 → 11,4 | 18,7 → 10,5 | 52,2 → 30,4 |
| 5 | 28 | 23,0 → 6,7 | 19,7 → 10,4 | 21,1 → 6,3 | 35,7 → 42,9 |
| 6 | 27 | 28,5 → 6,5 | 28,7 → 18,2 | 28,3 → 10,0 | 51,9 → 29,6 |
| 7 | 38 | 19,4 → 7,6 | 23,9 → 6,4 | 20,7 → 3,0 | 47,4 → 23,7 |
| 8 | 43 | 25,6 → 10,6 | 25,7 → 15,4 | 25,4 → 11,7 | 51,2 → 23,3 |
| 9 | 36 | 21,4 → 7,8 | 18,4 → 12,7 | 20,1 → 6,3 | 63,9 → 22,2 |
| 10 | 53 | 23,9 → 10,4 | 22,3 → 6,6 | 23,1 → 8,3 | 35,8 → 13,2 |
| 11 | 58 | 21,8 → 10,8 | 20,4 → 13,0 | 21,1 → 10,7 | 29,3 → 19,0 |
| 12 | 45 | 22,3 → 6,6 | 22,2 → 8,0 | 20,8 → 6,0 | 51,1 → 17,8 |
| Mittel je Größe | 382 | 21,8 → 8,2 | 24,8 → 11,4 | 22,6 → 7,2 | 49,6 → 28,6 |

## Kontrollpartien mit zwölf Minuten Zeitlimit

| Plätze | Partien | Rangstreuung | Siege je Werk vorher | Siege je Werk danach |
| --- | --- | --- | --- | --- |
| 2 | 9 | 5,6 → 27,8 | 5 · 4 | 7 · 2 |
| 3 | 27 | 18,3 → 6,6 | 11 · 12 · 4 | 13 · 6 · 8 |
| 4 | 4 | 24,3 → 13,2 | 0 · 1 · 3 · 0 | 0 · 1 · 2 · 1 |
| 5 | 5 | 16,4 → 13,8 | 2 · 0 · 0 · 2 · 1 | 1 · 1 · 1 · 0 · 2 |
| 6 | 6 | 29,2 → 17,8 | 1 · 0 · 3 · 2 · 0 · 0 | 0 · 1 · 0 · 1 · 1 · 3 |
| 7 | 7 | 21,5 → 10,3 | 1 · 0 · 2 · 2 · 0 · 1 · 1 | 1 · 1 · 1 · 1 · 1 · 2 · 0 |
| 8 | 8 | 26,5 → 11,4 | 2 · 0 · 1 · 3 · 2 · 0 · 0 · 0 | 3 · 0 · 0 · 2 · 2 · 0 · 1 · 0 |
| 9 | 9 | 20,7 → 11,0 | 0 · 1 · 0 · 1 · 1 · 5 · 0 · 0 · 1 | 0 · 1 · 2 · 1 · 2 · 2 · 1 · 0 · 0 |
| 10 | 10 | 23,7 → 10,9 | 3 · 0 · 0 · 0 · 4 · 3 · 0 · 0 · 0 · 0 | 1 · 0 · 0 · 1 · 2 · 2 · 1 · 2 · 0 · 1 |
| 11 | 11 | 20,7 → 12,7 | 1 · 0 · 0 · 0 · 1 · 2 · 5 · 0 · 1 · 1 · 0 | 3 · 1 · 1 · 1 · 2 · 0 · 1 · 1 · 0 · 1 · 0 |
| 12 | 12 | 22,1 → 10,6 | 0 · 0 · 2 · 0 · 0 · 2 · 8 · 0 · 0 · 0 · 0 · 0 | 1 · 0 · 0 · 0 · 1 · 0 · 3 · 1 · 3 · 0 · 1 · 2 |
| Mittel je Größe | 108 | 20,8 → 13,3 |  |  |

## Werke im Duell und im freien Gefecht

Die Nummer entspricht dem Werk auf der Karte. Die erste Minute wird in Sektorsekunden gemessen. Zum Beispiel ergeben zwei gleichzeitig 30 Sekunden gehaltene Sektoren zusammen 60 Sektorsekunden. Das Überleben gibt an, in wie viel Prozent der Partien das Werk am Ende noch stand.

### 2 Spieler · 13 Partien pro Stand

| Werk und Viertel | Siege | Ø Rang | Erste Minute | Überleben (%) |
| --- | --- | --- | --- | --- |
| 1 · Rostwerft | 10,0 → 7,0 | 1,23 → 1,46 | 62,8 → 95,4 | 92 → 77 |
| 2 · Walzstraße | 3,0 → 6,0 | 1,77 → 1,54 | 61,7 → 95,4 | 77 → 62 |

### 3 Spieler · 18 Partien pro Stand

| Werk und Viertel | Siege | Ø Rang | Erste Minute | Überleben (%) |
| --- | --- | --- | --- | --- |
| 1 · Rostwerft | 7,0 → 6,0 | 1,78 → 2,00 | 99,3 → 114,5 | 72 → 67 |
| 2 · Gleisfeld | 9,0 → 7,0 | 1,61 → 1,94 | 45,9 → 89,9 | 61 → 61 |
| 3 · Funkhöhe | 2,0 → 5,0 | 2,61 → 2,06 | 56,8 → 90,3 | 22 → 50 |

### 4 Spieler · 23 Partien pro Stand

| Werk und Viertel | Siege | Ø Rang | Erste Minute | Überleben (%) |
| --- | --- | --- | --- | --- |
| 1 · Kalkbruch | 4,0 → 3,0 | 2,48 → 3,00 | 60,5 → 87,8 | 35 → 52 |
| 2 · Kupferklamm | 5,0 → 7,0 | 2,65 → 2,39 | 61,0 → 90,9 | 30 → 74 |
| 3 · Walzstraße | 12,0 → 7,0 | 1,65 → 2,13 | 50,0 → 99,5 | 78 → 74 |
| 4 · Blechstadt | 2,0 → 6,0 | 3,22 → 2,48 | 73,6 → 79,3 | 26 → 65 |

### 5 Spieler · 28 Partien pro Stand

| Werk und Viertel | Siege | Ø Rang | Erste Minute | Überleben (%) |
| --- | --- | --- | --- | --- |
| 1 · Rostwerft | 8,0 → 3,0 | 2,18 → 3,14 | 69,2 → 86,8 | 61 → 71 |
| 2 · Kohlerevier | 0,0 → 12,0 | 4,46 → 2,50 | 49,8 → 91,7 | 0 → 71 |
| 3 · Kupferklamm | 10,0 → 4,0 | 2,25 → 3,11 | 62,1 → 89,2 | 57 → 64 |
| 4 · Walzstraße | 3,0 → 4,0 | 3,36 → 3,18 | 49,2 → 87,7 | 36 → 54 |
| 5 · Pumpwerk | 7,0 → 5,0 | 2,75 → 3,07 | 114,1 → 113,6 | 43 → 64 |

### 6 Spieler · 27 Partien pro Stand

| Werk und Viertel | Siege | Ø Rang | Erste Minute | Überleben (%) |
| --- | --- | --- | --- | --- |
| 1 · Rostwerft | 6,0 → 2,0 | 2,22 → 4,04 | 64,7 → 101,0 | 70 → 44 |
| 2 · Kohlerevier | 0,0 → 7,0 | 5,15 → 4,07 | 50,2 → 86,7 | 0 → 37 |
| 3 · Gleisfeld | 6,0 → 5,0 | 2,67 → 3,15 | 71,2 → 87,3 | 52 → 63 |
| 4 · Salzpfannen | 14,0 → 1,0 | 1,81 → 3,56 | 92,3 → 97,4 | 81 → 37 |
| 5 · Funkhöhe | 0,0 → 4,0 | 5,52 → 3,56 | 65,4 → 85,7 | 4 → 56 |
| 6 · Pumpwerk | 1,0 → 8,0 | 3,63 → 2,63 | 58,6 → 87,2 | 30 → 78 |

### 7 Spieler · 38 Partien pro Stand

| Werk und Viertel | Siege | Ø Rang | Erste Minute | Überleben (%) |
| --- | --- | --- | --- | --- |
| 1 · Rostwerft | 10,0 → 6,0 | 3,13 → 4,00 | 62,1 → 91,4 | 39 → 68 |
| 2 · Kohlerevier | 1,0 → 8,0 | 5,63 → 4,05 | 62,9 → 105,1 | 13 → 55 |
| 3 · Gleisfeld | 18,0 → 9,0 | 2,18 → 3,89 | 73,7 → 87,5 | 76 → 61 |
| 4 · Salzpfannen | 4,0 → 5,0 | 3,00 → 3,97 | 61,6 → 83,7 | 50 → 66 |
| 5 · Walzstraße | 0,0 → 3,0 | 5,08 → 4,29 | 67,5 → 87,1 | 16 → 63 |
| 6 · Abwrackkai | 3,0 → 6,0 | 3,63 → 3,66 | 65,5 → 97,7 | 32 → 66 |
| 7 · Blechstadt | 2,0 → 1,0 | 5,34 → 4,13 | 52,1 → 90,0 | 18 → 71 |

### 8 Spieler · 43 Partien pro Stand

| Werk und Viertel | Siege | Ø Rang | Erste Minute | Überleben (%) |
| --- | --- | --- | --- | --- |
| 1 · Rostwerft | 6,0 → 10,0 | 2,93 → 3,53 | 61,9 → 92,0 | 58 → 77 |
| 2 · Kohlerevier | 1,0 → 6,0 | 7,12 → 4,47 | 50,4 → 72,1 | 5 → 58 |
| 3 · Ölfeld | 3,0 → 5,0 | 4,49 → 4,37 | 97,3 → 103,1 | 21 → 70 |
| 4 · Kupferklamm | 9,0 → 9,0 | 3,00 → 3,53 | 58,9 → 89,6 | 60 → 81 |
| 5 · Salzpfannen | 22,0 → 6,0 | 1,74 → 4,12 | 67,7 → 84,2 | 72 → 67 |
| 6 · Funkhöhe | 0,0 → 0,0 | 6,56 → 5,30 | 65,4 → 85,6 | 0 → 63 |
| 7 · Abwrackkai | 0,0 → 7,0 | 5,84 → 4,53 | 57,9 → 88,1 | 0 → 56 |
| 8 · Blechstadt | 2,0 → 0,0 | 4,33 → 6,14 | 90,2 → 101,1 | 28 → 37 |

### 9 Spieler · 36 Partien pro Stand

| Werk und Viertel | Siege | Ø Rang | Erste Minute | Überleben (%) |
| --- | --- | --- | --- | --- |
| 1 · Rostwerft | 1,0 → 1,0 | 4,61 → 5,28 | 80,5 → 93,3 | 44 → 64 |
| 2 · Kalkbruch | 2,0 → 5,0 | 5,67 → 5,94 | 71,1 → 83,3 | 19 → 47 |
| 3 · Kohlerevier | 1,0 → 4,0 | 4,36 → 5,11 | 57,0 → 94,4 | 36 → 50 |
| 4 · Gleisfeld | 0,0 → 0,0 | 6,64 → 5,47 | 58,9 → 97,9 | 14 → 67 |
| 5 · Kupferklamm | 2,0 → 5,0 | 4,64 → 4,25 | 69,1 → 90,2 | 22 → 69 |
| 6 · Salzpfannen | 23,0 → 3,0 | 1,92 → 4,58 | 65,6 → 90,0 | 83 → 58 |
| 7 · Funkhöhe | 0,0 → 4,0 | 7,72 → 4,75 | 57,4 → 81,8 | 3 → 53 |
| 8 · Pumpwerk | 1,0 → 8,0 | 5,83 → 4,47 | 60,7 → 108,8 | 25 → 64 |
| 9 · Blechstadt | 6,0 → 6,0 | 3,61 → 5,14 | 67,8 → 83,5 | 50 → 64 |

### 10 Spieler · 53 Partien pro Stand

| Werk und Viertel | Siege | Ø Rang | Erste Minute | Überleben (%) |
| --- | --- | --- | --- | --- |
| 1 · Rostwerft | 11,0 → 3,0 | 3,04 → 5,21 | 65,2 → 90,0 | 66 → 74 |
| 2 · Kalkbruch | 1,0 → 6,0 | 8,64 → 5,68 | 55,1 → 105,5 | 6 → 55 |
| 3 · Kohlerevier | 1,0 → 5,0 | 6,87 → 5,75 | 78,0 → 72,4 | 8 → 57 |
| 4 · Ölfeld | 0,0 → 5,0 | 6,92 → 4,94 | 59,8 → 73,9 | 15 → 75 |
| 5 · Kupferklamm | 19,0 → 6,0 | 2,75 → 4,47 | 65,0 → 107,8 | 68 → 74 |
| 6 · Salzpfannen | 12,0 → 2,0 | 3,06 → 7,38 | 68,7 → 95,9 | 72 → 34 |
| 7 · Walzstraße | 0,0 → 6,0 | 8,45 → 5,94 | 48,4 → 90,1 | 2 → 53 |
| 8 · Funkhöhe | 3,0 → 6,0 | 4,98 → 5,17 | 48,0 → 95,1 | 28 → 62 |
| 9 · Pumpwerk | 1,0 → 7,0 | 5,68 → 5,38 | 77,0 → 74,7 | 32 → 66 |
| 10 · Blechstadt | 5,0 → 7,0 | 4,60 → 5,08 | 59,6 → 98,0 | 43 → 64 |

### 11 Spieler · 58 Partien pro Stand

| Werk und Viertel | Siege | Ø Rang | Erste Minute | Überleben (%) |
| --- | --- | --- | --- | --- |
| 1 · Rostwerft | 16,0 → 11,0 | 3,17 → 4,34 | 73,2 → 87,9 | 69 → 76 |
| 2 · Kalkbruch | 0,0 → 2,0 | 8,59 → 5,76 | 66,1 → 81,5 | 21 → 72 |
| 3 · Kohlerevier | 0,0 → 5,0 | 7,29 → 7,69 | 50,8 → 83,5 | 14 → 33 |
| 4 · Ölfeld | 1,0 → 1,0 | 6,59 → 8,19 | 55,0 → 108,9 | 17 → 45 |
| 5 · Gleisfeld | 3,0 → 4,0 | 7,03 → 5,38 | 59,5 → 95,7 | 17 → 76 |
| 6 · Kupferklamm | 15,0 → 6,0 | 3,79 → 5,24 | 70,5 → 83,9 | 57 → 74 |
| 7 · Salzpfannen | 17,0 → 4,0 | 2,29 → 6,31 | 86,5 → 81,8 | 86 → 57 |
| 8 · Walzstraße | 1,0 → 5,0 | 9,47 → 5,28 | 64,7 → 103,7 | 5 → 74 |
| 9 · Funkhöhe | 1,0 → 5,0 | 6,55 → 6,24 | 64,2 → 79,4 | 10 → 52 |
| 10 · Pumpwerk | 3,0 → 5,0 | 5,43 → 6,22 | 56,8 → 85,2 | 38 → 67 |
| 11 · Blechstadt | 1,0 → 10,0 | 5,79 → 5,34 | 62,5 → 99,6 | 33 → 67 |

### 12 Spieler · 45 Partien pro Stand

| Werk und Viertel | Siege | Ø Rang | Erste Minute | Überleben (%) |
| --- | --- | --- | --- | --- |
| 1 · Rostwerft | 5,0 → 4,0 | 7,62 → 6,18 | 77,5 → 102,4 | 29 → 67 |
| 2 · Kalkbruch | 0,0 → 2,0 | 8,47 → 7,67 | 43,4 → 92,7 | 2 → 64 |
| 3 · Kohlerevier | 8,0 → 2,0 | 3,87 → 6,58 | 72,9 → 74,5 | 40 → 62 |
| 4 · Ölfeld | 0,0 → 2,0 | 9,73 → 5,67 | 69,3 → 99,9 | 7 → 80 |
| 5 · Gleisfeld | 0,0 → 4,0 | 8,80 → 7,33 | 48,5 → 96,8 | 7 → 60 |
| 6 · Kupferklamm | 4,0 → 6,0 | 4,11 → 6,27 | 71,3 → 78,8 | 49 → 67 |
| 7 · Salzpfannen | 23,0 → 5,0 | 2,02 → 6,64 | 65,0 → 99,1 | 87 → 67 |
| 8 · Walzstraße | 0,0 → 5,0 | 8,31 → 6,38 | 54,1 → 87,2 | 9 → 69 |
| 9 · Funkhöhe | 0,0 → 3,0 | 8,09 → 6,09 | 70,9 → 77,4 | 4 → 76 |
| 10 · Abwrackkai | 2,0 → 1,0 | 5,67 → 7,04 | 69,5 → 99,8 | 27 → 56 |
| 11 · Pumpwerk | 1,0 → 8,0 | 6,47 → 5,22 | 65,3 → 99,8 | 16 → 82 |
| 12 · Blechstadt | 2,0 → 3,0 | 4,84 → 6,93 | 60,5 → 82,4 | 44 → 64 |

## Teamspiele

Zwei zusammenhängende Gruppen normaler Bots wechseln gemeinsam ihre Startpositionen. Bei ungerader Spielerzahl hat Team A ein Werk mehr. Die Tabelle zählt Siege von Team A und zeigt je Werk die Zahl der Siege seiner jeweiligen Mannschaft. Die Mannschaftswerte erlauben keine isolierte Bewertung eines einzelnen Werks.

| Spieler | Größe A/B | Runden | Siege A | Siege je Werk vorher | Siege je Werk danach |
| --- | --- | --- | --- | --- | --- |
| 3 | 2/1 | 3 | 3,0 → 3,0 | 2 · 2 · 2 | 2 · 2 · 2 |
| 4 | 2/2 | 4 | 2,0 → 2,0 | 0 · 2 · 4 · 2 | 0 · 2 · 4 · 2 |
| 5 | 3/2 | 5 | 5,0 → 4,0 | 3 · 3 · 3 · 3 · 3 | 2 · 2 · 4 · 4 · 2 |
| 6 | 3/3 | 6 | 3,0 → 3,0 | 0 · 2 · 4 · 6 · 4 · 2 | 2 · 4 · 2 · 4 · 2 · 4 |
| 7 | 4/3 | 7 | 6,0 → 6,0 | 5 · 5 · 3 · 3 · 3 · 3 · 5 | 5 · 5 · 3 · 3 · 3 · 3 · 5 |
| 8 | 4/4 | 8 | 3,0 → 4,0 | 3 · 5 · 7 · 5 · 5 · 3 · 1 · 3 | 6 · 4 · 2 · 0 · 2 · 4 · 6 · 8 |
| 9 | 5/4 | 9 | 8,0 → 6,0 | 6 · 6 · 6 · 4 · 4 · 4 · 4 · 4 · 6 | 6 · 6 · 4 · 2 · 2 · 4 · 4 · 6 · 8 |
| 10 | 5/5 | 10 | 4,0 → 5,0 | 1 · 3 · 3 · 5 · 7 · 9 · 7 · 7 · 5 · 3 | 10 · 8 · 6 · 4 · 2 · 0 · 2 · 4 · 6 · 8 |
| 11 | 6/5 | 11 | 8,0 → 7,0 | 7 · 5 · 5 · 5 · 7 · 5 · 5 · 7 · 7 · 5 · 5 | 8 · 10 · 8 · 6 · 4 · 4 · 2 · 2 · 4 · 6 · 8 |
| 12 | 6/6 | 12 | 5,0 → 6,0 | 9 · 7 · 7 · 5 · 5 · 5 · 3 · 5 · 5 · 7 · 7 · 7 | 10 · 8 · 6 · 8 · 6 · 4 · 2 · 4 · 6 · 4 · 6 · 8 |

## Wiederholen

Im Projektverzeichnis für jeden Stand jeweils die vier Serien mit `node tools/chaosconquer-league.mjs before screen`, `node tools/chaosconquer-league.mjs before check`, `node tools/chaosconquer-league.mjs before long` und `node tools/chaosconquer-league.mjs before teams` starten. Beim zweiten Stand `balanced` als Namen verwenden. `node tools/chaosconquer-summary.mjs before balanced` prüft die Belegungen und schreibt den Vergleich nach `out/chaosconquer/`. Die Namen kennzeichnen die Messdateien. Es läuft immer der aktuell vorliegende Spielcode.
