# Castle Carnage · Endlos und der feste 100-Wellen-Plan

**Endlos** ist voreingestellt. Die Partie läuft bis zum Fall der letzten Burg. Alle 50 Sekunden beginnt eine neue Welle. Ein Wellenlimit verändert weder Ausbaukosten noch Forschungszeiten, Erfahrungsbedarf oder die Stärke derselben Welle. Wer beispielsweise 20 Wellen wählt, spielt die Anfangsphase und kann die Festung noch nicht erreichen.

## Entwicklung im Vergleich

Die Tabelle zeigt den tatsächlichen Abschluss der Ausbauten. Auf dem Felsenpass verteidigten Magier, Krieger, Druide und Waldläufer eine gemeinsame Burg auf Normal. In beiden Partien spielten schwere Bots mit Startwert 23 und den üblichen Einstellungen für Gold, EP und Bautempo. Die Heldenstufe bezieht sich auf den Magier.

| Meilenstein | Zielwelle | Endlos | Limit 100 |
|---|---:|---:|---:|
| Vorposten | 2–3 | 3 | 3 |
| Burg | 8–12 | 10 | 10 |
| Erste Goldmine | 10–15 | 10 | 10 |
| Wachauge | vor 23 | 20 | 20 |
| Festung | 23–28 | 27 | 27 |
| Erster Angriffsturm auf Stufe 3 | 30–35 | 30 | 30 |
| Zitadelle | 45–55 | 52 | 52 |
| Erster Angriffsturm auf Stufe 4 | 55–65 | 62 | 62 |
| Meisterbau | 70–80 | 78 | 78 |
| Erster Angriffsturm auf Stufe 5 | 80–90 | 81 | 81 |
| Heldenstufe 30 | 85–100 | 92 | 92 |

Nach Welle 20 war der Magier in beiden Läufen auf Stufe 8, nach Welle 50 auf Stufe 18 und nach Welle 80 auf Stufe 27. Burgleben, Stein, abgeschlossene Forschungen und die Zahl der fertigen Angriffstürme ab Stufe 4 stimmten an diesen drei Messpunkten ebenfalls überein. Das Team hielt die begrenzte Partie mit 2.186 LP und elf abgeschlossenen Endlosforschungen durch. Im Endloslauf fiel die Burg in Welle 128 nach 18 Endlosforschungen.

## Wachauge und Apokalypse

Das Wachauge ist ab der fertiggestellten Burg verfügbar. Unsichtbarkeit ist ab Welle 15 zugelassen und betrifft nur Geister. Im bestehenden Zyklus bleiben Welle 3 und 13 sichtbar. Die erste verdeckte Gruppe startet in Welle 23. Nur im Radius des Wachauges können die Verteidiger sie sehen und gezielt angreifen. Die Wellenvorschau warnt drei Wellen im Voraus.

Nach Welle 100 steigt der Druck zusätzlich. Für jede Welle der Apokalypse steigt der Lebensmultiplikator um 5 % gegenüber dem vorherigen Wert, bis zu 100 solcher Erhöhungen. Der Schadensmultiplikator steigt pro Welle um vier Prozentpunkte. Der normale Anstieg der Grundwerte läuft weiter.

## Test mit schnellen Gegnern und Titanen

Ab Welle 17 treten schnelle Gruppen mit dem 1,5-fachen Lauftempo auf. Die Axtwerfer bilden die erste schnelle Gruppe. Welle 100 bringt elf statt zehn Gruppen. Der Abstand sinkt bis Welle 145 auf 2,5 s. Das ändert die Gruppenzahl, während schnelle Wellen die Laufzeit einzelner Gegner verändern.

