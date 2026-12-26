# Gemeinsame Spielelobby und Siegerehrung

Neue Spiele verwenden beide gemeinsamen Oberflächen. Das Spiel liefert seine Optionen, Grafiken, Spieler und Ergebnisse. Das Framework übernimmt die Anordnung, die gemeinsamen Aktionen und den Wechsel zwischen Lobby, Runde und Siegerehrung.

Als durchgängiges Beispiel eignen sich [Tank Tantrum im Browser](../app/public/rohrkrepierer/client.js) und [das zugehörige Servermodul](../app/games/rohrkrepierer/index.mjs). [Castle Carnage](../app/public/castle/client.js) zeigt eine eigene Heldenwahl und serverbestätigte Einstellungen.

## 1. Spielelobby

### Spiel registrieren

1. Verwende dieselbe Kennung unter `app/games/<id>/`, `app/public/<id>/`, in `games.set` in [server.mjs](../app/server.mjs), auf der Spielkarte mit `data-game` und am Spiel-Body mit `data-ui`. Ergänze Titel, Genre, Spielerzahl und Titelbild in [index.html](../app/public/index.html) und [lobby.js](../app/public/lobby.js).
2. Lade `/language.js`, `/ui.css` und `/ui.js` wie im [HTML-Beispiel](../app/public/rohrkrepierer/index.html). Verwende `<body class="lc-ui" data-ui="…">`, eine Lobby mit `class="lc-setup"` und genau einen Startknopf mit `class="lc-start"`. Zeige die Lobby über `hidden` an und blende sie beim Spielstart aus. [start-menu.js](../app/public/start-menu.js) beobachtet den Wechsel.
3. Ergänze einen Eintrag in [room-layout.js](../app/public/room-layout.js). Die Selektoren verweisen auf die vorhandenen Elemente. Das Framework verschiebt sie samt Ereignisbehandlung. Eine weitere Kopie würde IDs und Eingaben verdoppeln.

Beispiel für einen Eintrag in `rooms` mit eigenen IDs im Spiel-HTML

```js
beispiel: {
  pane: '#setup',
  goal: 'Erreiche als Erstes das Ziel.',
  tip: 'Sammle unterwegs Sterne für zusätzliche Punkte.',
  game: '#course',
  rules: '#roundLimit',
  choice: '#vehiclePicker',
  players: '#botControls,#roster',
  footer: '#waiting'
}
```

| Bereich | Was das Spiel liefert |
| --- | --- |
| `pane`, optional `base` | Äußere Lobby und gegebenenfalls innerer Container. Bei abweichendem Sichtbarkeitswechsel `visible` verwenden. Bei neu erzeugtem Inhalt `dynamic` wie bei Jetoni verwenden. |
| `game` | Grundoptionen und Vorschauen unter **Einstellungen**. |
| `rules` | Änderbare Zusatzregeln unter **Regeln**. Bei festen Regeln auf die Hilfe verweisen. |
| `choice` | Persönliche Auswahl wie Figur, Fahrzeug oder Empfindlichkeit unter **Deine Einstellungen**. Der Host ist ebenfalls Spieler. |
| `players` | Teilnehmer, Teams, Bot-Stärke und Bot-Aktionen unter **Spieler**. |
| `footer` | Aktuelle Startvoraussetzungen und spielabhängige Warnungen. |
| `goal`, `tip` | Kurzes Ziel neben dem Titelbild und der Einstieg in die Hilfe. |

Für eigene Zustandsmodelle `custom: true` wählen, [roomMenu](../app/public/room-menu.js) mit den vorhandenen DOM-Knoten aufrufen und nach jedem bestätigten Zustand `update(host, values, count, blocked)` ausführen. Beim Ersetzen der Ansicht `dispose()` aufrufen. Bei einer verspäteten Initialisierung den Wechsel über `lancaderoommenu` melden.

### Darstellung und Bedienung

