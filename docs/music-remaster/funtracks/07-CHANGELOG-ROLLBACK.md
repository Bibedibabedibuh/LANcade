# Turbo Rally · Änderungen und Wiederherstellung

## Integration

- [Musikdateien](../../../resources/turbo-rally/music/) 2 bis 7 ersetzt, [Paket-Hashes](../../../resources/turbo-rally/sha256.json) und [Credits](../../../resources/turbo-rally/NOTICES.txt) aktualisiert. Der [Paketimport](../../../tools/funtracks/stage-release.cjs) bewahrt die geprüften Titel beim erneuten Staging. Das [Entwicklungssetup für macOS](../../../app/games/funtracks/engine.mjs) bezieht die Musik aus dem gleichen Paket. Am [Mixer](../../../app/public/funtracks/audio.js) wurde nur ein Kommentar angepasst.
- [Spieldokumentation](../../Fun-Tracks.md), [Regressionstests](../../../tests/funtracks-music.test.mjs), [Mastering](../../../tools/funtracks/music-master.py) und diese Dokumentation ergänzt. Die Master und MP3-Dateien bleiben [lokal](../../../out/funtracks/music-remaster/master/). Die ausgewählten Stereo-Takes stehen unter out/funtracks/music-remaster/production. Über die Umgebungsvariable FFMPEG und Python mit NumPy lässt sich vom Projektstamm aus das Mastering erneut ausführen. Es überschreibt die lokalen Arbeitsausgaben. Die Übernahme ins Paket ist ein separater Schritt. Re-Encodes können andere Container-Hashes ergeben.
- Lokale Builds für Windows und Android, keine Veröffentlichung. Keine weiteren Spiele oder gemeinsamen Audio-Bänke geändert.

## Gesicherter Stand

[Backup mit 19 Prüfsummen](../../../out/funtracks/music-remaster/original/backup.json) vom 31.12.2026 vor der Integration. Die Sicherung enthält auch den lokalen Stand außerhalb von Git. Vor einer Bereinigung des ignorierten out-Verzeichnisses den Ordner music-remaster einschließlich Master, Belegen, Produktion und Sicherung privat erhalten.

## Rückweg

1. Im Projektstamm mit `node out/funtracks/music-remaster/rollback.cjs` die Rücksicherung in einer separaten Kopie testen. Die Probe auf diesem Stand war erfolgreich. Alle 19 Sicherungen und zwölf wiederhergestellte Dateien wurden per SHA-256 geprüft.
2. Nur für einen gewünschten Rollback das Spiel und parallele Builds beenden, den aktuellen Stand sichern und `node out/funtracks/music-remaster/rollback.cjs --apply` ausführen. Das [lokale Werkzeug](../../../out/funtracks/music-remaster/rollback.cjs) vergleicht vor dem Schreiben alle zwölf Zielpfade mit den [Integrations-Hashes](../../../out/funtracks/music-remaster/remaster.sha256.json). Bei späteren Änderungen die betroffenen Dateien einzeln abgleichen. Der Kopiervorgang ist nicht transaktional.
3. Wiederhergestellt werden sechs Ogg-Dateien, Prüfsummen und Credits, Engine, Audiokommentar, Paketimport und Fun-Tracks.md. Die neu hinzugekommenen Musiktests, das Mastering-Werkzeug und die Nachweise bleiben zur Nachvollziehbarkeit erhalten. Die Zeitgrenze für den neuen Titel 3 im Musiktest gilt nur für die neue Fassung. Bei dauerhafter Rückkehr zum Altstand diesen Test auf die Originaldauern umstellen.
4. Mit `node build/turbo-rally.cjs` den Paketstand prüfen, Windows per `./Build.ps1` neu bauen und aus runtime testen. Bei Android `./android/Build.ps1 -Release -TestOffline` und die Paketprüfung auf genau die erzeugte APK anwenden. Bestehende Builds ändern sich durch das Zurückspielen der Quellen allein nicht.
