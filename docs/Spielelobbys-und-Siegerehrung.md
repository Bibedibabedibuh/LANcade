# Gemeinsame Spielelobby und Siegerehrung

Neue Spiele verwenden beide gemeinsamen Oberflächen. Das Spiel liefert seine Optionen, Grafiken, Spieler und Ergebnisse. Das Framework übernimmt die Anordnung, die gemeinsamen Aktionen und den Wechsel zwischen Lobby, Runde und Siegerehrung.

Als durchgängiges Beispiel eignen sich [Tank Tantrum im Browser](../app/public/rohrkrepierer/client.js) und [das zugehörige Servermodul](../app/games/rohrkrepierer/index.mjs). [Castle Carnage](../app/public/castle/client.js) zeigt eine eigene Heldenwahl und serverbestätigte Einstellungen.

## 1. Spielelobby

### Tastenbelegung

In jeder Spielelobby öffnet **Tastenbelegung** über den Button oder F2 nur die Belegung des aktiven Spiels. Alle verfügbaren Geräte und Spielphasen dieses Spiels bleiben auswählbar. Die vollständige Spieleauswahl gibt es in der Party-Lobby unter **Tasten**. Verwende dafür den gemeinsamen Dialog aus [keys.js](../app/public/keys.js).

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
| `rules` | Zusatzregeln im passenden Umfang. Die Platzierung übernimmt das Host-Layout. |
| `choice` | Persönliche Auswahl wie Figur, Fahrzeug oder Empfindlichkeit unter **Deine Einstellungen**. Der Host ist ebenfalls Spieler. |
| `players` | Teilnehmer, Teams, Bot-Stärke und Bot-Aktionen unter **Spieler**. |
| `footer` | Aktuelle Startvoraussetzungen und spielabhängige Warnungen. |
| `goal`, `tip` | Kurzes Ziel neben dem Titelbild und optional ein zusätzlicher Spieltipp. |

### Aufbau der Host-Spalte

Trage das Spiel in [host-layout.js](../app/public/host-layout.js) ein. Ordne zuerst Modus und Teams, dann Karte oder Strecke mit Vorschau, danach Ziel, Dauer und Startwerte an. Erklärungen gehören in die Hilfe. Direkte Startwarnungen bleiben bei der betroffenen Entscheidung oder beim Start.

Bei Galaxy Brawl wählt die Raumleitung zuerst den Startsektor, danach den Spielmodus und die Parameter. Die Sektorvorschau ist ab 1200 Pixeln Fensterbreite beim Betreten geöffnet. Gäste können die Vorschau auf- und zuklappen.

| Variante | Einsatz | Beispiele |
| --- | --- | --- |
| `inline` | Kurze Zusatzoptionen direkt bei der Grundauswahl | Galopp Blitz, Kickring, Toybox TNT, Galaxy Brawl |
| `group` | Zusatzregeln unter einer festen Überschrift mit direkt sichtbaren Feldern | Pogo Rush, Tank Tantrum |
| `tab` | Mehrere eigene Themen oder ein umfangreicher Editor rechtfertigen **Regeln** | Aim Gott, Brickstorm, Cable Clash, Castle Carnage, Super Kart ’95, Trigger Squad |
| `fixed` | Feste Spielfakten, ohne leeren Regel-Tab | Tauziehen |

Verschiebe die ursprünglichen Felder nach dem Aufbau der Hilfe. Behalte IDs, Eventhandler, Gültigkeitsprüfungen und Serverzuständigkeit bei. Bei dynamisch gerenderten Gruppen bleiben die Container bestehen. Nutze `host-title`, `host-fields` und `host-fold` für Zwischenüberschriften, Feldgruppen und aufklappbare Inhalte. Halte den Zustand von Vorschauen, Zählern und abhängigen Gruppen auch für Gäste aktuell. Lokale Ansichtswahlen wie die Wettervorschau dürfen Gäste bedienen. Gruppenaktionen ändern nur freigegebene Felder. Beim Zurücksetzen bleibt der aktive Tab erhalten.

Für eigene Zustandsmodelle `custom: true` wählen, [roomMenu](../app/public/room-menu.js) mit den vorhandenen DOM-Knoten aufrufen und nach jedem bestätigten Zustand `update(host, values, count, blocked)` ausführen. Beim Ersetzen der Ansicht `dispose()` aufrufen. Bei einer verspäteten Initialisierung den Wechsel über `lancaderoommenu` melden.