- Ab 960 × 520 Pixeln verfügbarer Spielfläche stehen die drei Spalten nebeneinander. In kleineren Ansichten bleiben sie in gleicher Reihenfolge untereinander erreichbar. **Spieler** springt dort zur Liste.
- Auf breiten Bildschirmen stehen Genre, Titel, Spielerzahl und Kurzbeschreibung rechtsbündig unten links vor dem abgedunkelten Bild. Das Seitenmenü beginnt 8 Pixel unter der Unterkante der linken Überschrift. Sein Hintergrund geht ohne Trennlinie in die erste Spalte über.
- Nur die linke Spalte wechselt zwischen **Einstellungen**, **Regeln** und **Hilfe**. Ihre Überschrift folgt dem aktiven Tab. Alle Spalten übernehmen Flächen, Innenabstände, Trennlinien, Typografie, Fokus und Buttonzustände aus [room-menu.css](../app/public/room-menu.css). Begrenze Spiel-CSS auf eigene Komponenten. Prüfe besonders Regeln für `section`, `aside` und `button`.
- Unter **Hilfe** stehen Tastenbelegung und Musik nebeneinander. [room-tools.js](../app/public/room-tools.js) verbindet die Originalsteuerung mit den gemeinsamen Symbolen. Verwende `button#audio` oder `button#sound` oder ergänze `audioSelector`. Das Symbol bleibt bei jedem Zustand zentriert. Die Belegung für Tastatur und Gamepad gehört in [keys.js](../app/public/keys.js) und den über das Tastatursymbol oder F2 erreichbaren Dialog. Keine Belegungslisten in der mittleren Spalte.
- Respektiere die Systemeinstellung `prefers-reduced-motion` und bestehende Nutzerpräferenzen. Verzichte auf eigene Schaltflächen für „Effekte reduzieren“. Spielabhängige Inhaltsfilter bleiben eigenständige Optionen.
- Nutze für jede Spielerzeile einen Selektor in `rosterRows` in [room-menu.js](../app/public/room-menu.js) und eine stabile Spieler-ID über `data-room-player` oder `data-lc-player`. Nutze `party.portrait`, `party.tintName` und `party.playerColor` für die gewählte Farbe oder die Profilfarbe aus LANDashboard. Die linke Markierung ist bei Bereitschaft grün, sonst gelb. Bots haben keine Bereitschaftsmarkierung.

### Optionen, Rechte und Hinweise

1. Ergänze je Option genau einen Eintrag in einem der Kataloge [Arcade](../app/public/options-arcade.js), [Kampf](../app/public/options-battle.js) oder [Rennen](../app/public/options-race.js). Das Format ist `[Selektor, Titel DE, Hilfe DE, Titel EN, Hilfe EN]`. Ordne dynamische Erklärungen in [room-help.js](../app/public/room-help.js) den Bereichen `play`, `mode` oder `extra` zu. Ergänze die weiteren Texte in [english.js](../app/public/english.js). Hinweise auf fehlende Gegner oder fehlende Bereitschaft erscheinen nur einmal.
2. Hinterlege die serverseitigen Standardwerte in `nativePresets` in [room-settings.js](../app/public/room-settings.js). Verwende `fields` für Eingabefelder, `groups` für Button-Gruppen und `radios` für Optionsfelder. Zusammengesetzte Werte können über `registerRoomSettings(id, {defaults, read, apply, cancel})` angebunden werden. Prüfe abhängige Werte nach jeder Serverantwort.
3. **Standard** und **Letzte Runde** betreffen die Spielregeln. Persönliche Optionen, Namen, Bots und Sitzverteilung bleiben getrennt. Auch ein Start per Tastatur oder Gamepad muss denselben Startpfad auslösen. Bei einem eigenen Startpfad meldet `lancaderoundrequest` am Startknopf den Startversuch.
4. Nur die Raumleitung ändert die gemeinsamen Einstellungen, verwaltet Bots und startet. Nutze [bot-controls.js](../app/public/bot-controls.js) mit `botControls` oder `rosterBots`. Gäste sehen die Regeln und bearbeiten ihren eigenen Spieler. Zuschauer stimmen nicht ab. Der Server prüft jede Aktion, die Belegung, zulässige Werte und Startbedingungen einschließlich `beforeStart`.
5. Nutze den gemeinsamen Bereitschaftsstreifen aus [lobby.js](../app/public/lobby.js). **Alle bereitstellen** setzt die Stimmen und startet keine Runde. Eine Änderung der Teilnehmer, ein Verbindungswechsel oder der Wechsel der Raumleitung darf keine fremde Stimme übernehmen.

## 2. Siegerehrung

### Server

- Lege pro Spielraum eine [Presentation](../app/presentation.mjs) mit `new Presentation(session)` an. Ermittle Rangfolge, Gleichstände und Auszeichnungen auf dem Server. Titel ohne Einfluss auf das Ergebnis haben `points: 0` und `honor: true`.
- Starte die Anzeige einmal pro Ergebnis mit `show.begin(count, awards, notify)`. Veröffentliche den ersten Stand und sende danach bei jeder Änderung `report: show.snapshot()` zusammen mit den Ergebnisdaten. Auch neu verbundene Clients erhalten den aktuellen Stand. `notify` veröffentlicht den aktualisierten Zustand.
- Leite `skipReport`, `nextAward` und `finishReport` an `show.handle(msg, isHost, isParticipant)` weiter. Bestimme beide Rechte anhand der Verbindung. Runde und Schritt schützen vor alten und doppelten Befehlen. Überspringen verändert die Wertung nicht.
- Übergib beim Abschluss `presentationDone: show.finished` an `onResult`. In Party-Sessions wartet der Ablauf auf die gemeinsame Anzeige. Zwischenergebnisse innerhalb einer Partie verwenden bei Bedarf `settle: false`. Beende Timer mit `show.stop()` beim Verlassen, Zurücksetzen oder Neustart.
- Entscheide, ob die Revanche direkt startet oder erst zur Aufstellung führt. Für die Rückkehr zur Aufstellung ergänze `setupFirst` in [readiness.mjs](../app/readiness.mjs). Bei direkter Revanche gelten dieselben serverseitigen Startbedingungen wie für die erste Runde.

