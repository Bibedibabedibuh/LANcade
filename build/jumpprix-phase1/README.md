# Jump Prix · Phase 1

Zwei lokale Windows-x64-Programme starten dieselbe unveränderte US-Cartridge.
Sie liegen nach dem Build in `out/jumpprix/Phase-1/`. Für die Bedienung siehe
[Start-hier.txt](Start-hier.txt). Die Arbeitskopien, Konfigurationen und
Spielstände liegen außerhalb der LANcade-Paketierung.

- **SNES-Original.exe** führt die ROM in Snes9x aus. Der Host gibt pro
  `retro_run` ein Bild mit 256 × 224 Pixeln aus. Er verwendet die vom Kern
  gemeldete NTSC-Bildrate, dessen Stereoton und die originalen 2 KiB SRAM.
  SDL3 übernimmt das Fenster, ganzzahlige Vergrößerung, Tastatur, Gamepads
  und Audioausgabe. Ein geänderter Spielstand wird alle 120 Bilder und beim
  normalen Beenden atomar geschrieben. Die vorherige Version bleibt als
  `SNES/save.srm.bak` erhalten.
- **Jump Prix.exe** startet [SuperMarioWorldRecomp v0.15.17](https://github.com/mstan/SuperMarioWorldRecomp/releases/tag/v0.15.17)
  mit einem eigenen Profil. Breitbild, erweiterte Sprite-Limits, HD-Mode-7,
  Bildmischung, simultaner Koop, MSU-1 und weitere Mods sind ausgeschaltet.
  Der Release verwendet intern seinen fest einkompilierten Renderer.
  Das Startprofil wird neu erstellt, `Spiel/saves` bleibt erhalten.

## Phasen 2 und 3 in LANcade

Der Spielmodus **Gemeinsame Welt · SNES** nutzt `Cartridge.cs` mit einem eigenen
`World.cs`-Prozess pro Platz. Die ersten 1990 Bilder wählen per Controller ein
neues Spiel und schließen den Einleitungstext. Ein Prozess wartet zwischen
zwei Bildern auf das Steuerwort des Servers. Der Server vergleicht die
Ereignisse aller aktiven Plätze für dasselbe Bild und verteilt nur permanente
Kartenänderungen. Die Übernahme wartet auf eine ruhende Karte.

In der Entwicklungsumgebung erzeugt `node build/jumpprix-world.cjs` die
Brücke aus dem lokalen Phase-1-Kern. Alternativ kann `LANCADE_SNES9X` auf
dieselbe DLL mit beiliegender LICENSE zeigen. Beim Paketbau wird die
Brücke automatisch erstellt, wenn der Kern vorhanden ist. Die EXE enthält
dann den Kern und den Lizenztext. Die ROM wird nur am Host geöffnet.

- `node --test tests/jumpprix-world.test.mjs` prüft Kartendaten, Ziele, Wertung,
  Beitritt und Rangfolge. Mit lokaler ROM und Brücke laufen zusätzlich zwei
  Konsolen. Die Prüfsummen für die Bilder 1991 bis 6250 und den zugehörigen
  Stereoton stammen aus einem separaten Lauf von `reference.py` mit den
  Eingaben in `tests/jumpprix-phase1/input.txt` und demselben Snes9x-Kern.
- `node tests/jumpprix-phase1/world.cjs runtime/LANcade.exe` startet die
  gepackte Anwendung mit Chrome und Playwright, prüft den späten Beitritt
  und spielt per Tastatur und emulierter Touch-Eingabe. Ohne EXE-Pfad
  läuft der Test mit dem Entwicklungsserver.

## Phase 1 bauen und prüfen

In PowerShell vom Projektstamm aus ausführen.

```powershell
./build/jumpprix-phase1/Build.ps1
python -B tests/jumpprix-phase1/check.py 'Privatarchiv\Quellen\Super Mario World (USA).sfc'
```

Der lokale Build nutzt den .NET-Framework-Compiler und das per SHA-256
geprüfte Windows-ZIP der Recompilation. Mit `-Archive` lässt sich ein
vorhandenes ZIP angeben. Der zweite Startweg benötigt zusätzlich den
vorhandenen x64-Libretro-Kern aus `out/kart95-snes/snes9x_libretro.dll`
oder denselben Build über `-Snes9x`. Dieser Ordner wird nur gelesen.
Die [Snes9x-Lizenz](https://github.com/libretro/snes9x/blob/master/LICENSE)
und das Windows-Paket werden lokal zwischengespeichert. Die ROM wird
ausschließlich zur Laufzeit geöffnet. Ihr SHA-256-Wert muss dem Eintrag
in [rom_identity.txt](https://github.com/mstan/SuperMarioWorldRecomp/blob/v0.15.17/rom_identity.txt)
entsprechen.

Der Test benötigt Python ab 3.11, Pillow und NumPy. Er spielt dieselbe
Eingabefolge vom Kaltstart bis Yoshi’s Island 3 ab und lädt beide
Spielstände erneut. Für den direkten Modus vergleicht er jedes Rohbild,
den PCM-Datenstrom vor der Geräteausgabe und den Speicherinhalt mit
einem separaten Python-Aufruf derselben Snes9x-Bibliothek. Das prüft
den Host und die Eingabeübergabe. Ein Hardwarevergleich mit einem
physischen SNES und ein kompletter Durchlauf aller Ausgänge stehen aus.

Für die Recompilation prüft der Test bekannte Bildstände und vergleicht
jedes 25. Bild mit Snes9x bei gleicher Bildnummer in 15-Bit-Farbe.
Unterschiede in der Ladezeit können ganze Bildfolgen verschieben.
Die Anzahl abweichender Bilder ist deshalb kein Maß für die grafische
Qualität. Im Test bleibt Mario in der Recompilation beim Zieleinlauf
auf Yoshi, in Snes9x erreicht er das Ziel zu Fuß. Die Vergleichsbilder
und die Messwerte stehen lokal in `Phase-1/Pruefung/`.