| Team | Karte | Schwierigkeit | KI | Ergebnis |
|---|---|---|---|---|
| Magier | Felsenpass | Normal | Schwer | Fall in Welle 106 |
| Ritter, Krieger, Pionier | Zwillingsklamm | Normal | Schwer | Fall in Welle 96 |
| Ritter, Krieger, Pionier | Natternhain | Normal | Schwer | Fall in Welle 111 |
| Viererteam | Felsenpass | Normal | Leicht | Fall in Welle 87 |
| Viererteam | Felsenpass | Normal | Normal | Fall in Welle 126 |
| Viererteam | Felsenpass | Normal | Schwer | Fall in Welle 128 |
| Viererteam | Felsenpass | Leicht | Schwer | Fall in Welle 121 |
| Viererteam | Felsenpass | Schwer | Schwer | Fall in Welle 112 |
| Viererteam | Felsenpass | Normal | Schwer | 100 Wellen gewonnen |

Alle neun Läufe verwenden Startwert 23 und eine gemeinsame Burg. Der Ausbau der Halle gelang in fünf Läufen. Das Viererteam auf Leicht schloss die Akademie in diesem Lauf nicht ab. Einzelne Verläufe garantieren keine feste Reihenfolge der Überlebenszeiten. Die sechs Großzauber wurden separat mit gezielt vorbereiteten Gefechtssituationen getestet.

```powershell
node tests/castle-pacing.mjs 23 0:1354 100:1354 0:1 0:038:2:9 0:038:2:10 0:1354:1 0:1354:0 0:1354:2:8:2 0:1354:2:8:0
```

## Frühere Serie vor Titanen, Großzaubern und schnellen Wellen

In 30 Endlospartien errichteten die Bots ihr erstes Wachauge immer vor Welle 23. Gruppen mit sechs oder mehr Helden planen den Standort bereits beim Erreichen der Burg ein, bevor Goldminen die Plätze belegen. 26 dieser 30 Partien erreichten die Apokalypse.

| Schwierigkeit | Fall der Burg mit Startwert 23 | Fall der Burg mit Startwert 761 |
|---|---:|---:|
| Leicht | 150 | 133 |
| Normal | 115 | 117 |
| Schwer | 120 | 112 |

Die Tabelle zeigt das gleiche Viererteam mit schweren Bots. Auf Schwer hielt es bei einem Startwert länger als auf Normal. Unter anderem verändern die zusätzlichen Gegner die Zahl der Beutegelegenheiten. Zwei Startwerte reichen für eine Funktionsprüfung, aber nicht für eine belastbare Aussage zur durchschnittlichen Überlebenszeit.

Die Serie umfasst insgesamt 33 verschiedene Partien mit allen neun Klassen, Gruppengrößen von 1 bis 12, allen drei Karten und allen drei Spiel- und KI-Stufen. Es handelt sich um Stichproben mit einer gemeinsamen Burg. Die begrenzten Partien liefen über 10, 30 und 100 Wellen.

## Testserie wiederholen

Der Test verwendet die Serverlogik mit 3.000 Burgleben, Belagerung und 100 % für Gold, EP und Bautempo. Jedes Ergebnis ist eine JSON-Zeile. Die beiden direkten Vergleichsläufe wurden zur Erfassung der Goldmine wiederholt.

```powershell
node tests/castle-pacing.mjs 23 0:012345678 0:012345678012 0:1 0:0 0:2 0:3 0:4 0:5 0:6 0:7 0:8 0:1354 0:1354:1 0:1354:0 0:1354:2:8:0 0:1354:2:8:2 0:17 0:038:2:9 0:038:2:10 0:123456 0:1234567 0:12345678 0:1354678010 0:12345678012 100:1354 30:1 10:1
node tests/castle-pacing.mjs 761 0:1354:2:8:0 0:1354 0:1354:2:8:2 0:44678 0:0 0:3
```

Das Format lautet `Wellen:Klassen:KI:Karte:Schwierigkeit`. Die Wellenzahl 0 steht für Endlos. Die letzten drei Felder sind optional und stehen standardmäßig auf schwere KI, Felsenpass und Normal. Die Klassenziffern 0 bis 8 stehen in der Reihenfolge Ritter, Magier, Hexenmeister, Krieger, Waldläufer, Druide, Sturmrufer, Bardin und Pionier. KI und Schwierigkeit zählen von 0 bis 2, die Karten von 8 bis 10.

