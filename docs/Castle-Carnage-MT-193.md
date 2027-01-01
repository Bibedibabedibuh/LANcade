# Castle Carnage und Enfo’s TS · MT Edition 1.93

Dieser Vergleich dokumentiert den Stand vor dem Umbau. Heute spielen alle Teams auf dem [Felsenpass](Castle-Carnage-2.md).

## Ergebnis für den Umbau

Das prägende Element von MT 1.93 ist die Vorbereitung auf eine bekannte nächste Bedrohung. Die Spieler entscheiden vorab, wer welche Spur hält, wann sie Gold in Fähigkeiten oder Ausrüstung investieren und wann sie das andere Team unter Druck setzen. Im eigenen Spiel machen Türme, der Weg zum Bauplatz und die Anwesenheit beim Schlossausbau zusätzliche Ansprüche an dieselbe Heldenzeit. Deshalb lohnt sich ein eigenes Regelprofil, das sich separat testen lässt.

**Empfehlung für die erste spielbare Fassung** · Zwei spiegelgleiche Seiten mit je zwei Zugängen, 20 feste Wellen, keine leeren Baupausen. Ein deutlich sichtbarer nächster Gegnertyp und eine Gegenmaßnahme pro Welle. Zuerst eine Stufe „Normal“ mit nur einer Referenzkarte abstimmen. Teamgröße, Zusatzgegner und besondere Schwierigkeitsstufen erst danach variieren. Die folgenden Vorschläge sind noch keine Änderungen des Regelprofils.

## Was tatsächlich untersucht wurde

Lokale Datei `Privatarchiv\Quellen\WarCraft 2\Enfos_MT_V193.w3x`, 1.354.045 Bytes, Kartenkopf MT Edition 1.93. Ausgewertet wurden das eingebettete JASS-Skript, Texte, Spielkonstanten, Gelände, Begehbarkeit und die Objektänderungen für 218 Einheiten, 379 Fähigkeiten und 97 Gegenstände. Objektzahlen umfassen auch Varianten und Hilfsobjekte. Zeilenangaben beziehen sich auf `scripts/war3map.j` mit normalisierten Zeilenenden. Ein Apostrophwert wie `'d'` steht im Skript für 100, `$FA` für 250.

