# Pixel Plague – Grafik, Effekte, Musik und Sounddesign

## Was den größten Unterschied machen dürfte

Mein erster Test wäre eine Partie Hot Swap ohne Blick auf die Uhr. Kann man den Wechsel am Klang vorhersehen, den eigenen Doppelchip sofort erkennen und den ersten Zug auf dem neuen Feld absichtlich setzen? Dieselbe Frage lässt sich auf jede Störwelle und jeden Bossangriff übertragen. Wer den Auslöser erkennt, kann sich vorbereiten und hinterher erklären, warum etwas gelungen ist.

Leuchttiefe hat bereits eine starke Hauptfigur, gut unterscheidbare Farben und Symbole sowie einen Takt von 100 Millisekunden pro nachrutschender Kachel. Ich würde diese drei Stärken für die nächsten Verbesserungen nutzen. Die folgenden Ideen sind Vorschläge für Spieltests.

## Grafik und Animation

**Der Boss verrät seine Absicht.** Vor dem Angriff zieht er die Stacheln an und schaut zu den betroffenen Spalten. Einen Augenblick später fliegen die Störchips an den oberen Rand. Die bestehenden Spaltenwarnungen bleiben bis zum Einschlag stehen. Blockt das Team alles, bricht das Lachen ab und der Boss verschluckt den letzten Chip. Diese Reaktion erklärt die Abwehr auch einem Zuschauer.

**Drei unverwechselbare Phasen.** Der Boss grinst zunächst breit. In Phase zwei bekommt seine äußere Hülle Risse, einzelne Datenleitungen glühen auf. In Phase drei bricht ein Segment heraus und legt einen instabilen Kern frei. Die veränderte Silhouette bleibt bei reduzierter Bewegung sichtbar. So ist der gemeinsame Fortschritt auch aus dem Augenwinkel ablesbar.

**Kleine Viren spielen eigene Rollen.** Pink schnappt mit den Zähnen. Blau verfolgt den aktiven Chip mit der Pupille. Gelb klappert beim ersten passenden Nachbarn mit den Hauern. Giftgrün kneift beim drohenden Vierer alle drei Augen zusammen. Im Normalzustand bewegt sich jeweils nur ein kleiner Teil der Viren. Die stärkste Bewegung neben dem aktiven Paar gehört einer unmittelbar bevorstehenden Gefahr.

**Die Bibliothek lebt.** Wenn ein Spiel frei wird, läuft im kleinen Vorschaubild für etwa eine Sekunde eine passende Szene. Bei Brickstorm schließt sich eine Zeile, bei Galaxy Brawl hebt ein Schiff ab, bei Cable Clash verbindet sich das Kabel. Ein erkennbares Ereignis macht aus dem Fortschrittsbalken drei kleine Erfolge.

## Grafikeffekte

| Moment | Vorschlag | Wirkung, die wir prüfen sollten |
| --- | --- | --- |
| Platzierung | Ein kurzer Lichtreflex wandert zur Kontaktstelle. Der Chip bleibt in derselben Zelle. | Der Spieler erkennt, wann die Ablage endgültig war. |
| Kette | Die freigelegte Hälfte glimmt auf. Ein kurzer Lichtimpuls läuft beim Aufsetzen zur nächsten Reihe. Erst ab Kette drei reagieren die äußeren Leitungen. | Spieler verstehen Ursache und Wirkung und können den Zug wiederholen. |
| Abwehr | Je abgewehrtem Chip erlischt genau eine Angriffsspur. Ein kleiner Funke wandert vom Spielfeld zum Boss zurück. | Ein erfolgreicher Konter fühlt sich so wertvoll an wie ein Angriff. |
| Überlauf | Der betroffene Zugang zeigt einen Riss. Die übrigen Spalten bleiben ruhig. | Die Ursache des Ausscheidens ist klar. |

Kurze Effekte an der betreffenden Zelle haben Vorrang. Die Landehilfe, der nächste Chip und die Gefahrenzone müssen sichtbar bleiben. Bei reduzierter Bewegung reichen ein Zustandswechsel, das passende Symbol und eine kurze Beschriftung.

## Musik

Der aktuelle Web-Audio-Loop hat ein festes Tempo und schaltet Stimmen nach Fortschritt und Restzeit zu. Für längere Partien würde ich Abschnitte mit eigenständigen Klangfarben entwickeln. Alle laufen auf derselben musikalischen Uhr. Ein Übergang kann dadurch am nächsten Taktanfang einsetzen, während wichtige Warnungen sofort erklingen.