In Endlos zählt die erreichte Welle. Der Wert `won` ist beim Fall der letzten Burg immer falsch. `eye` und `mine` geben die erste Welle mit einem fertigen Wachauge bzw. einer fertigen Goldmine an. `stages` und `tiers` geben die erste Welle mit dem jeweiligen fertigen Ausbau an. `levels` nennt die Zeitpunkte der Aufstiege des ersten Helden in Sekunden.

<details>
<summary>Archiv · Frühere, von der Wellenzahl abhängige Entwicklung</summary>

Die folgenden Daten betreffen den früheren Spielstand. Die damaligen Befehle liefern mit dem neuen Plan andere Ergebnisse.


## Drei Spielstufen

**Normal** ist die Voreinstellung. Die KI-Stärke lässt sich für jeden Bot unabhängig davon unter **Spieler** festlegen. Es gibt keinen Gold- oder Schadensbonus für die KI.

| Stufe | Gegnerzahl vor Rundung | Gegnerleben | Gegnerschaden |
|---|---:|---:|---:|
| Leicht | −10 % | −36 % | −34 % |
| Normal | Basis | Basis | Basis |
| Schwer ab Welle 10 | +8 % | +28 % | +27 % |

Die Angaben beschreiben die Grundfaktoren. In den ersten beiden Wellen spielt sich Schwer wie Normal. Der Zuschlag steigt bis Welle 10 stufenweise. In großen Gruppen kommt ein weiterer Aufschlag auf das Gegnerleben hinzu, der auf Schwer am stärksten ausfällt. Die Startbesetzung zählt auch bei einem vorübergehenden Heldentod. Einzelhelden bekommen eine klassenspezifische Anpassung. Reine Nahkampfgruppen erhalten schwächere Fluggegner.

## Zeit für Entscheidungen

- Helden erreichen höchstens Stufe 30. Bei 100 % Erfahrung liegen mindestens 25 Sekunden zwischen Aufstiegen. Überzählige Erfahrung bleibt erhalten.
- Kraft erhöht den Angriff, Vitalität erhöht die Lebenspunkte und Geist erhöht den Manavorrat. Zauberkraft und Manaregeneration wachsen mit der Stufe.
- Die Wellenzahl bestimmt unter anderem die Kosten und Dauer von Forschung und Ausbau sowie die früheste Freischaltung von Zitadelle, Runenkunde und Meisterbau. In langen Partien steigt auch der Erfahrungsbedarf.
- Die leichte KI kann den Belagerer am Rand seiner Feuerreichweite erkennen. Sie erforscht Mechanik. Die mittlere KI erforscht zusätzlich Runenkunde und Stahlspitzen. Die schwere KI spart gezielt für höhere Turmstufen und stimmt Zauber, Ausrüstung und Forschung auf die Situation ab.
- Wenn sich mindestens 90 Gegner stauen, helfen freie Bots einem angegriffenen Teammitglied auch über ihre normale Patrouillenreichweite hinaus. Gegner müssen dafür sichtbar sein und sich innerhalb von 650 Einheiten um die Burg befinden.

## Vergleich nach Welle 20

Felsenpass, Normal, 30 Wellen, schwere KI, Startwert 23. Gemessen wurde beim Wechsel zu Welle 21. Beim Viererteam sind Magier, Krieger, Druide und Waldläufer dabei. Die Heldenstufe bezieht sich jeweils auf den Magier.

| Aufstellung | Stand | Heldenstufe | Abgeschlossene Forschungen | Fertige Angriffstürme ab Stufe 4 | Zitadelle fertig in Welle | Erster Turm Stufe 5 in Welle |
|---|---|---:|---:|---:|---:|---:|
| Magier | Vorher | 65 | 6 | 9 | 14 | 17 |
| Magier | Aktuell | 21 | 2 | 0 | 19 | 27 |
| Viererteam | Vorher | 64 | 6 | 13 | 14 | 17 |
| Viererteam | Aktuell | 21 | 2 | 0 | 19 | 27 |

## Einfluss der Partielänge