Die [Versionsseite des MT-Teams](https://www.hiveworkshop.com/threads/enfos-ts-mt-edition-1-93.81150/) dokumentiert für den 30. Oktober 2011 unter anderem Überarbeitungen bei Abklingzeiten, Zaubereffekten und Zufallsauswahl sowie den neuen Modus Perfection. Der [spätere MT-Guide](https://enfosmtguide.com/) und die bisher verwendete TSUV-Datei sind getrennte Referenzen. Die Zahlen in diesem Bericht stammen aus der lokalen 1.93-Datei und dem aktuellen Spielcode. Warcraft III wurde für diese Analyse nicht gestartet. Skriptzeiten sind Sollzeiten, keine gemessenen Echtzeitwerte. Aus dem Dateibefund folgt keine Rangfolge der beliebtesten oder am besten ausbalancierten Versionen.

## 1 · Spielfeld, Ziel und Druck

- Das Gelände hat 161 × 161 Eckpunkte für 160 × 160 Felder und eine 640 × 640 große Wegmaske. Die Eckpunkte enthalten sieben verschiedene Klippenstufen. West und Ost haben je fünf Spielerplätze. Pro Seite liegen zwei Startbereiche im Norden. Die Zielzentren liegen bei (−6.400, −3.072) und (+6.400, −3.072). Das Skript erteilt den neuen Gegnern einen Angriffsbefehl zum jeweiligen Ziel und erneuert Marschbefehle. Die Wege ergeben sich aus dem Gelände und den Einheiten. Siehe Z. 1.305–1.398, 2.488–2.566, 10.355–10.374.
- Im regulären Zweiteamspiel beginnt jede Seite mit 100 Leben. Ein normaler Durchbruch kostet ein Leben. Der Sonderfall mit einem Leben und die Logik für eine leere Gegenseite werden getrennt behandelt. Wellen 20 und 36 sind Erholungschancen. Jeder getötete Bonusvogel gibt ein Leben, entkommene Bonusvögel kosten keines. Zeilen 2.836–2.844, 9.716–9.722, 9.825–9.851 und Kartentext 1937.
- Ab einem bereinigten Rückstau von 170 Einheiten warnt das System. Bei der anschließenden Prüfung ab 200 werden zufällig Einheiten in Höhe des Überhangs über 190 zum Ziel versetzt. Der Warnzähler schließt Bonusvögel aus, der zweite Test prüft den Rohzähler. Zeilen 2.478–2.485 und 2.569–2.721. Für Castle Carnage wäre eine sichtbare Vorwarnung mit anschließendem Beschleunigungseffekt fairer als ein unerwarteter Sprung zum Tor.
- Die heutige Hochburg beruht auf TSUV. Sie nutzt einen anderen Ausschnitt und eine eigene Wegführung. Castle Carnage kennt Belagerung mit Angriffen am Tor sowie Durchbruch mit 120/240/600 LP für normale Gegner, Elite und Bosse. Bei 3.000 LP entsprechen 25 normale Durchbrüche dem Verlust der Burg. Eine Übernahme von 100 Leben bei unverändertem Gegneraufkommen würde die Fehlertoleranz vervierfachen.

## 2 · Wellen und Takt

Die beiden Tabellen in Z. 1.575–1.671 werden in Z. 2.372–2.525 ausgewertet. Das Skript begrenzt den Rundenzähler auf 42. Die Einträge 43 bis 48 wiederholen den letzten Typ und dienen unter anderem dem Vorgriff durch Beschwörungen. Die letzte Welle wiederholt sich, bis die Partie entschieden ist. Die Auswahl des Helden kann bis zum Beginn von Welle 4 korrigiert werden, bestimmte Fähigkeiten sperren die Neuwahl früher. Der letzte Countdown vor der ersten Welle dauert 20 Sekunden.

Pro Schub erscheinen **auf jeder Spur** zunächst zwei Einheiten des Haupttyps im Abstand von einer Sekunde. Eine weitere Sekunde später kommt die dritte Einheit. In acht Wellen unterscheidet sie sich vom Haupttyp. Deshalb haben diese Wellen ein reproduzierbares Verhältnis von 2 zu 1. Alle anderen Wellen sind in der regulären Aussendung sortenrein. Beschwörungen im Kampf kommen gesondert hinzu. Der Rundentakt wartet nicht auf den Tod der letzten Einheit.

Die Schleifenlänge wird beim Start aus der Teilnehmerzahl bestimmt. Mit zwei besetzten Seiten gilt `6 + ganzzahliger Anteil der Gesamtspielerzahl / 2` (Division vor Addition), mit nur einer besetzten Seite `6 + Spielerzahl`. Pro Durchlauf folgen sechs Gegner je Seite und fünf Sekunden Sollzeit. Danach folgen drei Warteabschnitte mit insgesamt zehn Sekunden, vor den beiden Bonuswellen je zehn weitere Sekunden. Siehe Z. 1.244–1.251, 1.439–1.444, 2.232–2.239, 2.415–2.486 und 2.897–2.906.

| Besetzung | Schübe | Gegner pro Seite | Normaler Zyklus | Beginn der 42. Welle ab Welle 1 |
|---|---:|---:|---:|---:|
| 1 gegen 1 oder ein Spieler allein | 7 | 42 | 45 s | 31 min 05 s |
| 3 gegen 3 | 9 | 54 | 55 s | 37 min 55 s |
| 5 gegen 5 | 11 | 66 | 65 s | 44 min 45 s |

Diese Zeiten ergeben sich aus 41 Zyklen plus zwei Bonusvorläufen. Sie enthalten keine Auswahlphase, Rundungsverzögerungen oder Sondermodi. Bei ungleichen Teams ist die Zahl der ausgesandten Gegner auf beiden Seiten gleich. Für ein faires Duell sollten freie Plätze möglichst mit gleich starken Bots gefüllt werden.

### Vollständige reguläre Aussendung

Die Tabelle zeigt Basis-LP und Bewegungstempo aus den Objektänderungen. In der Spalte „Dritter“ bedeutet „gleich“ ein drittes Exemplar des Haupttyps. Das Tempo bezieht sich auf den Haupttyp vor Laufzeitmodifikatoren. Der LP-Vergleich umfasst keinerlei Rüstung, Schaden, Schilde, Wiederbelebungen oder zusätzliche Einheiten.

| Welle | Haupttyp × 2 je Spur | LP je Einheit | Dritter | LP dritter Typ | Tempo |
|---:|---|---:|---|---:|---:|
| 1 | Giant Salt Crab | 50 | gleich | – | 100 |
| 2 | Gnoll | 85 | gleich | – | 105 |
| 3 | Crazed Madman | 150 | Crazed Spearman | 100 | 110 |
| 4 | Wild Boar | 180 | gleich | – | 115 |
| 5 | Wood Troll | 230 | Wood Troll Rock Tosser | 160 | 120 |
| 6 | Faenrae Reaver | 270 | gleich | – | 125 |
| 7 | Blood Wolf | 455 | gleich | – | 130 |
| 8 | Giant Black Spider | 450 | Giant Poison Spider | 630 | 135 |
| 9 | Rock Troll | 900 | gleich | – | 145 |
| 10 | Brown Bear | 1.100 | gleich | – | 150 |
| 11 | Dark Fiend | 1.500 | gleich | – | 155 |
| 12 | Snowbeast | 1.950 | gleich | – | 160 |
| 13 | Lesser Sluagh | 2.200 | gleich | – | 165 |
| 14 | Arbelog | 2.750 | gleich | – | 170 |
| 15 | Moss Mey | 3.300 | gleich | – | 175 |
| 16 | Swamp Troll | 3.750 | gleich | – | 180 |
| 17 | Ogre Warrior | 4.100 | Ogre Shaman | 3100 | 185 |
| 18 | Stone Gargoyle | 4.500 | Opal Gargoyle | 4500 | 190 |
| 19 | Small Peccary | 5.000 | gleich | – | 195 |
| 20 | Spirit Hawk | 20.000 | gleich | – | 280 |
| 21 | Giant Thicket Viper | 5.800 | gleich | – | 200 |
| 22 | Yvhh la'tami | 6.700 | gleich | – | 205 |
| 23 | Giant Black Leucro | 7.700 | gleich | – | 210 |
| 24 | Fendryad | 7.500 | Fendryad Golden Priest | 6000 | 215 |
| 25 | Death Spirit | 10.000 | Shadow Drake | 6500 | 220 |
| 26 | Rock Guardian | 11.200 | gleich | – | 225 |
| 27 | Pirate | 13.000 | gleich | – | 230 |
| 28 | Skeletal Sailor | 15.000 | gleich | – | 235 |
| 29 | Giant Sea Turtle | 18.000 | Giant Red Sea Turtle | 18000 | 240 |
| 30 | Adan'f Blood Warrior | 21.500 | gleich | – | 245 |
| 31 | Zombie Nomad | 45.500 | gleich | – | 250 |
| 32 | Adan'f Shadow Mage | 29.000 | gleich | – | 255 |
| 33 | Lun'Shele Hunter | 34.000 | gleich | – | 260 |
| 34 | Kra'hei | 39.000 | gleich | – | 265 |
| 35 | Poloh'izh | 45.000 | gleich | – | – |
| 36 | Spirit Owl | 125.000 | gleich | – | 300 |
| 37 | Misshapen Germish'din | 55.000 | gleich | – | 275 |
| 38 | Armored Warklin | 62.500 | gleich | – | 280 |
| 39 | Warklin Mauler | 75.000 | gleich | – | 285 |
| 40 | S'sugi Malchata | 90.000 | gleich | – | 290 |
| 41 | Snaer Hafwa | 110.000 | gleich | – | 295 |
| 42 | S'lai Screamer | 135.000 | gleich | – | 325 |

### Was die Zahlen im Kampf bedeuten

- **Welle 8** · Das Grundmonster hat sogar fünf LP weniger als in Welle 7. Durch die dritte Spinne steigt die Summe pro Spur dennoch von 1.365 auf 1.530 LP. Netz und Gift verändern die Gefahr für den Helden. Der Spieler muss sich anders positionieren.
- **Welle 17** · Zwei gepanzerte Nahkämpfer mit je 4.100 LP schützen den Schamanen mit 3.100 LP und Blutrausch. Ein Sprung zum Verstärker oder eine Unterbrechung kann mehr wert sein als der nächste Schadensrang.
- **Wellen 20 und 36** · Die hohen LP sind eine Chance, sich Leben zurückzuverdienen. Wer sie verpasst, behält die bisherige Reserve. Das belohnt Angriffskraft, ohne schwächere Teams unmittelbar auszuschließen. Bei 5 gegen 5 sind rechnerisch bis zu 66 zusätzliche Leben pro regulärer Bonuswelle möglich. Für Castle Carnage sollte die Heilung gedeckelt sein.
- **Wellen 24, 25 und 29** · Flüche und Mehrfachangriffe wechseln zu Geistern und Drachen. Die Schildkröten kombinieren Schadensschutz, Zauberschutz und Stacheln. Bei 29 ist die LP-Zahl des dritten Gegners identisch mit der des Haupttyps, die Reichweite unterscheidet sich.
- **Wellen 30–32** · Die Summe pro Schub und Spur springt von 64.500 auf 136.500 und fällt wieder auf 87.000. Die Belastung folgt einer bewusst wechselnden Kurve. Überlebende aus Welle 31 können sich mit der folgenden Welle mischen.
- **Wellen 39–42** · Wiederbelebung, Ausweichen und Magieschutz erhöhen den Wert von Kontrolle. Die letzte Einheit hat 135.000 Basis-LP, 150 Rüstung und Tempo 325. Die Tabellen enthalten keine feste Regel „jede fünfte Welle ein Boss“. Ein solcher Rhythmus bleibt eine Besonderheit von Castle Carnage.

## 3 · Helden als Kern des Spiels

32 Auswahlplätze sind im Skript verknüpft (Z. 1.717–1.780, 10.514–10.582, 10.756). Die 35 Objekte mit Heldenfähigkeiten enthalten auch Varianten. Jeder der 32 aufgestellten Helden hat vier Klassenfähigkeiten mit je zehn Rängen und das gemeinsame Attributtraining mit 100 Rängen. Für die Klassenfähigkeiten stehen bei allen 32 Helden Rangabstände von 2, 2, 3 und 5 Heldenstufen in den Daten. Die letzte startet explizit auf Stufe 10, bei 30 von 32 ist für die dritte Stufe 6 ausdrücklich hinterlegt. Fehlende Grundwerte werden vom Basisspiel geerbt. Die Obergrenze des Helden ist 150. Die 140 möglichen investierten Ränge sind kein Beleg dafür, wann ein realer Spieler diese Stufe erreicht.

**Beispiel Beschwörer** · Der Summoner beginnt mit Stärke 6, Beweglichkeit 3 und Intelligenz 9. Je Stufe sind +2, +1 und +3 hinterlegt. Seine beiden Beschwörungen für den frühen Kampf haben je 80 Sekunden Grundabklingzeit auf Rang 1. Darkrift beginnt auf Stufe 6, die Flagge auf 10. Eine alternative Klasse, der Revenant, bindet Leichen über Wiederbelebung und Explosionen in seine Aktionen ein. Das sind zwei verschiedene Spielweisen. Für den Hexenmeister würde ich zunächst einen Spezialisierungszweig für ein größeres Heer und einen zweiten für Leichenmagie anbieten. Der visuelle Zerfall muss dabei von der spielmechanischen Verfügbarkeit einer Leiche getrennt bleiben.

**Wachstum** · In den Spielkonstanten stehen je Stärke 40 LP und 0,03 Regeneration, je Intelligenz 16 Mana und 0,05 Regeneration. Beweglichkeit beeinflusst Angriffstempo, Rüstung und Bewegung. Die Erfahrungsreichweite beträgt 50.000 und ist damit größer als die Kartendiagonale. Der XP-Faktor für beschworene Gegner ist null. Die Datenfelder von Train Stats weisen für Beweglichkeit auf Rang 1, 10, 50 und 100 die Boni 2, 21, 305 und 1.110 aus. Es sind Werte des jeweiligen Rangs, keine pro Klick zu addierenden Beträge. Für Castle Carnage muss die Kurve zur kürzeren Spielzeit passen.

**Tod** · Das Skript berechnet die Zeit aus Heldenstufe plus 30, geteilt durch den eingestellten Faktor (standardmäßig 1). Ein Cleric oder ein verbündeter Cleric im Radius 750 halbiert die Zeit. Bei Stufe 10 bedeutet das 40 oder 20 Sekunden. Nach der Wiederbelebung setzt das Skript Mana auf 15 % und gewährt drei Sekunden Schutz (Z. 9.578–9.639). Castle Carnage hat einen einstellbaren festen Wert, standardmäßig 60 Sekunden, alternativ einen zehnsekündigen Wiederbelebungsvorgang mit Kristall. Eine starre Minute kostet in unserem Spiel bereits anderthalb Wellen.

### Auswahl und Lernfolge

Nach den hinterlegten Rangabständen geordnet. Die ersten beiden Spalten sind gleichwertige frühe Möglichkeiten. Die Namen dienen dem Abgleich mit den Objektdaten, sie sind keine Vorgabe für die Gestaltung von Castle Carnage.

| Klasse | Früh A | Früh B | Abstand 3 | Abstand 5 |
|---|---|---|---|---|
| Ahlen | Apocalyptic Strike | Combat Mastery | Cataclysmic Strike | Dragon Dance III |
| Arcane Mistress | Frost Scythe | Ethereal Shield | Frostbite | Hailstorm |
| Barbarian | Trothfang's Butchery | Combat Mastery | Berserk | Everild's Rage |
| Bard | Faenella's Grace V | Meraud's Blessing | Unnerving Symphony | Call of the Siren II |
| Battle Chanter | Combat Mastery | Abandoned Heart | Failure of the Forge | Muse's Inspiration III |
| Blood Dancer | Evasion Mastery | Magic Resistance | Earth-shaking Strike | Wolverine Dance |
| Cabalist | Ethereal Shield | Fireball | Mantle of Flame | Dragon's Breath |
| Cleric | Holy Binding | Murrula's Flames | Shield of Light | Aesrela Everild |
| Empath | Regenerate III | Transference II | Divine Protection | Alchemy |
| Entropist | Ethereal Shield | Fist of Stone | Tremor | Ring of Spears |
| Evoker | Ethereal Shield | Gar Zeng | Chain Lightning | Ball Lightning |
| Faenrae Champion | Combat Mastery | Dark Hand Curse | Word of Chaos | Inner Chaos |
| Holy Warrior | Fallen One | Sentinel's Resolve | Tipping the Scales Fixed | Heroic Strength |
| Hypnotist | Hallucination | Prediction III | Mind Shout | Telekinetic Storm II |
| Magic Infuser | Combat Mastery | Empower Hammer | Empower Axe | Empower Bracers II |
| Mentalist | Dazzle II | Seal of Deflection | Moonblade | Aura Sight |
| Moon Mage | Dinazen Olkar | Starlight Sphere | Moongate | Burn II |
| Paladin | Courage | Combat Mastery | Chadatru's Blessing | Righteous Wrath II |
| Ranger | Nature Lore | Harawep's Bonds | See the Wind II | Meraud's Companion |
| Revenant | Deathwave | Animate Dead | Corpse Explosion II | Spiritual Swarm |
| Shadow Priest | Enfeeble III | Shadow Art Mastery | Greater Hallucination | Armageddon II |
| Sniper | Fire Ammo | Lucky Shot | Burning Grenade | Rapid Reload |
| Spiked Tree | Poison Gas | Hardened Skin | Backfire Aura | Rootage Trap |
| Summoner | Summon Arbelog Warriors | Summon Satyr Rangers | Summon Darkrift | Flag of Summoning |
| Tempest | Ethereal Shield | Paeldryth's Wrath | Burst III | Vertigo |
| Thief | Khri Strike | Evasion Mastery | Khri Silence | Venom |
| Time Mage | Slow | Haste | Slow Aura | Time Lapse |
| Trader | Collect Assets | Guild Shop | Glittering Prizes | Caravan Bomb |
| Troll Cannibal | Scalping Cry | Behead II | Bloodboil III | Soul Feast III |
| Warlock | Energy Drain | Disrupt | Spellcurse | Energy Flare |
| Warrior Mage | Ethereal Shield | Aether Lance | Fortress of Ice | Fire Rain |
| Weaponsmith | Thunder Maul | Combat Mastery | Concentrate | Forge |

## 4 · Wirtschaft, Gegenstände und gegnerische Magie

**Einkommen** · Zu Beginn schreibt das Skript 250 Gold gut. Ab Runde 2 werden pro aktivem Teilnehmer 250 × Rundennummer gutgeschrieben, zusätzlich können auswahlabhängige Boni greifen. Die Abschussbeute ergibt sich im Standardzweig aus dem Punktwert des Gegners und drei Würfen von 1 bis 6. Die erste Krabbe hat den Wert 1, im Mittel also 11,5 Gold bei einfachem Faktor. Shared Bounty teilt die Beute auf, Extra Bounty verändert den Multiplikator. Zeilen 1.343, 1.398, 2.438–2.466, 8.703–8.724 und 9.731–9.751. Ein planbarer Sockel erlaubt Unterstützungsspielern, gezielt auf einen Kauf hinzuarbeiten.

**Ausrüstung** · Neun Objekte führen Verkaufslisten, darunter Rüstkammer, Waffen, Heilmittel, Akademie, Edelsteine, Bank, Basar, Arkanaltar und Händlergilde. Eine Steinaxt kostet 400, ein früher Heilgegenstand 200. Der Arkanaltar kombiniert gezielt Käufe. Die Elite-Stiefel verlangen laut Objektbeschreibung drei Stiefelvarianten, zusammen 12.000 Gold, und haben einen eigenen Preis von 15.000. Beim Ring des Sieges werden vier Ringe verlangt. Wer Bestandteile kauft, legt sich auf einen späteren Ausbau fest. Ein sinnvoller erster Schritt wären drei Rezepte für die vorhandenen Slots Waffe, Rüstung und Artefakt.

**Spellbringer** · Zehn separate, ortsfeste Zauberquellen liegen jeweils zwischen den gegnerischen Spuren. Das Objekt h000 hat 50 Startmana, 2.000 Maximum und 1 Mana Regeneration pro Sekunde. Die Fähigkeiten verwenden dieselbe knappe Reserve. Die folgenden Einzelwerte sind Grunddaten, weitere Skripte und Modi können eingreifen (Z. 745–774, 1.672–1.681, 7.330–7.338 und 10.434–10.506).

| Aktion | Mana | Abklingzeit | Nutzen |
|---|---:|---:|---|
| Greater Darkrift | 475 | 90 s | Sechs Einheiten aus gewöhnlich drei Wellen später für 60 s. Die Bonuswellen werden als Quelle übersprungen. |
| Shear | 10 | 0,5 s | Einzelziel vor Magie schützen. |
| Purification | geerbt | 8 s | Effekte im Zielgebiet entfernen und Beschwörungen schädigen. Laut Beschreibung zwei Sekunden Vorlauf. |
| Mana Disruption | 85 | 60 s | Die gegnerische Manaökonomie stören. |
| Spell Disruption | 390 | 10 s | Kostspielige Intervention gegen Magie. |

Der **Summoner** nutzt bei seiner eigenen Variante drei Einheiten aus üblicherweise vier Wellen später. Auf dem Spellbringer werden vier Hauptgegner und zwei dritte Einheiten ausgewählt. Dadurch ist das Wissen über spätere Wellen auch für die Offensive relevant. Ein eigener Energievorrat würde in Castle Carnage den direkten Wettbewerb zwischen Flüchen und den neuen Goldkosten des Schlosses entschärfen.

**Schwierigkeit** · Der Kartenhinweis in Z. 10.144 nennt Normal als Balancebasis. Abgestimmt wird über 75, 100, 125, 150 oder 200 Prozent. Neben dem Handicap werden auf den vier abweichenden Stufen globale Modifikatoren von −25, +25, +50 und +100 Prozent eingerichtet (A041, A05D, A05E, A05F und Z. 2.108–2.200). Das bedeutet keinen pauschalen Multiplikator für jede einzelne Schadensquelle. Heldenwahl, Teamgröße und Sondermodi sind weitere unabhängige Hebel.

## 5 · Messung in Castle Carnage

Vergleichsstand mit Goldkosten für das Schloss. Regeln aus `app/public/castle/rules.js`, `enfos.js` und `app/games/castle/battle.mjs`. Die aktuelle Standardeinstellung bleibt „Jeder für sich“. Für die Messung wurde absichtlich „Gemeinsame Burg“ gewählt, um dieselbe Karte und dieselbe Burggröße mit verschiedenen Besetzungen zu prüfen.

- Neun Klassen. Die Freischaltung verläuft mit Stufe 2, 3, 4, 5 und 6 über Q, Passiv, W, Passiv und R. Bei jedem Aufstieg gibt es drei Attributpunkte und eine Wahl aus drei Talenten. Auf Stufe 3 folgt die Spezialisierung.
- Auf Normal startet die erste Welle mit 22 regulären Gegnern und 1 bis 4 Zusätzlichen. In Welle 10 sind es 31 plus 1 bis 6. Eine Welle dauert 40 Sekunden. Alte Gegner marschieren weiter. Die zehn Profile wiederholen sich. Bei jedem fünften Durchlauf hat die erste Einheit als Boss den siebenfachen LP-Faktor und 2,75-fachen Angriff.
- Auf Hochburg multipliziert die Teamgröße die Lebenspunkte mit 0,81 + 0,58 × Anzahl weiterer Helden, also 0,81 / 1,97 / 3,13 für 1 / 3 / 5 Spieler. Jeder lebende Held erhält bei einem regulären Abschuss standardmäßig 8 Gold und 11 EP, Elite doppelt, Boss sechsfach. Jeder weitere Spieler bringt einen zusätzlichen Goldbeutel, Bauzeit und einen Helden. Der LP-Faktor allein gleicht das nur teilweise aus.
- Startgold 460. Die Schlossstufen 2, 3 und 4 kosten zusammen 620 Gold und dauern ohne Pausen zusammen 270 Sekunden. Bei zehn Wellen sind das 67,5 % der gesamten Aussendezeit. Nur ein lebender Held im Radius ist nötig. Ein Solospieler trägt deshalb ganz andere Wege- und Zeitkosten als ein Fünferteam. Schon der erste Ausbau ab Ende Welle 1 bindet ihn bis zur Mitte von Welle 3.

### 18 reproduzierbare Testpartien

Direkt in der Serversimulation, ohne Benutzeroberfläche, zehn Wellen, Schwierigkeitsstufe Normal, keine Sichtbeschränkung, Karte 7, Grünwald, 3.000 LP, KI Mittel. Aufstellung in dieser Reihenfolge jeweils bis zur gewünschten Größe gefüllt mit Hexenmeister, Krieger, Magier, Druide und Pionier. Je Kombination drei Durchläufe, Startwerte 1, 2 und 3. Der Zufallswert wird pro Partie mit `s = s × 16807 mod 2147483647` erzeugt und durch 2147483647 geteilt. Abbruchgrenze 6.500 Server-Ticks. Alle 18 Partien endeten vorher. Die Startwerte gelten jeweils für den gesamten Lauf, einschließlich Talentwahlen. Andere Klassen, einzelne Spielerentscheidungen und andere Karten sind nicht abgedeckt.

| Helden | Tor | Burg gehalten | Rest-LP je Lauf | Abschüsse je Lauf | Letzte Welle je Lauf |
|---:|---|---:|---|---|---|
| 1 | Belagerung | 0/3 | 0 / 0 / 0 | 269 / 254 / 271 | 10 / 10 / 10 |
| 1 | Durchbruch | 0/3 | 0 / 0 / 0 | 38 / 245 / 250 | 5 / 10 / 10 |
| 3 | Belagerung | 1/3 | 0 / 0 / 285 | 334 / 291 / 341 | 10 / 10 / 10 |
| 3 | Durchbruch | 1/3 | 0 / 0 / 720 | 263 / 253 / 322 | 10 / 10 / 10 |
| 5 | Belagerung | 2/3 | 3.000 / 0 / 3.000 | 342 / 285 / 343 | 10 / 10 / 10 |
| 5 | Durchbruch | 2/3 | 3.000 / 0 / 3.000 | 342 / 261 / 343 | 10 / 10 / 10 |

**Einordnung** · 17 von 18 Partien erreichen Welle 10. In 11 von 12 Niederlagen fällt die Burg in dieser Welle. Die letzte Welle setzt einen stark gepanzerten Gegnertyp zusammen mit einem Boss ein. Das ist ein plausibler Prüfpunkt. Die Messung belegt weder, dass der Boss allein verantwortlich ist, noch die Siegquote von Menschen. Bei fünf Helden enden alle sechs Partien entweder mit voller oder leerer Burg. Ein fairer Vergleich muss Besetzung, KI-Verhalten und Spielerzahl getrennt variieren.

## 6 · Konkreter Vorschlag und Prüfplan

1. **Überlastung in Welle 10 isolieren.** Zuerst dieselben zehn Wellen mit identischen Spawnplänen und Talentfolgen wiederholen. Dann jeweils nur eine Größe ändern. Versuch A verringert den Boss-LP-Faktor von 7 auf 5,5. Versuch B verringert die Zahl regulärer Gegner in dieser Welle um 15 %. Versuch C kündigt Panzerung mit einer für die Spieler bezahlbaren Gegenmaßnahme bereits in Welle 8 an. In C muss zusätzlich geprüft werden, ob die KI auf die Ankündigung reagiert.
2. **20 Wellen mit unterschiedlichen Aufgaben entwerfen.** 1–3 Bewegung, erste Käufe und Zielwahl. 4–6 Flugabwehr und Unterbrechung. 7–9 Fernkämpfer und erste Verstärker. 10 Bonusjagd als Zwischenziel. 11–14 Konter gegen Schutz, Gift und Beschwörungen. 15 ein Boss mit erkennbarer Schwäche. 16–18 eine schwere Welle, eine kurze Entlastung und eine zweite Bonusjagd. 19 Vorbereitung mit verbleibenden Gegnern. 20 Finale. Den bisherigen kontinuierlichen Strom beibehalten, indem Schübe im Mittel alle fünf Sekunden laufen und die Randzeiten gefüllt bleiben. Die Budgetierung erfolgt pro Welle und Spur. Ein Unterstützer ersetzt einen Teil des Haupttyps.
3. **Vorlauf und Gegenmaßnahmen sichtbar machen.** Zwei kommende Wellen, Spezialfähigkeit, betroffene Spur und ein erreichbarer Konter im HUD. Welle 4 verlangt bereits Flugabwehr. Die Flugabwehr aus Schlossstufe 3 ist nach Welle 2 selbst bei sofortigem Start und 90 Sekunden Bauzeit noch nicht zu Wellenbeginn fertig. Ohne Fernkämpfer muss vorher ein anderer bezahlbarer Konter verfügbar sein.
4. **Heldenzeit messen.** Je Partie Sekunden in Bewegung, beim Bau und im Schlossradius erfassen. Bei Solo-Ausbau als separaten Versuch die Fortschrittsdauer auf 75 % setzen. Die Anwesenheitsregel bleibt erhalten. Bei einem Team die tatsächliche Last pro Spieler protokollieren. Die Preise 120/200/300 Gold dienen als Startwerte.
5. **Rollen schützen.** Unterstützung über Heilung, Unterbrechungen, Schutz und verhinderte Durchbrüche bewerten. Persönlicher Schaden allein misst den Wert eines Heilers oder Tanks schlecht. Die Entscheidung über den Sieger einer wettbewerbsorientierten Variante sollte vor dem Match transparent sein. Die bestehende Siegerehrung kann weiterhin individuelle Leistungen auszeichnen.
6. **Erst messen, dann weitere Modi öffnen.** Je 30 identische Startwerte für Solo, 3er- und 5er-Team, zwei Torregeln und drei Klassenaufstellungen ergeben 540 Läufe pro Variante. Für den Wettbewerb Seiten tauschen, Skill-Stufen konstant halten und die Spawnfolge vom Zufall der KI trennen. Anschließend echte Partien mit Einsteigern und erfahrenen Gruppen vergleichen. Messen, wann der erste Durchbruch passiert, wann die Helden sterben, welche Wellen zu einem Rückstau führen, wie viel Schaden Türme beitragen und wofür Gold fehlt.

**Vorgeschlagene Zielwerte, noch nicht validiert** · Auf Normal sollen mindestens 85 % eingespielter Gruppen die erste Hälfte erreichen. Als erster Testbereich für den Koop-Abschluss dienen 45–65 % Siege, höchstens 10 Prozentpunkte Unterschied zwischen gleich erfahrenen Gruppengrößen und keine einzelne Welle mit mehr als einem Drittel aller Niederlagen. Im gespiegelten Teamkampf zählt stattdessen der Seitenvorteil. Bei identischer Besetzung sollten weder West noch Ost dauerhaft dominieren. Drei Durchläufe reichen für keine dieser Aussagen aus.
