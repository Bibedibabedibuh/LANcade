# Castle Wars · Erfahrung und Heldenausbau

Nach der [Heldenwahl](castle-wars-stufe-3.md) beginnt dein Held auf Stufe 1. Im Reiter **Held** stehen die gesammelten Erfahrungspunkte (EP) und die Schwelle für die nächste Stufe. Der goldene Balken zeigt deinen Fortschritt. **Held +1** bedeutet, dass du einen freien Punkt besitzt.

| Stufe | EP insgesamt | LP und Grundschaden gegenüber Stufe 1 | Ausbaupunkte insgesamt |
|---|---:|---:|---:|
| 1 | 0 | Grundwerte | 0 |
| 2 | 10 | +4 % | 1 |
| 3 | 55 | +8 % | 2 |
| 4 | 120 | +12 % | 3 |
| 5 | 215 | +16 % | 4 |
| 6 | 340 | +20 % | 5 |

Die Werte werden auf ganze Punkte gerundet. Bei einem Aufstieg bleibt die Zahl der fehlenden Lebenspunkte gleich.

## So bekommst du EP

- **Truppen begleiten** bringt 5 EP beim Wellensignal, wenn mindestens eine reguläre verbündete oder eigene Einheit in der Nähe ist. Das zählt auch bei der Verteidigung.
- **Am Gefecht teilnehmen** bringt 10 EP pro besiegter feindlicher Truppe und 20 EP pro besiegtem Helden. Alle nahen Helden des siegreichen Teams erhalten die vollen Punkte. Auch Abschüsse durch die eigene Burg zählen.
- **Burgen belagern** bringt 5 EP pro 50 tatsächlich verursachten Schadenspunkten des Teams an einer nahen feindlichen Burg. Restschaden zählt beim nächsten Treffer weiter.
- **Eine Spezialfähigkeit einsetzen** bringt 5 EP, wenn sich Gegner im Wirkungsradius befinden oder Lebensquell Wunden heilt. Mehrere Ziele geben keinen Mehrfachbonus.

Für Gefechte, Belagerung und Begleitschutz gilt ein Abstand von höchstens 360 Karteneinheiten. Pro 15-Sekunden-Welle sind insgesamt bis zu 40 EP möglich. Gefallene Helden erhalten bis zur Wiederkehr keine EP.

## Fähigkeit verbessern

Öffne **Held → Ausbau**. Jede Zeile zeigt die Wirkung vor und nach dem Kauf. Ein Klick gibt einen Punkt aus. Jeder der drei Wege hat drei Ränge. Mit fünf Punkten kannst du einen Weg vollständig ausbauen und zwei weitere Punkte verteilen. Du kannst Punkte auch aufsparen.

| Held und Fähigkeit | Erster Weg pro Rang | Zweiter Weg pro Rang |
|---|---|---|
| Aldren · Schildwall | 5 Prozentpunkte mehr Schutz | 1 s längere Dauer |
| Severin · Frostnova | 10 mehr Schaden | 0,3 s längere Betäubung |
| Elian · Lebensquell | 15 LP mehr Heilung pro Ziel | 1 weiteres Ziel |
| Grond · Erdspalter | 15 mehr Schaden | 25 mehr Radius |
| Zaruk · Fluch der Schwäche | 5 Prozentpunkte mehr Schwächung | 1 s längere Dauer |
| Rakka · Kriegsschrei | 5 Prozentpunkte mehr Verstärkung | 1 weiteres Ziel |

Der dritte Weg verkürzt die Abklingzeit um zwei Sekunden pro Rang. Ausbauten gelten ab dem nächsten Einsatz. Laufende Wirkungen und Abklingzeiten bleiben erhalten. Treffen mehrere gleichartige Verstärkungen oder Flüche aufeinander, wirkt jeweils die stärkste noch aktive Variante.

Beispielsweise kann Severin mit drei Punkten in Schaden und zwei Punkten in Betäubung für 62 Schaden treffen und Gegner 2,1 Sekunden betäuben. Wenn du stattdessen die letzten beiden Punkte in die Abklingzeit steckst, kannst du Frostnova alle 16 Sekunden einsetzen.

Stufe, EP und Ausbauten bleiben bei Tod und Wiedereinstieg erhalten. Während der Wartezeit kannst du Punkte vergeben. Bots verteilen ihre Punkte selbst. Bei einem Verbindungsabbruch kämpft dein Held weiter, deine freien Punkte bleiben dir. Eine neue Runde beginnt wieder ohne Helden und Fortschritt.

[Werte und Ausbauwege](../../app/public/thronewars/hero-levels.js) · [Vergabe der EP](../../app/games/thronewars/hero-levels.mjs) · [Regeltests](../../tests/castle-wars-levels.test.mjs)