Das gleiche Viererteam spielte auf Normal mit Startwert 23. Die Zahlen sind tatsächlich erreichte Wellen. Sie hängen auch von Ausgaben und Bauplätzen ab. Bauaufträge in Arbeit zählen noch nicht.

| Wellen insgesamt | Zitadelle fertig | Erster Turm Stufe 4 | Erster Turm Stufe 5 | Magier am Ende |
|---:|---:|---:|---:|---:|
| 10 | 7 | 10 | 10 | 11 |
| 20 | 13 | 15 | 19 | 22 |
| 30 | 19 | 22 | 27 | 30 |
| 50 | 29 | 36 | 43 | 30 |
| 100 | 55 | 65 | 83 | 30 |

Der Vierertrupp verlor die Partie mit 20 Wellen in der letzten Welle. Die Zeitwerte in der Tabelle enthalten auch erreichte Ausbauten aus dieser Niederlage.

## Vergleich der Schwierigkeiten

Pro Spielstufe traten 26 identische Aufstellungen jeweils zweimal an. Die Tabelle zeigt gewonnene Partien je Testgruppe. Alle drei Spielstufen verwenden dieselben Aufstellungen und Startwerte.

| Aufstellung | Leicht | Normal | Schwer |
|---|---:|---:|---:|
| Gesamt | 47/52 | 34/52 | 24/52 |
| KI Leicht | 2/6 | 0/6 | 0/6 |
| KI Mittel | 5/6 | 2/6 | 1/6 |
| KI Schwer | 40/40 | 32/40 | 23/40 |
| Einzelheld | 20/22 | 13/22 | 8/22 |
| 2–4 Helden | 11/14 | 7/14 | 5/14 |
| 5–8 Helden | 8/8 | 6/8 | 6/8 |
| 9–12 Helden | 8/8 | 8/8 | 5/8 |
| 30 Wellen mit schwerer KI | 30/30 | 23/30 | 13/30 |

Die gleiche Aufstellung kann auf Schwer besser abschneiden als auf Normal. Die Zahl der Gegner verändert den Zeitpunkt der Beute, das Bauverhalten und die Ziele der Helden. Der Vergleich über alle Aufstellungen ist aussagekräftiger als eine einzelne Partie.

## Auffälligkeiten

- Die leichte KI gewann zwei der sechs Partien auf Leicht. Der einfache Bauplan kommt besonders in längeren Partien an seine Grenzen.
- Die Gruppen mit neun bis zwölf Helden gewannen auf Normal alle acht Partien. Vier dieser Partien dauerten nur zehn Wellen und alle acht liefen mit schwerer KI.
- Der längste Test mit zwölf Helden dauerte rund 34 Minuten bei 30 Wellen. In großen Gruppen kann sich der Kampf nach dem letzten Spawn deutlich verlängern. Die Simulation wartet auf das reguläre Ende der Partie.

## Was die Tests abdecken

- 156 Partien mit den Startwerten 17 und 761, allen neun Klassen, Gruppengrößen von 1 bis 12, allen drei Karten und allen drei KI-Stufen. Die Teams verteidigen eine gemeinsame Burg mit 3.000 LP bei 100 % für Gold, EP und Bautempo. Die Wellenzahl im Vergleich liegt bei 10, 15, 20 oder 30.
- 15 zusätzliche Partien mit Startwert 23 auf Normal decken alle wählbaren Wellenzahlen einschließlich Endlos ab. Der einzelne Magier überlebte in der Endlosprobe bis Welle 37.
- Die schwere KI spielt je 20 Aufstellungen, die beiden anderen jeweils drei. In den großen Teams kommen auch kürzere Partien vor. Die Spalten lassen sich direkt vergleichen. Die Zeilen unterscheiden sich in der Zusammensetzung und zeigen keine isolierte Wirkung einzelner Klassen oder Teamgrößen.
- Die Simulation ruft jeden Schritt der Serverlogik auf. Sie liefert keine Siegprognose für menschliche Teams, freie Wettbewerbe oder beliebige Kombinationen von Sonderregeln.

</details>
