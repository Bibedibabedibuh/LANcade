# Super Kart ’95

**LANcade · Modul `kart95` · Stand 21.12.2026**

## Spielbarer Stand

Der [eigenständige Classic-Core](Super-Kart-95-Core.md) lässt sich ohne Server im Browser spielen. Die Anleitung beschreibt den Aufbau, die Steuerung und die Vergleichstests für die gemeinsame Simulation.

Alle Räume verwenden ein gemeinsames SNES-Fahrmodell. Verbindlich ist der [ASM-Quellcode aus dem GigaLeak](Super-Kart-95-ASM.md). Der Host kann den dreistufigen Drift-Turbo separat ausschalten. Der ursprüngliche Mini-Turbo bleibt dabei verfügbar. Das Zeitfahren speichert die beiden Einstellungen getrennt. Bestehende SNES-Zeiten gehören zur Variante mit aktiviertem Zusatz-Turbo.

Super Kart ’95 bietet Classic und Horizons als eigenständige Pakete mit jeweils vier Cups zu fünf Rennen und vier Arenen. Pro Paket gibt es acht Stammfahrer. Mit beiden lokalen Fahrerblättern sind 41 Fahrerplätze und 53 Darstellungen verfügbar. Bis zu zwölf Karts fahren bei 50 bis 200 cc auf normalen oder gespiegelten Kursen. Die neun SNES-Items sind voreingestellt. 13 weitere Items können einzeln aktiviert werden. Die [Bedienung steht in der Anleitung](../README.md).

Die Auswahl zeigt ausschließlich die installierten Pakete. Die bisherigen LANcade-Kurse und die Ersatzgrafiken für Fahrer entfallen. Für die Spielkarte rendert `build/kart95-poster.cjs` die Startgerade von Mario Circuit 1 mit dem Panorama, den Fahrern und Items aus Classic.

## Lokale Fahrer und Itemgrafiken

Der Host stellt drei optionale PNG-Dateien aus `kart95-packs` bereit. Alle lassen sich unabhängig von Classic und Horizons nutzen. Ohne die Dateien bleiben die Grundauswahl und die bisherigen Itemgrafiken verfügbar.

- `guest-drivers.png` enthält Bomberman (CC-F8, Allround), Kirby (MR-F8, leicht), M. Bison und Blanka (HS-F2 und HS-F3, schwer), Chun-Li (HS-F4, wendig), Ryu und Ken (HS-F5 und HS-F8, Allround). Je Figur gibt es 20 Blickrichtungen aus elf gespeicherten Ansichten. Die schwarze Kontur um Kirby entsteht beim Zeichnen. Ken ist eine Variante von Ryu und teilt sein Fahrprofil. Mit `node build/kart95-guests.mjs "<ROM-Ordner>"` lässt sich das Blatt aus den drei lokalen Dateien neu erzeugen.
- `catalog-drivers.png` enthält die 34 gemerkten Fahrserien, Baby Mario aus dem Einzelblatt von Baby Luigi und den Original-Yoshi in vier Farben. Jeder der 39 Streifen enthält 20 Richtungen zu je 40 × 40 Pixeln. Die zusätzliche Höhe bietet Platz für Frisuren und Kopfbedeckungen. Die Radunterkante und der Maßstab bleiben mit den 32-Pixel-Karts kompatibel.
- `items-smw.png` ist das bereitgestellte Spritesheet von Striker212 (663 × 267 Pixel). Die vier Dreier-Items, Blooper, Goldpilz, Stachi-Panzer, Kugelwilli, Bumerang und Super-Hupe verwenden die Symbole im Inventar und im HUD. Einzelne Geschosse behalten ihre Fahrbahngrafiken.

### Varianten und neue Fahrer

Ein Plus markiert Plätze mit Varianten. Mario hat Feuer-, Hammer- und Metallgrafiken, Luigi hat die Feuervariante, Koopa kann als Aqua-Koopa oder Parakoopa fahren. Samus hat einen blauen und einen roten Anzug sowie eine Fassung mit Helm. Yoshi fährt in Grün, Rot, Blau oder Gelb. Baby Mario und Baby Luigi haben eigene Plätze. Bei Wario, Daisy, Bowser Jr., Kamek, Waluigi, Birdo und Toadette wird ausschließlich das ausgewählte Katalogblatt verwendet. Dixie hatte nur eine Ersatzgrafik und entfällt. Die Variante bleibt in der laufenden Partie auch bei einem Cup-Wechsel zur nächsten Strecke, bei Wiederverbindung und in der Zuschaueransicht erhalten.

| Fahrprofil | Zusätzliche Plätze im Katalogpaket |
| --- | --- |
| Allround | Mega Man, Samus, Link, Rosalina |
| Leicht | Bob-omb, Tails, Diddy Kong, Goomba, Baby Luigi, Baby Mario |
| Schwer | Röhren-Kart, Donkey Kong, Raphael Raven, Wart, Dry Bowser, König Buu Huu |
| Wendig | Sonic, Dry Bones, Toadsworth, Shy Guy |

Das Importwerkzeug benötigt lokal `jszip` und `pngjs`. Der Aufruf `node build/kart95-catalog.mjs "Kart95-Sprites.zip" "Super Mario Kart (USA).sfc"` schreibt das Blatt nach `runtime/kart95-packs`. Die Zuordnung der Kennungen steht in `catalogRows` und `additions` in `app/public/kart95/drivers.js`. Die Originalblätter samt Urheberhinweisen bleiben im mitgelieferten HTML-Katalog des Quellarchivs. Für den Spielbetrieb genügt das PNG auf dem Host.

## Drift-Turbo