- **Grundzustand.** Warme Synthesizerflächen, ein prägnanter Bass und kurze, gläserne Akzente lassen Raum für das Einrasten der Chips. Zwei unterschiedlich instrumentierte Abschnitte wechseln sich ab.
- **Druck.** Eine sparsame rhythmische Stimme kommt hinzu, wenn der Stapel tatsächlich gefährlich hoch ist. Sie verschwindet nach zwei stabilen Ablagen. Ein einzelner kurzzeitig hoher Chip sollte keinen hektischen Wechsel auslösen.
- **Koop.** Beiträge verschiedener Spieler ergänzen für einige Takte eine gemeinsame Begleitstimme. Die Anzahl zusätzlicher Klänge bleibt auch bei zwölf Spielern begrenzt.
- **Boss.** Eine verfremdete Version der bisherigen Klangfarbe rückt pro Phase in den Vordergrund. Bei vollständiger Abwehr fällt die verzerrte Stimme kurz aus. Das Team hört unmittelbar, dass es den Angriff gestoppt hat.
- **Letzter Treffer.** Eine kurze Pause lässt dem Zerfall des Virus Platz. Dann kehrt die helle Klangfarbe der Bibliothek zurück. Der Übergang endet vor der gemeinsamen LANcade-Siegerehrung.

## Soundeffekte und LAN-Party-Mix

1. **Handlung.** Bewegen bekommt einen sehr leisen kurzen Klick, Drehen ein zweiteiliges Geräusch, Ablegen einen satten Kontaktklang. Schnelle Wiederholungen werden begrenzt. Für das Aufsetzen nach einem Fall genügt ein gemeinsamer Impuls pro Gruppe.
2. **Erfolg.** Pro Kettenstufe wird der Klang heller und voller. Ab der dritten Stufe kommt ein tiefer Akzent hinzu. Die Lautstärke bleibt gedeckelt. Eine vollständige Abwehr erhält einen eigenen trockenen, wiedererkennbaren Abschluss.
3. **Gefahr.** Ein ankommender Angriff hat eine rauere Klangfarbe als jeder Erfolg. Während einer Warnung sinkt die Musik für etwa 250 Millisekunden leicht ab. Richtungsinformationen sind zusätzlich im Bild lesbar und funktionieren auf einem einzelnen Lautsprecher.
4. **Lautstärke.** Der Lautsprecher in der Lobby schaltet nur die Lobbymusik um. Im Spiel liegen Musik und Effekte jeweils bei 80 %. Aktionen anderer Spieler sind leiser als die eigenen. Warnsignale senken die Musik kurz ab.

## Priorität pro Modus

| Modus | Erste Verbesserung | Prüffrage |
| --- | --- | --- |
| Shared Memory | Einen dünnen Lichtfaden zwischen eigener Vorschau und neuem Paar einblenden. Bei gemeinsamer Reihe beide beteiligten Spieler kurz hervorheben. | Findet jeder sein Paar auch bei zwölf Spielern? |
| Hot Swap | Drei dezente Vorzeichen, dann ein klarer Übergabeklang. Den übernommenen Chip und die neue Feldnummer kurz zusammen hervorheben. | Sinken die Fehlablagen in den ersten zwei Sekunden nach dem Wechsel? |
| Boss Infection | Angriff über Körperhaltung ankündigen und jeden vollständig abgewehrten Angriff mit einer Reaktion beantworten. | Können beide Spieler die letzte erfolgreiche Abwehr erklären? |
| Last System Standing | Die kommende rote Grenze vor dem Absinken für zwei Sekunden als gestrichelte Linie anzeigen. | Erkennen Ausgeschiedene, welche Ablage gefährlich war? |
| Virus Rush | Neue Viren kurz als Datenpakete einfliegen lassen und die Zahl der Beseitigungen direkt beim Treffer erhöhen. | Bleibt das Punkteziel klar, wenn der Befall gleichzeitig steigt? |
| Infection Royale | Beim Ausscheiden eines Rivalen eine gemeinsame Druckwelle am Rahmen und einen kurzen Stufenklang auslösen. | Ist die Erhöhung der Schwierigkeit verständlich? |

## Spieltest

Je zwei kurze Runden mit und ohne die jeweilige Änderung, in wechselnder Reihenfolge. Eine Anfängergruppe, eine erfahrene Gruppe und eine gemischte Gruppe spielen mit identischen Startfeldern. Anschließend eine Runde mit ausgeschaltetem Ton und eine mit reduzierter Bewegung.

Ich würde Fehlablagen direkt nach einem Wechsel, übersehene Angriffe, korrekt erklärte Ketten und freiwillige Revanchen festhalten. Zusätzlich nach mehreren Runden fragen, welcher Klang zuerst nervt. Wenn die Effekte spektakulärer wirken, aber Spieler häufiger die eigene Figur verlieren, sollte zuerst die Konkurrenz um Aufmerksamkeit reduziert werden.
