# Castle Wars · Helden

Mit dem ersten **eigenen Gebäude auf Stufe II** schaltest du drei Helden deines Volks frei. Wähle im Reiter **Held** einen von ihnen für die laufende Runde. Er kostet kein Gold, verbraucht keinen Bauplatz und zählt zusätzlich zu den zwölf regulären Truppen. Auch wenn ihr euch eine Burg teilt, hat jeder seinen eigenen Helden.

| Volk | Held | LP | Fähigkeit | Abklingzeit |
|---|---|---:|---|---:|
| Menschen | Aldren · Hauptmann | 460 | **Schildwall** verringert den erlittenen Schaden 6 s lang um 40 %. | 22 s |
| Menschen | Severin · Frostmagier | 285 | **Frostnova** verursacht 32 Schaden und betäubt Gegner für 1,5 s. | 20 s |
| Menschen | Elian · Heiler | 320 | **Lebensquell** heilt die am stärksten Verwundeten um bis zu 75 LP. | 20 s |
| Orks | Grond · Kriegshäuptling | 480 | **Erdspalter** unterbricht laufende Angriffe und verursacht 65 Schaden. | 19 s |
| Orks | Zaruk · Hexer | 305 | **Fluch der Schwäche** senkt den Angriffsschaden von Gegnern 7 s lang um 45 %. | 21 s |
| Orks | Rakka · Berserker | 355 | **Kriegsschrei** erhöht den Angriffsschaden 6 s lang um 40 %. | 22 s |

Der Kreis um den ausgewählten Helden zeigt die Reichweite seiner Fähigkeit. Drücke **Fähigkeit einsetzen**, wenn die Ziele im Kreis stehen. Jede Fähigkeit wirkt auf bis zu sechs Einheiten. Schildwall und Kriegsschrei schließen den Helden selbst ein. Gleiche Effekte verlängern nur die Dauer. Spezialfähigkeiten treffen keine Gebäude direkt. Ein Versuch ohne passende Ziele verbraucht die Fähigkeit nicht.

## Steuerung

- Öffne **Held** oder klicke mit links auf deinen Helden. Der goldene Stern über ihm und der goldene Punkt auf der Minikarte helfen beim Wiederfinden. **Zeigen** zentriert die Kamera auf ihn.
- Klicke mit rechts auf den Boden der Karte oder Minikarte. Der Held läuft zum erreichbaren Ziel und hält dort die Stellung. Unterwegs kannst du den Befehl jederzeit ersetzen.
- Klicke mit rechts auf eine gegnerische Einheit, um sie zu verfolgen und anzugreifen. Ein Rechtsklick auf eine feindliche Burg führt zum Angriff. Eine eigene oder verbündete Burg schickt den Helden zum Tor.
- Klicke deinen Helden an oder ziehe mit gedrückter linker Maustaste einen grünen Rahmen über ihn. Ein leerer Rahmen hebt die Auswahl auf. Die mittlere Maustaste verschiebt die Karte.
- **Halten** bricht den aktuellen Auftrag ab. Ein freier Held verteidigt sich bei Beschuss. Direkte Bewegungs- und Angriffsbefehle haben Vorrang. **Heimkehr** schickt ihn zur eigenen Burg.
- Unter **Zauber** wählt ein Klick auf eine Burg das Ziel für Feldbote oder Erschöpfung. Unter **Bauen** und **Burgen** setzt ein Rechtsklick das Ziel für neue Wellen. Flagge und Feldbote verändern den Heldenauftrag nicht.
- Ein Rechtsklick auf eine [Schatzkiste](castle-wars-stufe-2.md#schatzkisten) schickt deinen Helden in jedem Reiter zum Fundort.

Ein gefallener Held erscheint nach 30 Spielsekunden mit vollen Lebenspunkten am eigenen Burgtor. Wenn die Burg fällt, scheidet der Held mit ihr aus. Bei Verbindungsverlust übernimmt ein Bot. Die Heldenwahl und Abklingzeiten bleiben bei der Rückkehr erhalten.

[Einheiten, Ausbau und Zauber](castle-wars-stufe-2.md) · [Heldenwerte](../../app/public/thronewars/champions.js) · [Kampf und Befehle](../../app/games/thronewars/champions.mjs) · [Tests](../../tests/castle-wars-heroes.test.mjs)
