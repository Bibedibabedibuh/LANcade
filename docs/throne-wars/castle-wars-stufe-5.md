# Castle Wars · Inventar und Händler

Wähle unter **Bauen** oder im Heldeninventar **Händler bauen**. Der Bau kostet **50 Gold** und dauert **5 Spielsekunden**. Der Händler hat einen eigenen Platz neben der Burg. Alle vier Plätze für Truppengebäude bleiben frei. Während der Bauzeit zeigt der goldene Balken im Menü den Fortschritt an. Auf der Karte siehst du einen goldenen Kreis an der Baustelle.

Bei einer gemeinsamen Burg reicht ein Bauauftrag. Nur der Auftraggeber bezahlt und belegt seinen Baumeister. Sobald der Laden fertig ist, können alle verbündeten Helden dort einkaufen. Fällt die Burg, schließt auch ihr Laden.

Nach der [Heldenwahl](castle-wars-stufe-3.md) öffnest du **Held → Inventar** oder klickst in der Nahansicht auf den Laden neben einer eigenen oder verbündeten Burg. Der gestrichelte goldene Kreis im Heldenreiter zeigt den Handelsbereich. Der Held muss höchstens 280 Karteneinheiten von der Burgmitte entfernt sein. Außerhalb kannst du das Angebot ansehen und den Helden mit **Zum Händler** zum Burgtor schicken. Ein Rechtsklick auf den Laden im Heldenreiter gibt denselben Marschbefehl.

## Ausrüsten und handeln

Jeder Held hat je einen Platz für Waffe, Rüstung und Schmuck sowie drei Rucksackplätze. Wähle ein Symbol, um Name, Preis und Wirkung zu sehen. Wenn der passende Platz frei ist, legt der Held die gekaufte Ausrüstung sofort an. Andernfalls wandert der Kauf in den Rucksack. Jeder Gegenstand darf nur einmal im Inventar sein.

- **Ablegen** verschiebt einen getragenen Gegenstand in den Rucksack. Nur getragene Ausrüstung gibt Boni.
- **Anlegen** oder **Tauschen** rüstet den ausgewählten Gegenstand aus. Beim Tausch landet das bisherige Stück direkt auf dem freigewordenen Rucksackplatz.
- **Verkauf** erfordert einen zweiten Klick. Du erhältst die Hälfte des Kaufpreises, abgerundet. Käufe und Verkäufe betreffen nur dein eigenes Baugold.
- **Trinken** funktioniert auch fern der Burg. Der Trank wird nur bei fehlenden Lebenspunkten verbraucht. Nach einem Trank musst du 20 Spielsekunden bis zum nächsten Einsatz warten.

Handeln und Wechseln erfordern einen lebenden, handlungsfähigen Helden beim Händler. Beim Wechsel der maximalen Lebenspunkte bleibt die Zahl der fehlenden LP gleich. Falls das Ablegen tödlich wäre, musst du dich zuerst heilen. Eine bereits laufende Abklingzeit ändert sich durch einen Wechsel nicht.

## Sortiment

| Platz | Gegenstand | Gold | Wirkung |
|---|---|---:|---|
| Waffe | Glutklinge | 50 | +4 Grundschaden |
| Waffe | Sternenstab | 75 | +35 Radius der Spezialfähigkeit |
| Waffe | Mondbogen | 100 | +25 % Angriffstempo |
| Rüstung | Burgpanzer | 75 | +80 maximale LP |
| Rüstung | Läuferweste | 50 | +20 % Lauftempo |
| Rüstung | Seidenrobe | 100 | 12 % weniger erlittener Schaden |
| Schmuck | Blutamulett | 75 | +35 maximale LP und +2 Grundschaden |
| Schmuck | Eiskristall | 100 | 2 s kürzere Abklingzeit der Spezialfähigkeit |
| Schmuck | Smaragdring | 75 | +3 LP pro Spielsekunde |
| Rucksack | Heiltrank | 25 | Heilt sofort bis zu 100 LP |

Alle sechs Helden können jedes Stück tragen. Ausrüstungsboni gelten zusätzlich zu den [Stufen und Ausbaupunkten](castle-wars-stufe-4.md). Bei Tod und Wiedereinstieg bleibt das Inventar erhalten. Jede neue Runde beginnt mit leeren Plätzen. Bots kaufen nach ihrer Rolle ein. Ein Ersatzbot bei Verbindungsabbruch kauft oder verbraucht keine Gegenstände des Spielers.

[Sortiment](../../app/public/thronewars/gear.js) · [Handel](../../app/games/thronewars/merchant.mjs) · [Regeltests](../../tests/castle-wars-inventory.test.mjs)
