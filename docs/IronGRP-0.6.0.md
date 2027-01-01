# IronGRP 0.6.0 unter Windows

IronGRP ist ein Konsolenprogramm für Sprite-Dateien. Der Doppelklick auf die EXE öffnet keinen Dateidialog. Ich habe die Befehle mit der [lokalen Anleitung](<../Privatarchiv/Quellen/cmd/README.md>) und dem [Änderungsprotokoll](<../Privatarchiv/Quellen/cmd/CHANGELOG.md>) abgeglichen. Der Export wurde hier nicht ausgeführt.

## 1. Archiv und Bildformate auseinanderhalten

In deiner Installation liegt `Privatarchiv\Quellen\WarCraft 2\War2Dat.mpq`. Das ist ein Archiv. IronGRP kann nur eine **GRP** als Sprite-Eingabe verarbeiten. Für Farbe braucht es zusätzlich eine passende **PAL** mit 256 Farben. In deinem Installationsordner waren beide Formate nicht als lose Dateien vorhanden.

Für ein Archiv, dessen Inhalte du verwenden darfst, kannst du [Ladiks MPQ Editor](https://zezula.net/en/mpq/download.html) verwenden. Arbeite an einer Kopie, öffne sie über **Open MPQ** und lasse sie möglichst schreibgeschützt. Wähle die benötigten GRP- und PAL-Dateien aus und verwende **Extract** in einen eigenen Ordner, beispielsweise `C:\Temp\GRP-Arbeit\Quelle`. Erhalte die Unterordner, um Dateien gleichen Namens auseinanderzuhalten. Erscheinen nur anonyme Einträge, fehlt unter Umständen eine passende Dateiliste. Ein Umbenennen der MPQ in GRP funktioniert nicht.

Das ist kein universeller Export für Landschaftskacheln, Menüs, Karten, Filme oder Ton. Der [Werkzeugüberblick bei Jorvik Systems](https://www.jorsys.org/warcraft2/software.html) führt mehrere getrennte Programme. Für die Weiterverwendung in einem anderen Spiel nutze eigene oder entsprechend freigegebene Inhalte.

## 2. PowerShell öffnen

Drücke **Win + R**, gib `powershell` ein und drücke die Eingabetaste. Wechsle ins LANcade-Projektverzeichnis und führe die folgenden Blöcke im selben Fenster aus.

```powershell
$iron = '.\Privatarchiv\Quellen\cmd\irongrp.exe'
& $iron --version
& $iron grp-to-png --help
$quelle = 'C:\Temp\GRP-Arbeit\Quelle'
Get-ChildItem -LiteralPath $quelle -Recurse -File |
    Where-Object { $_.Extension -in '.grp', '.pal' } |
    Select-Object -ExpandProperty FullName
```

Ältere Beispiele im Netz verwenden `--mode`. Seit 0.6.0 steht der Unterbefehl direkt hinter dem Programmnamen.

## 3. Ein Motiv prüfen

Kopiere aus der Liste jeweils den vollständigen Dateipfad. Die beiden Namen unten sind Beispiele. Ersetze sie durch die tatsächlich vorhandenen Dateien.

```powershell
$grp = 'C:\Temp\GRP-Arbeit\Quelle\Beispiel.grp'
$pal = 'C:\Temp\GRP-Arbeit\Quelle\Beispiel.pal'
$ziel = Join-Path 'C:\Temp\GRP-Arbeit' ('Export-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
& $iron analyse $grp
& $iron grp-to-png $grp "$ziel\Probe" --palette $pal --transparent --frame 0
```

Öffne die PNG im Ordner **Probe**. Die Bildzählung beginnt bei 0. Ohne `--palette` liefert die Version Graustufen. Bei falschen Farben kontrolliere die Zuordnung der Palette. Mit `--transparent` bleibt der Hintergrund durchsichtig.

## 4. Alle Bilder einer Animation exportieren

```powershell
& $iron grp-to-png $grp "$ziel\Einzelbilder" --palette $pal --transparent
```

Für eine Übersicht aller Bilder in einem einzigen PNG kannst du zusätzlich Folgendes verwenden.

```powershell
& $iron grp-to-png $grp "$ziel\Uebersicht" --palette $pal --transparent --tiled --max-width 1024
```

Belasse die Nummerierung und die transparenten Ränder der Einzelbilder. So bleibt der Bezugspunkt beim Animieren erhalten. Die Übersicht enthält keine Anweisung, welche Bilder zum Laufen oder Angreifen gehören. Für einen späteren Rückweg ins GRP-Format sind die Einzelbilder erforderlich.

**Bei einem erneuten Versuch** wähle einen neuen Ausgabeordner. Die Version schützt vorhandene Bilder und warnt bei alten Frames. Verzichte auf `--force`, damit sich alte und neue Bildfolgen nicht vermischen.
