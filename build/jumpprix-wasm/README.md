# Jump Prix · WebAssembly bauen

Die Quellen und der Werkzeugcache liegen unter `out/jumpprix`. Zum Spielen mit der gebauten EXE wird nur die geprüfte US-Cartridge auf dem Host benötigt. Für einen Neubau aus den Quellen unter Windows x64 werden folgende Verzeichnisse benötigt.

| Ordner unter `out/jumpprix` | Inhalt |
|---|---|
| `phase1/source/SuperMarioWorldRecomp-0.15.17` | [Titelquellen](https://github.com/mstan/SuperMarioWorldRecomp/tree/v0.15.17) mit Bank-Konfiguration, Hooks und Overlays |
| `phase1/source/snesrecomp-af3c34538dcd59c0c690fac1a7f97945c1d7915a` | [Engine und Generator](https://github.com/RetroPortingToolKit/snesrecomp/tree/af3c34538dcd59c0c690fac1a7f97945c1d7915a) |
| `wasm/sdk` | [WASI SDK 35.0](https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-35), x86_64-windows, alternativ `WASI_SDK_PATH` |
| `wasm/cargo` und `wasm/rustup` | Lokales rustup mit `1.97.1-x86_64-pc-windows-gnu`. Bei fehlendem lokalem rustup verwendet das Skript Cargo im Suchpfad. |

Python 3.11 oder neuer verwenden. `LANCADE_SMW_ROM` kann auf die headerlose US-Version zeigen. Standard ist `Privatarchiv\Quellen\Super Mario World (USA).sfc`. Vor dem ersten Bau und nach Änderungen der Spielergrafiken die [Figurenbögen und den privaten Header custom.h](../../docs/Jump-Prix.md) erzeugen. Vom Projektstamm aus ausführen.

```powershell
python -B build/jumpprix-wasm/build.py --generate --clean
./Build.ps1
```

Der erste Aufruf erzeugt mittels Rust-Analyse, Codegenerator und titelabhängigen Nachbearbeitungsschritten die programmabhängigen C-Dateien. Bei weiteren Aufrufen ohne Optionen werden vorhandene generierte Dateien und Objektdateien wiederverwendet. Bei geändertem SDK oder Compileroptionen `--clean` verwenden. Der Paketbau übernimmt das Ergebnis `out/jumpprix/wasm/world.wasm` mit Lizenzhinweisen. Die ROM, der Speicherabzug, generierte C-Quellen und die Toolchain gehören weder in Git noch ins Paket.

## Laufzeit

- `players.c` bereitet Posen, Paletten und Ersatzgrafiken für die Figuren vor. Die in `appearance.h` beschriebenen Daten liefern auch die HUD-Kacheln und die Cape-Position direkt an den Szenenadapter. Nur der Vergleichsbau bindet `reference.c` ein, um die Änderungen am ursprünglichen Grafikspeicher nachzustellen.
- `browser.c` übergibt die Spielzustände während des ursprünglichen DMA- und IRQ-Ablaufs an `scene.c`. Dieser Adapter wandelt den Grafikzustand in Kachelstreifen, Sprite-Zeilen, Farbtabellen und sichtbare Bereiche um. Er übernimmt die originalen Sprite-Limits, die Fenster und die Mode-7-Transformation.
- `renderer.c` verwendet ausschließlich die Datenstrukturen aus `renderer.h` und die C-Standardbibliothek. Er berechnet die Sichtbarkeit, Mosaike, Farben und das Ausgabebild. Das Spiel benötigt weiterhin die Speicher- und Registerschnittstellen der PPU. Der bisherige Aufruf von `ppu_runLine` zum Zeichnen entfällt.
- `jp_compose` mischt im Browser die LANcade-Ebene mit dem Spielbild. Die Maske enthält die sichtbare Ebene, den Fensterzustand und die Helligkeit jedes Pixels. Das Referenzbild der Prüfinstanz bleibt unverändert.
- `disabled.c` ersetzt genau die deaktivierten Desktop-, Diagnose-, Erweiterungschip- und Mod-Schnittstellen des festgelegten Builds. Beim Wechsel der Engine die Signaturen prüfen. Der Linker bricht bei unaufgelösten Funktionen oder Signaturabweichungen ab. Nur die SHA-256-Funktion zur Erkennung des Spielabbilds wird vom Host importiert. Die übrigen Imports sind WASI-Funktionen. Der Browser erhält eine bereits initialisierte Instanz als Speicherabzug.
- `app/public/jumpprix/machine.js` bindet das Modul ohne Dateizugriff ein. `app/public/jumpprix/local.js` verarbeitet lokale Eingaben, Bild und Audio. `app/games/jumpprix/recomp.mjs` erstellt die privaten Prüfinstanzen und Startzustände. Die Übernahme eines Speicherabzugs ist nur innerhalb desselben Modulbuilds vorgesehen.
- Der direkte Modus von Phase 1 bleibt Referenz. Die Datei `docs/Jump-Prix.md` erläutert die gemessenen Unterschiede und die Wertungsregeln.

## Bildvergleich

Für einen direkten Vergleich mit der bisherigen WebAssembly-Ausgabe nach dem normalen Build diese Befehle im Projektstamm ausführen.

```powershell
python -B build/jumpprix-wasm/build.py --reference
node tests/jumpprix-renderer.mjs
node tests/jumpprix-renderer.mjs --zones
node tests/jumpprix-renderer.mjs --ending
```

Das gesonderte Modul `world-reference.wasm` wird nur für die Tests verwendet. Der Paketbau übernimmt nur `world.wasm`. Der Vergleich prüft alle RGB-Werte vor den lokalen Einblendungen sowie WRAM und PCM pro Bild. Die Zonenprüfung umfasst 14 Leveleinstiege, alle 19 Kostüme und eine zusätzliche Prüfung der Sprite-Maske. Mit `--zones --all` prüft der Test die Einstiege aller 70 Gebiete. Die Schlusssequenzen starten aus gezielt gesetzten Spielzuständen. Die Läufe decken Stichproben ab und ersetzen keinen vollständigen Durchlauf auf Originalhardware.

## Prüfen

Die zwei Windows-Programme aus Phase 1, Python mit Pillow und NumPy, Node mit pngjs und Playwright sowie lokales Chrome verwenden.

```powershell
python -B tests/jumpprix-phase1/check.py
node tests/jumpprix-wasm.mjs
node --test tests/jumpprix-world.test.mjs tests/jumpprix.test.mjs
node tests/jumpprix-phase1/world.cjs runtime/LANcade.exe
node tests/jumpprix-phase1/world.cjs runtime/LANcade.exe wasmwin
node tests/jumpprix-phase1/world.cjs runtime/LANcade.exe zone
```

Die Vergleichsbilder der Referenz liegen in `out/jumpprix/Phase-1/Pruefung`, die der Browserfassung mit Bericht in `out/jumpprix/wasm`. Der Modus `wasmwin` spielt die aufgezeichnete Route über ein virtuelles Gamepad bis zur ersten Yoshi-Mission und kontrolliert die Statistik. Der Modus `zone` prüft Vanilla Dome, alle drei Bot-Stärken, die Seitenanzeigen, Widescreen und die Grafikvorschau.