### Client

Lege die Ansicht einmal an. Bei bereits feststehendem Endstand eignet sich `gameReport` aus [ceremony.js](../app/public/ceremony.js). Das folgende Beispiel setzt die vorhandenen Spielvariablen und Funktionen für den Raum voraus.

```js
import {gameReport} from '/ceremony.js'
const podium = gameReport('Beispiel')

function renderResult(state, host, ownId, send, start) {
  if (state.phase !== 'finished') {
    podium.stop()
    return
  }
  const rows = state.ranking.map(p => ({
    id: p.id, name: p.name, rank: p.rank, own: p.id === ownId,
    values: [p.stars, p.time, p.points]
  }))
  podium.present({
    host, session: state.session, report: state.report, rows, send,
    columns: ['Sterne', 'Zeit', 'Punkte'],
    again: host && start, againLabel: 'Revanche',
    back: host && (() => send({type: 'lobby'})), backLabel: 'Aufstellung'
  })
}
```

- Für eine Rangfolge, die sich mit der Vergabe von Titeln ändert, verwende `ceremony(...).update(...)` mit `rank(paid, done)`. [Galaxy Brawl](../app/public/galaxy/client.js) zeigt diese Variante. Einträge brauchen eine eindeutige ID, den Namen, Rang und Werte passend zu den Spalten. Weicht die Spiel-ID von der Profil-ID ab, setze `partyId`. Eine Auszeichnung enthält `id`, `name`, `goal`, `result` und `points`.
- Die gemeinsame Ansicht führt durch Plätze, Titel und Endstand. Rangliste, Auszeichnungen, Statistikdialog und untere Aktionsleiste verwenden [ceremony.css](../app/public/ceremony.css). Verwende `stats`, `summary`, `onStep` und `onCue` für spielbezogene Ergänzungen.
- Bei direkter Revanche sitzt der Bereitschaftsstreifen in `.lc-result-ready` innerhalb von `.lc-actions`. Das Framework verschiebt ihn beim Wechsel der Ansicht. Es gibt genau einen Streifen. Zuschauer, Party-Sessions und Spiele mit Rückkehr zur Aufstellung erhalten am Endstand keine Revanche-Abstimmung.
- Teilnehmer dürfen nach der Freigabe weiterblättern. Nur die Raumleitung darf im freien Spiel überspringen. Sitzungen wechseln auch ohne Eingaben automatisch weiter. Bei der Rückkehr zur Lobby müssen Fokus, Eingaben und Bereitschaft wieder funktionieren.

## 3. Abnahme eines neuen Spiels

Erweitere die erwartete Spielezahl und die spielbezogenen Ausnahmen in den Tests beim Hinzufügen eines Titels. Prüfe mit Host, Gast und Zuschauer, in Deutsch und Englisch, bei breitem und schmalem Fenster. Teste eine vollständige Runde, Gleichstand, leere Auszeichnungsliste, Wiederverbindung, Leitungswechsel, Statistik, Revanche und Session-Fortschritt.

Aus dem Projektverzeichnis mit Node.js, Playwright und Chrome

```powershell
node --test tests/room-options.test.mjs tests/readiness.test.mjs tests/presentation.test.mjs
$env:LC_ALL_ROOMS = '1'
./Build.ps1
node tests/game-launchers.cjs ./runtime/LANcade.exe
node tests/room-ready-browser.cjs ./runtime/LANcade.exe
node tests/room-settings-browser.cjs ./runtime/LANcade.exe
node tests/ceremony-rooms.cjs ./runtime/LANcade.exe
node tests/ceremony-browser.cjs ./runtime/LANcade.exe
node tests/desktop.cjs ./runtime/LANcade.exe
```

Ergänze einen echten Rundentest für den neuen Titel. Prüfe Dateiversion und Anleitung gemäß [Projektregeln](../AGENTS.md). Die Runtime bleibt lokal.
