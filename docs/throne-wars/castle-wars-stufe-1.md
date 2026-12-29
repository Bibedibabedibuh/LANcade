# Castle Wars · Spielbare Stufe 1

Der Spielraum behält die technische Kennung `thronewars`. Das aktuelle Regelwerk steht in [war.mjs](../../app/games/thronewars/war.mjs). Jede Partie besitzt genau eine Karte. [kingdoms.js](../../app/public/thronewars/kingdoms.js) erzeugt aus derselben Startzahl die Positionen, Straßen und Marschwege für Host und Clients. Teamnummer, Burgnummer und Spielerplatz sind unabhängig. Eine Burg darf nur einem Team gehören. Die erste Person einer Burg bestimmt deren Aussehen, alle Beteiligten produzieren Einheiten ihres gewählten Volks.

## Spielmodus

Unter **Regeln** verteilt der Host die Plätze mit einem Klick. Die gewählte Aufteilung bleibt beim Ändern der Spielerzahl erhalten.

| Modus | Aufteilung |
| --- | --- |
| Jeder gegen jeden | Jeder Spieler hat ein eigenes Team und eine eigene Burg. |
| Teamspiel Einzelburg | Die Spieler verteilen sich auf die gewählte Teamzahl. Jeder besitzt eine eigene Burg. |
| Teamspiel Teamburg | Die Mitglieder eines Teams teilen sich eine Burg. |

Unter **Spieler** kann der Host die Zuordnung weiterhin frei ändern. Wer Team oder Burg manuell ändert, wechselt zur individuellen Aufstellung. Ein Klick auf einen Modus ordnet die Plätze neu zu. Volk und Bot-Stufe bleiben dabei erhalten.

## Engine und Grafiken

Alle Teams sehen Gebäude, Baustellen, Ausbaustufen und Händler auf der Karte. Gold, Produktionszeiten und Inventar bleiben während der Partie dem eigenen Team vorbehalten. Der Host wählt unter **Spiel** die Gore-Stufe für alle. Die drei Stufen aus Castle Carnage beeinflussen ausschließlich die Darstellung.

Beim Bau und Ausbau wachsen Gebäude und Burgen von unten nach oben. Der goldene Balken zeigt den Baufortschritt. Die Kreise an den eigenen Gebäuden zählen die Sekunden bis zum Bauabschluss oder bis zur nächsten Einheit herunter.

Über Einheiten und Helden zeigt die **Trefferfolge** den Schaden in Rot. Trifft der nächste Schlag dasselbe Ziel innerhalb von 500 Millisekunden, erhöht sich die angezeigte Summe. Nach einer längeren Pause beginnt eine neue Zahl. Ältere Werte rücken nach oben, werden kleiner und verblassen. Jede Heilung erscheint separat in Grün. Goldprämien schweben separat auf.

Wenn du so weit herauszoomst, dass Truppen nur noch als Punkte zu sehen sind, verschwinden ihre Schadens- und Heilzahlen. Gold und Burgschaden bleiben sichtbar. Zoomst du wieder hinein, siehst du die noch laufenden Trefferfolgen. Verwundete Truppen tragen einen dunkel eingefassten Lebensbalken mit heller Oberkante.

Über der Burg erscheint jeder Treffer nach Abzug des Belagerungsschutzes. In der Nahansicht zeigen die zugehörigen Gebäude und der Händler dieselbe Trefferfolge in kleinerer Schrift. Sie teilen sich die Lebenspunkte der Burg. Der Schaden zählt nur einmal.

Alle 15 Sekunden erhältst du 25 Gold. Erzielen deine Truppen oder dein Held den letzten Treffer, erhältst du zusätzlich **2 Gold pro gegnerischer Einheit** oder **5 Gold pro gegnerischem Helden**. Das gilt auch für Belagerungsgeräte und Spezialfähigkeiten. Erzielt eine Burg den Abschuss, teilt sie dieselbe Prämie auf ihre Besitzer auf. Übrige Münzen gehen reihum an den jeweils nächsten Spieler. Über dem besiegten Gegner steigt dein persönlicher Goldbetrag auf. Die Goldanzeige fasst schnell aufeinanderfolgende Prämien zusammen.

[WarView](../../app/public/thronewars/war-view.js) verwendet die Geländekacheln, Übergänge, Brücken, Gebäude, Spielerfarben und Richtungsbilder von Castle Carnage. Die Simulation nutzt dessen Trefferzeiten und Körperradius. Die Suche nach freien Positionen am Tor folgt dem Prinzip der Ringsuche in Tidewaters `crates/sim/src/placement.rs`. Die Zielwahl und Zeitpunkte des Nahkampfs orientieren sich an `acquire.rs` und `battle.rs` und dem [bestehenden Vergleich](../Castle-Carnage-Tidewater.md). Die neue Wegführung folgt dem Straßennetz. Es wird keine zweite Rust-Laufzeit gestartet.

## Umfang

Vier persönliche Bauplätze, Nah- und Fernkampf, 15-Sekunden-Wellen, Verteidigung, Unterstützung, Angriffe, Bots und Teamwertung. Maximal drei Truppen je Bauplatz. Eine untätige Wache am alten Ziel wird bei ausgeschöpftem Limit für die nächste Welle abgelöst. Kämpfende oder marschierende Einheiten bleiben im Einsatz. Nach dem Fall der Zielburg kehren verbliebene Truppen nach Erreichen des Zieles zurück. Nach Verlust der eigenen Burg beobachtet der Spieler die Runde weiter. Verbündete Burgen kämpfen weiter. Die Karte ist offen.

## Ausblick der ersten Stufe

Beide Zauber sind inzwischen in [Stufe 2](castle-wars-stufe-2.md) enthalten.

- **Feldbote.** Ausgewählte eigene Marschverbände sollen einen neuen Befehl empfangen können. Der normale Flaggenwechsel gilt weiterhin ausschließlich beim Ausrücken. Für den Zauber sind ein Weg vom aktuellen Standort und eine eindeutige Rückmeldung für Auftrag und Ankunft nötig.
- **Belagerungsschutz.** Ein begrenzter Schutz für eine bedrängte Burg soll bewusst ausgelöst werden können. In Stufe 1 gibt es keine automatische Schadensminderung bei Angriffen mehrerer Teams. Kosten, Reichweite, Dauer und Abklingzeit bleiben offen.

## Tests

- `node --test tests/castle-wars.test.mjs` prüft Zuordnungen, Karten, Ausrücken, Kampf und Wertung.
- `node tests/thronewars-lan.cjs runtime/LANcade.exe` startet zwölf lokale LAN-Clients mit drei Teams, elf Burgen und Wiedereinstieg.
- `node tests/castle-wars-browser.cjs runtime/LANcade.exe` prüft die Oberfläche einschließlich aller Grafiksets und Rechtsklick. Der Browsertest benötigt Playwright.
