# Castle Wars · Balance und Bots

## Ausbau der eigenen Burg

Jede Burg beginnt als **Vorposten**. Im Reiter **Bauen** bezahlt ein Spieler den nächsten Ausbau für die gesamte Besatzung. Der Auftrag belegt seinen Baumeister zehn Spielsekunden. Andere Spieler derselben Burg können parallel Gebäude bauen. Die laufende Einheitenproduktion geht weiter.

| Stufe | Gold für den Ausbau | Maximale LP je Spieler | Schaden pro Abwehrschuss |
| --- | ---: | ---: | ---: |
| Vorposten | 0 | 1.500 | 9 |
| Burg | 75 | 1.650 | 10 |
| Festung | 100 | 1.800 | 11 |
| Zitadelle | 125 | 1.950 | 12 |

Der prozentuale Zustand bei Fertigstellung bleibt bis auf Rundung erhalten. Bei 50 % Restleben hat eine Burg mit einem Spieler nach dem Ausbau zur Festung 900 von 1.800 LP. Eine zerstörte Burg bricht den Ausbau ab. Die Freischaltung von Helden und Einheiten bleibt unabhängig von der Burgstufe.

## Marschziel und Produktion

Unter **Bauen** oder **Burgen** schickt ein Rechtsklick auf eine Burg oder die Auswahl unter **Marschziel** freie eigene Wachen am Heimattor sofort los. Das gilt auch für die Unterstützung einer verbündeten Burg. Die Wachen behalten ihre Lebenspunkte, ihre Stufe und ihre Plätze im Truppenlimit. Bereits marschierende Truppen brauchen den Feldboten zum Umlenken. Wachen im Kampf und Helden behalten ihren Auftrag.

Während der fünf Sekunden Bauzeit zeigen der Balken in der Seitenleiste und der Kreis am Gebäude nur den Baufortschritt in Gold. Erst nach der Fertigstellung startet die türkise Ausbildungsanzeige bei null. Die erste Einheit erscheint 15 Spielsekunden später. Jedes Gebäude hat seinen eigenen Takt. Ein Ausbau unterbricht die Ausbildung und startet nach der Fertigstellung einen vollen Durchgang auf Stufe II.

Ein belegter Ausgang kann das Erscheinen verzögern. Bei drei aktiven Einheiten aus einem Bauplatz zeigt das Spiel das Limit an, sofern keine Wache abgelöst werden kann. Die Goldzahlung und die Abrechnung der Helden-EP erfolgen weiterhin alle 15 Spielsekunden für alle gemeinsam. Bei doppeltem Tempo laufen alle Anzeigen doppelt so schnell.

## Bot-Stufen

Der Host stellt die Stufe im Aufstellungsmenü für jeden Bot einzeln ein. Alle spielen mit denselben Kosten, Einheitenwerten und Einnahmen.

| Stufe | Verhalten |
| --- | --- |
| Leicht | Beginnt nach der ersten Goldzahlung, reagiert alle fünf Spielsekunden, belegt vor dem ersten Ausbau alle vier Bauplätze und schützt die Burg spät. |
| Mittel | Standard. Reagiert jede Sekunde, schaltet den Helden früh frei und verteilt die Rollen im Team. |
| Schwer | Reagiert jede halbe Sekunde, baut hinter der Front zwei Fernkampfreihen auf und wählt nach den gegnerischen Truppen schwere Infanterie oder Unterstützung. Nutzt den Schutz bei Belagerung früher. |

Bei Verbindungsverlust übernimmt vorübergehend die mittlere Reaktionsstufe. Ein Ersatzbot wählt für einen Menschen keinen Helden und gibt dessen Talentpunkte und Ausrüstungsbudget nicht aus.

## Kontrolllauf mit ausbaubaren Burgen

Für jede Teamgröße wurden 60 Karten mit vertauschten Völkern gespielt. Beide Teams hatten je eine Burg und mittlere Bots. Die Spalten zählen Siege von Menschen / Orks / Remis. Der Vergleich verschiebt den ersten Burgausbau, bis der jeweilige Bot alle vier Produktionsgebäude auf Stufe II hat. Diese Variante blieb auf den Test beschränkt.

| Teams | Aktuelle Version | Später Ausbau im Test |
| --- | --- | --- |
| 1v1 | 65 / 54 / 1 | – |
| 2v2 | 55 / 62 / 3 | – |
| 3v3 | 36 / 81 / 3 | 32 / 85 / 3 |
| 4v4 | 38 / 79 / 3 | 53 / 65 / 2 |
| 5v5 | 47 / 70 / 3 | 59 / 59 / 2 |
| 6v6 | 34 / 85 / 1 | 34 / 83 / 3 |

Der spätere Ausbau verringert den Ork-Vorsprung im 4v4 und 5v5. Im 3v3 und 6v6 bleibt er deutlich. Das Ergebnis gilt für diese Bot-Aufstellung. Den aktuellen Stand prüft `node tests/castle-wars-balance.mjs 60 930 1,2,3,4,5,6 shared`.

## Früherer Kontrolllauf mit individueller Ausbildungszeit vor dem Burgausbau

Für den neuen Produktionstakt wurden die 30 Karten der Kontrollserie pro Teamgröße mit getauschten Völkern wiederholt. Alle 360 Partien wurden abgeschlossen. Bei mittleren Bots mit einer Burg je Team lagen die Menschen im 4v4 und 5v5 deutlich vorne. Die kleine Stichprobe erlaubt keine allgemeine Aussage über die Gewinnchancen.