### Darstellung und Bedienung

Unter Tastenbelegung und Musik bindet [room-tools.js](../app/public/room-tools.js) die [Spielbewertung](../app/public/room-rating.js) einmal pro Lobby ein. Host und Gäste können nur mit einem angemeldeten LANdash-Konto bewerten. Zuschauer und lokale Profile sehen den Durchschnitt und die Stimmenzahl. Die Namen der Bewertenden sind nur mit gültiger Anmeldung sichtbar.

[game-ratings.mjs](../app/game-ratings.mjs) zählt pro Spiel eine Stimme je LANdash-Konto. Das gemeinsame Tabmenü bietet vor der ersten Stimme **Jetzt bewerten!** und fünf Sterne. Ein Klick auf den Durchschnitt öffnet die Auswahl erneut. Spielkarten und Spielräume verwenden denselben [LANdash-Durchschnitt](LANDashboard.md#gemeinsamer-bewertungsstand) mit der Anzahl der Stimmen in Klammern. Bei verbundenem Profil zeigt der Tooltip im Spielraum die Nicknames der Bewertenden. Angemeldete Spieler sehen diese auch auf den Spielkarten. Solange kein globaler Stand vorliegt, zählen für den lokalen Durchschnitt nur Profilstimmen.

Bei der Rückkehr zur Party-Lobby fragt LANcade nach einer Bewertung, wenn der Spieler bei LANdash angemeldet ist, bei diesem Besuch mitgespielt und noch keine Stimme abgegeben hat. **Später** und Escape schließen die Frage ohne Wertung. Sie erscheint frühestens nach dem nächsten Mitspielen erneut. Zuschauer, reine Menübesuche und automatische Rundenwechsel in einer Party-Session bleiben ohne Abfrage. Der Server erkennt die Teilnahme in der Phase `running` über `playerIds` oder `portraitKeys`. Prüfe den Ablauf mit `tests/exit-rating.cjs`.

Der Windows-Host speichert die Bewertungen mit Anzeigenamen lokal unter `%LOCALAPPDATA%\LANcade\ratings.json` und synchronisiert Profilstimmen über [LANdash](LANDashboard.md#persönliche-spielbewertungen). Testserver und der eigenständige Handheld-Server halten lokale Stimmen im Arbeitsspeicher. Raumwechsel, Standardwerte und Revanchen setzen keine Stimmen zurück. Prüfe neue Lobbys mit `tests/room-host-layout.cjs`, die Sichtbarkeit mit `tests/guest-boundary.test.mjs` und die Speicherung mit `tests/game-ratings.test.mjs`.

- Ab 960 × 520 Pixeln verfügbarer Spielfläche stehen die drei Spalten nebeneinander. In kleineren Ansichten bleiben sie in gleicher Reihenfolge untereinander erreichbar. **Spieler** springt dort zur Liste.
- Auf breiten Bildschirmen stehen Genre, Titel, Spielerzahl und Kurzbeschreibung rechtsbündig unten links vor dem abgedunkelten Bild. Das Seitenmenü beginnt 8 Pixel unter der Unterkante der linken Überschrift. Sein Hintergrund geht ohne Trennlinie in die erste Spalte über.
- Nur die linke Spalte wechselt zwischen **Einstellungen**, gegebenenfalls **Regeln** und **Hilfe**. Ihre Überschrift folgt dem aktiven Tab. Alle Spalten übernehmen Flächen, Innenabstände, Trennlinien, Typografie, Fokus und Buttonzustände aus [room-menu.css](../app/public/room-menu.css). Begrenze Spiel-CSS auf eigene Komponenten. Prüfe besonders Regeln für `section`, `aside` und `button`.
- Unter **Hilfe** stehen Tastenbelegung und Lobbymusik nebeneinander. [room-tools.js](../app/public/room-tools.js) stellt die Originalsteuerung bei Rundenbeginn wieder her. [room-music.js](../app/public/room-music.js) speichert die Musikwahl je Spiel und Gerät. Spiele mit eigener Audio-Engine in `nativeRoomMusic` eintragen und `lancaderoommusic` am Musikkanal auswerten. `true` startet die Lobbymusik, `false` pausiert sie und `null` übergibt die Steuerung ans Spiel. Effekte laufen unabhängig davon. Für jedes andere Spiel ein eigenes Thema in [room-themes.js](../app/public/room-themes.js) anlegen. [room-score.js](../app/public/room-score.js) spielt es offline ab. Die Sammlung „Neon Nights“ ist der Party-Lobby vorbehalten. Verwende `button#audio` oder `button#sound` oder ergänze `audioSelector`. Das Symbol bleibt bei jedem Zustand zentriert. Die Belegung für Tastatur und Gamepad gehört in [keys.js](../app/public/keys.js) und den über das Tastatursymbol oder F2 erreichbaren Dialog. Keine Belegungslisten in der mittleren Spalte.
- Die Toolbar steuert unter **Grafik → Grafische Effekte** die Darstellung aller Spiele pro lokalem Profil. Ohne eigene Auswahl gilt `prefers-reduced-motion`. Lade `/ui.js` vor dem Spielmodul. Lies beim Zeichnen `window.LANcadeMotion.matches` oder reagiere auf dessen `change`-Ereignis. CSS nutzt `html[data-reduced-effects]`. Vermeide eigene Effektschalter und gespeicherte Einzelwerte. Reduziere Kamerabeben, Lichtblitze und dekorative Bewegung, erhalte spielrelevante Signale, Dauer und Sichtbehinderungen. Inhaltsfilter, Audio und Spielregeln bleiben eigenständig.
- Im dreispaltigen Layout bleiben Überschriften und untere Aktionen sichtbar. Scrolle für die persönlichen Optionen ausschließlich `.room-personal-body`. Der persönliche Standardknopf bleibt direkt in `.room-choice`. Nutze für längere Figurenlisten `.personal-gallery` mit der aktuellen Auswahl in der Zusammenfassung.
- Pflege die Spielmodi für Auswahlhilfen und den Hilfe-Tab gemeinsam in [room-modes.js](../app/public/room-modes.js). [ui.js](../app/public/ui.js) zeigt beim geschlossenen Feld die aktive Wahl und bei geöffneter Liste die einzelne Zeile. Prüfe Maus, Pfeiltasten und die gesperrte Gastansicht in [room-host-layout.cjs](../tests/room-host-layout.cjs).
- Für die persönliche Rennansicht zeichnet [Mini Motocross](../app/public/motocross/scene.js) Landschaft, Strecke und Motorräder mit den Zeichenfunktionen des Rennens. Vorschauen reagieren auf lokale Einstellungen und die bestätigte Streckenwahl, ohne den Spielzustand fortzuschreiben.
- Gemeinsame Karten und Feldvorschauen stehen bei den Host-Optionen. Verschiebe laufende Spielflächen in [room-tools.js](../app/public/room-tools.js) nur für die Dauer der Lobby und verwende beim Start den ursprünglichen DOM-Knoten. Lokale Zieltests, Figuren und Fahrzeuge bleiben in der persönlichen Spalte.
- Für Gäste und Zuschauer zeigt das Framework den Inhalt von **Einstellungen** und Regelbereiche mit Bedienelementen mit 50 % Deckkraft. Vermeide eine zweite Abdunklung einzelner gesperrter Felder. Überschriften der Spalten, Hilfe und persönliche Optionen behalten ihre volle Deckkraft.
- **Spieler** folgt dem Aufbau von Vector Fall. Zeige oben die belegten Plätze einschließlich Bots und die Kapazität des aktuellen Modus. Leere Plätze und Zuschauer zählen nicht mit. Die Bereitschaft zählt nur teilnehmende Menschen.
- Verwende für jedes neue Spiel [bot-controls.js](../app/public/bot-controls.js) mit genau einer gemeinsamen Botleiste. Unter der Spielerliste stehen Zähler, **+ Bot**, **− Bot** und **Auffüllen**. Direkter Nachfolger ist **Alle Bots entfernen**. Bei Pflichtplätzen gilt **Zusätzliche Bots entfernen**. Die Liste scrollt im dreispaltigen Layout unabhängig von der Botleiste. Danach folgen spielspezifische Aktionen und die Raumleitung. Bereitschaft und Start bleiben am unteren Rand.
- Übergib an `rosterBots` die unsortierte Serverliste, das Botmerkmal, die aktuelle Platzgrenze `capacity` einschließlich Menschen und die Sammelaktion `clear` oder einen bereits verdrahteten Knopf `clearButton`. `botControls` meldet die Sammelaktion als `onChange('clear')`, falls kein eigener `clearButton` existiert. Entferne alle zulässigen Bots in einer Serveraktion und erhalte die Mindestbesetzung. Verwende für individuelle Entfernung `removeBotButton` oder `botSeat` mit einem zugänglichen Namen und 30 × 30 px. Bei `botControls` bezeichnet `limit` dagegen die verfügbare Botanzahl. **− Bot** entfernt den zuletzt hinzugefügten Bot, auch wenn die sichtbare Liste nach Teams sortiert ist. Die Einzelentfernung verwendet die stabile Bot-ID. Nur die Raumleitung sieht die Aktionen, der Server prüft jede Änderung. Gäste und Zuschauer sehen die Werte ohne Bearbeitungsrecht.
- **Für jedes neue Spiel ist die individuelle Bot-Stärke Pflicht.** Für jeden regulären Bot gelten genau **Leicht**, **Mittel** und **Schwer** in dieser Reihenfolge (0, 1, 2). Nutze [bot-levels.js](../app/public/bot-levels.js) auch für Gäste und Ergebnisanzeigen. Verwende `botSeat` pro Zeile. Der erste Bot startet auf **Mittel**. Nur die Raumleitung darf vor dem Start die Stufe ändern. Prüfe Rolle, Phase, Bot-ID und Stufe auf dem Server. Zeige den bestätigten Wert bei Gästen und Zuschauern schreibgeschützt an. Erhalte die Zuordnung nach Einzelentfernung, Platztausch und Revanche. [createBotSkills](../app/bot-skills.mjs) verwaltet die Zuordnung für Spiele, die ihre Plätze bei jeder Aktualisierung neu erzeugen.
- Jede Stufe muss das Verhalten im Spiel messbar verändern. Nutze etwa Reaktionszeit, Zielwahl und Timing und halte Ressourcen, Physik und Spielregeln für alle gleich. Teste alle drei Stufen, die Weitergabe an neue Bots und die Ablehnung ungültiger Änderungen während der Runde. Der automatische Teamausgleich bei Gib ihm Tauziehen bleibt als **AUTO** gekennzeichnet und folgt dem gegnerischen Durchschnitt. Zusätzliche Felder bleiben in derselben Zeile. Chaos & Conquer nutzt zwölf Plätze mit Duell zu zweit, Einzel- oder Teamspiel ab drei Spielern, Platztausch und drei Stufen, Clan Wars zwölf Plätze mit automatischer Teamverteilung und denselben drei Stufen. Prüfe leere und volle Listen, die Stufenübernahme, einzelne und gemeinsame Entfernung sowie Teamwechsel mit Host und Gast.
- Vergib selbstironische Spielernamen für Bots zentral über [createBotNames](../app/bot-names.mjs). Jede Lobby besitzt eine Zuordnung von stabilen Bot-IDs zu eindeutigen Namen. Behalte sie bei Optionswechseln, beim Entfernen anderer Bots und bei Revanchen bei. Menschliche Namen haben Vorrang. Nutze in der Spielerliste, im Spiel und in der Siegerehrung denselben Anzeigenamen mit genau einem **BOT** davor. Für kurze HUD-Anzeigen gibt es [shortLabel](../app/public/bot-label.js). Technische Botmerkmale und IDs entscheiden weiterhin über Rechte, Wertung und LANdash-Zuordnung.
- Beim Hinzufügen und Auffüllen übernimmt der Server die einstellbaren Werte des letzten noch vorhandenen Bots. Ohne Vorgänger gelten die Startwerte. Kopiere nur die vorgesehenen Optionen. IDs, Namen und exklusive Figuren werden neu vergeben. Automatische Aufstellungen richten sich weiterhin nach dem Spielmodus.
- Stärke, Team, Handicap oder Figur gehören, soweit individuell einstellbar, in die jeweilige Zeile. Auch bei Super Kart ’95 und Turbo Rally bleibt die Stärke beim Fahrer. Prüfe gemischte Stufen nach Fahrer- und Partnerwechseln sowie über alle Läufe eines Cups. Eine zusätzliche globale Auswahl entfällt.
- Registriere den Zeilenselektor in `rows` und bei Bedarf den Namensselektor in `names` in [room-roster.js](../app/public/room-roster.js) und eine stabile Spieler-ID über `data-room-player` oder `data-lc-player`. Nutze `party.portrait`, `party.tintName` und `party.playerColor` für die gewählte Farbe oder die Profilfarbe aus LANDashboard. Die linke Markierung ist bei Bereitschaft grün, sonst gelb. Bots haben keine Bereitschaftsmarkierung.
- Spieler und Bots belegen in derselben Liste immer gleich hohe Plätze. Die gemeinsame Klasse `.room-member` verwendet 41 CSS-Pixel. Zwischen den Zeilen liegen 5 px. Links stehen der farbige Spielername und gegebenenfalls **· Du** oder **BOT** und der Botname. Die individuelle Stufe bleibt direkt als `.room-skill` erreichbar, rechts folgt die Einzelentfernung. Gäste verwenden für reine Werte `botLevelValue`. Der automatische Ausgleichsbot beim Tauziehen trägt die Kennzeichnung **AUTO**. Zusätzliche Optionen und Vorschauen öffnet `.room-seat-toggle` über den Namen per Maus, Tastatur oder Touch. Behalte die originalen `select`-Elemente als direkte Kinder mit sprechender Beschriftung. Richte Wert und Pfeil in einer gemeinsamen Zeile vertikal mittig aus. Die übrigen Plätze bleiben 41 Pixel hoch. Prüfe die Liste mit einem Spieler und mit voller Besetzung.

### Deine Einstellungen

- Definiere lokale Schalter, Auswahllisten, Regler und Porträtkarten in [personal-options.js](../app/public/personal-options.js). Gib die Beschriftung auf Deutsch und Englisch an. Der erste Listenwert ist der Standard. Halte die Reihenfolge gespeicherter Werte stabil.
- [personal-settings.js](../app/public/personal-settings.js) verwaltet die Auswahl je Spiel und lokalem Profil. **Standard** in der Mitte setzt nur die persönlichen Optionen zurück. Die linke Spalte speichert weiterhin ausschließlich gemeinsame Regeln. Bedienelemente für Musik und Tastenzuweisungen bleiben im Seitenmenü.
- Nutze für Vorschauen [personal-preview.js](../app/public/personal-preview.js). Binde jede Einstellung an die Darstellung der laufenden Partie an. Lokale Optionen dürfen weder Physik noch Wertung, Trefferflächen oder Rechte verändern. Bei gemeinsam sichtbaren Porträts nur einen gültigen Index für den eigenen Platz in der Lobby übertragen. Profilnamen bleiben für LANdash und Wertungen erhalten.
- Prüfe mit `node tests/room-personal.cjs` die mittlere Spalte für Host und Gast, schmale Fenster, Gastrechte und Rücksetzen. Mit `LC_TEST_PLAY=1` startet der Test auch Runden mit veränderten Werten. Als Argument akzeptiert er die lokale Windows-EXE.

### Optionen, Rechte und Hinweise

1. Verwende für Host und persönliche Einstellungen die gemeinsame Gestaltung in `@layer room-controls` aus [room-menu.css](../app/public/room-menu.css). Nutze Beschriftungen über Auswahlfeldern und linksbündige Checkboxen mit anklickbarem Label. Normale Felder sind 38 px hoch, Checkboxen 18 px groß. Buttons dürfen für mehrzeilige Beschriftungen wachsen. Grafische Auswahlkarten behalten ihr Seitenverhältnis.
1. Ergänze je Option genau einen Eintrag in einem der Kataloge [Arcade](../app/public/options-arcade.js), [Kampf](../app/public/options-battle.js) oder [Rennen](../app/public/options-race.js). Das Format ist `[Selektor, Titel DE, Hilfe DE, Titel EN, Hilfe EN, {group, modes, overview, live}]`. Gib für jede Option eine Gruppe aus `round`, `field`, `rules`, `extras`, `personal` oder `teams` an. Das optionale Feld `modes` enthält die passenden Schlüssel der Hauptauswahl. Eindeutige Sonderregeln einer anderen Variante erscheinen bei dieser Variante unter **Details**. Das Glossar erklärt die aktuelle Wahl. Verwende `overview: true`, wenn die Modusübersicht die Option erklärt. Verweise mit `live` auf die aktuelle Anzeige, wenn der Wert direkt mit seiner Erklärung erscheint. Beides vermeidet einen zweiten Eintrag im Glossar und erhält die Tooltips. Ergänze die weiteren Texte in [english.js](../app/public/english.js). Hinweise auf fehlende Gegner oder fehlende Bereitschaft erscheinen nur einmal.
2. Hinterlege die serverseitigen Standardwerte in `nativePresets` in [room-settings.js](../app/public/room-settings.js). Verwende `fields` für Eingabefelder, `groups` für Button-Gruppen und `radios` für Optionsfelder. Zusammengesetzte Werte können über `registerRoomSettings(id, {defaults, read, apply, cancel})` angebunden werden. Prüfe abhängige Werte nach jeder Serverantwort.
3. **Standard** und **Letzte Runde** betreffen die Spielregeln. Persönliche Optionen, Namen, Bots und Sitzverteilung bleiben getrennt. Auch ein Start per Tastatur oder Gamepad muss denselben Startpfad auslösen. Bei einem eigenen Startpfad meldet `lancaderoundrequest` am Startknopf den Startversuch.
4. Nur die Raumleitung ändert die gemeinsamen Einstellungen, verwaltet Bots und startet. Nutze [bot-controls.js](../app/public/bot-controls.js) mit `botControls` oder `rosterBots`. Gäste sehen die Regeln und bearbeiten ihren eigenen Spieler. Zuschauer stimmen nicht ab. Der Server prüft jede Aktion, die Belegung, zulässige Werte und Startbedingungen einschließlich `beforeStart`.
5. Nutze den gemeinsamen Bereitschaftsstreifen aus [lobby.js](../app/public/lobby.js). Der Button zeigt den eigenen, vom Server bestätigten Status über die Beschriftung und `aria-pressed` an. **Bereit?** erscheint mit leerem Kästchen auf gelber Fläche, **Bereit** mit Haken auf hellgrüner Fläche. Der Button bleibt in beiden Zuständen bedienbar. **Alle bereitstellen** setzt die Stimmen und startet keine Runde. Eine Änderung der Teilnehmer, ein Verbindungswechsel oder der Wechsel der Raumleitung darf keine fremde Stimme übernehmen.

### Rückkehr aus dem Spiel

**← Lobby** verlässt den Raum für die eigene Person. **← Spiellobby** führt die Raumleitung mit allen Teilnehmern in die Einstellungen desselben Spiels zurück. Während einer laufenden Runde muss die Raumleitung den Abbruch ohne Wertung bestätigen. Nach Rundenende bleibt das Ergebnis erhalten. In Party-Sessions steuert der Spielplan den Wechsel.

Jedes Spiel stellt serverseitig `returnToLobby()` bereit. Beende Simulation, Timer und Siegerehrung, erhalte die Verbindungen und Einstellungen und sende den neuen Zustand an alle. Verwende dafür denselben Rückweg wie nach der Siegerehrung. Der gemeinsame Server prüft Raumleitung, Tab und Rundenkennung und setzt die Bereitschaft zurück. Prüfe dies mit `tests/readiness.test.mjs` und `LC_RETURN_ROOMS=1` für `tests/room-ready-browser.cjs`.

### Verbindliche Hilfe für jedes neue Spiel

1. **So spielst du** bleibt sichtbar. Hinterlege in [room-guides.js](../app/public/room-guides.js) unter `intro` die deutsche und englische Fassung. Schreibe jeweils genau zwei kurze Sätze mit zusammen höchstens 30 Wörtern. Zusammen mit den aktiven Modus- und Formatbeschreibungen gelten maximal 45 Wörter pro Sprache. Erkläre zuerst die wichtigste Aktion und dann, wie sie sich auswirkt. Vermeide feste Tasten und modusspezifische Ausnahmen im Einstieg.
2. **Spielmodi** folgt direkt darunter. Der erste Selektor pro Spiel in `modeGroups` beschreibt die Hauptauswahl. Verwende stabile Werte aus `value` oder `data-mode`. Erkläre je Variante in einem Satz, was anders ist und wie man gewinnt. Das Framework übernimmt die Namen aus den Steuerelementen und zeigt die aktuelle Auswahl zuerst. Pro Gruppe ist zunächst genau eine Variante sichtbar. Die anderen stehen unter **Weitere Spielmodi** bzw. **Weitere Varianten** mit ihrer Anzahl. Bei einem Wechsel bleiben geöffnete Vergleiche erhalten. Es markiert die Auswahl über `selected` oder `aria-pressed` mit Häkchen und Text. Erhalte bei langen Listen die Gruppen der Auswahl. Die Hilfe bleibt für alle Rollen schreibgeschützt und vollständig lesbar.
3. Nutze bei festem **Spielformat** das Feld `format` mit Bezeichnung DE/EN und Beschreibung DE/EN. Erkläre echte Wertungsvarianten unter einem passenden Titel wie **Siegbedingungen**. Trenne unabhängige Spielziele wie bei Brickstorm. Zeige abhängige Formate nur beim passenden Modus wie bei Super Kart ’95.
4. **Wertung** und **Tipps und Tricks** sind die ersten aufklappbaren Abschnitte. Erkläre das Siegziel nur in der Modusbeschreibung. Ergänze unter der Wertung die Punkteberechnung oder Gleichstände unter `score` oder je Modus unter `scores`. Nutze `variants` für abweichende Mechaniken. Gib unter `tips` zwei bis drei konkrete Spieltipps. Erkläre Maus- und Touchgesten bei der jeweiligen Spieltechnik. Die Tasten- und Gamepadbelegung steht ausschließlich im eigenen Menü über das Tastatursymbol oder F2.
5. Ergänze bei Bedarf höchstens einen spielbezogenen Hauptabschnitt wie **Dein Held**. Bündle anschließend Optionen, Sonderregeln, Gegenstände und Kataloge unter **Regeln und Extras**. Ein Thema hat nur einen Ort. Vermeide zusätzliche Handbuch-Buttons. Kurze Listen stehen direkt im Abschnitt, lange Listen erhalten benannte Unterkapitel. Nutze das gemeinsame Raster aus Name und Wirkung, ergänze Werte und Symbole. Blende nicht anwendbare Regeln und ausgeschaltete Extras aus. Im Training steht anstelle der Wertung das Übungsziel. Ordne Inhalte in [room-help.js](../app/public/room-help.js) und [room-chapters.js](../app/public/room-chapters.js) zu. Verwende für vorhandene Dialoginhalte `data-help-topic` und bei Bedarf `data-help-modes`. Erhalte Symbole, Werte, Wirkungsdauer, Kosten, Sonderfälle und Warnungen in beiden Sprachen. Prüfe, dass die Originalelemente beim Spielstart wieder im Spieldialog verfügbar sind.
6. Prüfe mit `node --test tests/room-options.test.mjs` beide Sprachen, mit `node tests/game-launchers.cjs` die Kapitel, mit `node tests/room-host-layout.cjs` die sichtbaren Modi und mit `node tests/room-settings-browser.cjs` Wechsel bei offenem Hilfe-Tab für Gäste und Zuschauer. Die Markierung muss sich ändern, ohne aufgeklappte Bereiche zu schließen.

## 2. Siegerehrung

### Server

- Lege pro Spielraum eine [Presentation](../app/presentation.mjs) mit `new Presentation(session)` an. Ermittle Rangfolge, Gleichstände und Auszeichnungen auf dem Server. Titel ohne Einfluss auf das Ergebnis haben `points: 0` und `honor: true`.
- Starte die Anzeige einmal pro Ergebnis mit `show.begin(count, awards, notify)`. Veröffentliche den ersten Stand und sende danach bei jeder Änderung `report: show.snapshot()` zusammen mit den Ergebnisdaten. Auch neu verbundene Clients erhalten den aktuellen Stand. `notify` veröffentlicht den aktualisierten Zustand.
- Leite `skipReport`, `nextAward` und `finishReport` an `show.handle(msg, isHost, isParticipant)` weiter. Bestimme beide Rechte anhand der Verbindung. Runde und Schritt schützen vor alten und doppelten Befehlen. Die Grundwertung bleibt je nach Feldgröße mindestens 7,6 Sekunden, die Bonusphase je nach Zahl gewerteter Titel mindestens 10 Sekunden. `phaseAt` und `nextAt` im Report setzen den gemeinsamen Countdown relativ zum Beginn. Die drei Stände verwenden die Schrittwerte `0`, `awards.length` und `awards.length + 1`. Reine Ehrentitel erscheinen direkt im Endstand. Manuelles Weiterschalten verändert die Wertung nicht.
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
    back: host && (() => send({type: 'lobby'}))
  })
}
```

- Für eine Rangfolge, die sich mit der Vergabe von Titeln ändert, verwende `ceremony(...).update(...)` mit `rank(paid, done)`. [Galaxy Brawl](../app/public/galaxy/client.js) zeigt diese Variante. Einträge brauchen eine eindeutige ID, den Namen, Rang und Werte passend zu den Spalten. Weicht die Spiel-ID von der Profil-ID ab, setze `partyId`. Eine Auszeichnung enthält `id`, `name`, `goal`, `result` und `points`.
- Die gemeinsame Ansicht zeigt alle Grundplätze auf einmal, fasst die Wertungsboni zusammen und hebt Rangänderungen hervor. Die hervorgehobene eigene Platzierung und bis zu zwei Ehrentitel ergänzen den Endstand. Vollständige Auszeichnungen und Statistik bleiben über lokale Dialoge verfügbar, solange der Spielraum geöffnet ist. Verwende `stats`, `summary`, `onStep` und `onCue` für spielbezogene Ergänzungen. Zeitbonusse können mit `displayBonus` als Zeit angezeigt werden. Die Session zeigt ihre eigenen Punkte nach Abschluss der spielinternen Wertung.
- `ceremony-audio.js` nutzt die vorhandenen LANcade-Spielraumthemen als leise Begleitung. Dedizierte Finalmusik und `onCue` haben Vorrang. Musik und Effekte beachten die globalen Tonoptionen. Rangbewegungen und Lichtakzente entfallen bei reduzierten grafischen Effekten. Die Tabellen und die Dauer bleiben gleich.
- Die Rückkehr zur Spieleinstellung heißt immer **Zur Spiellobby**. Das Framework beschriftet dafür standardmäßig `back` der Raumleitung. Führt stattdessen `again` in die Spiellobby, setze `againToLobby: true`. Der Ausgang zur Party-Lobby heißt **Zur Lobby**. Direkte Revanchen und Bereitschaftsmeldungen behalten ihre eigene Beschriftung.
- Bei direkter Revanche sitzt der Bereitschaftsstreifen in `.lc-result-ready` innerhalb von `.lc-actions`. Das Framework verschiebt ihn beim Wechsel der Ansicht. Es gibt genau einen Streifen. Zuschauer, Party-Sessions und Spiele mit Rückkehr zur Aufstellung erhalten am Endstand keine Revanche-Abstimmung.
- Die Raumleitung kann jede sichtbare Phase sofort weiterschalten. Teilnehmer dürfen nach der Freigabe weiterblättern. Sobald der Endstand der Party-Session veröffentlicht ist, kann der Session-Host aus der Anzeige zur Session oder zur Gesamtwertung zurückkehren. Ohne Eingaben greift der automatische Wechsel. Bei der Rückkehr zur Lobby müssen Fokus, Eingaben und Bereitschaft wieder funktionieren.

## 3. Abnahme eines neuen Spiels

Erweitere die erwartete Spielezahl und die spielbezogenen Ausnahmen in den Tests beim Hinzufügen eines Titels. Prüfe mit Host, Gast und Zuschauer, in Deutsch und Englisch, bei breitem und schmalem Fenster. Teste eine vollständige Runde, Gleichstand, leere Auszeichnungsliste, Wiederverbindung, Leitungswechsel, Statistik, Revanche und Session-Fortschritt.

Aus dem Projektverzeichnis mit Node.js, Playwright und Chrome

```powershell
node --test tests/room-options.test.mjs tests/readiness.test.mjs tests/presentation.test.mjs
node --test tests/bot-skills.test.mjs tests/jetoni-bots.test.mjs
./test-jetoni-finale/Run.ps1
$env:LC_ALL_ROOMS = '1'
$env:LC_ROOM_AUDIO = '1'
./Build.ps1
node tests/room-scores.cjs
node tests/game-launchers.cjs ./runtime/LANcade.exe
node tests/room-ready-browser.cjs ./runtime/LANcade.exe
node tests/room-settings-browser.cjs ./runtime/LANcade.exe
node tests/room-host-layout.cjs ./runtime/LANcade.exe
node tests/ceremony-rooms.cjs ./runtime/LANcade.exe
node tests/ceremony-browser.cjs ./runtime/LANcade.exe
node tests/desktop.cjs ./runtime/LANcade.exe
```

Ergänze einen echten Rundentest für den neuen Titel. Prüfe Dateiversion und Anleitung gemäß [Projektregeln](../AGENTS.md). Die Runtime bleibt lokal.
