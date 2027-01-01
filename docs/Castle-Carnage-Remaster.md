# Castle Carnage HD

Das freigegebene Remaster ist der lokale Standard für die Spielkennung `castle`. Es gibt keinen zusätzlichen Classic-Schalter. Regeln, Kampfsimulation, Punktwertung und die Schnittstelle zur Lobby bleiben erhalten. Die Freigabe gilt für den lokalen Einsatz. Sie enthält keinen Auftrag zur Veröffentlichung.

## Grafik und Ton

Alle 55 vorgesehenen Rastergrafiken wurden bearbeitet. 52 Dateien haben im Export die doppelte Breite und Höhe. Für drei Bögen sind die logische Auflösung und die tatsächliche Speicherung getrennt. Das hält den Speicherbedarf beim Laden begrenzt.

| Inhalt | Darstellung |
|---|---|
| Figuren | 37 Detailseiten mit 160-Pixel-Zellen und kleinen Übersichten für die Ferne |
| Gebäude | 256-Pixel-Zellen mit 76 Feldern für 192 Zuordnungen |
| Effekte | 144-Pixel-Zellen und eine eigene Zuordnung in `effect-frames.js` |
| Spielerfarben | Vorbereitete Masken in `team-masks.js` |
| Titelmotive | [Spielkachel und Vollbild](Castle-Carnage-Titelbild.md) |

Die 202 Tondateien umfassen 18 neue Musikstücke, 85 neue Effekte und Todeslaute, 28 neue deutsche Sprachclips sowie 65 überarbeitete Sprachclips und sechs aufbereitete Effekte. Die drei aufgeteilten Grafikbögen und die 71 aufbereiteten Aufnahmen wurden ausdrücklich akzeptiert. Der physische Test auf dem Odin 2 Portal wurde vom Auftraggeber ausgeschlossen.

## Pflege

Die Spielgrafik liegt unter `app/public/castle/art/` und in `app/public/castleArt.webp`. Die Musik und Effektdateien liegen in `app/public/castle/music/` und `app/public/castle/audio/`. Die Maße der Quellgrafiken sind von den Weltkoordinaten getrennt. Bei Änderungen an den Bögen auch die Quellrechtecke in `art.js`, `motion.js` und die Zuordnungstabellen prüfen. Die historischen Extraktionswerkzeuge erzeugen den alten Grafikstand. Sie sind kein Buildschritt für den HD-Stand.

Beim Verlassen des Spielraums gibt `client.js` die Beobachter des Menüs frei. Die Bereitschaftsleiste gehört weiterhin zur gemeinsamen Lobby. Bei einer zwischengespeicherten Seite wird das Menü erhalten.

## Lokale Nachweise

Die folgenden Belege liegen im lokalen, von Git ausgeschlossenen Arbeitsverzeichnis. Die Dokumentation der Vorprüfung beschreibt die damalige separate Prüffassung. Der Übernahmebericht hält den nachfolgenden Einbau in den Projektstamm fest.

- [Übernahme und abschließende Prüfungen](../out/experten/castle/remaster-B/standard/Abnahme.md)
- [Interaktiver Vergleich mit Hörproben](../out/experten/castle/remaster-B/Vergleich.html)
- [Asset-Manifest](../out/experten/castle/remaster-B/04-Manifest.json)
- [Grafik-, Audio- und Funktionsprüfung](../out/experten/castle/remaster-B/06-QA-REPORT.md)
- [Laufzeitmessungen](../out/experten/castle/remaster-B/07-PERFORMANCE.md)
- [Herstellung und Sicherung](../out/experten/castle/remaster-B/08-CHANGELOG-ROLLBACK.md)