| Teams | Siege Menschen | Siege Orks | Remis |
| --- | ---: | ---: | ---: |
| 1v1 | 33 | 27 | 0 |
| 2v2 | 27 | 33 | 0 |
| 3v3 | 33 | 27 | 0 |
| 4v4 | 41 | 18 | 1 |
| 5v5 | 39 | 21 | 0 |
| 6v6 | 30 | 30 | 0 |

## Frühere Messungen mit gemeinsamen Produktionswellen

Die folgenden Ergebnisse stammen aus der Zeit vor den individuellen Ausbildungszeiten. Mit dem aktuellen Spielstand können die Ergebnisse abweichen.

In jeweils 120 Spielen mit Tausch der Seite, der Stufe und des Volkes gewannen im 1v1 die mittleren Bots 95-mal gegen leichte und die schweren 101-mal gegen mittlere. Im 2v2 waren es 102 beziehungsweise 107 Siege. Das misst Bot-Duelle und sagt nur begrenzt etwas über den Schwierigkeitsgrad für Menschen aus.

### Völkervergleich

Aldren hält mit 480 LP die Front länger und schützt mit einem Schildwall alle 20 Sekunden einen größeren Bereich. Elian heilt alle 18 Sekunden in einem etwas größeren Umkreis. Severin trifft mit seiner Frostnova einen kleineren Bereich und braucht 22 Sekunden bis zur nächsten. Sein Grundangriff und der von Rakka sind etwas schwächer und langsamer. Diese Werte gelten für alle Teamgrößen. Für die Bots wechseln die Eröffnungen und die ersten Heldenrollen mit der Karte.

Die Werte stehen für Siege der Menschen / Siege der Orks / Unentschieden. Die ersten beiden Spalten verwenden dieselben Karten. Die Kontrollserie verwendet weitere Karten. Beide Seiten treten mit reinen Völkerteams und mittleren Bots an. Die Standardaufstellung hat eine Burg pro Team. Der letzte Vergleich verwendet je eine eigene Burg pro Spieler.

| Aufstellung | Vorher | Nachher | Kontrolle |
| --- | --- | --- | --- |
| 1v1 | 59 / 61 / 0 | 65 / 54 / 1 | 34 / 26 / 0 |
| 2v2 | 214 / 252 / 14 | 224 / 243 / 13 | 26 / 32 / 2 |
| 3v3 | 43 / 74 / 3 | 57 / 63 / 0 | 21 / 38 / 1 |
| 4v4 | 54 / 64 / 2 | 64 / 54 / 2 | 31 / 29 / 0 |
| 5v5 | 62 / 58 / 0 | 63 / 55 / 2 | 42 / 17 / 1 |
| 6v6 | 73 / 47 / 0 | 61 / 59 / 0 | 29 / 30 / 1 |
| 2v2 mit Einzelburgen | 38 / 82 / 0 | 52 / 68 / 0 | nicht getestet |

Die Hauptserie umfasst 1.200 Partien je Stand. In den 360 zusätzlichen Partien fällt die Streuung im 3v3 und 5v5 auf. Hier sind die Orks beziehungsweise die Menschen im Vorteil. Insbesondere das 5v5 hängt noch deutlich von der Kartenauswahl ab. Die Bots auf den äußeren Wegen stellen eine Front mit Belagerungsgeräten auf. In der Mitte erhalten die Helden Unterstützung und die zweite Baufolge wechselt für beide Seiten gemeinsam.

Im 2v2 mit gemeinsamer Burg stieg der Anteil der Menschen an den entschiedenen Partien von 45,9 % auf 48,0 %. Insbesondere Elian und Aldren holen gegen Rakka und Grond auf. Vorher standen 38 Siege 119 Niederlagen und 3 Remis gegenüber, danach 66 Siege, 92 Niederlagen und 2 Remis. Das Paar hat weiterhin einen Nachteil. Bei getrennten Burgen sind die Orks ebenfalls im Vorteil.

## Simulation wiederholen

Die Simulation verwendet die Serverlogik mit 12 Spielminuten Zeitlimit, gruppierten Burgen und allen sechs Landschaften. Pro Karte werden Menschen und Orks für das Rückspiel getauscht. Für verschiedene Bot-Stufen werden zusätzlich die Stufen getauscht. Jeder Vergleich umfasst damit zwei oder vier Spiele je Karte. Die Entwicklungsserien dienten auch zur Auswahl der Änderungen. Die Ergebnisse sind keine garantierten Gewinnchancen.

```powershell
node tests/castle-wars-balance.mjs 60 300
node tests/castle-wars-balance.mjs 180 360 2
node tests/castle-wars-balance.mjs 60 600 2 separate
node tests/castle-wars-balance.mjs 30 900
node tests/castle-wars-balance.mjs 30 660 1,2 shared 0,1
node tests/castle-wars-balance.mjs 30 660 1,2 shared 1,2
```

Der erste Aufruf testet 1v1 bis 6v6. Der zweite ergänzt weitere 180 Karten im 2v2. Der dritte prüft getrennte Burgen, der vierte die Kontrollserie. Die beiden letzten Aufrufe vergleichen die Stufen Leicht (0), Mittel (1) und Schwer (2). Mit `--json` werden die einzelnen Partien ausgegeben.
