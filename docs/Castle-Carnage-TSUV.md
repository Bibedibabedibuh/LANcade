# Castle Carnage und Enfo’s TS Ultimate Version

Grundlage ist die bereitgestellte Karte `(10)EnfosTSUV.w3x`. Die folgenden Zeilenangaben beziehen sich auf das enthaltene JASS-Skript `war3map.j`, die Textnummern auf `war3map.wts`. Im Skript erscheinen auch die Bezeichnungen „Reload“ und „Evil Reload“. Die [MT Edition](Castle-Carnage-Enfos.md) ist eine andere Fassung.

## Frühere Karte ENFOS · Hochburg

Castle Carnage verwendet heute ausschließlich den [Felsenpass](Castle-Carnage-2.md). Die folgenden Angaben dokumentieren die frühere Hochburg. Ihre Vorschau zeigte beide Arenen und die Mittelinsel. Die Teams spielten abwechselnd auf einer eigenen West- oder Ostseite.

Der [Konverter](../tools/castle-enfos.mjs) liest aus den entpackten Kartendaten die 161 × 129 Geländepunkte aus `war3map.w3e`, das 640 × 512 große Wegeraster aus `war3map.wpm`, die Baumpositionen aus `war3map.doo` und die Regionsgrenzen aus `war3map.j`. Er legt die Referenzdaten unter `out/castle-enfos-reference.js` ab und führt das Kartenskript nicht aus. Ein Geländefeld entspricht 32 Spieleinheiten. Die Darstellung verwendet Castle-Carnage-Kacheln und zeichnet Klippen und Rampen aus den Höhenstufen.

Die Angriffsrouten verbinden die Eingänge, südlichen Zwischenziele und die Hochburg über feste Wegpunkte. Die Bodeneinheiten folgen den passierbaren Furten und Rampen. Höhenunterschiede ändern die Wege und die bebaubaren Flächen, geben aber keinen Schadensbonus.

## Wie die Karte Nachschub erzeugt

Die zentrale Schleife `ap4h` in den Zeilen 2378–2424 läuft über 40 Stufen. Die Zuordnung in den Zeilen 1312–1390 liefert jeweils genau einen Einheitentyp. Jeder aktive Verteidigertrupp wird über zwei Eingänge angegriffen. Pro Durchlauf erscheint an beiden Eingängen je ein Gegner mit einem Angriffsbefehl für die jeweilige Route.

Eine Gruppe besteht aus drei solchen Durchläufen mit jeweils 0,1 Sekunden Wartezeit. Danach wartet das Skript fünf Sekunden. Nach der letzten Gruppe kündigt es den Wechsel zehn Sekunden im Voraus an. Dabei prüft es nicht, ob die Verteidiger die vorherige Welle vollständig besiegt haben. So können Gegner mehrerer Stufen gleichzeitig auf der Karte stehen.

Die Gruppenzahl beginnt bei sechs (Zeile 167). Das Skript zählt die belegten Spielerslots und addiert bei zwei aktiven Seiten die ganzzahlige Hälfte, sonst die gesamte Zahl (Zeilen 1481–1514). Das ist keine reine Zählung menschlicher Spieler. Bei beispielsweise acht Gruppen erscheinen 48 Gegner je aktiver Seite. Die vorgesehenen Wartezeiten ergeben dann 52,4 Sekunden bis zur nächsten Stufe. Die tatsächliche Laufzeit hängt von der Ausführung der Wartebefehle ab.

Zu Beginn jeder Stufe zahlt das Skript den durchlaufenen Spielerplätzen 250 Gold mal Stufennummer und setzt das Handicap der Gegner. Durchbrüche kosten Leben (Zeilen 1186–1224). Nach Stufe 40 läuft eine Frist von zehn Minuten bis zur zeitbedingten Niederlage (Zeilen 2425–2434).

## Was Castle Carnage übernimmt

