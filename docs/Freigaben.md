# LANcade · Freigabestand für die Paketierung

Paketstand 1.34.0. Die [Projektfreigabe](../AGENTS.md#veröffentlichungen) für die öffentliche Weiterverteilung mit LANcade umfasst die elf Titel aus „Neon Nights“ sowie die Aufnahmen für Trigger Squad und Galaxy Brawl. Die gemeinsamen Builds prüfen die Dateiinhalte gegen `build/audio-sha256.json`.

| Bereich | Umfang |
| --- | --- |
| [Party-Lobby](../app/public/lobby-tracks.js) | Elf Titel aus „Neon Nights“ in `app/public/party-music/` |
| [Trigger Squad](../app/public/triggerfriends/sound-bank.js) | 175 WAV-Dateien in `app/public/triggerfriends/audio/` und die separate `foley.wav` |
| [Galaxy Brawl](../app/public/galaxy/local-audio.js) | 14 Raptor-Musikstücke und 13 Effekte in `app/public/galaxy/raptor-local/` |

Windows- und Android-Builds prüfen dieselben 214 Dateien. Das ursprüngliche Raptor-Archiv bleibt außerhalb der Veröffentlichung.

### Titelliste der Party-Lobby

Die sieben Synthwave- und vier Vaporwave-Aufnahmen von „Neon Nights“ ersetzen „Jazz Lounge“, die bisherigen Titel und deren Jazzfassungen. Beide Fassungen von „Midnight Cadence“ gehören zur freigegebenen Auswahl.

| Dateistamm | Titel | Musikrichtung |
| --- | --- | --- |
| night-flight-cadence | Night Flight Cadence | Synthwave |
| mall-afterglow | Mall Afterglow | Vaporwave |
| sunset-vector | Sunset Vector | Synthwave |
| midnight-asphalt | Midnight Asphalt | Synthwave |
| arcade-horizon | Arcade Horizon | Synthwave |
| midnight-pursuit | Midnight Pursuit | Synthwave |
| mall-after-hours | Mall After Hours | Vaporwave |
| sunlit-return | Sunlit Return | Synthwave |
| midnight-cadence-synthwave | Midnight Cadence | Synthwave |
| midnight-marina | Midnight Marina | Vaporwave |
| midnight-cadence-vaporwave | Midnight Cadence | Vaporwave |

## Dokumentierte Angaben

- [Clan Wars](Kronenkrawall.md) · Der Projektinhaber bestätigt für die mitgelieferten Ressourcen aus dem bereitgestellten web-coc-Archiv die öffentliche Weiterverteilung der Grafiken, Musik und Soundeffekte mit LANcade über GitHub. Das Quellarchiv bleibt ausgeschlossen.

- [Turbo Rally](Fun-Tracks.md) · Der Projektinhaber bestätigt die öffentliche Weiterverteilung der Ignition- bzw. Bleifuß-Fun-Assets inklusive Originalmusik sowie die persönliche Weitergabefreigabe des Programmierers für den Simulationscode. Die verwendeten Bibliothekshinweise liegen in [NOTICES.txt](../resources/turbo-rally/NOTICES.txt).
- Projektregeln · Die bereits bereitgestellten Spielressourcen von Jump Prix, Castle Carnage und Super Kart ’95 einschließlich Classic und Horizons sind für die Veröffentlichung mit LANcade als freigegeben vermerkt.
- [Jump Prix](../app/jumpprix-pack/NOTICE.txt) · Für die eingebundene Recomp-Software sind die Bedingungen der [PolyForm Noncommercial License 1.0.0](https://polyformproject.org/licenses/noncommercial/1.0.0) und die beigefügten Hinweise zu beachten. Die Lizenztexte werden in beiden Builds mitgeliefert.
