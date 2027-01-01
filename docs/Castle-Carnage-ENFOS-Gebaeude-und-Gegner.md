# ENFOS MT 1.93 · Gebäude, Gegner und Beschwörungen

Die Angaben stammen aus der lokalen Karte `Privatarchiv\Quellen\WarCraft 2\Enfos_MT_V193.w3x`. Geprüft wurden das extrahierte Skript `mt.j` sowie die Einheiten-, Gegenstands- und Fähigkeitsdaten. Die Zeilenangaben verwenden normalisierte Zeilenenden. Es handelt sich um eine Analyse der Spieldaten ohne gestartete Warcraft-III-Partie. Die [vollständige Wellentabelle mit Basiswerten](Castle-Carnage-MT-193.md#vollständige-reguläre-aussendung) ergänzt die Übersicht. Der [Guide der späteren MT-Ausgaben](https://enfosmtguide.com/) zeigt [Gegenstände](https://enfosmtguide.com/items.html) und [Wellen](https://enfosmtguide.com/monsters.html) zur Orientierung.

## Gebäude und Wege

Zwei Teams mit bis zu fünf Helden verteidigen jeweils zwei Zugänge. Im regulären Duell startet jede Seite mit 100 Leben. Ein gewöhnlicher Durchbruch kostet ein Leben. Im Modus Perfection hat jede Seite nur ein Leben. Der Spielplan kennt feste Versorgungsorte, ein Teamziel und persönliche Spellbringer. Ein Turmbau mit fünf Ausbaustufen ist eine Besonderheit von Castle Carnage.

| Ort | Angebot und taktische Funktion |
|---|---|
| Tembeg’s Armory | Stiefel, Rüstungen, Schilde. Mobilität konkurriert mit Schutz. |
| Milgrym’s Weapons | Waffen und Stäbe, von der Steinaxt bis zu teuren Spezialwaffen. |
| Mauriga’s Botanicals | Heilmittel, Salben und Schriftrollen. Stärkere Heiltränke brauchen laut Kartentipp länger zum Abklingen. |
| Asemath Academy | Attributbücher und Kampfhandbuch. Gold kann direkt in Heldenwerte fließen. |
| Grisgonda’s Gems | Acht Ringvarianten. Mehrere dienen später als Zutaten. |
| Mongers’ Bazaar | Hochwertige Gegenstände wie Drachenschild und Spiegelklinge. |
| First Provincial Bank | Tauscht Gold gegen Holz und zurück. Eine Einheit Holz kostet 1.250 Gold und bringt 1.000 Gold zurück. Das bremst häufiges Umschichten. |
| Arcane Altar | Fünf Rezepte. Für die Elite-Stiefel werden drei Stiefelpaare benötigt, für den Siegesring vier Ringe. |
| Trader’s Guild Shop | Der Händler ruft den Laden an den Zielort. Sein Fähigkeitsrang erweitert den Bestand unter anderem um Teleportationsrollen, Absorptionskugel und hochwertige Rüstung. |
| Spellbringer | Pro Spieler ein ortsfester Zauberträger zwischen den gegnerischen Spuren. Ermöglicht gezielte Eingriffe auf beiden Seiten. |
| Teleporter | Laut Kartentipp auf erhöhten Flächen. Sie verkürzen Wege zum Spurwechsel und zur Versorgung. |

Die ersten fünf Geschäfte liegen direkt beim Ziel. Die nächsten drei stehen weiter vorne auf der Karte. Der Gildenladen wird beim Erstellen des Traders vorbereitet und erst beim Zaubern an die gewünschte Stelle versetzt. Belege in `mt.j` Z. 2329–2359, 4319–4320, 5856–5907, 10123–10133 und 10434 ff. Die Bankwerte stammen aus I015 und I016. MT verwendet Holz für hochwertige Käufe. Der gemeinsame Stein in Castle Carnage hat eine eigene Funktion.

## Dynamiken

- **Geld bündeln.** Teammitglieder können einen Mitspieler für einen früheren großen Kauf finanzieren. Neben Beute gibt es planbares Einkommen anhand der Runde. Die Heldenwahl lässt sich im regulären Spiel bis zum Start der vierten Welle korrigieren.
- **Planbare Gruppen.** Pro Schub kommen je Spur drei Gegner. Im 5 gegen 5 gibt es elf Schübe, also 66 Gegner pro Seite. Die neue Welle wartet nicht auf die vollständige Beseitigung der alten.
- **Rückstau.** Ab 170 aufgestauten Gegnern warnt das Skript mit einer bereinigten Zählung. Bei einem Rohwert ab 200 werden zufällige Einheiten in Höhe des Überhangs über 190 zum Ziel versetzt. Reines Dauerverlangsamen ist riskant.
- **Aufholchance.** In Welle 20 und 36 bringen besiegte Bonusvögel jeweils ein Leben. Entkommene Vögel kosten keines.
- **Konter.** Greater Darkrift ruft sechs Gegner aus späteren Wellen. Shear schützt eine Einheit vor Magie. Purification räumt Effekte ab und schadet beschworenen Einheiten. Whole Displacement versetzt Einheiten zum Start zurück. Mana Disruption entzieht Mana. Die Spieltipps warnen vor Helden mit mehr Mana als Leben.
- **Späte Geldverwendung.** Der Spellbringer beginnt mit 50 von maximal 2.000 Mana, regeneriert einen Punkt pro Sekunde und kann für 100.000 Gold 30 Mana kaufen. Chain Heal erreicht bis zu sieben Ziele.

Belege in `mt.j` Z. 2415–2486, 2569–2721, 2897–2906, 7423–7431, 9716–9722, 9825–9851, 10104–10143. Für die Kettenheilung unterscheiden sich Beschreibung und Fähigkeitsdaten bei Heilmenge und Abklingzeit. Die Zielzahl sieben stimmt überein.

## Acht gemischte Wellen

In jedem Schub kommen je Spur zwei Einheiten links aus der Tabelle und eine rechts. Der Rest des regulären Plans ist sortenrein.

| Welle | Zweimal | Einmal | Herausforderung |
|---:|---|---|---|
| 3 | Crazed Madman | Crazed Spearman | Nah- und Fernkampf |
| 5 | Wood Troll | Wood Troll Rock Tosser | Geschosse hinter der Front |
| 8 | Giant Black Spider | Giant Poison Spider | Festsetzen und verlangsamen |
| 17 | Ogre Warrior | Ogre Shaman | Harte Haut und Blutrausch. Den Verstärker früh anvisieren. |
| 18 | Stone Gargoyle | Opal Gargoyle | Steinform und verlangsamendes Gift |
| 24 | Fendryad | Fendryad Golden Priest | Flüche und Angriffe gegen mehrere Ziele |
| 25 | Death Spirit | Shadow Drake | Geister und magischer Zusatzschaden |
| 29 | Giant Sea Turtle | Giant Red Sea Turtle | Unterschiedliche Reichweiten, Stacheln und Zauberschutz |

Welle 17 in Castle Carnage hat schnelle Axtwerfer. In MT 1.93 entsteht die Bedrohung durch den Ogerschamanen. Die ursprüngliche MT-Welle ist kein festes 150-Prozent-Tempoereignis.

## Was die Bossrolle übernimmt

Die Karte enthält keinen regelmäßigen Einzelboss alle fünf Wellen. Die Wellentabellen O und O01I und die Rücksetzung des Zählers in `mt.j` Z. 1575–1671, 2372–2374 und 2415–2418 legen den Ablauf fest. Der Kartentipp in Z. 10133 bestätigt das endlose Finale.

| Welle | Gegner | Basis-LP | Besonderheit |
|---:|---|---:|---|
| 31 | Zombie Nomad | 45.500 | Starker LP-Sprung und Magieschutz. Die Folgewelle hat nur 29.000 LP pro Gegner. |
| 33 | Lun’Shele Hunter | 34.000 | Starkes verlangsamendes Gift und Magieschutz |
| 34 | Kra’hei | 39.000 | Ausweichen und Zauberschild |
| 35 | Poloh’izh | 45.000 | Unsichtbarkeit und Magieimmunität |
| 37 | Misshapen Germish’din | 55.000 | Lebensraub und Zauberschild |
| 38 | Armored Warklin | 62.500 | Reflektiert Nahkampfschaden und schwächt Rüstung. |
| 39 | Warklin Mauler | 75.000 | Absorption und Wiederbelebung von Toten |
| 40 | S’sugi Malchata | 90.000 | Ausweichen und stark verlangsamendes Gift |
| 41 | Snaer Hafwa | 110.000 | Absorption, Ausweichen und starker Zauberschild |
| 42 und danach | S’lai Screamer | 135.000 | Rüstung 150, Tempo 325, Zauberschild, Ausweichen und Immunität gegen Dornen. Die ganze Gruppe kehrt bis zur Entscheidung wieder. |

### Vier benannte Spellbringer-Beschwörungen

Jeder Spellbringer erhält diese vier Gegenstände. Die Einheiten unterstützen eine Horde, erscheinen durch einen Spielereingriff und gehören keiner festen Welle an. Die Grundwerte stammen aus den Fähigkeitsobjekten. Siehe `mt.j` Z. 10434–10506 und `war3map.w3a`.

| Beschwörung | Mana | Dauer | Wirkung |
|---|---:|---:|---|
| Uthmor | 160 | 45 s | Beschleunigt Verbündete und verlangsamt Feinde in seiner Nähe. |
| Arhat | 270 | 40 s | Verdoppelt das Angriffstempo verbündeter Einheiten im Einflussbereich. |
| Sidhlot | 250 | 45 s | Belebt gefallene verbündete Monster. Der Beschreibungstext nennt 40 s, das Beschwörungsfeld S002 gibt 45 s an. |
| Hav’roth | 360 | 35 s | Verleiht nahen Verbündeten eine Aura, die Schaden zurückwirft. |

## Für Castle Carnage

1. **Arkanaltar als erstes neues Gebäude.** Drei Rezepte aus bereits vorhandener Ausrüstung würden im Endspiel Platz im Inventar freimachen. Den Effekt vor dem Kombinieren anzeigen.
2. **Mobile Versorgung.** Ein vorübergehender Händler als Fähigkeit des bestehenden Händlers spart Laufzeit, ohne einen weiteren Bauplatz zu belegen.
3. **Unterstützer als Elitegegner.** Ein einzelner Schamane kann aus einer normalen Welle eine kurze Prioritätsentscheidung machen. Das wäre eine bewusste Ausnahme vom bisherigen Prinzip eines Gegnertyps je Welle und ist hier nur ein Vorschlag.
4. **Gegenspiel zu den Großzaubern.** Für besonders mächtige Wellenverstärker eine sichtbare Vorwarnung und ein kurzes Fenster für Läuterung anbieten. Die sechs neuen Großzauber in Castle Carnage bleiben davon unabhängig.