| Mechanik | Umsetzung im Spiel |
|---|---|
| Nachschub | 40 Sekunden pro Welle. Die Spielerzahl und Schwierigkeit beeinflussen die Belastung. Regelmäßige Ankünfte werden durch kurze Schübe mit bis zu 20 % zusätzlichen Gegnern ergänzt. Es gibt nur vor der ersten Welle eine Baupause. |
| Wechsel | Zehn Sekunden vorher erscheint der nächste Gegnertyp. Alte Gegner laufen weiter. Der erste Gegner einer Bosswelle ist eine verstärkte Variante desselben Typs. Zauber können zusätzlich Einheiten beschwören. |
| Entwicklung | Gold und Erfahrung für Abschüsse gehen an lebende Teammitglieder. Nach den Wellen 1, 2 und 5 werden die Schlossstufen verfügbar. Bei normalem Tempo benötigen sie 60, 90 und 120 Sekunden. |
| Abschluss | Nach dem letzten Nachschub werden die verbleibenden Gegner abgewehrt. Die Live-Rangliste zeigt den aktuellen Stand. Auszeichnungen können die endgültige Reihenfolge ändern. |

Der gleichmäßige Nachschub übernimmt das zeitgesteuerte Prinzip der Vorlage. Die kurzen Gruppenpausen, die zusätzliche Zehn-Sekunden-Pause und das stufenweise Pauschalgold entfallen. So bleibt der Druck auch während eines Ausbaus bestehen.

## Welche Heldenwerte bei Entscheidungen helfen

In den Zeilen 697–699 verändert das Skript Stärke, Beweglichkeit und Intelligenz. Die Texte 253, 271 und 307 beziffern unter anderem Ausrüstungsboni auf Mana, Regeneration, Attribute, Angriff oder Rüstung. Die Texte 1177–1189 enthalten Werte für einzelne Fähigkeitsstufen. Das Skript allein belegt keine eigene, von der Warcraft-III-Oberfläche unabhängige Heldenstatistik.

In Castle Carnage zeigt **E · Aufstieg** die für die eigenen Regeln relevanten Werte. Angriff, Zeit zwischen Angriffen und Reichweite helfen beim Waffenvergleich. Aktuelles und maximales Leben, Regeneration und Schadensreduktion zeigen, ob sich mehr Schutz lohnt. Mana, Manaregeneration und Zauberkraft lassen sich neben den Kosten und Abklingzeiten der Fähigkeiten ablesen. Die Anzeige nennt auch die Wirkung der nächsten Attributpunkte. Die Klassen behalten Kraft, Vitalität und Geist.

## Frühere Stichprobe vor den Änderungen an Reichweite, Schlossausbau und Nachschub

Zehn Wellen mit 3.000 Burg-LP, zehn Sekunden Vorbereitung, 100 % Bautempo, mittlerer KI und festem Zufallsstartwert 123. Die Fünfergruppe bestand aus Ritter, Magier, Hexenmeister, Krieger und Waldläufer. Die Zeiten schließen den Kampf nach Ende des Nachschubs ein.

| Karte und Torregel | KI-Helden | Schwierigkeit | Ende | Rest-LP |
|---|---:|---|---:|---:|
| Vier Fronten · Belagerung | 1 | Normal | 425 s | 1.180 |
| Vier Fronten · Belagerung | 5 | Normal | 425 s | 3.000 |
| Vier Fronten · Belagerung | 5 | Alptraum | 310 s, Welle 8 | 0 |
| Spiralwacht · Belagerung | 5 | Normal | 577 s | 917 |
| Zwillingspass · Durchbruch | 5 | Normal | 448 s | 0 |

Auf langen Wegen treffen die letzten Gruppen deutlich später ein. Auf Zwillingspass konnte die KI trotz aller vier Schlossstufen noch nach dem letzten Wellenwechsel verlieren. Das sind einzelne Testpartien, keine geschätzten Siegquoten.

Weitere Details stehen in der [Spielanleitung](Castle-Carnage-2.md) und in den [Tests zu Wellen, Ausbau und Händler](../tests/castle-stream.test.mjs).
