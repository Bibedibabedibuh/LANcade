# <img src="app/public/logo.svg" width="52" alt=""> LANcade · Party-Lobby

Fünf Minispiele für eure LAN-Party. Ein Windows-PC eröffnet die Lobby. Bis zu zwölf Leute spielen am PC oder mit dem Handy im selben Netzwerk.

**[LANcade 1.9.2 mit LANDashboard herunterladen](https://github.com/Bibedibabedibuh/LANcade/releases/download/desktop-1.9.2/LANcade-1.9.2-Desktop.zip)** · Windows 10 oder 11 (64 Bit) · ZIP, ca. 53 MB

[Immer zur neuesten Version](https://github.com/Bibedibabedibuh/LANcade/releases/latest) · [Party-Session](#party-session) · [Ohne Router spielen](#party-wlan-ohne-router) · [Mitentwickeln](#gemeinsam-entwickeln)

## So startet ihr

1. Lade die ZIP **nur auf dem Party-PC** herunter. Klicke mit der rechten Maustaste darauf und wähle **Alle extrahieren**. Öffne im entpackten Ordner `LANcade.exe` per Doppelklick. Du brauchst kein GitHub-Konto.
2. Klicke in der Lobby auf **Einladen**. Gäste im selben privaten Netzwerk scannen den QR-Code mit dem Handy oder öffnen die **Gästeadresse** samt Port im Browser. Du kannst die Adresse unten im LANcade-Fenster per Klick kopieren.
3. Jeder Gast wählt einen Namen und eine Figur und klickt auf **Lobby betreten**. Du klickst beim gewünschten Spiel auf **Spiel öffnen**, die anderen auf **Beitreten**. Sobald alle da sind, startest du die Runde im Spiel.

**Ohne Router** könnt ihr auf einem geeigneten Windows-PC ein [Party-WLAN starten](#party-wlan-ohne-router). Scannt zuerst den WLAN-Code für **LANCADE join**, dann den Code für die Lobby.

**Zum Weitergeben** eignet sich der [Link zur neuesten Version](https://github.com/Bibedibabedibuh/LANcade/releases/latest). Dort unter **Assets** die Datei mit der Endung `-Desktop.zip` wählen. Die beiden Einträge „Source code“ enthalten den Quellcode für Entwickler.

## LANDashboard

Wähle **Anmelden → Mit LANDashboard anmelden**. Öffne den Link oder scanne den QR-Code. Melde dich beim [LANDashboard](https://lanparty.dg-media.com/) an und bestätige den achtstelligen Vergleichscode nur bei Übereinstimmung. Das Passwort bleibt beim Dashboard. Der Host empfängt die freigegebenen Profildaten. Nickname und Bild sind in der Lobby sichtbar. Deinen echten Namen kannst du zusätzlich für die eigene Kontoansicht freigeben. Die Anmeldung bleibt auf diesem Host für denselben Browser gespeichert. **Hier abmelden** entfernt den lokalen Zugriff, im Dashboard-Profil kannst du ihn widerrufen. Alternativ funktioniert der sechsstellige Einmalcode aus **Profil → LANcade verbinden**. Ohne Konto wählst du ein Gastprofil.

Steigt jemand während einer Cup-Partie aus, hält das Dashboard das Ergebnis zur Prüfung durch die Spielleitung zurück. Zuschauer bleiben außen vor.

Nur der Host hinterlegt im gleichen Dialog den Event-Schlüssel der Spielleitung. Damit überträgt LANcade auch die Namen und Ergebnisse nicht gekoppelter Teilnehmer als Gäste. Informiert alle vor dem Spiel. Nutzt die Funktion nur im vertrauten LAN, die lokale Lobby spricht HTTP. Der Host sendet per HTTPS an das LANDashboard. Die Verbindung erfordert die passende Dashboard-Version. Ohne Event-Schlüssel bleiben die Ergebnisse lokal.

Ohne vorherige Freigabe ist jede Partie eine Spaßrunde. Für den Cup wählt die Spielleitung vor dem Start im Dashboard Modus und eingecheckte Teilnehmer. Die nächste passende Einzelpartie oder Party-Session nutzt die Freigabe einmal. Offline gestartete Partien erhalten später keine Freigabe. Bereits erfasste Ergebnisse werden nachgesendet. Die verschlüsselte Warteschlange liegt im Windows-Benutzerprofil unter `%LOCALAPPDATA%\LANcade\Dashboard`. [Schnittstelle und Testdaten](docs/LANDashboard.md)

## Die fünf Spiele

<a href="#aim-gott"><img src="app/public/aimgottArt.webp" width="19%" alt="Aim Gott"></a> <a href="#galopp-blitz"><img src="app/public/galoppArt.webp" width="19%" alt="Galopp Blitz"></a> <a href="#kickring"><img src="app/public/kickArt.webp" width="19%" alt="Kickring"></a> <a href="#dagebäm"><img src="app/public/fightArt.webp" width="19%" alt="DAGEBÄM!"></a> <a href="#jetoni-wars-finale"><img src="app/public/jetoniArt.webp" width="19%" alt="Jetoni Wars Finale"></a>

| Spiel | Plätze | Was macht ihr? |
| --- | :---: | --- |
| [Aim Gott](#aim-gott) · Neu in 1.9.0 | 1–12 | Trefft die rote Scheibe vor den anderen. Nach jeder Runde mit festen Zielen kommt eine mit beweglichen. |
| [Galopp Blitz](#galopp-blitz) | 1–12 | Gebt im Takt der Musik Gas und springt im richtigen Moment über die Hürden. |
| [Kickring](#kickring) | 2–8 | Spielt Arena-Fußball mit einem Feldspieler und einem automatischen Torwart pro Team. |
| [DAGEBÄM!](#dagebäm) | 2–8 | Kämpft im Oktagon allein oder im Team. Wer zuletzt steht, gewinnt. |
| [Jetoni Wars Finale](#jetoni-wars-finale) | 2–12 | Schiebt Münzen über die Kante und ärgert euch gegenseitig mit Extras aus dem Shop. |

**Heute mal ein Turnier?** In der [Party-Session](#party-session) stellt ihr einen Spielplan zusammen. Spiele dürfen mehrfach vorkommen. Alle wählen jeweils eine Runde, in der sie doppelte Punkte bekommen.

## Tipps für den Party-PC

- LANcade braucht .NET Framework 4.8 und die [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). Die EXE ist nicht digital signiert. Lade sie direkt aus den [LANcade-Releases](https://github.com/Bibedibabedibuh/LANcade/releases) herunter.
- Lass das Fenster während der Party geöffnet. Du kannst es minimieren. Schließt du es, endet die Party für alle.
- Falls die Verbindung abbricht, öffne dieselbe Gästeadresse im selben Browser erneut. Prüfe bei Problemen, ob Handy und Host im selben Netz sind. Im Party-WLAN hilft es, den zweiten QR-Code erneut zu scannen.
- Die Windows-Versionen ab 1.8 prüfen beim Start auf [Updates](#automatische-updates-ab-18). Gäste im Browser bekommen die aktuelle Spielversion direkt vom Host.

## In der Party-Lobby

Auf der Plattform könnt ihr miteinander herumalbern, während ihr auf den Spielstart wartet. Die Buttons funktionieren auch auf dem Handy. Am PC lauft ihr mit A/D oder den Pfeiltasten und springt mit der Leertaste oder ↑. J ist die Faust, K schubst die nächste Figur. Mit B könnt ihr rülpsen, mit F furzen. Beide teilen sich zwei Sekunden Abklingzeit. Der Lautsprecher schaltet den Lobby-Ton nur in eurem Browser aus.

Geht zum rosa „Dildo Deluxe“ aus Jetoni Wars. Mit E oder „Aufheben“ nehmt ihr ihn in die Hand, mit derselben Taste werft ihr ihn. Beim Laufen werft ihr in Laufrichtung, im Stand zur nächsten Person. Es gibt genau ein Exemplar. Wechselt der Träger in ein Spiel oder verlässt er die Lobby, fällt es auf die Plattform zurück.

Klickt auf die Online-Anzeige, um alle Namen und laufenden Spiele zu sehen. Wer schon spielt, nimmt an der Rauferei nicht teil. Es gibt keine Lebenspunkte und keinen Einfluss auf die Spiele. Die Lobby überträgt Bewegungen über die bestehende Verbindung. Der Server verwaltet das Wurfobjekt, Treffer und Abklingzeiten.

## Eigene Tasten

Über „Tasten“ in der Lobby oder das Tastatursymbol im Spiel kannst du für jede Aktion zwei Tasten festlegen. Klicke ein Feld an und drücke die gewünschte Taste. Belegte Tasten tauschen die Plätze. Esc bricht die Eingabe ab, Entf entfernt eine Zweittaste. „Standard“ setzt nur das ausgewählte Spiel zurück. Bei laufender Runde geht das Spiel für alle weiter.

Die Belegung bleibt im Browser pro Spielername und Serveradresse inklusive Port gespeichert. Wer den Browser, die Adresse oder den Namen wechselt, hat ein eigenes Profil. Ist der Browserspeicher gesperrt, gilt die Belegung für diese Sitzung. Touch-Bedienung und Gamepads funktionieren wie bisher.

## Party-Session

1. Der Host wählt „Party-Session“ und fügt 2 bis 32 Runden hinzu. Ein Spiel darf beliebig oft vorkommen. Pfeile ändern die Reihenfolge. „Zur Priowahl“ zeigt den Spielplan auf allen Geräten. Offene Einzelspiele werden nach Rückfrage geschlossen.
2. Wer mitspielt, klickt seine persönliche Prio-Runde an. Alle dürfen dieselbe wählen. Wenn das Spiel dreimal vorkommt, zählt genau der angeklickte Eintrag doppelt. Bis zum Start lässt sich die Wahl ändern.
3. „Session starten“ öffnet den ersten Spielraum für alle Angemeldeten. Der Host prüft die Plätze und startet im Spiel. Während der Runde zeigt das Pokalsymbol den Punktestand.
4. Nach dem Ergebnis geht es automatisch in die Lobby. Dort sind die Gesamtpunkte und die einzelnen Rundenergebnisse sichtbar. Der Host öffnet mit „Nächste Runde“ den nächsten Spielraum. Überspringen gibt keine Punkte. Nach dem Finale bleibt die Tabelle bis zur Rückkehr zu den Einzelspielen stehen.

| Platz | Normal | Eigene Prio |
|---|---:|---:|
| 1 | 5 | 10 |
| 2 | 3 | 6 |
| 3 | 1 | 2 |

Danach gibt es keine Punkte. Bei Gleichstand gibt es für den geteilten Platz gleich viele Basispunkte. Teilen sich zwei den ersten Platz, folgt Platz drei. Bei DAGEBÄM! zählt im Teammodus der Platz des Teams für jedes Mitglied. Bots können Plätze belegen, erhalten aber keine Session-Punkte.

Mit Kickring oder DAGEBÄM! im Plan gibt es bis zu acht Plätze, sonst zwölf. Jetoni Wars braucht mindestens zwei aktive Teilnehmer. In der Pause können neue Gäste bei freien Plätzen eine der verbleibenden Runden als Prio wählen. Bei kurzen Aussetzern im gleichen Browser mit derselben Adresse zurückkommen. Der Server behält die Wertung bis zum Ende der Session oder bis die EXE geschlossen wird.

## Aim Gott

Alle sehen dieselbe rote Zielscheibe. Wer zuerst trifft, bekommt den Kill. Du spielst für dich und wählst vor dem Start T oder CT. Deine Wahl entscheidet, ob du in Runde 3 und 4 die Kalaschnikow oder die M4 bekommst.

Mit jeder Waffe spielst du zwei Runden. Zuerst stehen die Ziele still, dann bewegen sie sich in wiederkehrenden Bahnen. Es geht abwechselnd seitwärts, im Bogen und auf und ab. Jede Runde endet, sobald jemand in dieser Runde drei Treffer erzielt oder drei Minuten um sind. Nach einem Fehlschuss musst du je nach Waffe unterschiedlich lange warten.

| Runden | Waffe | Entfernung | Wartezeit |
|---|---|---|---|
| 1 und 2 | Pistole | 9–17 m | 0,22 s |
| 3 und 4 | M4 (CT) | 23–38 m | 0,10 s |
| 3 und 4 | Kalaschnikow (T) | 23–38 m | 0,115 s |
| 5 und 6 | AWP | 46–94 m | 1,05 s |

- **Maustest** · Stell vor dem Start die Empfindlichkeit ein. Halte im Testfeld die linke Maustaste und zieh das grüne Fadenkreuz über die Scheiben. Lass los, um den Regler wieder zu bedienen. Im Test gibt es keine Punkte.
- **Maus** · Schau dich mit der Maus frei um. Das Fadenkreuz bleibt in der Mitte. Sobald die rote Scheibe im Visier ist, schieß mit der linken Maustaste. Mit Esc gibst du die Maus frei. Über „Maus“ in der unteren Leiste kannst du dann die Empfindlichkeit für dein Profil zwischen 0,1 und 10,0 einstellen. Voreingestellt ist 2,5. Ein Klick ins Spielfeld fängt die Maus wieder ein. Unterstützt dein Browser keine Maussperre, klick direkt auf die Scheibe.
- **Handy** · Tipp direkt auf die rote Scheibe. Im AWP-Zoom kannst du den Bildausschnitt mit Wischen verschieben und dann tippen.
- **Tastatur** · Ziele mit WASD oder den Pfeiltasten und schieß mit der Leertaste. Die Tasten kannst du frei belegen.
- **AWP-Zoom** · Jede Waffenrunde beginnt ohne Zoom. Mit der rechten Maustaste, der frei belegbaren Taste Z oder dem Touchbutton „Zoom“ wechselst du auf Stufe 1, weiter auf Stufe 2 und zurück zur normalen Sicht.
- **Fernziele** · Beim Gewehr und bei der AWP wechseln Position und Entfernung nach jedem Ziel. Bei der AWP gibt es keinen Richtungspfeil. Such zuerst ohne Zoom zwischen den Hallentoren und Dächern und vergrößere dann den Ausschnitt. Für jedes AWP-Ziel bleiben inklusive Wartezeit neun Sekunden.

Wer über alle sechs Runden die meisten Treffer hat, gewinnt. Bei gleicher Trefferzahl teilt ihr euch den Platz. In einer Party-Session zählen alle sechs Runden zusammen als ein Spiel.

## Galopp Blitz

Nach dem Countdown geht es mit 61 km/h aus der Startbox auf die 1.600-Meter-Strecke. Mit „♫ Takt proben“ kannst du vor dem Rennen die Musik hören und dein Timing üben. Die Musik entsteht im Browser und läuft offline. Auf dem Handy schaltest du mit der Probe auch den Ton für den Start frei.

Drück bei jeder Blitzlinie die Leertaste oder tippe auf „Gerte“. Zum Start kommen fünf Schläge, zwei freie Schläge, drei Schläge, zwei freie Schläge und wieder fünf. Danach wechseln sich Dreier- und Fünfergruppen mit Pausen ab. Die Musik läuft bei 120 BPM weiter. Die hellen Holzschläge markieren die spielbaren Blitze. Die Anzeige oben verrät schon in der Pause, wie viele als Nächstes kommen.

Bis 95 Millisekunden vor oder nach dem Blitz zählt der Treffer, bis 40 Millisekunden ist er perfekt. Die Gerte zieht eine leuchtende Spur und du hörst einen Ton aus dem aktuellen Akkord. Jeder achte Treffer in Folge gibt eine Extra-Tempostufe. Pausen erhalten deine Serie, ein ausgelassener Blitz beendet sie. Ein Schlag daneben oder in der Pause löst einen tiefen Fehlerton und einen roten Schwung aus. Dein Pferd tritt aus, fällt etwas zurück und verliert eine Tempostufe.

Ab der zweiten Hälfte folgen auf drei oder fünf Blitze insgesamt acht Hürden. Die erste steht bei 880 Metern. Die Schlagfolgen richten sich nach deinem Tempo und lassen Platz zum Abspringen. Drück bei „Spring!“ W oder ↑ oder tippe auf „Sprung“. Eine gerissene Hürde kostet Tempo. Im Endspurt kommen zehn Blitze am Stück. Im Ziel siehst du deine perfekten Treffer, die längste Serie und die Zahl der geschafften Sprünge.

Einmal pro Rennen kannst du mit A / ← oder D / → links oder rechts den nächsten Jockey treffen. Die Gerte trifft die Reithose oberhalb des Sattels. Das Pferd des getroffenen Jockeys tritt aus und kommt kurz aus dem Takt. Ohne gültiges Ziel bleibt der Seitenhieb verfügbar. Auf dem Handy gibt es dafür zwei eigene Tasten.

## Kickring

Jedes der zwei bis acht Teams hat einen Feldspieler und einen automatischen Torwart. Steuere deinen Feldspieler mit WASD oder den Pfeiltasten. Halte Umschalt zum Sprinten. Mit der Leertaste schießt du oder grätschst nach dem Ball. Mit R siehst du die Rangliste.

Unter „Betäubung nach Grätsche“ wählt der Host vor dem Anpfiff 0,82 s (Standard), 1,3 s oder 1,9 s. Die Auswahl gilt für alle Feldspieler, auch Bots. Sie bleibt im selben Spielraum für die nächste Runde erhalten. Nach dem Aufstehen sind die Spieler noch 0,63 s vor weiteren Grätschen geschützt. Ein Powerschuss betäubt weiterhin für 0,49 s.

## DAGEBÄM!

Im Oktagon spielt ihr alle gegen alle oder in Zweier-, Dreier- oder Viererteams. Wer als Letzter steht, gewinnt. Im Teammodus reicht es, wenn eine Person aus deinem Team übrig bleibt. Läuft die Zeit ab, entscheidet die verbleibende Gesundheit. Deine Angriffe schaden deinen Teammitgliedern nicht.

Bewege dich mit WASD oder den Pfeiltasten. Mit der Leertaste springst du, mit Umschalt duckst du dich. Drück J für einen schnellen Angriff nach vorn oder K für einen Flächenangriff. Mit genug Energie löst du mit L deinen Spezialangriff aus.

## Jetoni Wars Finale

Der Host wählt „Spiel öffnen“ und kann sofort mit drei Bots trainieren. Gäste können über die Spielkarte oder über den Einladungslink mit ?spiel=jetoni beitreten. Der erste Gast öffnet die Jetoni-Lobby. Der Host wählt die Spielzeit und 1 bis 50 Start-Jetonis für die Gruppe von 2 bis 12 Personen. Alle Beteiligten verwenden ihr LANcade-Profil.

Die Aufholhilfe ist standardmäßig aktiv. Der Host kann sie vor dem Rundenstart abschalten. Ab 10 Jetonis Rückstand auf die Spitze wird jeder dritte gültige Einsatz erstattet, ab 20 jeder zweite. Die Hilfe gilt auch für Auto. Die Anzeige unter dem Guthaben zählt die Einwürfe bis zur nächsten Erstattung. Die Berechnung berücksichtigt offene Kredite. Geschenke allein lösen keine Hilfe aus. Im Training bleibt die Hilfe aus.

Im Shop können höchstens zwei Buffs und zwei Debuffs gleichzeitig auf eine Person wirken. Pro Empfänger müssen zwischen zwei Hilfen mindestens 6 Sekunden vergehen, zwischen zwei Angriffen mindestens 12 Sekunden, auch bei erfolgreicher Abwehr. Aktive Buffs sind nicht verlängerbar. Zwei alkoholische Getränke besetzen zwei Plätze. Kaffee und Energy können bei vollem Buff-Limit den Pegel senken. Für jeden Käufer gilt außerdem eine Pause von zwei Sekunden. Der Server prüft jede Aktion vor dem Abbuchen.

Game.cs und Shop.cs erweitern die Finale-Fassung um die Aufholhilfe und Empfängerlimits. PartyEngine.cs übernimmt die Spielaktionen und die persönlichen Zustände. LANcade startet die eingebettete Simulation ohne eigenes Fenster und ohne zusätzlichen Netzwerkport. app/games/jetoni/index.mjs ordnet die WebSocket-Sitzungen den Plätzen zu. Der Austausch mit der Simulation erfolgt ausschließlich über Prozesskanäle. Der Prozess endet beim Schließen des Spielraums oder der Serververbindung.

Die Jetoni-Lobby hält bei einem Verbindungsabbruch einen Platz 30 Sekunden frei. Während einer laufenden Partie bleiben Sitzreihenfolge und Kredite erhalten. Beim erneuten Beitritt im selben Browser werden keine Käufe, Geschenke oder Anfragen wiederholt. „Neue Runde“ öffnet die Revanche. „Quit“ des Hosts am Ende schließt nur Jetoni Wars. Die Party und andere laufende Spiele bleiben bestehen.

## Party-WLAN ohne Router

1. LANcade.exe normal starten und am Host „Party-WLAN starten“ wählen. Für den temporären Filter benötigt allein der Windows-Helfer PartyWifi.exe Administratorrechte. Die Windows-Abfrage erscheint erst beim bewussten Start. Die EXE ist lokal gebaut und nicht signiert.
2. Der erste Code verbindet das Telefon mit dem neuen WLAN. Bei „Kein Internet“ verbunden bleiben. Der zweite öffnet die Lobby oder das aktuelle Spiel. Im laufenden WLAN genügt der zweite Code. Kamera-Apps verarbeiten WLAN-Daten und Weblinks getrennt.
3. „WLAN zurücksetzen“ trennt die Gäste. Beim letzten Host-Tab wartet der Server nach dem Trennen der Verbindung fünf Sekunden auf ein mögliches Neuladen. Das Schließen des LANcade-Fensters beendet auch den Helfer über das geschlossene Steuerrohr. Bei einer hängenden Browserverbindung kann das Erkennen des Abbruchs länger dauern. Das Schließen des QR-Fensters und der Wechsel zwischen Lobby und Spielen lassen das WLAN aktiv.

### Schutz und Grenzen

- Der Zugangspunkt nutzt Windows Wi-Fi Direct mit LegacySettings für gewöhnliche WLAN-Geräte. Er braucht einen passenden Treiber, ein eingeschaltetes WLAN-Funkmodul und einen erkennbaren virtuellen Wi-Fi-Direct-Adapter. Es wird keine Internetfreigabe eingerichtet. Ein bereits aktives Direktnetz wird abgelehnt. Die Zahl der möglichen Handys hängt von Windows und dem Adapter ab.
- Das WLAN heißt „LANCADE join“. Der Server erzeugt bei jedem Start ein neues Passwort. Er liest keine gespeicherten Kennwörter. Nur eine authentifizierte Host-Verbindung über 127.0.0.1 kann die Steuerung auslösen und erhält die Codes. Zugangsdaten stehen weder in Kommandozeilen noch in LANcade-Protokollen. Bei einem veralteten Schlüssel auf dem Handy „LANCADE join“ entfernen und den neuen WLAN-Code scannen.
- NetworkGuard.cs richtet vor dem Start eine dynamische Sitzung der Windows Filtering Platform ein. Die Filter betreffen die inaktiven Wi-Fi-Direct-Schnittstellen. LANcade prüft die tatsächliche aktive Schnittstelle und ihre IPv4-Adresse, bevor der Code angezeigt wird. Bei fehlendem Schutz gibt es keinen automatischen Wechsel auf einen gewöhnlichen Hotspot. Die Filter werden während der Sitzung erneut geprüft. Bei einem Fehler wird das WLAN beendet.
- Auf diesen Schnittstellen erlauben die Filter für IPv4 den gewählten TCP-Spielport und die Adressvergabe über DHCP mit UDP 67/68. Der eingehende Spielverkehr wird zusätzlich auf den Anwendungspfad begrenzt. Andere Dienste wie Windows-Dateifreigaben, Remotedesktop, IPv6 und IP-Weiterleitung werden gesperrt. Die Ausnahmen setzen keine vorhandene Firewall-Sperre außer Kraft. Die dynamischen Filter entfernt Windows bei Sitzungsende, auch bei Prozessabbruch. Die Windows-Firewall und vorhandene Regeln bleiben unverändert.
- Der Schutz bezieht sich auf den PC im Party-WLAN. Es gibt keine Garantie für die Trennung der Handys auf Funkebene. Geräte im normalen Heimnetz behalten ihren bisherigen Zugriff. LANcade ist ein lokaler HTTP-Dienst ohne TLS. Nur vertrauenswürdigen Gästen Zugang geben. Für eine zwingende Trennung aller Teilnehmer ist ein Zugangspunkt mit Geräteisolation erforderlich.
- Ein Test mit echten Handys am Ziel-PC sollte den Beitritt, den fehlenden Zugriff auf eine bereits vorhandene Freigabe und den Abbruch nach „WLAN zurücksetzen“ umfassen. Für einen Test keine zusätzlichen Dienste öffnen. Die Firewall eingeschaltet lassen.

Microsoft dokumentiert den [lokalen Zugangspunkt](https://learn.microsoft.com/en-us/samples/microsoft/windows-classic-samples/wifi-direct-legacy/), die [dynamischen Filtersitzungen](https://learn.microsoft.com/en-us/windows/win32/fwp/object-management) und die [Filterbedingungen](https://learn.microsoft.com/en-us/windows/win32/fwp/filtering-conditions-available-at-each-filtering-layer).

## Automatische Updates ab 1.8

Die Windows-EXE prüft beim Start das [aktuelle GitHub-Release](https://github.com/Bibedibabedibuh/LANcade/releases/latest), bevor sie einen Spielport öffnet. Das gilt auch für PCs, die anschließend einer anderen Party beitreten. Gäste im Browser bekommen die Spieldateien vom Host. Eine laufende Party wird nicht für ein Update unterbrochen.

- Gibt es eine neuere Version, lädt LANcade sie automatisch herunter, prüft die SHA-256-Summe der ZIP-Datei und die Programmversion, ersetzt die EXE und startet sie neu. Das Verzeichnis muss beschreibbar sein. Bei einem Fehler bleibt die Lobby gesperrt. Schließe bei einer Dateisperre weitere laufende Kopien und starte LANcade erneut.
- Ohne Internet ist Spielen auch beim ersten Start möglich, solange kein neueres Release bekannt ist. Die höchste von GitHub gemeldete Version bleibt unter `%LOCALAPPDATA%\LANcade\Updates\required.txt` gespeichert. Nach einem abgebrochenen Update gilt die Sperre auch offline. Eine manuell installierte, mindestens ebenso aktuelle EXE erfüllt die Anforderung ebenfalls.
- Die [öffentlichen Releases](https://github.com/Bibedibabedibuh/LANcade/releases) sind ohne GitHub-Konto abrufbar. Gäste im Browser brauchen keinen eigenen Download.
- Die Version 1.7 hat noch keinen Updater. Für den Umstieg die neue EXE einmal manuell installieren. Das Update ersetzt nur die EXE. Eigene Tastenprofile bleiben erhalten.

---

## Gemeinsam entwickeln

Für den ersten Start nach dem Klonen das Repository in PowerShell öffnen und mit Node.js 26.15.1 x64 `./Build.ps1` ausführen. Die Spielressourcen und die Bibliothek `ws` sind für den Offline-Betrieb enthalten. Der Build verwendet Microsoft.Web.WebView2 1.0.3179.45 aus dem lokalen NuGet-Cache oder lädt das SDK einmalig von NuGet herunter. Für einen Offline-Build kann die Datei `microsoft.web.webview2.1.0.3179.45.nupkg` auch unter `build/desktop/` liegen. Das Skript prüft den SHA-256-Wert vor dem Entpacken.

Änderungen an einem eigenen Branch vornehmen und per Pull Request in `main` zusammenführen. Für lokale Tests ohne LAN-Freigabe nach dem Build `node app/server.mjs --test` starten. Die angezeigte Adresse öffnet die Host-Lobby. Für einen Gast dieselbe Adresse mit `localhost` anstelle von `127.0.0.1` in einem zweiten Browserprofil öffnen.

## Ausführen und bauen

Auf dem Party-PC werden Windows x64, .NET Framework 4.8 und die [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) benötigt. Die EXE enthält Node.js, die WebView2-Anbindung, alle lokalen Spielressourcen und die fünf Spielmodule. Gäste brauchen nur ihren Browser.

Ein Doppelklick öffnet das Spielfenster. Die Leiste unten zeigt den Serverstatus, die Host-Adresse, die gewählte Netzwerkschnittstelle, die Gästezahl und die kopierbare LAN-Adresse. Im Vollbild wird sie ausgeblendet. Beim Minimieren läuft die Party weiter. Ein zweiter Start aktiviert das vorhandene Fenster. Schließen beendet die Party für alle. Nach „Party beitreten“ führt Alt+Pos1 zurück zur eigenen Party.

Das Desktopfenster verwendet ein eigenes WebView2-Profil unter `%LOCALAPPDATA%\LANcade\WebView2`. Die Tastenprofile des bisherigen Browsers werden nicht automatisch übernommen.

Zum Starten aus dem Quellordner Node.js 24 oder 26 mit dem enthaltenen Modul ws verwenden. Die beiden lokalen Helfer einmalig kompilieren. Der vollständige Paketbau unten erledigt diese Schritte ebenfalls.

    .\jetoni\Compile.ps1
    .\windows\Compile.ps1 -OutputFile .\windows\PartyWifi.exe
    node app/server.mjs --no-browser

Für die eigenständige Windows-Datei wurde Node.js 26.15.1 x64 mit integriertem --build-sea und der C#-Compiler des Windows .NET Framework verwendet. In PowerShell im entpackten Ordner ausführen.

    .\Build.ps1

Bei einem anderen Node-Installationspfad lässt sich -NodeExe mit dem Pfad zu node.exe angeben. -OutputFile legt den Zielpfad fest. Das Skript baut die EXE mit den Programmdaten aus app und setzt zum Schluss Tastatur-Icon und Windows-Dateiinformationen. Kein npm install erforderlich. Bei einem Laufzeitwechsel die Versions- und Lizenzinformationen aktualisieren. Die eingebetteten Hinweise stehen in app/public/lizenzen.txt.

## Eine Windows-Version veröffentlichen

1. Wenn alle Änderungen bereit sind, in [app/package.json](app/package.json) die `version` erhöhen, zum Beispiel von `1.9.0` auf `1.9.2`. Das löst nach der Veröffentlichung ein **Pflichtupdate** aus. Die Versionsnummer gilt für Server, EXE, ZIP und die erste Zeile der beigepackten Anleitung.
2. Die Änderung in `main` übernehmen. [GitHub Actions](https://github.com/Bibedibabedibuh/LANcade/actions/workflows/release.yml) baut die Windows-EXE, testet sie und packt `LANcade.exe` und `Start-hier.txt` in eine ZIP-Datei. Der Workflow läuft auch bei Pull Requests gegen `main`. Das Testpaket steht im jeweiligen Lauf 14 Tage lang unter „Artifacts“ bereit.
3. Nur der aktuelle Stand auf `main` mit höherer Versionsnummer wird veröffentlicht. GitHub Actions legt einen Entwurf an, lädt die ZIP hoch und prüft Dateiname, Größe und SHA-256. Erst dann erscheint das [aktuelle Release](https://github.com/Bibedibabedibuh/LANcade/releases/latest) mit einem Tag wie `desktop-1.9.2`. Der Workflow verwendet das von GitHub bereitgestellte Token.

Mit gleicher Versionsnummer bleibt das bisherige Release unverändert. Über „Run workflow“ auf `main` lässt sich der Ablauf erneut starten. Bei einem abgebrochenen Upload den unveröffentlichten Entwurf für diese Version prüfen. Bei einem Konflikt nur den fehlerhaften Entwurf entfernen und den Lauf wiederholen. Bereits veröffentlichte Fehler mit einer höheren Versionsnummer korrigieren.

Für einen lokalen Pakettest nach `.\Build.ps1` in PowerShell 7 `.\build\PackageRelease.ps1` ausführen. Die ZIP liegt danach in `dist`.

## Aufbau

- app/server.mjs liefert statische Ressourcen aus einer festen Liste aus. Lobby und Spiele verwenden einen HTTP-Port und WebSockets mit gleicher Origin. Privates IPv4-Netz, keine Cloud, kein Internetdienst. Nur in einem vertrauenswürdigen privaten Netz betreiben. Der Verkehr ist unverschlüsselt.
- Ein Host pro laufender EXE. Je Spiel kann eine Arena offen bleiben. Der Server verwaltet Timer, Spielzustände und Eingaben unabhängig vom aktiven Browser-Tab. Sitzungen verwenden zufällige HttpOnly-Cookies. Die öffentlichen Spieler-IDs sind getrennt davon. Gastgeräte erhalten keine Host-Berechtigung über die Einladungsadresse.
- app/public/index.html, lobby.js, lobby.css und art.js bilden die Party-Oberfläche. Die Spielseiten laufen in einem gleichursprünglichen Frame. Über window.parent.PARTY erhalten sie Name, Rolle, Adresse, QR-Code und die Aktionen zum Einladen und Zurückkehren. room-qr.js zeigt die Vorschau auf dem Host an.
- app/games enthält je Spiel ein Modul mit createGame({host}), connect(ws,user), leave(user), status() und close(). Die Simulation nutzt die bestehende Spiellogik aus app/public/kickring/game.js und app/public/dagebaem/engine.js. Der frühere Kickring-Browser-Host wurde auf den gemeinsamen Server verlegt.
- Die Windows-EXE verwendet das GUI-Subsystem. `app/desktop.mjs` entpackt den WinForms-Host aus `windows/Desktop.cs` und die WebView2-Bibliotheken temporär. Das Steuerrohr koppelt die Lebensdauer des Fensters an den Server. Die Serverleiste nutzt die vorhandenen Lobby-Daten.
- Der Launcher prüft ab TCP 8787 bis zu 30 Ports. `--test` bindet nur an die lokale Testadresse ab 18541. Mit `--test --desktop` öffnet sich dazu das Spielfenster mit einem separaten Testprofil. Ohne `--desktop` starten `--test` und `--no-browser` die EXE ohne sichtbares Fenster. Für den Serverbetrieb mit Konsolenausgabe `node app/server.mjs --no-browser` verwenden.
- Die Windows-EXE enthält den Helfer als Ressource. Der Server entpackt ihn nur bei Bedarf in ein temporäres Verzeichnis. Der normale Server benötigt keine Administratorrechte. WifiBroker.cs verbindet den Windows-Helfer über eine lokale, zugriffsgeschützte Pipe mit der erhöhten Instanz. Das Ende der Steuerverbindung löst die Bereinigung aus.
- Die WebP-Vorschaubilder sind bereits enthalten. Optional rendern node build/posters.cjs und node build/jetoni-poster.cjs sie aus dem Spielmaterial erneut. Dazu werden Playwright und Chrome benötigt.

## Automatische Prüfungen

In PowerShell aus diesem Verzeichnis starten.

    node test-kickring/rules.cjs
    node test-kickring/arenas.cjs
    node test-kickring/multiball.cjs
    node test-kickring/network.mjs
    node --test test-dagebaem/engine.test.mjs test-dagebaem/party.test.mjs
    .\test-jetoni-finale\Run.ps1
    node --test tests/brawl.test.mjs tests/wifi.test.mjs
    node --test tests/series.test.mjs tests/results.test.mjs tests/galopp.test.mjs
    node --test tests/aimgott.test.mjs tests/aimgott-camera.test.mjs tests/release.test.mjs
    .\tests\Protection.ps1
    .\tests\Updates.ps1
    (Start-Process .\LANcade.exe -ArgumentList '--check-wifi' -Wait -PassThru).ExitCode
    node tests/load.cjs .\LANcade.exe

Ohne EXE-Argument verwendet der Lasttest die Quellversion mit kompiliertem Jetoni-Helfer. LONG_TEST=1 als Umgebungsvariable verlängert ihn von 20 auf 90 Sekunden. Der Test nutzt 26 Party-Sitzungen mit insgesamt 28 Spielverbindungen. Der Host hat in Kickring, DAGEBÄM! und Jetoni Wars je einen Platz. Der Test verwendet lokale Verbindungen und misst keine Funkreichweite oder WLAN-Kapazität. Der separate Session-Browsertest spielt ein Rennen mit zwei Teilnehmern, prüft die doppelte Wertung und wechselt über eine Wiederholung zu Kickring.

`tests/Updates.ps1` prüft die Sperre und den Austausch einer laufenden Test-EXE in einem isolierten Ordner. Mit `-Live` lädt der Test das echte aktuelle Paket herunter und verifiziert es ohne Ausführung. Die gebaute EXE prüft auch für `--test` und `--no-browser` die Version. Bei `--check-update` erfolgt nur die Prüfung ohne Spielstart oder Installation (Exitcode 0 aktuell, 2 Update nötig, 1 Fehler). Für lokale Entwicklung ohne GitHub-Abfrage direkt `node app/server.mjs --test` verwenden.

Optionaler Browser-Test mit lokal verfügbarem Playwright und Chrome auf einem PC mit privater Netzwerkadresse.

    node tests/browser.cjs .\LANcade.exe
    node tests/desktop.cjs .\LANcade.exe
    node tests/series-browser.cjs .\LANcade.exe
    node tests/galopp-browser.cjs .\LANcade.exe
    node tests/galopp-music.cjs
    node tests/aimgott-browser.cjs
    node tests/aimgott-audio.cjs
    node tests/brawl-browser.cjs .\LANcade.exe
    node tests/keys-browser.cjs .\LANcade.exe
    node tests/jetoni-browser.cjs .\LANcade.exe
    node tests/wifi-browser.cjs

`aimgott-browser.cjs` spielt alle sechs Runden mit Maus und simuliertem Handy durch. Der Test prüft unter anderem die Empfindlichkeit, die beweglichen Ziele und den Zoom beim Rundenwechsel. `aimgott-audio.cjs` prüft die Waffengeräusche im Browser. Mit `node tests/aimgott-audio.cjs soundcheck.wav` lässt sich eine Hörprobe speichern.

Protection.ps1 testet das Filtermodell, die Datenstrukturen und die lokale Schnittstellenerkennung ohne Installation von Filtern. --check-wifi lädt die Windows-Schnittstellen ohne Funkstart. wifi-browser.cjs verwendet einen simulierten Zugangspunkt, bindet nur lokal und prüft QR-Codes, Gastrechte, Abbruch, Fehlerfälle, Wiederherstellung und mehrere Host-Tabs. Die dabei angelegten Testbilder und Daten unter shots enthalten ausschließlich simulierte WLAN-Zugangsdaten.

browser.cjs prüft Kickring und DAGEBÄM! mit Host und Gästen in Chrome. jetoni-browser.cjs testet Training, Einladungslinks, Mobilansicht, Tastatur, Shop, Neuladen, Sieg, Revanche und das Schließen des Spielraums. Aufnahmen liegen danach in shots. Das ersetzt keine Probe mit mehreren Handys am Veranstaltungsort.

## Gestaltung

Die Lobby zeigt zwölf wählbare Figuren vor einer Skyline im Pixelstil. Das Tastatur-Logo und die Figuren wurden für LANcade gestaltet. Die Spielgrafiken stammen aus den jeweiligen Originalprojekten.