Der [kurze Schub der SNES-Version](Super-Kart-95-Messfahrten.md#v01-und-f07--bodenprojektion-und-originalschub) gehört zur Grundphysik. Er lädt bei gleichzeitigem Gasgeben, Lenken und Halten der Schultertaste. Sein Einsatz hängt vom Abbau des Schlupfs ab. Ein aktiver farbiger Zusatzschub hat Vorrang. Die Laufzeiten werden nicht addiert.

Nach dem Sprung mit Leertaste oder LB/RB beginnt das Laden beim Lenken am Boden. Beim Loslassen zählt die erreichte Farbe, wie in [Nintendos Anleitung zu Mario Kart 8 Deluxe](https://www.nintendo.com/jp/ichikara/aabpa/index_en.html). Für alle vier Fahrprofile verwendet LANcade den [Mini-Turbo-Wert 3,25, Stufe 10](https://www.mariowiki.com/Mario_Kart_8_Deluxe_in-game_statistics). Bei 60 Schritten pro Sekunde laden fünf Punkte pro Schritt in Driftrichtung und zwei beim Gegenlenken. Ohne Kurvenfahrt oder in der Luft gibt es keine weitere Ladung.

| Funken | Ladepunkte | Schub beim Loslassen |
| --- | ---: | ---: |
| Blau | 256 | 0,5 s |
| Orange | 542 | 1,5 s |
| Pink | 828 | 2,5 s |

Alle drei Stufen erhöhen das Tempolimit um zehn Prozent. Ein Pilz hat Vorrang. Ein Dreher, eine Bande oder ein Rücksetzen beendet den Turbo. Der Host berechnet Ladung und Schub. Die lokale Vorschau verwendet dieselbe Fahrfunktion.

## Fahrvergleich mit der US-ROM

Die Messung verwendet die unveränderte US-ROM (CRC32 `cd80db86`) im [Snes9x-Libretro-Kern](https://docs.libretro.com/library/snes9x/) 1.63 af870e0. Für die Wiederholung liegt die DLL unter `out/kart95-snes/snes9x_libretro.dll`. Im Projektstamm ausführen, nachdem Classic installiert wurde.

```powershell
python build/kart95-snes.py "Privatarchiv\Quellen\SMK\Super Mario Kart (USA).sfc"
node tests/kart95-replay.mjs
```

Der erste Lauf bedient die Menüs und zeichnet pro Frame Position, Fahrtwert, Lenkstellung, Winkel und Münzen auf. Der zweite spielt dieselben Eingaben mit derselben Ausgangsposition über die Rennsimulation nach. Die Ergebnisse stehen unter `out/kart95-snes/comparison.json`. Die Tabelle zeigt den quadratischen Mittelwert der Positionsabweichung in Kartenpixeln auf Mario Circuit 1 bei 100 cc. Jede Zeile bezieht sich auf Mario, beim Kartkontakt auch auf Luigi.

| Eingabe | Vorher | Jetzt |
| --- | ---: | ---: |
| Geradeaus | 26,863 | 0,000 |
| Einlenken und Gegenlenken | 52,201 | 0,000 |
| Ausrollen und Bremsen | 37,993 | 0,000 |
| Drift | 55,966 | 0,000 |
| Frontal gegen die Bande | 146,210 | 0,000 |
| Schräg gegen die Bande | 79,042 | 0,000 |
| Seitlicher Kartkontakt | 42,144 | 0,000 |

Insgesamt laufen 20 Folgen mit 2.900 Frames. Geradeausfahrt, Lenkwechsel, Ausrollen mit Bremse und Drift werden für Mario, Peach, Bowser und Koopa wiederholt. Die größte einzelne Abweichung blieb unter 0,00000001 Kartenpixeln. Siehe auch die [Messfahrten auf allen 40 Strecken](Super-Kart-95-Messfahrten.md). Der Vergleich isoliert die Fahrphysik ohne Itemfelder und Streckenobjekte. Er deckt keine ganzen Rennen, andere Beläge, andere Klassen, Netzwerklatenz oder sämtliche Kollisionswinkel ab. Die Langzeit-Drifts mit dreistufigem Turbo, Mirror und 200 cc bleiben Erweiterungen.

## Historischer Abgleich mit dem ZX-Webport

Geprüft wurden im bereitgestellten Quellordner insbesondere `objects/obj_player/Step_0.gml` und `objects/obj_obstacle/Step_0.gml`. Der Vergleich betrifft die Regeln im Quellcode. Die Fahrwege wurden separat mit automatischen Eingaben getestet.

| Bereich | Ergebnis in LANcade |
| --- | --- |
| Tempo und Untergrund | Fahrerklasse, Münzen, Boden und Eis beeinflussen die Fahrt. Der Pilz startet mit einem Zähler von 32 und übersteuert während des Schubs auch Bremse und Geländebremse. Die vier Fahrerprofile nutzen die Tabellen der US-ROM. 200 cc ist eine Erweiterung. Beim [Rennstart](Super-Kart-95-Messfahrten.md#s01-s03-s05-und-r06--rennstart-und-erste-kartkontakte) zählen Drehzahl und Startplatz. Zu frühes Dauergas verringert die Beschleunigung. Die Automatik fährt normal an, manuelles Gas ermöglicht den Startschub. |
| Sprung und Drift | Im Sprung setzt die Haftung verzögert ein. Beim Driften folgt die Bewegungsrichtung dem Lenkwinkel mit Schlupf. Der dreistufige Turbo ist eine Erweiterung gegenüber ZX. |
| Kartkontakt | Die Fahrprofile 1 und 3 sind leicht, 0 ist mittelschwer und 2 schwer. Je nach Tempo und Gewicht werden die Bewegungsvektoren getauscht oder abgelenkt. Normale Hopser erlauben Kontakte. Die Münze springt im eigenen Sichtfeld weg. Beim nächsten Bodenkontakt mit einem anderen Kart ohne eigene Münzen kann der Fahrer ins Schleudern geraten. [Messwerte und offene Abweichungen](Super-Kart-95-Messfahrten.md#k04--kontakt-ohne-münzen) |
| Strecken und Runden | Das originale Bodenraster bestimmt Wände, Sprünge, Abgründe und Rutschflächen. Die markierte Ziellinie zählt Überfahrten in beide Richtungen. Rückwärtsfahren nimmt keine gewertete Runde weg. Erneutes Vorwärtsfahren über dieselbe Linie bringt keine Extrarunde. Die [Rennuhr](Super-Kart-95-Messfahrten.md#r01-r02-r05-und-v04--ziellinie-und-rennuhr) zählt 16,6 ms pro Simulationsschritt. Die Statistik zeigt Einzelrunden und Gesamtzeit. Alte Bestzeiten und Geister bleiben unter `kart95.v2` gespeichert. Neue Fahrten werden separat unter `kart95.v3` verglichen. |
| Röhren | Je Abschnitt sind vier [Röhren](Super-Kart-95-Messfahrten.md#k08--röhren-am-streckenrand) aktiv. Frontal prallt das Kart zurück, seitlich lenkt der Kontakt es ab. Überführungen, weitere Streckenobjekte und KI-Linien sind teilweise vereinfacht. |
| Items | Aufnehmen geht am Boden. Das SNES-Profil verwendet die originalen Symbolfolgen und Zähler. Bei einer eigenen Mischung läuft die Auswahl bis zu 2,5 Sekunden und lässt sich nach 38 Schritten stoppen. Bei nur einem möglichen Item entfällt das Warten. Einzelne Bananen und Panzer lösen im SNES-Profil direkt aus. Die eigene Mischung erlaubt weiterhin das Halten zur Abwehr. [Wurf, Abpraller und Zielverfolgung](Super-Kart-95-Messfahrten.md#i04-bis-i06--banane-und-panzer) sind in 50 Zweierduellen vermessen. [164 weitere Vergleiche](Super-Kart-95-Messfahrten.md#i04-und-i05--treffer-auf-abgelegte-items) prüfen abgelegte Bananen und Grünpanzer. Nach einem Bananentreffer gleitet das Kart zunächst weiter. Beim liegenden Panzer stoppt es direkt. Ein niedriger Sprung kann den Dreher bis nach der Landung verzögern. Mit der [Feder](Super-Kart-95-Messfahrten.md#i07--feder-bande-und-absturz) bleibt das Kart 36 Schritte in der Luft und lässt sich während der Drehung lenken. Zu nah an der Bande kann es bereits beim Absprung abprallen. Der [Stern](Super-Kart-95-Messfahrten.md#i08--stern-und-rammen) beschleunigt beim Gasgeben in zwei Stufen. Wer jemanden rammt, bleibt geschützt, spürt aber den Rückstoß. An der Bande kann der Schutz früher enden. [Buu Huu](Super-Kart-95-Messfahrten.md#i11-und-k02--buu-huu) stiehlt auch ein laufendes Roulette. Im SNES-Profil blinkt ein bereits gezogenes Item erneut, bevor du es einsetzen kannst. Während der Unsichtbarkeit können dich andere Karts weiter rammen. Neun klassische Items sind voreingestellt. Dreizehn Extras lassen sich zuschalten. |
| Multiplayer | Bis zu zwölf Menschen teilen sich das Feld mit optionalen KI-Karts. Zeitfahren bleibt für eine Person. Arena wertet Treffer über 90 Sekunden. |

## Welche Quellen steuern die Simulation?

Für die Originalmechanik gilt die [Quellenübersicht](Super-Kart-95-ASM.md). Die folgenden Adressen dienen der Gegenprüfung in der USA-ROM.

Die [US-Recompilation von mpolizel](https://github.com/mpolizel/SMKSNESRecomp) erzeugt aus der USA-ROM nativen Code. Der lokale Stand 0.2.3 liefert keine direkt importierbare JavaScript-Fahrphysik. [Yoshifanatic1](https://github.com/Yoshifanatic1/Super-Mario-Kart-Disassembly/tree/main/SMK) und [jvipond](https://github.com/jvipond/super_mario_kart_disassembly) bieten Disassemblies für die Arbeit mit SNES-Adressen. [vmbatlle](https://github.com/vmbatlle/super-mario-kart) ist eine C++-Neuentwicklung mit SFML. [RetroReversing](https://www.retroreversing.com/super-mario-kart-source-code) beschreibt einen historischen Entwicklungsstand. Aus diesem Bestand wurde kein Code übernommen.

Die lokale Prüfung mit Version 0.2.3 lässt sich mit [kart95-recomp.ps1](../build/kart95-recomp.ps1) wiederholen. Die Namen der Routinen sind eigene Arbeitsbezeichnungen. Die Ausgangskonfiguration benennt nur Reset und NMI. Das Skript ergänzt 16 Einstiegspunkte in einer Arbeitskopie. 15 erzeugen C-Funktionskörper. Für `UseGhost` bei `$80:E954` meldet das Werkzeug `unproven_callee_exit` und schaltet auf den Interpreter um. Die Ausgabe bleibt lokal in `out/kart95-recomp/src/gen`. Die Windows-App benötigt sie nicht.

```powershell
./build/kart95-recomp.ps1 -Setup 'Privatarchiv/Quellen/SMK/RECOMP/supermariokart-0.2.3-windows-x64' -Rom 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc'
```

| HiROM-Adresse | Geprüfte Funktion |
| --- | --- |
| `$81:97E1`, `$81:9B06` und `$81:9CC9` | Kartenkoordinaten, Höhe, Gewichtsklassen, Ablenkung und Korrektur gleichgerichteter Bewegungsvektoren |
| `$80:D840`, `$85:E4AF` und `$85:E67F` | Münzverlust, 48 Schritte der Animation und drei Münzansichten |
| `$81:F01F` und `$80:A3CC` | Profiltabellen und Tempolimit mit acht internen Einheiten pro Münze bis zehn Münzen |
| `$80:A6F8`, `$80:A7E1`, `$80:A4D0` | Gas, Bremse, Ausrollen und Integration. Die Bits 6 bis 9 der bei 1023 begrenzten Geschwindigkeit wählen eine der 16 Beschleunigungsstufen aus. |
| `$80:A80F` und `$80:A892` | Lenkeinschlag, Gegenlenken und Rückstellung. Die Winkeländerung verwendet den vorzeichenbehafteten Lenkwert um drei Bits nach rechts verschoben. |
| `$81:B73D`, `$81:B698`, `$81:B387` | Einsammeln, Ziehung und Anzeige. Der Zähler startet bei 193. Der Tastendruck verkürzt den Suchlauf. Nach dem passenden Symbol folgen 64 Schritte Blinken. |
| `$80:E9CB` und `$80:EA3B` | Münz-, Stern- und Blitzaktivierung. Die übernommenen Anfangszähler werden in LANcade mit 60 Schritten pro Sekunde abgebaut. |

Der [Regelimport](../build/kart95-rules.mjs) erzeugt [rules.js](../app/public/kart95/rules.js) aus denselben geprüften Eingaben wie der Streckenimport. Für einen erneuten Import aus dem Projektstamm genügt `node build/kart95-rules.mjs "Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc" "Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps"`. Zum Spielen ist dieser Schritt nicht nötig.

- **Fahrer** — Die Tabellen ab Dateioffset `0x18000` enthalten die acht Geschwindigkeiten, Zeiger auf 16 Beschleunigungswerte pro Profil und sechs Geländegrenzen. Die Ladefunktion bei `0x1F01F` zieht für 50 cc 128 Einheiten ab und addiert für 150 cc 160. Die Zuordnung wurde an den Befehlen der gelieferten US-Datei geprüft. Die [Adressübersicht von Epic Edit](https://epicedit.stifu.fr/smk_doc/pack3.htm) hilft beim Auffinden der Tabellen. LANcade rechnet die Werte auf seine Streckenmaße und 60 Schritte je Sekunde um. Die Umsetzung von Lenkung, Schlupf und Beschleunigung wird mit SNES-Messfahrten geprüft. 200 cc ergänzt die drei Originalklassen.
- **Items** — `0x18B73` ordnet die 20 internen Kartennummern den Verteilungen zu. Die Zeiger bei `0x1B471` und `0x1B481` trennen Grand Prix und Match Race. Die Auswahl ab `0x1B698` vergleicht eine Zahl von 0 bis 31 mit aufeinanderfolgenden Schwellen. Der Import zählt die 32 möglichen Ergebnisse jeder Reihe für Classic und Horizons getrennt. Zur Gegenprobe dienen die [Häufigkeiten im Original](https://gamefaqs.gamespot.com/snes/588738-super-mario-kart/faqs/78534) und die [Beschreibung der Gegenstände](https://www.mariowiki.com/Super_Mario_Kart#Items).
- **Spielmodi** — Schnellrennen mit zwei Karts nutzt Match Race, die Arena ihre eigene Tabelle. Sonst gilt die GP-Verteilung für die erste Runde oder die Führung, danach für die vordere und hintere Hälfte des Felds. Die Aufteilung wächst mit der Teilnehmerzahl bis zwölf. Bei freier Auswahl werden gesperrte Items herausgefiltert und aktivierte Extras nach Position gewichtet. Wenn die aktuelle Tabelle kein erlaubtes Item enthält, kommen die manuell zugelassenen Items zum Zug.
- **Zusatzitems** — Die 20 Sekunden Sperrzeit für den Stachi-Panzer gehören zur Erweiterung.
- **Fahrerauswahl** — Die Garage zeigt vier mal zwei Fahrer pro Seite. Das Bildfeld scrollt hinter den seitlich gezeigten Fahrern. Der gewählte Fahrer dreht sich aus der Seitenansicht über fünf Schritte zur Kamera. Jede Figur ist einschließlich ihrer Varianten nur einmal verfügbar. Ein Mensch hat Vorrang vor der KI. Beim Verbindungsabbruch bleibt die Auswahl 15 Sekunden reserviert.

Die [Messfahrten](Super-Kart-95-Messfahrten.md) vergleichen identische Eingaben mit der jeweiligen ROM. Der [Streckenvergleich](Super-Kart-95-Streckenvergleich.md) enthält die ersten 720 Fahrframes aller 40 Rennstrecken. Die [Rennprüfung](Super-Kart-95-Rennpruefung.md) hält die offenen Nachweise fest. Die Simulation ist keine bildgenaue Emulation.

Die Kamera startet auf der mittleren Zoomstufe „SNES“. Hier folgen der Boden und die Kamerabewegung den gemessenen Mode-7-Werten. Die Vollbildansicht interpoliert zwischen den originalen Bildzeilen. Das Mausrad zoomt stufenweise. Ein Klick wechselt zwischen „SNES“, „Weit“ und der bisherigen Nahgrenze „Nah“. Die Einstellung wirkt nur auf die lokale Ansicht.

## Lokale Streckenpakete

Classic und Horizons sind in der Windows-EXE enthalten und liegen im Quellcode unter `app/kart95-packs`. Ein eigener Ordner `kart95-packs` neben der EXE oder im Arbeitsverzeichnis ersetzt die mitgelieferte Auswahl. Vorrang hat ein mit `LANCADE_KART95_PACKS` gesetztes Verzeichnis. Die neue Fahrphysik führt getrennte Bestzeiten und Ghosts. Ältere Zeiten bleiben im Browser gespeichert.

Die Tests verwenden zwei synthetische Pakete mit jeweils vier Cups zu fünf Einträgen und einfachen Farbflächen. Die Daten stammen aus [der Testdatei](../tests/kart95-fixture.mjs). Die Testpakete gehören nicht zur Auslieferung. [Die Tests für den lokalen Import](../tests/kart95-worlds.test.mjs) prüfen separat die 48 Karten, die gespiegelten Bodenraster, 320 Testrunden mit automatischen Lenkeingaben und die Wertung der Arenen.

### Ton aus Classic und Horizons

Jedes Paket enthält die [Startampel und die passenden Tonsignale](Super-Kart-95-Messfahrten.md#s02-und-s03--startampel-und-drehzahlbegrenzer). Lakitu fliegt mit der Ampel ins Bild. Nach zweimal Rot folgt Grün. Der Grand Prix hat eine eigene Startfanfare. Der Countdown dauert mit den aktualisierten Paketen 5,6 Sekunden.

Im Solo-Zeitfahren übernimmt das Kart an der Ziellinie die Steuerung. Die Kamera schwenkt vor das Kart, Lakitu winkt mit der Zielflagge und die Zeiten erscheinen nacheinander. Beste Runde und Gesamtzeit sind farbig hervorgehoben. Nach 6,5 Sekunden wechselt das Spiel zur LANcade-Statistik. Die Zeit steht schon bei der Überfahrt fest.

Jedes Paket hat 60 Audioclips einschließlich der separaten Effekte für Stürze in Lava und in die Leere. Das Spiel wählt anhand des Streckenthemas die Musik. Für die Arenen, die Lobby, die Menüauswahl und die Ergebnisse gibt es eigene Stücke. Die letzte Runde beginnt mit einem Signal, dann spielt das Streckenthema schneller. Die Motorhöhe folgt der Geschwindigkeit. Die ergänzten Fahrer teilen sich die acht ursprünglichen Siegesmelodien. Feuerblume und Super-Hupe verwenden jeweils einen eigenen Clip außerhalb der Streckenpakete. Für andere Items und Turbo-Stufen verwendet LANcade vorhandene Effekte, teilweise mit veränderter Tonhöhe. Der Mix reagiert auf die Spielereignisse und das verfolgte Kart. Der Tonschalter gilt nur auf dem jeweiligen Gerät.

Die [Sternmusik](Super-Kart-95-Messfahrten.md#i08-und-v05--sternmusik-in-der-arena) hören alle Teilnehmer. Ein weiterer Stern startet die Melodie erneut. Die Streckenmusik beginnt wieder von vorne, sobald das letzte aktive Kart seinen Stern verliert. Wer während des Sterns den Ton wieder einschaltet, hört die laufende Melodie an der aktuellen Stelle. Ein älteres Paket ohne Sternmusik lässt die Streckenmusik weiterlaufen.

Der [Offline-Renderer](../build/kart95-apu.c) führt das Soundprogramm der bereitgestellten Spieldaten mit dem Audioprozessor aus der lokalen Recompilation aus. [Der Audioimport](../build/kart95-sound.mjs) ermittelt Schleifenpunkte, dekodiert Motor- und Reifengeräusche und erzeugt Ogg Vorbis. Die folgenden Schritte sind nur für eine Neuerstellung des Audiocaches auf Windows x64 nötig. Für die installierten Pakete genügt die EXE mit dem Ordner `kart95-packs`.

```powershell
python -m pip install --target out/kart-audio-tools --only-binary=:all: ziglang==0.13.0 imageio-ffmpeg==0.6.0
$src='Privatarchiv/Quellen/SMK/RECOMP/supermariokart-0.2.3-windows-x64/snesrecomp/runner/src/snes'
& ./out/kart-audio-tools/ziglang/zig.exe cc -O3 -I $src build/kart95-apu.c "$src/apu.c" "$src/spc.c" "$src/dsp.c" "$src/dsp_shadow.c" "$src/dsp_clock.c" "$src/audio_shadow.c" -o out/kart-audio-tools/apu.exe
node build/kart95-sound.mjs 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc' 'Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps'
```

### Import aus den zwei bereitgestellten Dateien

Der Import speichert pro Rennstrecke eine separate Grundkarte für das Zeitfahren ohne die zusätzlichen Felder des Rennmodus. Ältere Pakete ohne Zeitfahrkarte verwenden die Rennkarte. Für die aktuellen Vergleichstests, die Fragezeichenfelder, die Münzanimation und die Bruchstufen der Rand- und Eisblöcke beide Pakete erneut importieren. Dazu die Navigationsdateien beider Pakete mit `--navigation` neu erzeugen. Ältere Pakete ohne Bruchdaten öffnen das Feld beim Treffer sofort. Der Import liest die Felder aus der fertigen Rennkarte einschließlich der Grundkarte. Verbrauchte Felder wechseln direkt auf dem Boden zur passenden Grafik, auch in Mirror.

Der Import verwendet die Audiocaches unter `out/kart-audio-tools/classic` und `out/kart-audio-tools/horizons`. Bei fehlendem Cache entsteht ein Paket ohne Originalton. Für die Zonen und Absetzpunkte der Bergung sowie die beweglichen Fische vor dem Paketbau pro ROM die Navigationsdatei und die Fischstartwerte unter `out/kart95-snes` erzeugen. Dazu wird der [lokale Snes9x-Kern](Super-Kart-95-Messfahrten.md) benötigt. Ohne diese Dateien greift eine vereinfachte Bergung und die Hindernisse bleiben an festen Positionen. Für das Zweierduell liefert `--hazards` die Startpositionen der schwarzen Kugeln und Bananen. Ohne diese Datei fehlen die platzierten Objekte. Im Zweierduell steuert der Schalter für Grünpanzer auch die schwarzen Kugeln. Der Schalter für Bananen gilt auch für die Bananen auf der Strecke. Die vollständigen Vergleichstests benötigen beide Pakete mit Ton, Navigation, Fischstartwerten, Startobjekten und Ergebnisgrafik.

Für die Ergebnisgrafik erzeugt `--finish` pro Paket einen Zeichensatz aus dem Videospeicher. Dazu auf einer Erstinstallation zuerst beide Pakete mit dem Importbefehl unten erstellen, damit der Eingabeplan die Streckendaten laden kann. Danach die [Zielmessung](Super-Kart-95-Messfahrten.md#r05--ausrollen-und-ergebnis-im-zeitfahren) vorbereiten und den Import wiederholen. Wer schon Audiocaches mit 49 Dateien hat, kann die Effekte und die Zielmusik mit `node build/kart95-sound.mjs $rom $patch --effects` aktualisieren.

```powershell
python build/kart95-snes.py 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc' --navigation
python build/kart95-snes.py 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc' --navigation --patch 'Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps'
python build/kart95-snes.py 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc' --fish
python build/kart95-snes.py 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc' --fish --patch 'Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps'
python build/kart95-snes.py 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc' --hazards
python build/kart95-snes.py 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc' --hazards --patch 'Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps'
$rom = 'Privatarchiv/Quellen/SMK/Super Mario Kart (USA).sfc'
$patch = 'Privatarchiv/Quellen/SMK/HORIZONS/Super Mario Kart - Horizons.bps'
node build/kart95-import.mjs $rom $patch
node tests/kart95-clock.mjs --plan
python build/kart95-snes.py $rom --finish
python build/kart95-snes.py $rom --finish --patch $patch
node tests/kart95-duel.mjs --plan
python build/kart95-snes.py $rom --duel
python build/kart95-snes.py $rom --duel --patch $patch
node build/kart95-import.mjs $rom $patch
node --test tests/kart95-worlds.test.mjs
```

Der [Importer](../build/kart95-import.mjs) prüft beide Quellen und wendet den Patch nur auf einen zweiten Speicherbereich an. Er erzeugt `runtime/kart95-packs/classic.kart95` und `runtime/kart95-packs/horizons.kart95` und ersetzt gleichnamige lokale Paketdateien nach der Validierung. Die EXE braucht die Quelldateien anschließend nicht mehr. Die Pakete sind von Git und dem EXE-Build ausgeschlossen. Die Spielleitung kann jedes Paket unabhängig entfernen.

Beide Welten verwenden eigene Kacheln, Paletten, Karten, Hintergrundebenen, acht Fahrer mit 20 Blickrichtungen, Hindernisgrafiken und Item-Sprites. Die Fahrwege entstehen aus den KI-Zielen und dem Bodenraster. Die Ziellinie legt den Anfang der Fahrwege fest. Bei Verzweigungen folgt die KI einem ausgewählten Weg. Die ausgewählten Gastfahrer kommen aus den beiden Zusatzblättern. Animierte Streckenobjekte und Überführungen sind vereinfacht. Die Arena ist eine eigene 90-Sekunden-Trefferwertung.


Eine `.kart95`-Datei enthält UTF-8-JSON mit folgenden Feldern.

| Feld | Inhalt |
| --- | --- |
| `format`, `id`, `version`, `name` | Formatnummer 1, eindeutige Paketkennung, Versionskennung und Anzeigename. Kennungen verwenden bis zu 32 Kleinbuchstaben, Ziffern und Bindestriche. Erlaubt sind die Paketkennungen `classic` und `horizons`. |
| `audio` | Optionales Objekt mit Clipnamen als Schlüssel. Jeder Eintrag enthält `data` mit Ogg Vorbis in Base64, für Schleifen zusätzlich `loopStart` und `loopEnd` in Sekunden. Das Feld `music` der Strecke wählt den Clip aus. |
| `images` | Objekt mit Bildkennungen und Base64-Daten für PNGs in RGB oder RGBA mit acht Bit pro Kanal ohne Interlacing. |
| `drivers` | Optionale Bildkennung für ein 512 × 512 Pixel großes Blatt mit acht Fahrerzeilen und acht Blickrichtungen pro Zeile. Die erste Spalte zeigt die Rückansicht. |
| `cups` | Ein bis sechs Einträge mit `name` und jeweils einer bis fünf Strecken in `tracks`. |
| `tracks[]` | Jede Strecke hat `id`, `name`, `points`, `sky`, `ground`, `background`, `turns`, `terrain`, `objectType`, `drops` und `obstacles`. Die Streckenkennung ist paketweit eindeutig. |
| `points` | Sechs bis 128 Mittellinienpunkte als [x, y] in Metern, Ursprung in der Bildmitte, positive Y-Achse nach unten. Der erste Punkt ist die Ziellinie. Die Schleife schließt automatisch. |
| `sky`, `ground`, `background` | Drei Farben im Format #RRGGBB, Bildkennung der 1024 × 1024 Pixel großen Bodenkarte mit 2,5 Pixeln pro Meter und Bildkennung des Panoramas mit 1024 × 120 Pixeln. |
| `finishArt`, `victoryArt`, `timeFont` | Drei Flaggenposen mit 40 × 32 Pixeln, acht Fahrerposen mit 32 × 32 Pixeln und 36 Zeichen mit 8 × 8 Pixeln in 17 Farbvarianten. |
| `wheelArt` | Classic verwendet eine 672 × 256 Pixel große Maske für die wechselnde Reifenfarbe in 20 Blickrichtungen und der Jubelpose. Horizons lässt die Reifenfarbe unverändert. |
| `blockArt`, `blockTypes`, `blockPhase` | Vier Kacheln zu je 8 × 8 Pixeln auf einem 32 × 8 Pixel großen Blatt, die vier zugehörigen Bodentypen und der Startplatz der Bruchanimation im Zeitfahren. Der Host überträgt Feldnummer und erreichte Stufe für alle veränderten Blöcke. |
| `duelFont` | Schrift aus der Ergebnisanzeige des Zweierduells, 40 Kacheln zu 8 × 8 Pixeln. Bei älteren Paketen erscheint ersatzweise eine Textmeldung. |
| `matchStart`, `matchClock`, `matchArt` | Bis zu vier Objekte des Zweierduells mit Platznummer, Bewegungstyp, X, Y, VX, VY in 1/256 Kartenpixeln pro Schritt für die Geschwindigkeiten und 1/256 Kartenpixeln für die Positionen. Dazu Starttakt und das 128 × 32 Pixel große Blatt mit den Größenstufen beider Grafiken. |
| `lightArt` | Vier Ampelbilder in einem Streifen von 32 × 8 Pixeln. Ältere Pakete ohne diesen Eintrag zeigen den kurzen Ziffern-Countdown. |
| `lakitu` | Zwei Posen von 32 × 32 Pixeln mit der Palette der Strecke für Start und Bergung. |
| `coinArt` | Bildkennung für drei Ansichten der verlorenen Münze auf Rennstrecken, zusammen 48 × 16 Pixel. |
| `stolenArt` | Alternatives Buu-Huu-Symbol für ein gestohlenes Item oder einen erfolglosen Diebstahl, 16 × 14 Pixel. Ältere Pakete verwenden das gewöhnliche Symbol. |
| `panelArt`, `panelStyles` | Bildkennung für vier nebeneinanderliegende Grafiken verbrauchter Fragezeichenfelder (64 × 16 Pixel insgesamt) und eine Variantenkennung von 0 bis 3 pro Fragezeichenfeld in der Reihenfolge der Felder. |
| `slip`, `gaps` | Optionale Listen von Intervallen [Anfang, Ende] als Anteil der Runde von 0 bis 1 für glatten Belag und offene Streckenränder. |

Der Host teilt den Katalog beim Raumbeitritt mit. Die Browser laden die benötigten Bilder und Audiodateien beim Auswählen und vor dem nächsten Cup-Rennen. Die Pakete dürfen daher nur Inhalte enthalten, die an Gäste übertragen werden dürfen. Die importierten Karten liefern das 128 × 128 große Raster als Base64-kodierte Lauflängenpaare in `terrain`. `drops` und `obstacles` geben die Fundorte und Hindernisse in Kacheln an. `turns` enthält 20 Ansichten je Fahrer, `sprites` die Item- und Objektbilder. Die Gruppe `arena` ist vom Grand Prix getrennt.

## Ursprüngliches Konzept (historisch)

Die nachfolgenden Ideen zum LANcade-Grundspiel und zu eigenen Kursen wurden durch die oben beschriebene Auswahl aus Classic und Horizons abgelöst.

Bis zu zwölf Leute fahren auf derselben Strecke. Jeder sieht sein eigenes Kart über die volle Bildfläche. Auf dem Beamer verfolgt die ganze Runde, wie sich zwei Fahrer vor der letzten Kurve um Platz eins streiten. Wer schon im Ziel ist, kann sofort zum nächsten Duell wechseln.

**Ich empfehle eine eigene Rennsimulation in LANcade.** Die vorliegenden Spiele dienen als Fahr- und Bildreferenz. Die Vollbildfunktionen gehören zur gemeinsamen Kamera. Das Grundspiel und jede Erweiterung erhalten eigene, dauerhaft getrennte Inhalte. So lässt sich schon mit einer Strecke prüfen, ob sich das Spiel am Controller richtig anfühlt und zwölf Menschen im WLAN ein faires Rennen erleben.

## Ein Abend in der Lobby

Der Host wählt **Schnellrennen**. Acht Freunde sind dabei, vier freie Plätze füllt er mit KI. Alle sehen drei Streckenkarten mit Grundriss, Belag und Schwierigkeit. Die Abstimmung dauert zehn Sekunden, Gleichstand entscheidet ein einmalig vom Server gezogenes Los. Wer später dazukommt, schaut bis zum nächsten Spiel zu.

Auf der Startaufstellung trägt jedes Kart die Farbe, den Namen und die Startnummer seines LANcade-Profils. Jede Figur ist nur einmal verfügbar. Beim Start zählt das Timing. In der ersten Spitzkehre kann man außen zwei Münzen mitnehmen oder innen die Führung angreifen. Die schnelle Linie führt über eine rutschige Lackfläche. Wer dort einen Sprung zu spät setzt, trägt den Drift bis in die Bande.

Nach drei Runden zeigt ein kurzer Zieleinlauf den Abstand zum nächsten Kart. Auf dem Podium erscheinen die Platzierungen und höchstens zwei Ehrenpreise, etwa „Beste Runde“ und „Größte Aufholjagd“. Danach übernimmt die Party-Session. Niemand scheidet wegen einer schlechten Platzierung vor der nächsten Session-Runde aus.

## Woran man Super Kart ’95 erkennt

Die erste Strecke führt durch eine zur LAN-Party umgebaute Werkhalle. Unter dem Startbogen aus zwei Computertürmen zählt eine Reihe grüner Laufwerkslampen herunter. Hinter der Haarnadel bilden Kabeltrommeln die Bande. Von der Rampe aus sieht man die Monitore der Zuschauertribüne. In der Schlussrunde wechseln sie von der Rundenanzeige zu einer Zielflagge. Große Pfeile und schwarz-gelbe Kanten bleiben auch ohne Farbe lesbar.

Die Fahrer tragen offene Helme mit den Profilfarben der Party. Das kleine Startnummernschild am Heck bleibt auch in der Entfernung sichtbar. Beim Driften lehnt sich der Fahrer gegen die Kurve, die Vorderräder zeigen den Lenkeinschlag. Der Ton der Reifen kündigt den Haftungsverlust an, bevor die Rauchspur einsetzt. Ein kurzer Basslauf begleitet den Start. In der letzten Runde kommt eine zusätzliche Schlagzeugspur hinzu. Warnsignale und das Motorgeräusch des eigenen Karts haben im Mix Vorrang.

## Was tatsächlich vorliegt

| Material | Geprüfter Befund | Konsequenz für LANcade |
| --- | --- | --- |
| USA-ROM | 524.288 Byte, CRC32 `CD80DB86`. SHA-1 stimmt mit der Horizons-Anleitung überein, SHA-256 mit `rom_identity.txt`. | Die Ausgangsdatei passt zu allen drei Projekten. Sie bleibt unverändert. |
| [ZX Web Port](https://github.com/burnedpopcorn/SM-Kart-ZX-Web-Port) | Lokal liegt der bearbeitbare GameMaker-Quellstand vor. 318 GML-Dateien und 27 lesbare Streckendatensätze. | Beste der vorliegenden Referenzen für ein veränderbares Kartspiel. Die Online-Funktionen und die LANcade-Anbindung brauchen eine eigene Umsetzung. |
| [SMKSNESRecomp](https://github.com/mpolizel/SMKSNESRecomp#status) | Lokales Setup 0.2.3, Revision `5b45419`. Launcher, Framework, Quelltexte und Rekompilierer vorhanden. Die Verzeichnisse `build/` und `src/gen/` fehlen. In `src/main.c` steht `.num_players = 2`. Die Symboltabelle benennt nur Reset und NMI. | Kein unmittelbar nutzbares Fahrphysik-Modul. Laut Projekt läuft der Großteil im Interpreter. Vollständige Cups und Battle sind dort noch ungeprüft. Ein installierter Launcher pro Gast würde den Browserbeitritt erschweren. |
| [Fullscreen Edition 3.1.1](https://github.com/psichopompo/Super-Mario-Kart---Fullscreen-Edition#whats-changed) | Laut Projekt Vollbild in 1P, geteilter Bildschirm in 2P. Wechsel von DSP-1 auf SA-1. Die dokumentierte Zielgröße beträgt 4 MiB, CRC32 `EA313F1C`. | Wertvolle Referenz für Projektion, HUD und Übergänge. Die Kompatibilität mit dem Recomp-Build ist unbestätigt. |
| [Horizons von Gridatttack](https://romhackplaza.org/news/after-a-decade-in-the-works-super-mario-kart-horizons-finally-releases) | Lokale README bis Version 1.3, Artwork und BPS geprüft. BPS-Prüfsumme `46C6D3D2` stimmt. Der Patch erwartet die USA-ROM und deklariert 2 MiB Zielgröße, CRC32 `590679E5`. | Eigenständige Variante mit 20 Rennkursen, vier Arenen, acht Themen einschließlich überarbeiteter Regenbogenstrecke, eigener Musik, Spiegelmodus und zusätzlichem Schwierigkeitsgrad. Bestätigt sind überarbeitete Fahrersprites. Eine komplett neue Fahrerriege ist offen. |

**Die Patches lassen sich nicht einfach hintereinander anwenden.** Beide erwarten die unveränderte USA-Datei. Das Ergebnis des einen erfüllt die Eingabe des anderen nicht. Die [Anleitung zur Fullscreen Edition](https://github.com/psichopompo/Super-Mario-Kart---Fullscreen-Edition#applying-the-patch) schließt bereits gepatchte Dateien ausdrücklich aus. Auch die Mod-Auswahl des Recomp-Launchers für `.snesmod` belegt keine direkte BPS-Unterstützung.

Beim zweiten Prüflauf wurde Horizons im Arbeitsspeicher rekonstruiert. Die Zielgröße und die CRC32 stimmen. Bei der Fullscreen Edition ist die Zielprüfsumme weiter ein dokumentierter Sollwert. Die Quelldateien blieben unverändert. Es wurden weder ROMs noch Grafiken exportiert. Es gab keinen Spielstart und keinen GameMaker-Build.

### ZX als Entwicklungsgrundlage

Das [GitHub-Projekt](https://github.com/burnedpopcorn/SM-Kart-ZX-Web-Port#super-mario-kart-zx-web-port) enthält im Hauptzweig den Web-Export mit `game.unx` und `runner.wasm`. Lokal ist `WEBPORT/X3D.yyp` der wertvollere Fund. Das Projekt nennt die GameMaker-IDE 2022.0.1.31. Das Fahrverhalten stammt aus einem Remake. Wie gut es mit dem SNES übereinstimmt, muss ein Fahrvergleich zeigen.

| Prüfpunkt | Ergebnis im lokalen Quellstand |
| --- | --- |
| Fahrphysik und Kamera | `objects/obj_player/Step_0.gml` enthält Sprung, Drift und Bodenkontakt. Dazu kommen CPU-Fahrer, Gegenstände, Replay-Skripte, Zeichencode und ein Editor. Die Logik ist auf GameMaker-Objekte, Ereignisse und globale Variablen verteilt. |
| Bild | `objects/obj_init/Create_0.gml` setzt 400 × 224 als interne Bildgröße. Das ist ein eigener Breitbildansatz. Die zwei Kameras und sämtliche Korrekturen der Fullscreen Edition sind damit noch nicht belegt. |
| Teilnehmer | Menü für bis zu vier lokale Spieler. Die Streckenwahl begrenzt das gesamte Feld auf acht Karts. `global.online` startet auf 0. Der TCP-Versuch in `obj_server` verarbeitet Tasteneingaben. In den GML-Dateien fehlt ein vollständiger Abgleich des Rennzustands über WebSockets. |
| Streckendaten | In `datafiles/smk_tracks.zip` ließen sich alle 27 regulär benannten Datensätze der Version 5 lesen. 25 Raster mit 128 × 128 Zellen, zwei mit 256 × 256. Die fünf Cup-Listen verwenden 25 verschiedene Kurse. |
| Aufbau | `scripts/load/load.gml` und `scripts/save/save.gml` trennen Kollision, Wegpunkte, Zielbereich, Objekte und Kulissen. Die Fahrbahnbilder sind separate Sprites. Die Datensätze enthalten 1.286 Pfad-Einträge und geben zusammen 4.956 Objekte an. |

Der Autor nennt einen schwarzen Bildschirm nach Verlassen einer Strecke und einen versehentlich erreichbaren Neustart im Grand Prix als [bekannte Probleme](https://github.com/burnedpopcorn/SM-Kart-ZX-Web-Port#current-issues). Eine ausdrückliche Lizenz zur Weiterverwendung des ZX-Codes und der Ressourcen habe ich im geprüften Material nicht gefunden.

**Entscheidung für den Prototyp.** Für eine isolierte Fahrprobe bietet sich GameMaker an. Für den Partybetrieb bleibt LANcade für die Simulation zuständig. Das Streckenmodell orientiert sich an der Trennung von Bild und Fahrdaten in ZX. Ein eingebetteter Web-Export allein würde keine zwölf unabhängigen Spielerperspektiven mit gemeinsamer Wertung bereitstellen.

### Horizons im Lesetest

Der BPS-Patch enthält Änderungen relativ zur USA-ROM. Aus beiden Dateien entstand im Speicher ein 2.097.152 Byte großer Datenbestand mit CRC32 `590679E5`. Für die Auswertung dienten die [ROM-Dokumentation der Epic Racers](https://epicedit.stifu.fr/smk_doc/pack3-trackd.htm) und die Formatbeschreibungen in [Epic Edit](https://github.com/thomasgoldstein/epicedit/tree/master/EpicEdit/Rom). Horizons verlegt unter anderem Paletten, Hintergrundlayouts und Bodentypen gegenüber der Originalfassung.

| Inhalt | Tatsächlich geprüft | Für einen spielbaren Import noch offen |
| --- | --- | --- |
| Grundkarten | 20 Rennen und 4 Arenen doppelt dekomprimiert. 24 unterschiedliche Karten mit je 128 × 128 Kacheln, keine identisch mit einer Originalkarte. | Änderungen durch Objekte, Sonderflächen und dynamische Streckenelemente ergänzen. |
| Fahrbahngrafiken | 8 verschiedene Kachelsätze mit je 256 Kacheln und 24 verschiedene Farbpaletten gelesen. Für alle 24 Karten einen eigenen Boden mit 1.024 × 1.024 Farbpixeln im Speicher berechnet. | Bildvergleich mit dem laufenden Spiel, einschließlich Animationen und Überlagerungen. |
| Kulissen und Hindernisse | 8 unterschiedliche Hintergrundgrafikblöcke, 24 Hintergrundlayouts und 8 Objektgrafik-Einträge mit 6 unterschiedlichen Datenblöcken entpackt. | Ebenen, Positionen, Animationen und Verhalten zuordnen. |
| KI und Ziele | 1.141 strukturell passende Zonen mit zugehörigen Zielkoordinaten gelesen. Davon 1.003 in Rennen und 138 in Arenen. Alle 20 Zielliniendatensätze unterscheiden sich vom Original. | Richtung, Geschwindigkeitsvorgaben, Rundenzählung, Bergung und alternative Linien im Rennen testen. |
| Boden und Kollision | Aus den 24 Karten lassen sich 24 Bodentyp-Raster bilden. Insgesamt 30 verwendete Codes. ZX verwendet in seinen 27 Kollisionsrastern nur 10 Werte. | Die Codes beider Spiele haben eigene Bedeutungen. Material, Barriere, Sprung, Schaden und Bergung getrennt modellieren. |
| Fahrer | In allen acht dokumentierten Fahrerbereichen gibt es geänderte Bytes. | Keine vollständige Zuordnung zu Einzelbildern, Blickrichtungen, Paletten oder Fahreridentitäten. |
| Musik und Effekte | Eigener Soundtrack in der Horizons-README beschrieben. | Je 50 Clips für Classic und Horizons importiert. Die Wiedergabe erfolgt lokal per Web Audio. |

**Erster Übertragungstest nach Freigabe.** Einen Kurs mit gut erkennbaren Belägen in ein separates Testpaket übertragen. Zuerst Boden und Kulisse gegen das Referenzbild prüfen. Danach an denselben Stellen Grip, Wandkontakt, Abkürzungen und Bergung vergleichen. Abschließend eine KI mehrere Runden fahren lassen und kontrollieren, ob sie die korrekte Ziellinie in der richtigen Richtung passiert. Erst dieser Test belegt die Spielbarkeit. Die ursprüngliche Strecke bleibt unter ihrer eigenen Kennung erhalten.

## Das Fahrgefühl entscheidet

Als Ausgangspunkt dienen der kurze Hüpfer und der gehaltene Powerslide aus der [SNES-Steuerung](https://www.nintendo.com/es-es/games/oms/snes-classic/manuals/super-mario-kart/manual.pdf). Die folgenden Werte und Regeln sind Vorschläge für Spieltests.

- **Lenken.** Ein kurzer Druck korrigiert die Linie. Beim Einlenken mit gehaltener Schultertaste springt das Kart an und rutscht seitlich durch die Kurve. Gegenlenken fängt das Heck ab. Die Austrittsgeschwindigkeit belohnt eine saubere Linie. Beim Loslassen wird der aufgeladene Drift-Turbo ausgelöst.
- **Gewicht.** Vier Fahrprofile genügen zunächst. Leicht beschleunigt schnell, schwer behauptet die Linie bei Kontakt, wendig verzeiht späte Lenkbewegungen, ausgewogen ist der Standard. Fahrerbild und Profilfarbe sind frei kombinierbar.
- **Münzen.** Bis zu zehn erhöhen das Spitzentempo schrittweise. Ein Rempler kostet eine Münze. Ohne Reserve dreht sich das Kart bei hartem Kontakt. Kurzer Schutz nach einem Treffer verhindert eine Serie erzwungener Dreher.
- **Gegenstände.** Ein Platz pro Kart. Für den ersten Test reichen ein kurzer Schub, eine ablegbare Ölspur und ein von Banden abprallender Reifen. Ein sichtbarer Warnhinweis kündigt Gefahr von hinten an. Der Server zieht Gegenstände anhand der Platzgruppe. Im Zeitfahren ist der Zufall aus.
- **Untergrund.** Asphalt, Randstein, Schotter, glatter Lack und Abgrund verändern Grip, Tempo oder Fahrbarkeit. Ein Bergungswagen setzt das Kart am letzten sicheren Punkt in Fahrtrichtung ab. Die Bergung darf keinen Kontrollpunkt schenken.
- **KI.** Dieselben Karts, Grenzen und Gegenstände wie für Menschen. Drei Stufen unterscheiden sich in Reaktionszeit, Kurvenlinie und Risikobereitschaft. Im Wettkampf bleibt das Spitzentempo unabhängig vom Rückstand.

| Aktion | Tastatur | Gamepad in SNES-Anordnung |
| --- | --- | --- |
| Lenken | A/D oder Pfeile | Steuerkreuz oder linker Stick |
| Gas / Bremse | W/S oder ↑/↓ | B / Y |
| Hüpfen und driften | Leertaste | L oder R |
| Gegenstand | E | A |
| Kamera wechseln | C | X oder Select |

Alle Aktionen sind über LANcade belegbar. Auf Touchgeräten liegen Lenken links und Drift, Bremse und Gegenstand rechts. Zuschaltbares Dauer-Gas erleichtert das gleichzeitige Lenken und Driften. Bei Fokusverlust setzt der Client die Eingaben zurück.

## Vollbild als Pflichtumfang

### Was die Fullscreen Edition 3.1.1 gegenüber dem SNES-Original ändert

- **Einspielerbild.** Alle 256 × 224 Pixel stehen für die Rennansicht zur Verfügung. Die Streckenkarte schwebt im Bild. Der Rückspiegel entfällt im Vollbildrennen. Im Zweispielermodus bleibt die Bildschirmteilung erhalten.
- **Kamera.** Weiter Horizont als Standard auf allen 20 Kursen und zweite Vollbildperspektive. Umschalten mit X oder Select während der Fahrt, Y bleibt die Bremse. Intro, Startzoom und Zielkurve wurden angepasst.
- **Projektion und Tiefe.** Boden, Startmarkierungen, Kart, Schatten, Gegner und Objekte verwenden aufeinander abgestimmte Bezugspunkte. Die elf vorhandenen Gegnergrößen werden nach Entfernung neu abgestuft. Wände, Kanten und Abgründe stimmen mit dem sichtbaren Radkontakt überein.
- **Kulissen und Effekte.** Erweiterte Himmel und Farbverläufe, korrigierte Wolken- und Säulendarstellung, angepasste Effekte für Treffer, Münzen, Bananen und Hindernisse sowie vollständiger Bergungsablauf.
- **HUD und Menüs.** Platz, verbleibende Versuche und Münzen sind neu positioniert. Tabellen, Fahrerporträts, Rundeneinblendungen, Ausscheiden und Neustart sind für die volle Höhe ausgerichtet.
- **Zeitfahren.** Ghost und Kart liegen in beiden Ansichten auf gleicher Höhe. Korrekte Kartgröße nach dem Ziel, ausgerichtetes Wiederholungsmenü und bereinigte Ergebniskarte. Die fünf Bestzeiten und beste Runde bleiben sichtbar.
- **Technik.** Ab 3.0 ersetzt SA-1 den DSP-1. Der Autor nennt zusätzliche Optimierungen. Für die gepatchte ROM ist SA-1-Unterstützung nötig. Die Vollbildansicht ist kein natives 16:9.

Die meisten Funktionen kamen vor 3.1.1 hinzu. [Version 3.1.1 selbst](https://github.com/psichopompo/Super-Mario-Kart---Fullscreen-Edition#whats-new-in-v311) korrigiert die Kartgröße beim Ausrollen nach dem Zeitfahren mit Kamera 2. Die [Versionshistorie](https://github.com/psichopompo/Super-Mario-Kart---Fullscreen-Edition#version-history) trennt diese Anpassungen von früheren Erweiterungen.

### Übertragung auf LANcade

Die [Fullscreen Edition](https://github.com/psichopompo/Super-Mario-Kart---Fullscreen-Edition#the-camera) liefert die Prüfliste. Die technische Umsetzung für LANcade nutzt eine perspektivisch gezeichnete Bodenkarte im Mode-7-Stil, Pixelgrafik für Fahrer und Objekte sowie mehrere Hintergrundebenen. Die Physik bleibt in Weltkoordinaten.

| Bereich | Vorgabe und Abnahme |
| --- | --- |
| Kameras | Weiter Horizont als Standard, nähere zweite Vollbildansicht. Umschalten während der Fahrt verändert weder Lenkwinkel noch Tempo, Treffer oder Rennzeit. Jede Person wählt selbst. |
| Bildaufteilung | Volle Höhe auf jedem Gerät. 4:3 und 16:9 zeigen dieselbe Fahrbahn unter dem Kart, breite Geräte sehen seitlich mehr. HUD oben mit Platz, Runde, Zeit, Münzen und Gegenstand. Schwebende Minikarte mit hervorgehobenem eigenen Pfeil. Im Rennen entfällt der geteilte Rückspiegel. |
| Projektion | Räder, Schatten, Startmarkierung, Ghost und Fahrbahn stimmen überein. Größenstaffelung, Tiefensortierung und Sichtgrenzen verhindern springende oder zu früh verschwindende Gegner. Berührung einer Bande und Absturz sind in beiden Ansichten nachvollziehbar. |
| Strecke und Effekte | Himmel, Farbverläufe und Kulissen füllen beide Ansichten ohne Lücken. Rauch, verlorene Münzen, Hindernisse und Bergung bleiben am richtigen Weltpunkt. Keine abgeschnittenen Objekte am Bildrand. |
| Übergänge | Kamerafahrt über den Start, Heranzoomen, Zieleinfahrt und Ausrollen in beiden Ansichten. Banner, Platzierungen, Neustart und Abbruch bleiben zentriert. Zeitfahren zeigt Streckenkarte, fünf Bestzeiten und beste Runde. Nach Neustart keine alten Kartenspuren. |

**Zusatz für die LAN-Party.** Zuschauer wählen eine Verfolgerkamera oder eine Live-Streckenkarte. Die automatische Regie bevorzugt enge Positionskämpfe und wechselt für den Zieleinlauf zur Ziellinie. Niemandem am Steuer wird dabei die Kamera umgeschaltet.

## Grundspiel und Erweiterungen

In der Streckenauswahl stehen eigene Reiter für **LANcade**, **Classic**, **Horizons** und **Mix**. Das veröffentlichbare Basisspiel soll mit eigenen Inhalten vollständig funktionieren. Die lokale Auswahl unterstützt LANcade, Classic und Horizons. Mix bleibt ein Ausbauziel.

| Angebot | Geplanter Inhalt | Stand |
| --- | --- | --- |
| LANcade | Eigene Fahrer, Fahrzeuge, Musik und Kurse. Zum Einstieg der Werkstatt-Cup mit **Hallenkurve**, **Kabelkai** und **Dachparkplatz**. | Zwei eigene Cups mit sechs Rennstrecken |
| Classic | Gewünschte originale Präsentation, Fahrer, 20 Kurse und vier Arenen als zusammenhängendes Paket. | Lokal als eigenes Paket installiert |
| Horizons | Zusätzlich 20 Kurse und vier Arenen mit zugehörigen Paletten, Grafiken, Musik und eigenen Regeln. Keine Überschreibung von Classic. | Lokal mit Musik installiert, eigene Regelvarianten offen |
| Mix | Eigene Reihenfolge über alle verfügbaren Pakete. Ein gemeinsames Regelset gilt für den gesamten Cup. | Nach erfolgreichem Test zweier Pakete |

Lokal sind **40 Rennstrecken und acht Arenen** aus den zwei Referenzwelten verfügbar, zuzüglich eigener LANcade-Kurse. Die lokale `HORIZONS/README.txt` bittet im Abschnitt „Questions and Answers“ ausdrücklich darum, die eigenen Grafiken, Sprites und Musik nicht in anderen Hacks zu verwenden. Vor der Weitergabe ist die Nutzung mit den Beteiligten zu klären. Die MIT-Lizenz des Recomp-Projekts ist keine Freigabe der Spielinhalte. ROM, Patches und extrahierte Fremdinhalte bleiben außerhalb des LANcade-Pakets und des öffentlichen Webverzeichnisses.

**Paketregeln.** Jede Strecke hat eine stabile Kennung aus Paket und Kurs, eine Version, Vorschau, Bodenkarte, Kollisionsflächen, Kontrolltore, sichere Rücksetzpunkte, KI-Linien, Startplätze, Musik und Kameragrenzen. Persönliche Rekorde und Ghosts sind zusätzlich nach Physikversion, Tempo, Regelset und Spiegelung getrennt. Eine deaktivierte Erweiterung lässt die Grundkurse und deren Rekorde unberührt.

Vor dem Start vergleichen Host und Teilnehmer die benötigten Paketversionen. Bei einer Abweichung bietet die Lobby einen gemeinsamen Kurs an. Ein Wechsel wird sichtbar bestätigt. Ein lokaler Dateipfad des Hosts steht Gästen im Browser nicht zur Verfügung. Schon die Übertragung von Grafiken an Gastgeräte ist bei der Freigabe mit zu berücksichtigen. Der Pakettechnik-Test verwendet deshalb zwei selbst erstellte Kurse aus getrennten Paketen.

## Modi und Wertung

| Modus | Ablauf |
| --- | --- |
| Party-Sprint | Standard der Party-Session. Drei Runden, zwei bis zwölf Karts, Zielzeit etwa zwei Minuten. Bei größeren Feldern bleiben nach dem ersten Zieleinlauf bis zu 20 Sekunden. Das allgemeine Limit hängt von Streckenlänge und Rundenzahl ab. |
| Zweierduell | Im Einzelrennen mit zwei Menschen entscheidet der erste Zieleinlauf. Beim [Fotofinish im selben Schritt](Super-Kart-95-Messfahrten.md#r05--fotofinish-im-zweierduell) entscheidet zuerst die Kartenzeile, dann das geringere ganzzahlige Tempo und zuletzt der erste Startplatz in der Spielerliste. Der Sieger bekommt eine Hundertstelsekunde gutgeschrieben. Kamera und Musik folgen der Wertung. Auch ein [Kartkontakt auf der Linie](Super-Kart-95-Messfahrten.md#k02-und-r05--kartkontakt-auf-der-ziellinie) beeinflusst noch die Richtung, in der beide Karts ausrollen. Erreicht das zweite Kart dabei ebenfalls das Ziel, steht seine Zeit in der Statistik. Beide sehen ihre eigene Kamera und hören die Siegermusik. Nach 6,5 Sekunden folgt die LANcade-Auswertung. |
| Grand Prix | Im freien Raum drei oder fünf Rennen. Beim ersten Start mit allen acht Originalfahrern und einem oder zwei Menschen bestimmt die Fahrerwahl die Reihenfolge der KI-Gegner. Ab dem zweiten Rennen zählt die Platzierung des vorigen Laufs. Plätze 1–12 bringen 15, 12, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1 Punkte. Ausstieg bringt null. Bei Gleichstand entscheiden Siege, dann die bessere Platzierung im letzten Rennen. |
| Zeitfahren | Solo, fliegender Neustart, persönlicher Ghost, Bestzeiten je Kurs. Kein Session-Ergebnis. |
| Arena | Drei Trefferpunkte, nach Verlust des letzten Punkts kurze Reparaturpause und Wiedereinstieg. Nach 120 Sekunden zählen Treffer, bei Gleichstand weniger eigene Ausfälle. |

Optionen sind 50, 100 und 150 ccm, drei oder fünf Runden, Spiegelung, KI-Stufe und Gegenstände. Turbo folgt als eigene Klasse nach dem Streckentest. Die Horizons-Regel zum Weiterkommen bis Platz sieben passt als optionale Solo-Herausforderung für acht Karts. In der Party bleiben alle dabei.

**Zielreihenfolge.** Der Server prüft die Kontrolltore in Fahrtrichtung und berechnet die Ziellinienüberquerung innerhalb des Simulationsschritts. Bei Zeitablauf folgen noch aktive Fahrer nach Runde, letztem gültigem Tor und Fortschritt auf dem zugehörigen Streckenabschnitt. Echte Gleichstände teilen den Platz. Wer aussteigt oder die Wiederverbindungsfrist verpasst, erhält DNF. Eine verspätete Verbindung darf keinen zweiten Startplatz erzeugen.

## Einbau in LANcade

| Bereich | Geplanter Anschluss |
| --- | --- |
| Raum | `app/games/kart95/index.mjs` nach dem Muster von [Galopp Blitz](../app/games/galopp/index.mjs). In [server.mjs](../app/server.mjs) vor dem Kopieren von `games` nach `seriesGames` registrieren. Die vorhandene Bereitschaftsprüfung über `beforeStart` und den Countdown über `onStart` nutzen. |
| Oberfläche | `app/public/kart95/` für Bild, Eingaben und Ton. Spielkarte, Hilfe, Tasten, Gamepad, Startmenü, Übersetzungen und Serienbild in die vorhandenen Oberflächen einbinden. |
| Simulation | Feste 60 Schritte pro Sekunde als Testziel. Clients senden nummerierte Eingaben. Der Host entscheidet über Kollision, Gegenstände, Kontrolltore und Ziel. Lokales Kart sofort vorausberechnen und mit bestätigtem Stand abgleichen. Andere Karts zwischen zunächst 20 Zustandsmeldungen pro Sekunde interpolieren. |
| Wiederbeitritt | Profil-ID bleibt am Kart. Bei Verbindungsverlust kontrolliert ausrollen und Kollisionen deaktivieren. 15 Sekunden für Wiederbeitritt, dann DNF. Nach Rückkehr an sicherer Stelle einsetzen. Neue Gäste erhalten über `watch` und `broadcastView` die Zuschaueransicht. |
| Ergebnis | Einmalig `onResult({participants, places, dnfIds})`. Nur Menschen zählen als Teilnehmer und mögliche Ausfälle. Die Platzgruppen enthalten auch die KI. [PartySeries](../app/series.mjs) vergibt 5/3/1 und Prio-Bonus. [Presentation](../app/presentation.mjs) steuert die Ehrung. Dashboard-Meldungen laufen über den bestehenden Host. |

Kommt eine KI vor Mia und Alex ins Ziel, bleibt der erste Platz für die Party-Punkte unbelegt. Mia erhält drei Punkte und Alex einen, jeweils vor einem möglichen Prio-Bonus. Das entspricht dem [getesteten Verhalten von Galopp Blitz](../tests/galopp.test.mjs). Ein kompletter Grand Prix ist zunächst nur im freien Spiel verfügbar.

## Reihenfolge der Entwicklung

1. **Fahrprobe „Hallenkurve“.** Eine breite Startgerade, eine enge Haarnadel, eine schnelle S-Kurve mit Lackfläche und ein kurzes Stück ohne Bande. Erst zwei gleich schnelle Testkarts, beide Kameras und ein Ghost. Mit denselben Eingaben müssen beide Kameras dieselbe Zielzeit liefern. Beschleunigung, Bremsweg, Kurvenradius, Drift und Erholung nach Kontakt mit der Referenz vergleichen.
2. **Erstes LAN-Rennen.** Zwei echte Geräte, dann zwölf Plätze und ein Zuschauer. Drei Gegenstände, Münzen, KI, Start, Wiederbeitritt, Zieleinlauf und Session-Wechsel vollständig testen. Ziel sind flüssige 60 Bilder/s auf dem Test-PC und stabile 30 auf einem schwächeren Gastgerät. Unter 80 ms simulierter Umlaufzeit und schwankender Verzögerung dürfen keine doppelten Treffer oder Ergebnisse entstehen.
3. **Zwei Pakete.** Zweiten eigenen Kurs separat zuschalten. Gemischten Cup fahren, Paket entfernen und Rekorde prüfen. Mit zwölf Karts jede Engstelle, Abkürzung und Startreihe testen. Scharfe Drifts dürfen keine falsche Falschfahrerwarnung auslösen.
4. **Ausbau.** Erst nach der Fahrprobe die restlichen Kurse, Arenen, Musik und Fahrer produzieren. Für Classic und Horizons jeweils einen freigegebenen Beispielkurs prüfen, bevor eine größere Übernahme geplant wird. Beide Kameras, alle Startplätze, KI, Spiegelmodus und Rücksetzpunkte sind pro Kurs abzunehmen.

**Das erste spielbare Ziel ist ein kompletter Party-Sprint auf der Hallenkurve** von der LANcade-Spielkarte bis zur Siegerehrung. Der wichtigste Test ist ein knappes Überholmanöver in der letzten Kurve. Beide Fahrer und der Zuschauer müssen denselben Sieger sehen, und die Session darf genau einmal Punkte vergeben.
