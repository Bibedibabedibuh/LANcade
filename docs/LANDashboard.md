# LANcade und LANDashboard

**Schnittstelle v1 · LANcade 1.28.2 · Technischer Vertrag für beide Projekte**

LANcade liefert Teilnehmer, Runden und Ergebnisse. LANDashboard verwaltet die Konten, den Check-in und die Cup-Wertung. Die Spielleitung bestimmt **vor Spielbeginn**, welche einzelne Partie zählen darf. Alle übrigen Spiele bleiben Spaßrunden. Eine gültige LAN erhält ihre Ergebnisse automatisch.

[Party-Session](landashboard/session-v1.example.json) · [Einzelspiel](landashboard/single-v1.example.json) · [JSON-Schema für beide Modi](landashboard/session-v1.schema.json)

## Am Spielabend

1. **Spielerprofil anmelden.** Wähle **Anmelden → Mit LANDashboard anmelden**. LANcade öffnet das [LANDashboard](https://landash.dg-media.com/) im Browser. Melde dich dort an und bestätige die Freigabe nur, wenn der achtstellige Vergleichscode mit dem in LANcade übereinstimmt. Wechsle zurück zu LANcade. Die Lobby übernimmt dein Profil automatisch und schließt die Anmeldung. Falls kein Browserfenster erscheint, nutze „LANDashboard öffnen“. Das Passwort bleibt beim Dashboard. Der Host empfängt die freigegebenen Profildaten. Nickname und Bild sind in der Lobby sichtbar. Deinen echten Namen kannst du zusätzlich für die eigene Kontoansicht freigeben. Die Anmeldung bleibt auf diesem Host für denselben Browser gespeichert. **Hier abmelden** entfernt den lokalen Zugriff, im Dashboard-Profil kannst du ihn widerrufen. Alternativ funktioniert der sechsstellige Einmalcode aus **Profil → LANcade verbinden**. Ohne Konto wählst du ein Gastprofil.
2. **LAN verbinden.** Die Spielleitung erzeugt den Event-Schlüssel. Nur am Host-PC im selben Dialog eintragen. Das Banner zeigt die verbundene LAN, Freigaben und ausstehende Meldungen. Bei einem Wechsel zuerst die bisherige LAN trennen. Ohne Schlüssel gibt es keinen Ergebnisversand.
3. **Wertung vorbereiten.** Im Dashboard unter **Runden** LANcade, Einzelspiel oder Party-Session, Teilnehmer und Wertung wählen. Alle vorgesehenen Spieler müssen eingecheckt und gekoppelt sein. Mit **Aktualisieren** kann der Host die Freigabe vorab prüfen.
4. **Spielen.** LANcade fragt den Status vor jedem Einzelstart und vor der ersten Runde einer Serie neu ab. Eine Freigabe gilt genau einmal für den passenden Modus und dieselben Profile. Beim nächsten Start wird erneut geprüft. Bei fehlender Verbindung startet das Spiel ohne Cup-Freigabe. Die Spielleitung kann Abweichungen im Dashboard prüfen.
5. **Verbindung lösen.** Die Profilkopplung bleibt am selben Host und im selben Browser unter derselben Adresse erhalten. **Hier abmelden** löscht die lokale Zuordnung. Der Widerruf im Dashboard entzieht die Profilberechtigung. Der Event-Schlüssel ist davon unabhängig.

Nur in einem vertrauten LAN verwenden. Die lokale Lobby verwendet HTTP und WebSockets. Der Kopplungscode läuft über den Host. Er speichert die Profilberechtigung verschlüsselt unter seinem Windows-Konto. Die Verbindung vom Host zum Dashboard verwendet HTTPS. Vor dem Spielen alle Gäste darauf hinweisen, dass auch ungekoppelte Spielnamen, Teilnahmen und Ergebnisse bei verbundener LAN übertragen werden.

## API

Alle Aufrufe gehen als `POST` mit `Content-Type: application/json` an `https://landash.dg-media.com/?api&lancade=1`. Keine Weiterleitungen. Die Berechtigung steht ausschließlich in `Authorization: Bearer <Token>`. Der Server bestimmt die Ziel-LAN aus dem Schlüssel. Der Client setzt keine Konto- oder Event-ID im Ergebnis.

| JSON-Body | Berechtigung | Antwort |
|---|---|---|
| `{"action":"pair","code":"012345"}` | Einmalcode, kein Bearer-Token | `{profileToken, profile}` |
| `{"action":"profile"}` | Profil-Token | `{profile}` |
| `{"action":"ratings"}` | Profil-Token | `{ratingId, votes}` |
| `{"action":"ratingSummary"}` | optionales Profil-Token | `{games}` mit `sum`, `count` und bei gültigem Token `names` je Spiel |
| `{"action":"rateGame","game":"panic","stars":4}` | Profil-Token | `{ratingId, votes}` |
| `{"action":"status"}` | Event-Schlüssel | `{eventId, connectionId, title, grant}` |
| Vollständiger Spielstand direkt als JSON-Objekt | Event-Schlüssel | `{sessionId, storedRevision, result}` |

- `profile` enthält `profileId`, `nickname`, optional `realName`, `avatarUrl`, `color` und `checkedIn`. Die URL zeigt auf den Avatarbereich des Dashboards. Farbe und URL dürfen `null` sein. Das Profil kann einen längeren Namen haben. Gekoppelte Profile verwenden in der Lobby, im Spiel und in der Siegerehrung den Nickname des Dashboards mit bis zu 24 Zeichen. Bei Doppelbelegung ergänzt LANcade eine Nummer. Die Grenze von 14 Zeichen gilt für lokale Namen. Der Host lädt Profilbilder ausschließlich unter dem Avatarpfad des Dashboards, ohne Anmeldedaten oder Weiterleitungen. Die Spielclients laden das Bild über den lokalen Host. Bei fehlendem Bild bleibt die lokale Figur erhalten. Nur serverseitig abgerufene Profil-IDs gelangen in die Meldung. Spieler können ihre ID nicht selbst angeben.
- `grant` ist `null` oder enthält `grantId`, `mode`, `profileIds` und `fun`. Eine vorab freigegebene Spaßrunde verbraucht ihre Freigabe ebenfalls. Bei anderer Besetzung bleibt die Freigabe für eine passende Partie offen. Ohne passende Freigabe bleibt `grantId` für die gesamte Serie `null`, auch bei späterer Zustellung.
- `connectionId`, `profileId` und `grantId` sind jeweils 32 kleine Hexadezimalzeichen. Das Profil-Token hat 64 Hexadezimalzeichen. Der Event-Schlüssel hat die Form `connectionId.geheimerTeil` mit 64 Hexadezimalzeichen im geheimen Teil. Die ID muss zur Statusantwort passen.
- Die Antwort auf die Kopplung bleibt auf dem Host. Der Browser erhält ausschließlich die für die Profilanzeige nötigen Informationen. Der Host speichert die Zugangsdaten, verbrauchten Freigaben und ausstehenden Meldungen unter `%LOCALAPPDATA%\LANcade\Dashboard\state.bin`. Windows DPAPI schützt den Schlüssel der verschlüsselten Datei. Gäste werden über ein separates HttpOnly-Cookie wiedererkannt.

### Persönliche Spielbewertungen

LANdash ordnet die Stimme dem Konto des Profil-Tokens zu. Die zufällige `ratingId` aus 32 kleinen Hexadezimalzeichen bleibt auch bei neuer Kopplung erhalten. `votes` enthält ausschließlich die eigenen Bewertungen als Objekt, beispielsweise `{"panic":4,"galopp":5}`. Pro Spiel ersetzt eine neue ganze Zahl von 1 bis 5 die bisherige Stimme. LANdash akzeptiert Bewertungen für alle 25 Spiele sowie für Castle Wars aus früheren Versionen. Weder ein Event noch eine Cup-Freigabe ist erforderlich.

Beim Laden des Profils gleicht der Host die eigenen Sterne mit LANdash ab. Ausstehende lokale Änderungen werden bei wieder verfügbarer Verbindung nachgesendet. Bereits vorhandene lokale Profilstimmen werden übernommen, wenn die ursprüngliche Kopplung noch besteht und LANdash dafür keine Stimme hat. Nur Spieler mit gültiger LANdash-Anmeldung können bewerten. Ältere lokale Gaststimmen bleiben in der Datei erhalten und zählen nicht mehr zum Durchschnitt. Der Browser erhält keine Profil- oder Bewertungskennung.

### Gemeinsamer Bewertungsstand

Der Windows-Host ruft beim Start, nach bestätigten Änderungen und bei verbundenen Clients alle 60 Sekunden `ratingSummary` ab. Pro Spiel liefert LANdash die Summe und die Anzahl der Stimmen aller bestehenden Konten. Bei drei Stimmen und zwölf Sternen enthält die Antwort zum Beispiel `"panic":{"sum":12,"count":3}`. LANcade zeigt den Quotienten mit einer Nachkommastelle an. Bei null Stimmen erscheint ein Strich. Auf den Spielkarten und im Spielraum gilt derselbe Stand. Lokale Stimmen werden dem Gesamtwert nie hinzugerechnet.

Bei gültigem LANcade-Profil-Token liefert LANdash außerdem eine alphabetische Liste der Nicknames je Spiel. Angemeldete Spieler sehen diese Liste im Spielraum und auf den Spielkarten per Mouseover. Einzelne Sternzahlen anderer Konten werden nicht übertragen. Der Host hält die Namenslisten im Arbeitsspeicher. Unter `%LOCALAPPDATA%\LANcade\rating-summary.json` speichert er ausschließlich Summen und Anzahlen. Bei fehlender Verbindung oder ungültiger Antwort bleibt die letzte vollständige Übersicht mit dem Hinweis „LANdash · letzter Stand“ erhalten. Vor dem ersten erfolgreichen Abruf nutzt LANcade den lokalen Durchschnitt.

Bei der Einführung zuerst die LANdash-Aktionen bereitstellen. Ein älteres Dashboard ohne `ratingSummary` unterstützt weiterhin die bisherige lokale Anzeige. Fehlt auch `rateGame`, bleibt die Übertragung ausstehend. Die Bewertungen verändern keine Ergebnis- oder Cup-Daten.

### Anmeldung über das Dashboard

Der Host holt mit `loginStart` die einmalige HTTPS-Adresse, den achtstelligen Vergleichscode und ein 300 Sekunden gültiges Geräte-Token. Nur Adresse und Code gehen an die eigene Oberfläche. Solange der Browser mit der Party verbunden ist, fragt der Host mit `loginPoll` und dem Geräte-Token frühestens alle drei Sekunden nach. Die Abfrage läuft auch bei inaktivem Lobby-Tab. Das Schließen des Anmeldedialogs bricht eine offene Anmeldung ab. Bei `pending` wartet er weiter. Nur `approved` mit gültigem Profil und Profilzugang schließt die Anmeldung ab. Bei Ablehnung oder Ablauf endet der Vorgang. Der optionale echte Name (`realName`) bleibt auf die eigene Kontoansicht beschränkt und wird in keiner Ergebnisnachricht übertragen.

### Lieblingsfarbe

Spieler wählen ihre Farbe im LANDashboard-Profil. Der Host liest den gewählten Farbwert aus `profile.color` und verteilt gültige RGB-Werte im Format `#rrggbb` als `profileColor`. LANcade braucht dafür keine eigene Kopie der Dashboard-Palette. Nach einer Änderung lädt **Aktualisieren** im LANcade-Konto die Farbe neu. Die Ergebnisnachrichten enthalten keine Profilfarben.

Lobby, Spielräume und Wertungen zeigen die Profilfarbe. Bei dunklen Tönen wird die Schrift für bessere Lesbarkeit aufgehellt. Avatarrahmen und Farbmuster zeigen den Originalton. Die Farbe kennzeichnet auch Helden in Castle Carnage, Reiter in Galopp Blitz sowie Spieler in Jetoni und Dagestan Octagon. Teamfarben bleiben erhalten.

Galaxy Brawl nutzt den Originalton für Jäger, Markierungen und Rangverlauf. Der Host vergibt freie Ersatzfarben an Gäste ohne Profilfarbe und an Bots. Die Spielclients können keine Lackierung reservieren oder tauschen.

## Spielstand

`schemaVersion` ist 1. `sessionId` ist die UUID der Party-Session oder eine neue UUID je Einzelpartie, auch beim Neustart im selben Raum. `revision` zählt ab 1 aufwärts. `startedAt` und `endedAt` verwenden UTC mit `Z`. Die Serie ist `running`, `completed` oder `aborted`. Unbekannte Zeiten sind `null`.

| Merkmal | `party` | `single` |
|---|---|---|
| Runden | 2 bis 32, wiederholte Spiele möglich | Genau eine |
| Start | Erste Runde öffnen oder überspringen | Tatsächliche Partie starten |
| Persönliche Prio | `priorityRound` ab 1 | `null` |
| Podium | 5, 3, 1 Punkt, doppelt in der eigenen Prio-Runde | 5, 3, 1 Punkt |
| Spiele | `kickring`, `dagebaem`, `jetoni`, `galopp`, `aimgott`, `galaxy`, `panic`, `bugbusters`, `brickstorm`, `toyboxtnt`, `kart95`, `motocross`, `funtracks`, `cableclash`, `jetpackjumble`, `rtminigolf`, `tauziehen`, `rohrkrepierer`, `jumpprix`, `hoehenrausch`, `triggerfriends`, `vectorfall`, `kronenkrawall` | Dieselben sowie `castle` und `chaosconquer` |

LANdash prüft den vollständigen Spielplan schon beim ersten Import. Der Vertrag umfasst 25 Spiele im Einzelspiel. Castle Carnage (`castle`) und Chaos & Conquer (`chaosconquer`) sind von Party-Sessions ausgenommen. LANdash muss frühere Kennungen für bereits veröffentlichte Clients und ausstehende Ergebnismeldungen weiter akzeptieren. Die Kennung bleibt bei einer Änderung des Anzeigenamens erhalten.

Chaos & Conquer (`chaosconquer`) unterstützt im Einzelspiel ein Duell und ab drei bis zwölf Plätzen Jeder gegen jeden oder Teamspiel mit eigenem Werk pro Platz. Nur Menschen belegen Profilplätze. Verbündete teilen ihren Rang auch nach regulärem Werkverlust. Gleichzeitige Verluste können geteilte Ränge ergeben. Aufgabe gilt als persönliches DNF. Keine Cup-Punkte ohne Vorabfreigabe.

Clan Wars (`kronenkrawall`) meldet je Partie eine Runde für bis zu zwölf Plätze. Bots belegen Plätze ohne Profil. Gleichstände und Teams teilen den Rang. Bei der Horde ergibt ein gemeinsamer Erfolg Platz eins, die Niederlage keine Platzierung. Aufgabe gilt als DNF. Clan Wars unterstützt Einzelspiele und Party-Sessions.

Turbo Rally (vormals Fun Tracks, `funtracks`) meldet pro Partie ein Ergebnis. Das gilt für Einzelrennen, den gesamten Acht-Strecken-Cup und Last Car Driving, jeweils einzeln oder in Zweierteams mit 1, 3 oder 5 Runden pro Strecke. Im freien Rennmodus „Sprints“ entscheidet die schnellste vollständige Runde innerhalb von 3, 5 oder 8 Minuten. Auch hier wird nur die endgültige Platzierung gemeldet. Ohne vollständige Runde oder bei Aufgabe gilt DNF. Die sieben Cup-Zwischenstände lösen keine Meldung aus. Bei Aufgabe auf einer einzelnen Strecke bleiben andere Zielankünfte gültig. Im Ausscheidungsrennen ist reguläres Ausscheiden ein Platz, freiwillige Aufgabe ein DNF. Die lokalen Rennformate ändern weder den Session-Modus noch die Cup-Freigabe. Eine Session mit Turbo Rally hat bis zu zwölf aktive Fahrer. Die [Rennwertung](Fun-Tracks.md) rechnet alle Titel vor der Meldung einmalig ein. LANdash erhält ausschließlich die endgültigen Platzgruppen, Teilnehmer und DNF. Die Rennpunkte werden nicht zu Session- oder Cup-Punkten addiert. Gewertete Teammitglieder teilen sich den Teamrang. Im Cup werden die Rennpunkte des Teams addiert. Bei Last Car Driving zählt die beste Platzierung des Teams, auch für den bereits ausgeschiedenen Partner. Ein DNF bleibt ohne Platz. Gleichstände bleiben erhalten. Bots belegen Plätze ohne Profil. Aufgabe und Zeitüberschreitung zählen als DNF. Solotraining bleibt lokal. Eine direkte Revanche ist ein neues freies Rennen mit eigener Startprüfung. Ein persönliches Duell erzeugt keine weitere Meldung.

Minigolf Mayhem meldet den gewählten Kurs mit einer, drei oder neun Bahnen als eine Ergebnisrunde. Die Aufgabe einer einzelnen Bahn bleibt eine reguläre Wertung. Nur der Ausstieg aus der ganzen Partie zählt als DNF. Bots belegen Plätze, erscheinen aber nicht als Teilnehmer. Einzeltraining mit nur einem Menschen bleibt lokal.

Pixel Plague (unveränderte Kennung `bugbusters`) meldet pro Partie eine Ergebnisrunde. Sprint, Kurzschluss und Infektionsherde berücksichtigen Zielzeit, verbleibende Ziele und Überläufe. Virus Rush zählt beseitigte Viren und danach weniger Überläufe. Last System Standing und Infection Royale werten Überlebenszeit vor beseitigten Viren. Ausscheiden im Spiel ist kein DNF. Bei Shared Memory, Hot Swap und Boss Infection teilen sich die aktiven Spieler bei Erfolg Platz eins. Bei einer Niederlage bleiben die Platzgruppen leer. Ehrenpreise geben keine Punkte. Vor Auslieferung muss LANdash die Kennung in beiden Spielplänen akzeptieren und den Anzeigenamen Pixel Plague verwenden.

Cable Clash meldet die gesamte Jagd als eine Runde mit der Kennung `cableclash`. Nur Menschen erscheinen in der Teilnehmerliste. Bots können Plätze belegen. In Last Cable Working entscheidet die Reihenfolge des Ausscheidens. Gleichzeitig ausgeschiedene Kabel teilen sich den Platz. Ein verlorenes letztes Leben zählt als reguläre Platzierung. Einzeltraining mit einer Person gegen Bots bleibt lokal. Alte Einladungen und Spielpläne werden beim Öffnen auf die neue Kennung umgestellt. Bereits erzeugte Ergebnismeldungen behalten ihren ursprünglichen Rundenplan und ihre Revision.

Toybox TNT verwendet die Kennung `toyboxtnt`. Die drei Durchgänge bilden eine einzige Ergebnisrunde. Im Einzelspiel bleiben Trainingspartien mit nur einer Person gegen Bots lokal.

Trainings- und Demomodi ohne reguläres Ergebnis bleiben lokal. Das Öffnen eines Einzelspielraums allein erzeugt keine Meldung. Bei einem Abbruch bleiben bereits gespielte Runden erhalten. Automatismen ersetzen keine fehlenden Ergebnisse.

- `players` führt jede Person mit ihrer Lobby-UUID `playerId`, dem beim Einstieg festgehaltenen `profileId` oder `null`, `nickname`, `priorityRound` und `totalPoints`. Für das Feld `nickname` in der v1-Ergebnismeldung gelten maximal 14 Zeichen. Die Kontozuordnung erfolgt weiterhin über `profileId`. Bots und reine Zuschauer erhalten keinen Eintrag. Neue Mitspieler können in einer Serienpause hinzukommen.
- `rounds` enthält stets den gesamten unveränderlichen Plan. `index` zählt ab 1 und identifiziert zusammen mit `sessionId` jede Runde. Auf abgeschlossene und übersprungene Runden folgen höchstens eine aktive oder abgebrochene Runde und dann die ausstehenden Positionen.
- `status` je Runde ist `planned`, `playing`, `completed`, `skipped` oder `aborted`. Die Spielzeit beginnt im Spielmodul. `durationSeconds` misst die aktive Zeit auf einer monotonen Uhr, ohne Aufbau, erkannte Pausen und die abschließende Ergebnisanzeige. Offene Runden haben keine Dauer. Übersprungene und abgebrochene Runden haben Dauer 0.
- Nur fertige Runden führen `participantIds` und `awards`. Jeder prämierte Teilnehmer erhält einmal `playerId`, `place` und `awardedPoints`. Bot-Plätze bleiben frei. Teams und Gleichstände dürfen Plätze teilen. Wer teilgenommen hat und keinen Podiumsplatz erreicht, erhält null Punkte. Ein fehlender Teilnehmer hat keinen Eintrag. Vollständige Ränge hinter Platz drei sind nicht in allen Spielen verfügbar.

### Beispiel einer Party-Session

Bea und Alex teilen sich Platz eins in der ersten Partie. Alex hat dort die Prio, Bea in der dritten Runde. Galopp Blitz wird übersprungen. Cem spielt nur die zweite Kickring-Partie.

| Spieler | 1 · Kickring | 2 · Galopp Blitz | 3 · Kickring | Gesamt |
|---|---:|:---:|---:|---:|
| Bea | 5 | übersprungen | 10 | **15** |
| Alex | 10 | übersprungen | – | **10** |
| Cem | – | übersprungen | 0 | **0** |

Das Feld `players[].nickname` in den Ergebnissen ist auf 14 Zeichen begrenzt. Die Zuordnung läuft über die Profil-ID.

Die Originalwertung bleibt sichtbar. Im Beispiel gab es keine Cup-Freigabe. Das wechselnde Teilnehmerfeld wäre auch bei einer Freigabe ein Prüfgrund.

### Ausstieg und Prüfung

Das optionale Feld `rounds[].dnfIds` enthält eindeutige Spieler-UUIDs der ausgestiegenen Teilnehmer. Sie bleiben in `participantIds` und erhalten in dieser Runde keinen Podiumsplatz. Das Feld fehlt, wenn niemand ausgestiegen ist. Bei einer Cup-Freigabe geht der Stand mit HTTP 202 zur manuellen Prüfung. Eine unveränderte Wiederholung löst keine weitere Buchung aus. Ein später Zuschauer zählt nicht als Teilnehmer. Eine abweichende Besetzung vor Spielstart lässt die Freigabe für die ursprüngliche Besetzung offen.

## Übernahme im Dashboard

Das Dashboard prüft die Freigabe, berechnet Podiumspunkte und Prio-Boni nach und vergleicht die Summen. Eine freigegebene, regelkonforme Partie erzeugt automatisch **eine** zeitgewichtete Cup-Runde mit Spiel `LANcade` und Modus `rank`. Eine geeignete freie Partie kann als Spaßrunde in die Statistik eingehen. Sie bringt keine Cup-Punkte.

Für eine automatische Cup-Buchung müssen alle gespielten Runden dieselben mindestens zwei eindeutig zugeordneten Teilnehmer haben. Übersprungene Runden zählen nicht mit. Die Endplatzierung muss eindeutig sein. Alle Spielzeiten müssen verlässlich vorliegen. Die Sekunden werden zuerst summiert und dann einmal auf ganze Minuten gerundet, mindestens eine Minute. Abbruch, geänderte Ergebnisse, fehlende Profile, wechselnde Besetzung, eine offene manuelle Runde und eine bereits laufende Siegerehrung erfordern Prüfung oder verhindern die Buchung. Eine Änderung darf keine zweite Buchung erzeugen.

## Zustellung und Fehler

Jede Meldung ist vollständig. Der Host sichert den neuesten Stand pro Serie vor dem Versand in der lokalen Warteschlange. Zwischenrevisionen dürfen entfallen. Bei Verlust einer Antwort wird dieselbe Revision wiederholt. Eine Quittung für Revision 7 darf eine inzwischen wartende Revision 8 nicht löschen. Nach Neustart werden ausstehende Stände nur an die zugehörige Verbindung gesendet. Ein Neustart stellt kein laufendes Spiel wieder her.

| Antwort | Verhalten |
|---|---|
| `200 accepted`, `duplicate` oder `stale` | Erst nach Abgleich der Session-ID und der gespeicherten Revision aus der Warteschlange entfernen. |
| `202 review` | Das Dashboard hat den Stand dauerhaft zur Prüfung gespeichert. Der Host meldet den Prüfbedarf. |
| `409 revision_conflict` | Widersprüchliche Meldung zurückhalten. Keine automatische Überschreibung. |
| `400/413/422` | Betroffene Meldung zurückhalten und Fehler am Host anzeigen. |
| `401/403/410` beim Event | Versand aussetzen. Geschlossene LAN oder ungültigen Schlüssel anzeigen. Beim erneuten Verbinden bleibt die Zuordnung zur ursprünglichen Verbindung erhalten. |
| Verbindungsfehler, Timeout, `429` oder `5xx` | Mit wachsender Wartezeit erneut versuchen und `Retry-After` berücksichtigen. |

## Entwicklung und Tests

- [Host-Anbindung](../app/server.mjs), [Vertrag und Warteschlange](../app/dashboard.mjs), [Windows-Speicher](../app/dashboard-store.mjs), [Serienwertung](../app/series.mjs) und [Profildialog](../app/public/dashboard.js).
- `./Build.ps1` erzeugt auch den DPAPI-Helfer. Anschließend prüft `node --test tests/dashboard.test.mjs` Freigaben, Identitäten, Verschlüsselung, Punkte und Wiederholungen.
- `node tests/dashboard-browser.cjs` verwendet Chrome und Playwright, einen lokalen Host, einen mobilen Gast und simulierte HTTPS-Antworten. `node tests/series-browser.cjs runtime/LANcade.exe` prüft die verpackte Party-Session.
- Die beiden JSON-Beispiele enthalten nur Test-IDs. Für einen Ende-zu-Ende-Test in einer lokalen Dashboard-Instanz müssen die IDs aus der jeweiligen Testkopplung und Freigabe stammen.
