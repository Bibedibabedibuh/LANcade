# LANcade 1.15.6 · Party-Lobby

LANcade bringt Kickring, DAGEBÄM!, Jetoni Wars Finale, Galopp Blitz, Aim Gott, Galaxy Brawl, Panel panic, BRICKSTORM, Castle Carnage und Throne Wars in eine gemeinsame Party-Lobby. Der Windows-PC hostet die Party im eigenen LANcade-Fenster. Gäste spielen per Browser oder Handy mit. Die QR-Codes entstehen lokal.

**[Aktuelle Windows-Version herunterladen](https://github.com/Bibedibabedibuh/LANcade/releases/latest)** · Windows 10 oder 11 (64 Bit) · Unter **Assets** die Datei mit der Endung `-Desktop.zip` wählen. Der lokale Entwicklungsstand kann bereits weitere Spiele enthalten.

## So startet ihr

1. Lade die ZIP **nur auf dem Party-PC** herunter. Klicke mit der rechten Maustaste darauf und wähle **Alle extrahieren**. Öffne im entpackten Ordner `LANcade.exe` per Doppelklick. Du brauchst kein GitHub-Konto.
2. Klicke in der Lobby auf **Einladen**. Gäste im selben privaten Netzwerk scannen den QR-Code mit dem Handy oder öffnen die **Gästeadresse** samt Port im Browser. Du kannst die Adresse unten im LANcade-Fenster per Klick kopieren.
3. Jeder Gast wählt einen Namen und eine Figur und klickt auf **Lobby betreten**. Du klickst beim gewünschten Spiel auf **Spiel öffnen**, die anderen auf **Beitreten**. Sobald alle da sind, startest du die Runde im Spiel.

**Ohne Router** könnt ihr auf einem geeigneten Windows-PC ein [Party-WLAN starten](#party-wlan-ohne-router). Scannt zuerst den WLAN-Code für **LANCADE join**, dann den Code für die Lobby.

## Tipps für den Party-PC

- LANcade braucht .NET Framework 4.8 und die [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). Die EXE ist nicht digital signiert. Lade sie direkt aus den [LANcade-Releases](https://github.com/Bibedibabedibuh/LANcade/releases) herunter.
- Lass das Fenster während der Party geöffnet. Du kannst es minimieren. Schließt du es, endet die Party für alle.
- Falls die Verbindung abbricht, öffne dieselbe Gästeadresse im selben Browser erneut. Prüfe bei Problemen, ob Handy und Host im selben Netz sind. Im Party-WLAN hilft es, den zweiten QR-Code erneut zu scannen.
- Die Windows-Versionen ab 1.8 prüfen beim Start auf [Updates](#automatische-updates-ab-18). Gäste im Browser bekommen die aktuelle Spielversion direkt vom Host.

## LANDashboard

Wähle **Anmelden → Mit LANDashboard anmelden**. LANcade öffnet das [LANDashboard](https://lanparty.dg-media.com/) im Browser. Melde dich dort an und bestätige die Freigabe nur, wenn der achtstellige Vergleichscode mit dem in LANcade übereinstimmt. Wechsle zurück zu LANcade. Die Lobby übernimmt dein Profil automatisch und schließt die Anmeldung. Falls kein Browserfenster erscheint, nutze „LANDashboard öffnen“ oder den QR-Code. Das Passwort bleibt beim Dashboard. Der Host empfängt die freigegebenen Profildaten. Nickname und Bild sind in der Lobby sichtbar. Deinen echten Namen kannst du zusätzlich für die eigene Kontoansicht freigeben. Die Anmeldung bleibt auf diesem Host für denselben Browser gespeichert. **Hier abmelden** entfernt den lokalen Zugriff, im Dashboard-Profil kannst du ihn widerrufen. Alternativ funktioniert der sechsstellige Einmalcode aus **Profil → LANcade verbinden**. Ohne Konto wählst du ein Gastprofil.

Steigt jemand während einer Cup-Partie aus, hält das Dashboard das Ergebnis zur Prüfung durch die Spielleitung zurück. Zuschauer bleiben außen vor.

Nur der Host hinterlegt im gleichen Dialog den Event-Schlüssel der Spielleitung. Damit überträgt LANcade auch die Namen und Ergebnisse nicht gekoppelter Teilnehmer als Gäste. Informiert alle vor dem Spiel. Nutzt die Funktion nur im vertrauten LAN, die lokale Lobby spricht HTTP. Der Host sendet per HTTPS an das LANDashboard. Die Verbindung erfordert die passende Dashboard-Version. Ohne Event-Schlüssel bleiben die Ergebnisse lokal.

Ohne vorherige Freigabe ist jede Partie eine Spaßrunde. Für den Cup wählt die Spielleitung vor dem Start im Dashboard Modus und eingecheckte Teilnehmer. Die nächste passende Einzelpartie oder Party-Session nutzt die Freigabe einmal. Offline gestartete Partien erhalten später keine Freigabe. Bereits erfasste Ergebnisse werden nachgesendet. Die verschlüsselte Warteschlange liegt im Windows-Benutzerprofil unter `%LOCALAPPDATA%\LANcade\Dashboard`. [Schnittstelle und Testdaten](docs/LANDashboard.md)

## Automatische Updates ab 1.8

Die Windows-EXE prüft beim Start das [aktuelle GitHub-Release](https://github.com/Bibedibabedibuh/LANcade/releases/latest), bevor sie einen Spielport öffnet. Das gilt auch für PCs, die anschließend einer anderen Party beitreten. Gäste im Browser bekommen die Spieldateien vom Host. Eine laufende Party wird nicht für ein Update unterbrochen.

- Gibt es eine neuere Version, lädt LANcade sie automatisch herunter, prüft die SHA-256-Summe der ZIP-Datei und die Programmversion, ersetzt die EXE und startet sie neu. Das Verzeichnis muss beschreibbar sein. Bei einem Fehler bleibt die Lobby gesperrt. Schließe bei einer Dateisperre weitere laufende Kopien und starte LANcade erneut.
- Ohne Internet ist Spielen auch beim ersten Start möglich, solange kein neueres Release bekannt ist. Die höchste von GitHub gemeldete Version bleibt unter `%LOCALAPPDATA%\LANcade\Updates\required.txt` gespeichert. Nach einem abgebrochenen Update gilt die Sperre auch offline. Eine manuell installierte, mindestens ebenso aktuelle EXE erfüllt die Anforderung ebenfalls.
- Die [öffentlichen Releases](https://github.com/Bibedibabedibuh/LANcade/releases) sind ohne GitHub-Konto abrufbar. Gäste im Browser brauchen keinen eigenen Download.
- Version 1.7 hat noch keinen Updater. Bei 1.8.0 und 1.9.0 kann die Prüfung ohne GitHub-Anmeldung an der HTTPS-Verbindung scheitern. Für den Umstieg die korrigierte EXE einmal manuell installieren. Das Update ersetzt nur die EXE. Eigene Tastenprofile bleiben erhalten.

## Eine Windows-Version veröffentlichen

1. Wenn alle Änderungen bereit sind, in [app/package.json](app/package.json) die `version` erhöhen, zum Beispiel von `1.8.0` auf `1.8.1`. Das löst nach der Veröffentlichung ein **Pflichtupdate** aus. Die Versionsnummer gilt für Server, EXE, ZIP und die erste Zeile der beigepackten Anleitung.
2. Die Änderung in `main` übernehmen. [GitHub Actions](https://github.com/Bibedibabedibuh/LANcade/actions/workflows/release.yml) baut die Windows-EXE, testet sie und packt `LANcade.exe` und `Start-hier.txt` in eine ZIP-Datei. Der Workflow läuft auch bei Pull Requests gegen `main`. Das Testpaket steht im jeweiligen Lauf 14 Tage lang unter „Artifacts“ bereit.
3. Nur der aktuelle Stand auf `main` mit höherer Versionsnummer wird veröffentlicht. GitHub Actions legt einen Entwurf an, lädt die ZIP hoch und prüft Dateiname, Größe und SHA-256. Erst dann erscheint das [aktuelle Release](https://github.com/Bibedibabedibuh/LANcade/releases/latest) mit einem Tag wie `desktop-1.8.1`. Der Workflow verwendet das von GitHub bereitgestellte Token.

Mit gleicher Versionsnummer bleibt das bisherige Release unverändert. Über „Run workflow“ auf `main` lässt sich der Ablauf erneut starten. Bei einem abgebrochenen Upload den unveröffentlichten Entwurf für diese Version prüfen. Bei einem Konflikt nur den fehlerhaften Entwurf entfernen und den Lauf wiederholen. Bereits veröffentlichte Fehler mit einer höheren Versionsnummer korrigieren.

Für einen lokalen Pakettest nach `.\Build.ps1` in PowerShell 7 `.\build\PackageRelease.ps1` ausführen. Die ZIP liegt danach in `dist`.

Der lokale Build aktualisiert auch bei abweichendem `-OutputFile` immer `runtime\LANcade.exe` und `runtime\Start-hier.txt`. Mit `.\build\PackageRelease.ps1 -ExePath .\runtime\LANcade.exe` lässt sich diese Runtime direkt verpacken.

## Gemeinsam entwickeln

Für den ersten Start nach dem Klonen das Repository in PowerShell öffnen und mit Node.js 26.15.1 x64 `./Build.ps1` ausführen. Die Spielressourcen und die Bibliothek `ws` sind für den Offline-Betrieb enthalten. Der Build verwendet Microsoft.Web.WebView2 1.0.3179.45 aus dem lokalen NuGet-Cache oder lädt das SDK einmalig von NuGet herunter. Für einen Offline-Build kann die Datei `microsoft.web.webview2.1.0.3179.45.nupkg` auch unter `build/desktop/` liegen. Das Skript prüft den SHA-256-Wert vor dem Entpacken.

Änderungen an einem eigenen Branch vornehmen und per Pull Request in `main` zusammenführen. Für lokale Tests ohne LAN-Freigabe nach dem Build `node app/server.mjs --test` starten. Die angezeigte Adresse öffnet die Host-Lobby. Für einen Gast dieselbe Adresse mit `localhost` anstelle von `127.0.0.1` in einem zweiten Browserprofil öffnen.

## Ausführen und bauen

Auf dem Party-PC werden Windows x64, .NET Framework 4.8 und die [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) benötigt. Die EXE enthält Node.js, die WebView2-Anbindung, alle lokalen Spielressourcen und die acht Spielmodule. Gäste brauchen nur ihren Browser.

Ein Doppelklick öffnet das Spielfenster. Die Leiste unten zeigt den Serverstatus, die Host-Adresse, die gewählte Netzwerkschnittstelle, die Gästezahl und die kopierbare LAN-Adresse. Im Vollbild wird sie ausgeblendet. Beim Minimieren läuft die Party weiter. Ein zweiter Start aktiviert das vorhandene Fenster. Schließen beendet die Party für alle. Nach „Party beitreten“ führt Alt+Pos1 zurück zur eigenen Party.

Die Titelleiste des Programmfensters zeigt die installierte LANcade-Version. Oben beim Logo steht die Version der verbundenen Lobby. Bei einer fremden Party können sich die beiden Nummern unterscheiden.

Das Desktopfenster verwendet ein eigenes WebView2-Profil unter `%LOCALAPPDATA%\LANcade\WebView2`. Die Tastenprofile des bisherigen Browsers werden nicht automatisch übernommen.

Zum Starten aus dem Quellordner Node.js 24 oder 26 mit dem enthaltenen Modul ws verwenden. Die beiden lokalen Helfer einmalig kompilieren. Der vollständige Paketbau unten erledigt diese Schritte ebenfalls.

    .\jetoni\Compile.ps1
    .\windows\Compile.ps1 -OutputFile .\windows\PartyWifi.exe
    node app/server.mjs --no-browser

Für die eigenständige Windows-Datei wurde Node.js 26.15.1 x64 mit integriertem --build-sea und der C#-Compiler des Windows .NET Framework verwendet. In PowerShell im entpackten Ordner ausführen.

    .\Build.ps1

Bei einem anderen Node-Installationspfad lässt sich -NodeExe mit dem Pfad zu node.exe angeben. -OutputFile legt den Zielpfad fest. Das Skript baut die EXE mit den Programmdaten aus app und setzt zum Schluss Tastatur-Icon und Windows-Dateiinformationen. Kein npm install erforderlich. Bei einem Laufzeitwechsel die Versions- und Lizenzinformationen aktualisieren. Die eingebetteten Hinweise stehen in app/public/lizenzen.txt.

## In der Party-Lobby

Die Spielkarten sind alphabetisch sortiert. Nach der ersten Eingabe spielt die Lobby Jazz mit E-Piano, Vibrafon, Bass und Schlagzeug. Mit der Notentaste schaltest du nur die Musik um. Dein Browser merkt sich die Einstellung. Im Spiel und bei ausgeblendeter Lobby pausiert die Musik.

**Zuschauen** funktioniert in allen zehn Spielen. Als Gast ohne eigenen Platz kannst du neben „Beitreten“ auch „Zuschauen“ wählen. Ist der Raum voll oder die Runde schon gestartet, öffnet die Spielkarte direkt die Zuschaueransicht. Einen reservierten Platz erhältst du über „Zum Spiel“ zurück. In einer laufenden Party-Session findest du „Zuschauen“ im Spielplan, wenn du nicht teilnimmst.

Das Auge oben zeigt die Zuschauerzahl. Tippe darauf, um die Namen und Rollen zu sehen. Zuschauer belegen keinen Platz, erhalten keine Punkte und bleiben beim Neustart im selben Raum Zuschauer. Zum Mitspielen kehrst du in die Lobby zurück und wählst vor dem nächsten Start „Beitreten“. In Throne Wars gilt beim Zuschauen die Kartensicht des Hosts. In Jetoni Wars siehst du die Bahn des Hosts. Private Anfragen und Kreditlisten bleiben ausgeblendet.

Beim Öffnen eines Spiels zeigt die Lobby den Namen des Spielraums an, bis die Spielseite geladen ist und die ersten Spieldaten eintreffen. Nach acht Sekunden kannst du mit „Erneut versuchen“ die Verbindung neu aufbauen. „Zur Lobby“ bringt dich zur Spielkarte oder zum Session-Spielplan zurück. Während einer laufenden Runde erklärt die Rückfrage, was mit deinem Platz passiert. Mit dem × auf der Spielkarte schließt der Host den Raum für alle.

Auf der Plattform könnt ihr miteinander herumalbern, während ihr auf den Spielstart wartet. Die Buttons funktionieren auch auf dem Handy. Am PC lauft ihr mit A/D oder den Pfeiltasten und springt mit der Leertaste oder ↑. J ist die Faust, K schubst die nächste Figur. Mit B könnt ihr rülpsen, mit F furzen. Beide teilen sich zwei Sekunden Abklingzeit. Der Lautsprecher schaltet den Lobby-Ton nur in eurem Browser aus.

Geht zum rosa „Dildo Deluxe“ aus Jetoni Wars. Mit E oder „Aufheben“ nehmt ihr ihn in die Hand, mit derselben Taste werft ihr ihn. Beim Laufen werft ihr in Laufrichtung, im Stand zur nächsten Person. Es gibt genau ein Exemplar. Wechselt der Träger in ein Spiel oder verlässt er die Lobby, fällt es auf die Plattform zurück.

Klickt auf die Online-Anzeige, um alle Namen und laufenden Spiele zu sehen. Wer schon spielt, nimmt an der Rauferei nicht teil. Es gibt keine Lebenspunkte und keinen Einfluss auf die Spiele. Die Lobby überträgt Bewegungen über die bestehende Verbindung. Der Server verwaltet das Wurfobjekt, Treffer und Abklingzeiten.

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

- **Prio ändern.** Wer in der Pause einsteigt, kann die Wahl bis zum Öffnen der nächsten Runde ändern. Überspringt der Host deine Prio, rückt sie automatisch auf die nächste Runde. Du kannst sie in dieser Pause noch verschieben. Nach dem Finale gibt es keine Ersatzrunde.
- **Platz freigeben.** Bei der Priowahl und in Pausen kann der Host den Platz eines Offline-Gasts freigeben. Bisherige Punkte bleiben in der Tabelle. Im selben Browser ist bei freiem Platz ein Wiedereinstieg mit der bisherigen Wertung möglich. Fehlt vor dem Spielstart jemand im Spielraum, fragt LANcade beim Host nach.
- **Rundenergebnis öffnen.** Klappe im Spielplan eine gewertete Runde auf. Du siehst pro Person die Platzierung, soweit vom Spiel gemeldet, die Prio, den Punktegewinn und den damaligen Gesamtstand. Wer nicht angetreten ist oder die Runde nicht beendet hat, erhält null Punkte. Ist der Grund bekannt, steht dort „Aufgegeben“ oder „Verbindung verloren“. Hängt die Siegerehrung, kann der Host sie nach 30 Sekunden in der Lobby abschließen. Die Punkte bleiben erhalten.
- **LANDashboard.** Die Schnittstelle erfasst insgesamt bis zu zwölf Personen, auch nach einer Platzfreigabe. Für einen dreizehnten Teilnehmer kann der Host nach Rückfrage lokal weiterspielen. Die Session gilt dann im Dashboard als abgebrochen.

## Throne Wars · 2 bis 12 Spieler

Öffne Throne Wars als Einzelspiel. Der Host wählt zwei bis zwölf Burgen, die Karte, 6, 12 oder 20 Spielminuten und einfaches oder doppeltes Tempo. Für den vollen Ausbau empfiehlt sich eine längere Partie. Die KI übernimmt freie Burgen beim Start. Du kannst auch allein gegen Bots spielen. Nach einem Verbindungsabbruch kannst du im selben Browser wieder einsteigen.

**Heer** – Wähle eine Zielburg auf der Karte oder in der Liste. Mit „Hälfte“, „Alle“ oder den einzelnen Zählern bestimmst du die Stärke der Armee. Erst der Ausmarsch schickt sie los. Jeder Soldat sucht sich selbst Gegner. Speere kontern Reiter, Reiter kontern Bögen. Bogenschützen feuern aus der Distanz. Wälder und Berge bremsen, über Wasser führen Brücken.

**Kaserne** – Du startest mit acht Speerträgern und vier Milizionären. Wähle 1, 5 oder 10 und tippe auf den Typ, um den gesamten Block zu bestellen. Kosten und Plätze werden sofort reserviert. Über × entfernst du einzelne wartende Einheiten und erhältst die Kosten bis zum Lagerlimit zurück. Ab Schloss IV arbeiten zwei Reihen gleichzeitig. Unter „Einheiten & Konter“ findest du die aktuellen Werte.

| Schloss | Neue Einheiten | Einsatz |
|---|---|---|
| I | Miliz und Speerträger | Preiswerte Wache und doppelter Speerschaden gegen Reiter |
| II | Schwertkämpfer und Bogenschützen | Schwerter blocken zwei Punkte Pfeilschaden. Bögen schießen über fünf Felder. |
| III | Reiter mit Stall und Rammen mit Werkstatt | Reiter verursachen 50 % mehr Schaden gegen Bögen und Armbrüste. Rammen bremsen ihren Verband und treffen das Tor für 22 Punkte. |
| IV | Armbrustschützen und Katapulte mit Werkstatt | Bolzen durchdringen Schilde. Katapulte feuern auf drei bis acht Felder und verursachen 18 Punkte Torschaden. |

Rammen und Katapulte teilen sich ein Limit von zwei Geräten pro Schlossstufe. Sie ziehen nur gegen Burgen. Verteidiger rücken gegen feuernde Katapulte aus. Feldärztinnen können Geräte weder heilen noch wiederbeleben.

**Burghof** – Jede Burg produziert Gold, Holz, Stein und Nahrung. Das Lager fasst je 300. Der Bautrupp verbessert das Schloss oder ein Gebäude. Die fünf Schlossstufen erhöhen die Burgpunkte, den Turmschaden und das Truppenlimit von 24 auf 120. Zwei Wohnhäuser schaffen je zwölf weitere Plätze. Kaserne II verkürzt neue Ausbildungen um 20 %. Ab III bringen die Ringmauer 30 Burgpunkte und der Wachturm II drei zusätzliche Schadenspunkte pro Pfeil.

**Forschung** – Die Schreibstube arbeitet parallel zu Bautrupp, Kaserne und Heldenhalle an einem Projekt. Ab Schloss II bis V öffnet jede Stufe das nächste Projekt in jedem Zweig. Wirtschaft und Logistik verbessern Hofproduktion, Karren, Rammenzüge und Rückwege. Militär und Verteidigung stärken Bögen, Fußsoldaten, Armbrüste und das Tor. Die Torbeschläge erhöhen das Maximum bis zum Beginn der letzten 10 % der Spielzeit. Helden, Magie und Aufklärung verbessern Sicht, Erfahrung und magische Abklingzeiten. Bei deaktivierten Helden oder Zaubern ersetzen Sichtboni die betreffenden Projekte.

**Quellen** – Wähle eine Goldmine, ein Holzlager, einen Steinbruch oder ein Kornfeld und schicke ein bis acht Soldaten. Die Wache bleibt und kann in Friedenszeiten vollständig zurückgerufen werden. Verstärkung ist ausgeschlossen. Während eines Kampfes ruht die Förderung. Alle 20 Produktionssekunden startet ein Karren. Erst bei Ankunft erhältst du 10 Gold, 8 Holz, 6 Stein oder 10 Nahrung. Ein Besitzerwechsel betrifft nur zukünftige Abfahrten.

**Überfall** – Wähle eine besetzte feindliche Quelle. Die türkise Linie zeigt den Lieferweg. Mit „Lieferweg überfallen“ schickst du eine Truppe in einen Hinterhalt. Sie wartet dort bis zu 34 Spielsekunden und kehrt automatisch zurück. Auch vorbeiziehende Heere können einen Karren abfangen. Die Hälfte der Ladung zählt als Beute, wenn mindestens ein Soldat heimkehrt. Die andere Hälfte verfällt.

**Helden** – Baue im Burghof Schloss II und unter „Helden“ die Heldenhalle. Sie kostet 30 Gold, 25 Holz und 20 Stein und benötigt 25 Spielsekunden. Eine Anwerbung kostet 35 Gold und 20 Nahrung und dauert 20 Sekunden. Ab Schloss II gibt es einen eigenen Heldenplatz, ab IV zwei und ab V drei. Der Host kann vor dem Start Helden oder Magie abschalten.

| Schloss | Neue Helden | Automatische Fähigkeiten |
|---|---|---|
| II | Mara und Veit | Mara verstärkt nahe Soldaten. Veit verlangsamt feindliche Angriffe. |
| II | Jorun und Rurik | Jorun heilt und belebt mit Magie einmal pro Gefecht einen Soldaten wieder. Rurik blockt Schaden für andere. |
| III | Nela und Alva | Nela markiert Feinde auf der offenen Karte und ist im Gelände schneller. Alva fördert im Hof den knappsten Rohstoff. |
| IV | Edda und Tarek | Edda ruft einen Steingolem. Tarek trifft Gruppen mit einem Feuerkreis. Beide benötigen Magie. |

Wähle das Porträt oder die eigene Figur und klicke mit der rechten Maustaste auf Land oder eine Brücke. Auf dem Handy helfen „Zum Helden“ und „Ziel antippen“. Ein Held im Hof kann über die Auswahlliste beim Ausmarsch mitziehen. Ein neuer Rechtsklick löst die Begleitung. Soldaten behalten ihren Auftrag. Helden besetzen keine Quellen und beschädigen keine Burgen. Sie steigen bis Stufe 5 auf. Nach dem Tod ist derselbe Typ 60 Spielsekunden gesperrt und beginnt bei erneuter Anwerbung auf Stufe 1.

**Kartensicht** – Der Host wählt vor dem Start einen der drei Modi.

| Modus | Was du siehst |
|---|---|
| Offen | Die gesamte Karte mit allen Heeren, Helden und Karren. Fremde Vorräte und Befehle bleiben während der Partie privat. |
| Bekannte Karte | Gelände und Standorte sind bekannt. Truppen, Wachen, Karren und aktuelle Burgwerte erscheinen nur in Sichtweite. Die Uhrzeit bei einem verdeckten Ort zeigt die letzte Sichtung seit Spielbeginn. |
| Erkundung | Du startest mit dem Umfeld deiner Burg. Rechtsklick oder „Ziel antippen“ schickt einen ausgewählten Helden in unbekanntes Gebiet. Ein Ziel im unbekannten Wasser führt ans Ufer. Ohne Helden entsendest du über ein Fragezeichen am Nebelrand einen Soldaten, der selbstständig zurückkehrt. |

Im Nebel siehst du bereits entdecktes Gelände abgedunkelt. Die Burg deckt anfangs 15 Felder auf und gewinnt pro Ausbau ein Feld. Soldaten und Helden sehen normalerweise sechs Felder weit, Außenposten und Katapulte acht. Ohne Helden überblickt der einzelne Späher auf dem Hinweg 18 Felder. Bei der Rückkehr gilt wieder seine normale Sicht. Nela startet mit neun Feldern Sicht und erhält Erfahrung für neu entdecktes Land. Erst eine entdeckte Burg oder Quelle lässt sich als Marschziel wählen. Überfälle erfordern aktuelle Sicht auf die Quelle. Die Minimap zeigt denselben Wissensstand. Beim Wiedereinstieg bleibt die Erkundung erhalten. Zum Spielende wird die Karte aufgedeckt.

Das Kesseltal wächst von 113 × 113 Feldern bei zwei bis vier Burgen auf 265 × 265 Felder bei zwölf Burgen. Die erste Rohstoffquelle bleibt in der Nähe. Bei Angriffen auf Burgen marschieren Verbände mit 82 % ihres normalen Tempos. Vor dem Ausmarsch zeigt das Spiel die geschätzte Marschzeit in Spielminuten und Sekunden an. Gelände und langsamste Einheit zählen mit. In der Erkundung nutzt die Vorschau ausschließlich bekannte Wege. Ohne bekannte Verbindung entfällt die Schätzung. Abkürzungen und Gefechte können die tatsächliche Marschzeit verändern.

Die Wache am eigenen Tor kämpft selbstständig. Die letzte Burg gewinnt. Bei Zeitablauf entscheiden zuerst die verbleibenden Burgpunkte, dann der angerichtete Burgschaden.

Die Kamera startet an der eigenen Burg. Ziehe die Karte mit der Maus oder dem Finger, bewege die Maus an den Spielfeldrand oder nutze WASD und die Pfeiltasten. Die Minikarte zeigt deinen Ausschnitt als hellen Rahmen. Klicke oder ziehe dort, um weite Strecken zu überspringen. Mausrad und Plus/Minus zoomen. F wechselt zwischen Übersicht und Ausschnitt. Wähle in der Übersicht einen Ort, um dorthin zu springen. Die Leertaste oder das Turmsymbol bringt dich zur eigenen Burg zurück.

Der Prototyp ist außerhalb der Party-Session spielbar. Die weiteren Ausbaustufen stehen im [Spielkonzept](docs/Throne-Wars.md).

## Castle Carnage · PC

Starte Castle Carnage als Einzelspiel in der Lobby. Bis zu zwölf Menschen und KI-Helden verteidigen eine gemeinsame Burg oder treten einzeln oder in frei eingeteilten Teams an. Der Host wählt unter „Schlachtfeld“ die Regeln. „Aufstellung“ zeigt die Spielerfarben und die Teameinteilung. Klassen dürfen mehrfach vorkommen. Für eine erste Partie eignen sich drei Wellen auf „Leicht“ mit 30 Sekunden Baupause.

Mit Rechtsklick läuft der Held oder greift ein Ziel an. Er kämpft automatisch, sobald er stehen bleibt. A und Linksklick lassen ihn unterwegs kämpfen. S stoppt, H hält die Position. Q und W lösen die beiden aktiven Fähigkeiten aus, R die ultimative. Bei einem Zielkreis mit Linksklick bestätigen. Esc bricht ab. Mit E verteilst du pro Aufstieg drei Attributpunkte und verbesserst eine von drei angebotenen Fähigkeiten. Jeder Held hat außerdem zwei passive Fähigkeiten.

Öffne mit B den Bauplan und setze Gebäude mit Linksklick nahe am Helden abseits der Wege. Unterstützungstürme brauchen untereinander 170 Abstand. Durch Anklicken eigener Türme kannst du sie bis Stufe fünf ausbauen oder zum halben Gesamtpreis verkaufen. Schmiede und Akademie erforschen gemeinsam nutzbare Verbesserungen. Beim Händler kaufst du Gegenstände für die Plätze 1 bis 6. F1 wählt wieder den Helden. Die Leertaste zentriert ihn. Kamera mit Pfeiltasten, gedrückter mittlerer Maustaste oder Minikarte bewegen und mit dem Mausrad zoomen.

Lebende Teammitglieder erhalten bei jedem Abschuss denselben Gold- und Erfahrungsbetrag. Wer fällt, kehrt nach der eingestellten Zeit an der Burg zurück. Bossgegner hinterlassen einen gemeinsamen Lebenskristall. Rechtsklick am Leichnam eines Mitspielers startet die zehnsekündige Wiederbelebung. Ein gekaufter Seelenstein ermöglicht die eigene sofortige Rückkehr.

Tab zeigt die Bilanz aller Burgen. Im Wettkampf verstärkt „Blutrausch“ eine feindliche Welle. „Bann“ verlangsamt die gegnerischen Türme. Jede neue Partie beginnt ohne Fortschritt. Castle Carnage gehört nicht zur Party-Session.

### Schlachtbericht und Auszeichnungen

Nach der Schlacht erscheinen die Plätze vom letzten bis zum ersten. Mit „Weiter“ deckt ihr gemeinsam die Titel auf. Pfeile zeigen jeden Platzwechsel und im Endstand die Veränderung seit Beginn der Vergabe. „Statistik“ zeigt Kampf, Heilung, Forschung, Gold und Ausbau pro Held. Der Host kann die Vergabe überspringen oder eine laufende Partie über „Ende“ vorzeitig auswerten.

- Im Koop gewinnt oder verliert ihr gemeinsam. Für die persönliche Heldenwertung zählen 40 Punkte je Abschuss, 100 zusätzlich je Boss, ein Punkt je 10 verursachte Schadenspunkte oder 4 bei Verbündeten geheilte LP, 150 je Wiederbelebung und 50 je abgeschlossener Forschung.
- Im Wettkampf zählt jeder übrige Burg-LP einen Punkt. Titel bringen der eigenen Burg zusätzliche Punkte und können bei mehreren stehenden Burgen den Sieg drehen. Die letzte stehende Burg gewinnt immer. Bei gefallenen Burgen zählt zuerst die Überlebenszeit. Gleichstände teilen sich den Platz.
- Titel belohnen eindeutige Bestwerte über null. „Königsmörder“ zählt Bossabschüsse, „Seelenretter“ Wiederbelebungen und „Blutbad“ direkte Abschüsse mit einem einzigen Zauber. Allein spielst du gegen feste Ziele, die du unter „Statistik“ findest.
- Wie in Galaxy Brawl und BRICKSTORM ist ein Titel 250 Punkte je gespielter Minute wert, mindestens 500. Der erste Titel je Held im Koop oder je Burg im Wettkampf bringt Punkte. Für jeden vollen Titelwert unter dem Median der Basiswertung zählt ein weiterer verdienter Titel, maximal zwei zusätzlich. Weitere Auszeichnungen bleiben als Titel sichtbar.

## BRICKSTORM

Öffne BRICKSTORM für 2 bis 12 Spieler. Der Host fügt mit „+ KI“ einzelne Bots hinzu oder füllt alle freien Plätze auf. Für jede KI stehen Leicht, Mittel und Schwer zur Wahl. Ein Gast kann im Warteraum eine KI ersetzen. Nach dem Start schauen neue Gäste zu. Sobald nur noch Bots spielen, kann der Host mit „KI vorspulen“ auf bis zu 60-faches Tempo schalten. „Normaltempo“ beendet das Vorspulen. Die nächste Runde startet automatisch im normalen Tempo.

Im Warteraum erklärt ein Tooltip die Spielregeln, Ziele und Einstellungen, sobald du mit der Maus darüberfährst oder sie mit der Tabulatortaste auswählst. „ⓘ Tipps“ zeigt alle Erklärungen zusammen, auch auf dem Handy und für Gäste.

**Handicap** legt der Host für jeden Spieler und jede KI einzeln fest. Bei 0 startet das Feld leer. Bei 1 bis 15 beginnt jede Runde mit genau so vielen grauen Reihen am unteren Rand. Jede Reihe hat eine Lücke. Bei gleichem Handicap sind die Lücken in einer Runde gleich verteilt. Die Stärke der Störreihen hat darauf keinen Einfluss. Während der Runde zeigt ein gelbes H mit Zahl neben dem Namen das Handicap an, etwa H3 für drei Startreihen. Bei 0 entfällt die Anzeige.

Ist **Auto-Handicap** aktiv, bekommen die Sieger der Runde eine zusätzliche Startreihe. Bei allen anderen entfällt eine Reihe. Das gilt auch für Teams und Bots. Das Handicap bleibt zwischen 0 und 15 und ändert sich bei einem Gleichstand aller Teilnehmer nicht. Der Host kann die Werte vor der nächsten Partie wieder anpassen.

Kombiniere eine Regel mit einem Spielziel. **Klassisch** spielt jeder für sich. In **Battle** schicken zwei, drei oder vier gleichzeitig abgeräumte Reihen eine, zwei oder vier Störreihen zum Ziel. **Power-ups** ergänzt Battle um 20 Extras. Der Host wählt die Stärke der Störreihen, das Starttempo, die Rundendauer und die Zahl der nötigen Siege.

- **Last Man Standing** gewinnt, wer zuletzt übrig bleibt. Läuft die Zeit ab, entscheidet unter den Überlebenden die Punktzahl.
- **Score Attack** wertet die Punkte aller Spieler, auch wenn ihr Feld vor Ablauf der Zeit voll war.
- **Team Battle** spielt Blau gegen Rot. Das letzte Team gewinnt. Am Zeitlimit zählen zuerst verbliebene Spieler, dann die Teampunkte. Der Host stellt die Teams zusammen.
- Bei mehreren Gewinnrunden zählen für die Schlusswertung Siege, danach Gesamtpunkte. Ein exakter Gleichstand bringt allen Ersten einen Sieg. Die Party-Session wertet die ganze Partie einmal. Mitglieder eines Teams teilen sich die Platzierung.

Mit **Sudden Death** geht es bei Last Man Standing und Team Battle nach dem Zeitlimit weiter. Alle drei Sekunden steigt der Boden um eine unzerstörbare Reihe, bis höchstens ein Spieler oder ein Team übrig ist. Der rote Timer zählt bis zum nächsten Anstieg.

### Steine setzen

Das Feld hat zehn Spalten und zwanzig Reihen. A/D oder ←/→ bewegen, W dreht rechts, E dreht links. S oder ↓ beschleunigt. Mit ↑ lässt du den Stein sofort auf seinen Schatten fallen (Drop). Mit der Leertaste kannst du ihn einmal pro Zug parken oder austauschen (Hold). Du siehst die nächsten fünf Steine. Die Tasten sind in der Lobby änderbar. Auf dem Handy tippst du die entsprechenden Felder an. Bewegungstasten lassen sich gedrückt halten.

**Aufsetzen und Verschieben** · Beim Aufsetzen pulsiert der Stein und wird vor dem Einrasten heller. Du hast 500 ms Zeit. Jede erfolgreiche seitliche Bewegung oder Drehung am Boden startet diese Zeit neu, bis zu 15-mal. Fällt der Stein tiefer als je zuvor, bekommst du wieder 15 Verlängerungen. Drop setzt ihn sofort fest.

**Gamepad** · Drücke während der Runde eine Taste auf einem vom Browser als Standard-Gamepad erkannten Controller. Die Hinweise im Spiel zeigen deine aktuelle Belegung. Tastatur und Touch bleiben verfügbar.

Unter **Deine Tasten → Brickstorm → Gamepad** wählst du **Spiel**, **Menü** oder **Zuschauen**. Klicke ein Feld an und drücke eine Taste, bewege einen Stick oder wähle aus der Liste. LS und RS stehen für den linken und rechten Stick. Die zweite Spalte ist optional. Mit Entf oder „Zweittaste löschen“ kannst du sie leeren. Bereits belegte Tasten tauschen beim Umbelegen die Plätze. Die Änderungen gelten sofort und bleiben für dein Profil in diesem Browser gespeichert. „Standard“ setzt nur den ausgewählten Bereich zurück. Die Belegung für „Menü“ gilt auch in Dialogen und bei der Auswertung.

| Aktion | Gamepad (Standard) |
|---|---|
| Verschieben und schneller fallen | Steuerkreuz oder linker Stick links, rechts und unten |
| Drop | Steuerkreuz hoch oder LT |
| Rechts / links drehen | A / B |
| Hold / Ziel wechseln | X / Y |
| Extras 1, 2 und 3 | LB, RB und RT |
| Laser zielen, feuern, abbrechen | Links oder rechts, LT, B |
| Rangliste ein- oder ausblenden | View |
| Menü und Auswertung | ↑/↓ oder LB/RB navigieren, ←/→ Wert ändern, A auswählen, B Dialog schließen |
| Runde starten oder im Spiel Regeln öffnen | Start |
| Zuschauen | ←/→ wechselt das aktive Spielfeld, A wechselt die Ansicht, Start öffnet die Regeln, X schaltet als Host den KI-Vorlauf um |

Die Fallgeschwindigkeit steigt alle 30 Sekunden und alle zehn Reihen. Aufeinanderfolgende Züge mit vollen Reihen bringen Combopunkte. Räumst du mit einem gesetzten Stein alle spielbaren Felder frei, bringt der **Perfect Clear** zusätzlich 1.500 Punkte pro Level. „Gleiche Folge“ verteilt dieselbe Grundfolge an alle. „Extraformen“ mischt in jeden Satz aus sieben Steinen eine von vier Zusatzformen. „Kettenreaktion“ lässt nach jeder Auflösung einzelne Quadrate nach unten fallen und wertet neue volle Reihen erneut.

### Ziele und Extras

Gelb markiert dein Ziel. Ein Ausrufezeichen kennzeichnet Angreifer. Q wechselt das Ziel. Klicke ein Gegnerfeld an, um es zu fixieren, und erneut für Automatik. Getroffene sind drei Sekunden geschützt. Automatisch wird nach Möglichkeit ein ungeschützter Gegner gewählt. Ein gegen ein geschütztes Ziel eingesetztes Extra bleibt im Inventar.

Die **Angriffsvorschau** zeigt dir das anfliegende Extra, den Absender und die Restzeit. Bis zum Treffer hast du 1,2 Sekunden für Schild oder Bumerang. Bei Müll und Störreihen gilt das längere Konterfenster.

**Konter** gibt dir vor dem Einschlag von Störreihen drei Sekunden Zeit. Jede abgeräumte Reihe wehrt eine Störreihe ab. Oben siehst du die verbleibende Zeit und Zahl der Reihen, am Rand des Feldes die drohende Höhe. Erst wenn etwas durchkommt, zählt der Angriff als Treffer.

In Power-ups startest du mit einem Extra. Pro gesetztem Stein gibt es eine Ladung und pro Reihe zwei weitere. Sechs Ladungen füllen einen freien Platz. Aktiviere die drei Plätze mit 1, 2 und 3 oder per Touch.

| Extra | Wirkung |
|---|---|
| Bombe | Sprengt unter dem Schattenstein im Radius 3. Bis Radius 6 fallen übrige Quadrate einzeln nach. |
| Reinigung | Schiebt die Quadrate jeder eigenen Reihe nach links. |
| Magnet | Verdichtet die eigenen Spalten nach unten. |
| Schild | Fängt innerhalb von zwölf Sekunden einen Angriff ab. |
| Müll | Schickt zwei Störreihen mal eingestellter Stärke. |
| Tausch | Tauscht die Stapel zweier Spieler. Punkte und Inventar bleiben bei ihnen. |
| Turbo | Beschleunigt das Ziel sechs Sekunden lang. |
| Frost | Stoppt den Stein des Ziels für 1,6 Sekunden. |
| Spiegel | Vertauscht links und rechts für sieben Sekunden. |
| Nebel | Verhüllt einen Teil des Zielfelds für sechs Sekunden. |
| Brocken | Ersetzt den nächsten Stein des Ziels durch einen großen Rahmen. |
| Bumerang | Wirft den nächsten Angriff zum Absender zurück. |
| Mutation | Ersetzt die nächsten drei Steine des Ziels durch Extraformen. |
| Laser | Löscht eine Spalte. Nach der Aktivierung die Spalte antippen oder mit ← und → auswählen. Drop oder die gleiche Extra-Taste feuert. Esc bricht ab. |
| Dynamit | Entfernt die drei untersten spielbaren Reihen des eigenen Feldes. |
| Virus | Lässt fünf Sekunden lang jede Sekunde ein Störquadrat ins gegnerische Feld fallen. |
| Jackpot | Füllt alle freien Inventarplätze einschließlich des gerade benutzten. |
| Rettungsanker | Räumt nach Aktivierung beim nächsten drohenden Aus einmalig die obersten fünf Reihen frei. |
| Zeitmaschine | Stellt deinen Stapel von vor fünf Sekunden wieder her. Zu Rundenbeginn gilt das Startfeld. Punkte, Steinfolge, Inventar und der feste Boden bleiben erhalten. |
| Meteoritenschauer | Auf jedes ungeschützte gegnerische Feld fallen vier einzelne Blöcke. Der Angriff zählt pro getroffenem Spieler einmal. |

### Arenen, Rangliste und Ton

Über „Arena“ wählt der Host eine der acht Kulissen für die ganze Runde. Zur Auswahl stehen Neon City, Volcano Core, Frozen Peak, Deep Space, Cyber Grid, Haunted Castle, Tropical Storm und Arcade Heaven. Sie unterscheiden sich nur in Grafik und Musik.

Die Taste mit deinem Platz oder Teamrang zeigt während des Spiels die Rangliste mit Punkten, Reihen und erfolgreichen Angriffen. Auf breiten Bildschirmen ist sie automatisch geöffnet. Auf dem Handy teilt sie sich den Platz mit den kleinen Gegnerfeldern. Die Steuerung bleibt aktiv.

Nach dem Ausscheiden oder beim späten Einstieg siehst du Punkte, Reihen und erfolgreiche Angriffe aller Spieler. Die beiden Felder des spannendsten Duells stehen nebeneinander. Die Auswahl berücksichtigt Ziele, angekündigte Störreihen, Gefahr und Punktabstand. Tippe auf einen Namen oder ein Feld für die Einzelansicht. „Live“ bringt dich zurück zur Übersicht.

Unter „Audio“ regelst du Musik, Effekte und den optionalen Retro-Sprecher getrennt. Für Deutsch oder Englisch muss eine passende lokale Stimme auf dem Gerät verfügbar sein. Jedes Extra hat einen eigenen Klang.

Standardmäßig spielt das Chiptune-Stück der jeweiligen Arena. Du kannst einen Titel fest auswählen oder alle acht im Wechsel hören. Bei Combos kommen zusätzliche Instrumente dazu. Mit steigender Stapelhöhe nimmt das Tempo fließend zu. Für das letzte Duell und Sudden Death gibt es eigene Stücke. Vor einem gefährlichen Treffer im Duell setzt die Musik kurz aus. Sieg und Niederlage haben eigene Melodien.

### Auszeichnungen und Platzwechsel

Am Rundenende erscheinen zuerst die Plätze ohne Boni. Mit „Weiter“ deckt ihr die Auszeichnungen gemeinsam auf. Pfeile zeigen Platzwechsel nach jeder Vergabe. „Statistik“ zeigt die Rundenwerte und markiert aufgedeckte Auszeichnungen mit einem Stern. Es gibt 17 Titel. Bei Gleichstand entfällt der jeweilige Titel.

- **Blockkönig**, **Blitzfinger**, **Combomeister** und **Putzteufel** belohnen Reihen, Steine pro Minute, die höchste Combo-Stufe und Perfect Clears.
- **Terrorist**, **Unantastbar**, **Lieblingsopfer** und **Erzfeind** zählen erfolgreiche Angriffe, abgewehrte Angriffe, erlittene Treffer und Treffer gegen denselben Gegner.
- **Frühzünder** geht an den ersten Ausgeschiedenen. **Überlebenskünstler** prämiert die längste ununterbrochene Zeit mit Blöcken in den obersten fünf Reihen.
- **Messi** misst die längste ununterbrochene Zeit mit drei belegten Inventarplätzen.
- **Abrissbirne** zählt die durch volle Reihen und Extras zerstörten Quadrate. Ein Tausch oder eine Zeitreise zählt nicht als Zerstörung.
- **Panikspieler** zählt gültige Spielaktionen pro aktiver Minute. Geblockte und ungültige Befehle zählen nicht mit.
- **Phönix** belohnt den größten Abbau der Stapelhöhe aus der Gefahrenzone. Dafür müssen die obersten fünf Reihen wieder frei sein.
- **Pazifist** geht an den aktiven Spieler mit den wenigsten gestarteten Angriffen, auch bei null. Mindestens zwei Spieler müssen je eine gültige Eingabe und einen gesetzten Stein haben. Der Titel entfällt in Klassisch. Ein Meteoritenschauer zählt einmal, selbst wenn er mehrere Gegner trifft.
- **Dauerbrenner** misst die Zeit zwischen dem ersten und letzten Abräumen innerhalb derselben Combo.
- **Fotofinish** geht bei einem durch Punkte entschiedenen Einzelsieg an den Erstplatzierten, wenn sein Vorsprung höchstens fünf Prozent seiner Basispunkte beträgt. Entscheidend ist die Reihenfolge vor den Boni.

Wie bei Galaxy Brawl ist der erste Titel pro Spieler 250 Punkte je gespielter Minute wert, mindestens 500 Punkte. Für jeden vollen Titelwert Abstand unter dem Median der Ausgangspunkte kann ein weiterer verdienter Titel punkten, höchstens zwei zusätzlich. Bei Team Battle zählt dafür der Punktestand des Teams. Die Boni können die Reihenfolge überall dort ändern, wo Punkte entscheiden. Überleben hat in Last Man Standing und Team Battle weiter Vorrang. Der Endstand bestimmt Rundensieg, Auto-Handicap und am Ende der Partie die Wertung der Party-Session.

Die Spielregeln und Bots liegen in `app/games/brickstorm`, die Oberfläche mit eigener Pixelgrafik und Chiptune in `app/public/brickstorm`. Mit Chrome und Playwright erzeugt `node build/brickstorm-poster.cjs` das Lobbybild.

## Panel panic

Auf deinem Feld mit sechs Spalten und zwölf Reihen tauschst du zwei waagerechte Nachbarn. Bewege den Rahmen mit WASD oder den Pfeiltasten und tausche mit Strg L oder Strg R. Mit Shift schiebst du die nächste Reihe nach. Die Belegung lässt sich unter „Tasten“ ändern. Auf dem Handy wischst du einen Stein nach links oder rechts. Du kannst auch ein Paar antippen und „Tauschen“ wählen.

**Gamepad.** Drücke im Spielfenster eine Taste, bis der grüne Punkt im Menü erscheint. Die Standardbelegung folgt dem Xbox-Layout. Steuerkreuz oder linker Stick bewegen den Rahmen. A oder B tauscht, LB oder RB hebt das Feld an. Halte die Schultertaste für mehrere Reihen. Start startet die Runde und pausiert im Solo-Spiel. X gibt im Training einen Tipp und öffnet am Ende die Statistik. Y schaltet im KI-Finale das Vorspulen um. Mit der Zurück-Taste öffnet der Host den Abbruchdialog. Im Menü wechselst du mit oben und unten das Feld, mit links und rechts den Wert. A bestätigt und B schließt Dialoge. Der Browser muss das Gamepad für die Spielseite freigeben.

**Eigene Gamepad-Belegung.** Öffne „Tasten“ → „Panel panic“ → „Gamepad“. Wähle das Feld einer Spielaktion und drücke die gewünschte Taste, bewege einen Stick oder nutze die Auswahlliste. Pro Aktion sind zwei Belegungen möglich. Bereits belegte Tasten tauschen die Plätze. Mit „Zweittaste löschen“ entfernst du eine Alternative. Wähle „Spiel“, „Menü & Ergebnis“ oder „Zuschauen“. „Standard“ setzt nur den gewählten Bereich zurück.

Drei oder mehr gleiche Symbole in einer Reihe oder Spalte platzen. Du kannst auch in eine Lücke tauschen. Treffen fallende Steine danach erneut, erhöht sich der Kettenfaktor. Drei Steine bringen 30 Punkte, vier bereits 80. Eine zweite Stufe verdoppelt die Punkte dieses Treffers, eine dritte verdreifacht sie. Ist oben eine Spalte voll, bleiben dir vier Sekunden Spielzeit für die Rettung.

| Modus | Personen | Ziel |
|---|---|---|
| Endless | 1 | Halte durch, während die Reihen immer schneller steigen. |
| Time Attack | 1–12 | Sammle in zwei Minuten die meisten Punkte. Wer vorher ausscheidet, behält die erzielten Punkte. |
| Battle Royale | 2–12 | Spiele ein Duell oder bleibe in der großen Runde als Letzter übrig. |
| Training | 1 | Schiebe Reihen selbst nach. „Tipp“ markiert einen Tausch mit direktem Treffer, sofern einer möglich ist. |

**Computergegner** spielen in Time Attack um Punkte und greifen in Battle Royale mit Störsteinen an. Wähle als Host eine Stufe und klicke auf „+ KI hinzufügen“ oder „Auffüllen“. Im Battle Royale kannst du allein mit „Gegen KI starten“ direkt ein Duell auf der gewählten Stufe beginnen. Leicht, Mittel, Schwer und Profi unterscheiden sich in Reaktionszeit, Bewegungstempo und Vorausplanung.

Du kannst vor dem Start jede KI einzeln umstellen oder entfernen. Beim Moduswechsel bleibt die Auswahl erhalten. „Alle entfernen“ setzt die Gegnerliste zurück. Menschen und KIs teilen sich zwölf Plätze. Wenn die Runde vor dem Start voll ist, macht die letzte KI Platz für einen neu beigetretenen Gast. Spielst du allein gegen KIs, kannst du pausieren. Sobald nur noch KIs im Rennen sind, kann der Host das Finale mit 64-fachem Tempo vorspulen.

**Ziel und Angreifer.** Im Battle Royale greift jeder den nächsten aktiven Spieler in der Startreihenfolge an. Der letzte greift den ersten an. Dein Ziel ist gelb, dein Angreifer rosa markiert. Fällt dein Ziel aus, übernimmst du dessen Ziel. Im Duell greift ihr euch gegenseitig an. Tippe auf ein gegnerisches Feld, um es zu vergrößern. Die Partie läuft dabei weiter.

**Starttempo.** Der Host wählt für alle eine Stufe von 1 bis 99. Die Anzeige nennt die Zeit pro neuer Reihe von 5,90 bis 0,30 Sekunden. Das Feld steigt stufenlos schneller, im Battle Royale früher als in Endless und Time Attack. Gefährdete Spalten hüpfen, sobald sie sich dem oberen Rand nähern. Im Training hebst du das Feld selbst an. Halte Shift oder „Anheben“ für einen stufenlosen Vorschub und lass zum Stoppen los. Kurzes Antippen schiebt eine Reihe nach.

**Spielstufe.** Der Host wählt unabhängig von Starttempo und KI zwischen Locker, Normal und Schwer. In Endless und Time Attack bleiben am oberen Rand 1,8 / 0,8 / 0,4 Sekunden, im Battle Royale 2,2 / 1,2 / 0,8 Sekunden. Auf Schwer gibt es sechs statt fünf normale Farben. Eine Dreiergruppe löst sich auf Locker in 0,88 Sekunden auf, auf Normal in 0,70 und auf Schwer in 0,44. In dieser Zeit kannst du den nächsten Treffer vorbereiten. Im Training bleibt die Rettungszeit unbegrenzt. Die Musik wechselt bei Gefahr das Tempo. „Ton“ schaltet Musik und Effekte gemeinsam um.

**Aktive Ketten.** Nach dem Blinken platzen die Steine im Takt aufsteigender Töne. Währenddessen kannst du an anderer Stelle weitere Gruppen auflösen. Lege zum Beispiel zwei gleiche Symbole neben eine Lücke, bevor ein passender Stein von oben nachrückt. Trifft ein durch die Auflösung nachgerückter oder gerade freigelegter Stein, verlängert sich die Kette. Unabhängige Treffer zählen separat. Bereits leere Felder sind sofort frei. Mit zwei schnellen Tauschaktionen kannst du einen Stein über eine Lücke schieben, bevor er absinkt. Du kannst einen fallenden Stein seitlich abfangen, ohne seine Kette zu unterbrechen. Gleichzeitig eintreffende Gruppen bilden eine Kombination, zeitversetzte Folgetreffer erhöhen die Kettenstufe einzeln. Ab Mittel bereitet auch die KI während des Auflösens Ketten vor.

**Zeitgewinn.** Ab vier gleichzeitig abgeräumten Steinen oder der zweiten Kettenstufe pausieren Anstieg und Gefahr am oberen Rand. Nahe am oberen Rand verdoppelt sich der Bonus. Der Zeitvorrat wächst auf bis zu sechs Sekunden. „Anheben“ beendet den Stopp. Die zwei Minuten in Time Attack laufen weiter.

**Störblöcke und Schocksteine.** Im Battle Royale schicken Gruppen ab vier normalen Steinen graue Störblöcke. Ab acht Steinen teilt sich der Angriff auf mehrere Riegel auf. Eine Zweierkette schickt eine volle Reihe, eine Dreierkette zwei Schichten und längere Ketten bis zu zwölf. Über dem Zielfeld erscheinen die Riegel nacheinander. Die Zahl am Kettenblock wächst mit jeder weiteren Schicht. Nach dem Ende der Kette beginnt der Anflug. Die Riegel fallen zeitversetzt. Die Flugzeit hängt von Spielstufe, Größe und Material ab. Bei einem Treffer zeigen sich die Farben der untersten Schicht nacheinander. Danach kannst du sie tauschen. Der Effekt springt auf angrenzende graue Blöcke über. Drei silberne Blitze schicken einen Metallriegel, jeder weitere Blitz im selben Treffer einen zusätzlichen. Metall lässt sich nur durch einen direkten Treffer daneben, darüber oder darunter öffnen. Im Training kannst du die Blitzkombination üben.

### Rundenstatistik und Auszeichnungen

Zuerst seht ihr die Plätze ohne Boni. Mit „Weiter“ deckt ihr gemeinsam je einen Titel auf. Pfeile zeigen die Platzwechsel. In freien Runden kann der Host die Vorstellung der Plätze überspringen. „Statistik“ zeigt die Spielwerte aller Teilnehmer. Eine Solorunde hat eine persönliche Auswertung ohne Wettbewerbsboni. Im Training erreichst du sie über „Zurück“ und „Training auswerten“.

| Titel | Bedingung |
|---|---|
| Kettenreaktion | Längste Kette ab zwei Stufen |
| Volltreffer | Größte Kombo ab vier Steinen |
| In letzter Sekunde | Meiste Rettungen aus der Gefahrenzone am oberen Rand |
| Blockbrecher | Meiste befreite Störfelder |
| Hochspannung | Meiste abgeräumte Blitze |
| Paketdienst | Meiste ans Ziel geschickte Störfelder |
| Serientäter | Meiste Ketten |
| Zeitzauber | Meiste gewonnene Stoppzeit |
| Großreinemachen | Meiste abgeräumte Steine |
| Blitzstart | Frühester Treffer |

Ein Titel geht nur an einen eindeutigen Bestwert. Wer aufgibt, fällt aus der Wertung. Der erste Titel bringt 250 Punkte pro gespielter Minute, mindestens 500 Punkte. Pro vollem Titelwert unter dem Median der Basispunkte kann ein weiterer Titel punkten, bis zu drei insgesamt. Weitere Titel bleiben sichtbar.

In Time Attack entscheidet der Punktestand nach allen Boni. Im Battle Royale gewinnt, wer als Letzter übrig bleibt. Unter den Ausgeschiedenen zählt die Überlebenszeit plus fünf Sekunden je gewertetem Titel. Dieser Bonus wirkt nur auf die Platzierung. Bei gleicher Wertung teilt ihr den Platz.

Die Party-Session übernimmt den Endstand von Time Attack und Battle Royale. KIs können Plätze belegen und erhalten keine Session-Punkte. In Einzelspielen dürfen weitere Gäste zuschauen. Ein kurzer Verbindungsabbruch hält deinen Platz 15 Sekunden frei. Wer aktiv aus der laufenden Runde zur Lobby zurückkehrt, gibt auf.

Die Regeln und Raumverwaltung liegen in `app/games/panic`, die Oberfläche und Steingrafiken in `app/public/panic`. Mit `node build/panic-poster.cjs` lassen sich die Spielsteine in Chrome und Playwright erneut zur Lobbygrafik zusammensetzen.

## Galaxy Brawl

Der Host öffnet das Spiel für 2 bis 12 Piloten. Für eine Solopartie mindestens eine KI hinzufügen. Für jeden Bot können Schiff und Stufe separat gewählt werden. Gäste wählen ihr eigenes Schiff. Bei Team Battle verteilt der Host die Piloten auf Blau und Rot. Jede Seite braucht mindestens einen Piloten.

Das HUD zeichnet die Pixelzeichen in der Auflösung des Bildschirms. Unten rechts lässt sich „Steuerung“ ein- und ausklappen. Die Übersicht zeigt die aktuellen Tasten und Maustasten. Bei mehr als fünf Piloten wechselt die Rangliste währenddessen in zwei Spalten. Nach dem Einklappen sind die Werte und Todesorte wieder sichtbar.

Der Host wählt den Startsektor, 1 bis 60 Minuten, 1 bis 15 Sekunden Respawn, eine von vier Gegnerstufen und die Aufholhilfe. In neuen Spielräumen ist „Beides“ voreingestellt und aktiviert beide Hilfen. „Bessere Beute“ liefert Rückständigen zusätzliche Reparaturen und Novas. Bei „Sabotage nach Rang“ wählen KI und automatische Zielwahl vordere Plätze häufiger aus. Platz eins bekommt bei der Auslosung bis zu viermal so viel Gewicht wie der letzte Platz. Bei Gleichstand zählt das gleiche Gewicht. Die Einstellung beeinflusst nur die Zielwahl. Manuelles Zielen hat Vorrang.

| Modus | Wertung |
|---|---|
| Score Attack | Abschüsse, Boss- und Sammelboni |
| Survival | Größte Flugstrecke einschließlich aller Leben |
| Team Battle | Summe der Punkte des Geschwaders |
| Boss Rush | Anzahl der Endbosse, dann Punkte |
| Endless | Punkte bis der Host die Runde beendet |
| Sabotage | Punkte mit doppelter Laderate und 300 Punkten je ausgelöstem Angriff |

„LV“ vor dem Pilotennamen zeigt das aktuelle Level. Beim Wechsel zeigt der Zoom das nächste Level mit Nummer und Namen. Der dreisekündige Countdown hält nur den eigenen Flug an. Die Matchuhr läuft weiter. KI-Piloten bremsen vor ihrem Ziel ab und lenken weich ein. Zwischen den Netzwerkupdates interpoliert die Anzeige ihre Position.

Nach dem Spiel erscheint jeder Pilot einzeln, vom letzten Platz bis zum ersten. Danach vergibt das Spiel die Achievements in der folgenden Reihenfolge. Jeder Bonus aktualisiert sofort die Rangliste. In einer freien Runde kann der Host für alle zum Endstand springen.

Jeder gewertete Titel bringt 250 Punkte je gespielter Minute, mindestens 500 Punkte. Das Spiel rechnet volle Spielsekunden anteilig an und rundet den Wert pro Titel auf ganze Punkte. Im Hangar siehst du die Vorschau für die eingestellte Dauer. Für die Abrechnung zählt die tatsächliche Spielzeit ohne Startcountdown, auch in Endless und bei einem vorzeitigen Rundenende.

| Spielzeit | Punkte je Titel | Maximaler Bonus |
|---|---:|---:|
| Bis 2 Minuten | 500 | 1.500 |
| 5 Minuten | 1.250 | 3.750 |
| 10 Minuten | 2.500 | 7.500 |
| 20 Minuten | 5.000 | 15.000 |
| 60 Minuten | 15.000 | 45.000 |

Die erste Auszeichnung zählt immer. Flug- und Kampferfolge haben Vorrang. Ab einem Titelwert Rückstand auf den Median zählt eine zweite Auszeichnung, ab zwei Titelwerten eine dritte. Maßgeblich ist der Stand vor der Vergabe. Weitere Titel bleiben sichtbar. Bei einer geraden Anzahl zählt der Mittelwert der beiden mittleren Plätze.

In Team Battle zählt die Mitte der beiden Teamstände. In Survival liegen die Schwellen bei 180 und 360 m unter dem Median. In Boss Rush zählt jeder fehlende Boss gegenüber dem Median für einen weiteren bezahlten Titel. Ein halber Boss Rückstand zählt als ganzer. Bei gleicher Bosszahl gelten die Punkteschwellen.

| Achievement | Ziel |
|---|---|
| Erstschlag | Erster Abschuss |
| Abrisskommando | Meiste zerstörte Bodenziele |
| Schatzjäger | Meiste gesammelte Extras |
| Scharfschütze | Höchster Anteil treffender Projektile |
| Ausweichkünstler | Längste Flugzeit zwischen zwei erlittenen Treffern im selben Leben |
| Nova-Blitz | Meiste Gegner und Bodenziele direkt mit einer einzigen Nova zerstört |
| Überlebenskünstler | Längste zusammenhängende Flugzeit unter 15 % der maximalen Schiffsenergie |
| Störmagnet | Meiste erhaltene Sabotagen |
| Rote Laterne | Längste Gesamtzeit auf dem letzten Platz |
| Kugelfang | Meiste erlittene Treffer |
| Schrottplatz-VIP | Meiste Tode |
| Tastenakrobat | Meiste neue Steuerbefehle eines menschlichen Piloten |
| Pechvogel | Am häufigsten innerhalb von zwei Flugsekunden nach Ablauf des Wiedereinstiegsschutzes getroffen, höchstens einmal pro Wiedereinstieg |

Für den Erstschlag zählt der erste Simulationsschritt mit einem Abschuss. In den übrigen Kategorien gewinnt der eindeutige Höchstwert am Rundenende. Bei einem Gleichstand oder ohne positiven Wert entfällt die Auszeichnung. Auf dem geteilten letzten Platz zählt die Zeit, sobald mindestens ein Pilot vor dir liegt. Jeder Schuss zählt für die Präzision höchstens einmal, auch wenn er mehrere Luft- oder Bodenziele beschädigt. Nova zählt nicht als Projektil. Gedrückthalten zählt als eine Eingabe. In Team Battle erhöhen die Boni auch die Teampunkte. Bei Boss Rush geben die Punkte bei gleicher Bosszahl den Ausschlag. In Survival zählt allein die Strecke. Für die Party-Session gilt der Endstand nach allen Boni.

Alle fliegen auf eigenen Strecken mit derselben Reihenfolge der Formationen. Die Lackierung des Jägers kommt aus dem LANDashboard-Profil. Gäste ohne Profilfarbe und Bots erhalten automatisch eine freie Farbe. Diese Farben gelten auch für Zielmarkierungen, Rangliste und Flugverlauf. Die Sidebar zeigt deinen Schiffstyp, Pilotennamen und Strecken in der jeweiligen Spielerfarbe. Im Teammodus markiert der rechte Rand des Eintrags die Teamfarbe. Transparente Schiffe und ihre Namen erscheinen nur bei exakt gleicher Flugstrecke im selben Sektor. Die Schattierung und der Name übernehmen die gewählte Lackierung. Die Kamera folgt dem Schiff seitlich. In der Mitte fehlen links und rechts je zwölf Bildpunkte, am Anschlag liegen alle 24 auf der gegenüberliegenden Seite. Eigene Leisten über und unter dem Spielfeld zeigen vorausfliegende Gegner und Verfolger mit Namen, Farbe und Abstand in Metern. Die Dreiecke am Spielfeldrand folgen der seitlichen Position der Schiffe und bewegen sich auch zwischen den Netzwerkupdates fließend weiter. Bei Überlappungen gleiten sie auseinander, damit jede Farbe sichtbar bleibt. Beide Leisten sind gleich hoch und enden vor der Sidebar. Name und Abstand stehen in einer Zeile in der Reihenfolge der sichtbaren Dreiecke von links nach rechts. Eine Linie in Spielerfarbe verbindet jede Spitze mit dem Namen. Kreuzen sich die Dreiecke, tauschen auch die zugehörigen Felder ihre Plätze. Lange Namen werden bei Bedarf gekürzt. Die Linien unter den Namen zeigen ihre Strecke im Verhältnis zur Spitze. Kleine Explosionen markieren die letzten 48 Todesorte. Am unteren Rand fliegt das Schiff mit 80 %, in der Mitte mit 100 % und oben mit 120 % Tempo. Beim Tod stoppt die eigene Strecke bis zum Respawn und die Hälfte der gesammelten Ausbaustufen geht verloren. Die Leben sind unbegrenzt. In jedem regulären Sektor warten ein Zwischenboss und ein mehrteiliger Endboss. Nach Sektor 10 beginnt der nächste Durchlauf.

Das Umgebungslicht färbt Rümpfe in jedem Sektor leicht ein. Über dem Boden verschieben sich Schiffsschatten zur Bildschirmmitte. Im freien Raum von The Armada und Event Horizon werfen die Schiffe keine Schatten. In Orbital Assault sind die Schatten auf die Planetenscheibe begrenzt. Schäden an Bossen zeigen sich direkt auf der Panzerung. In Orbital Assault sind Wolken, Küsten, Nachtlichter und Atmosphäre auf eine Kugel projiziert.

| Aktion | Standard | Gamepad |
|---|---|---|
| Flug | WASD oder Pfeiltasten | Linker Stick |
| Dauerfeuer, für Ladungsschuss loslassen | Strg links oder linke Maustaste | A |
| Schiffsspezial | Shift links oder rechte Maustaste | B |
| Nova | Leertaste | X |
| Markiertes Upgrade aktivieren | Enter | Y |
| Ziel wählen | Q oder auf Rangliste klicken | LB |
| Zufällige Sabotage auslösen | Backspace | RB |

Die untere Leiste zeigt die erreichte und die maximale Stufe je Ausbau. Die acht Hauptwaffen teilen sich die Stufe 1 bis 4. Die anderen Ausbauten haben jeweils drei Stufen. Der Nova-Vorrat rechts ist separat auf fünf begrenzt. Goldene Doppelpfeile rücken die Markierung ein Feld weiter. Das grüne Kreuz repariert bis zu 30 Energie. Hinter Sperren und nach jedem Bosskampf erscheint genau ein zufälliger Bonus. An derselben Stelle erhalten alle Piloten derselben Runde die gleiche Auswahl. Der Cyanstern gibt eine Nova. Das magentafarbene Dollarzeichen bringt 350 Punkte. Das lila Portal versetzt dich um 180 m nach vorn und überspringt eine reguläre Gegnerwelle. Vorhut und Endboss bleiben erhalten. Reicht der Sprung über das Sektorende hinaus, zählt der Rest für den nächsten Sektor. Im Boss Rush zählt nur der Streckengewinn. Beim Sprung zieht der Hintergrund mit lila Lichtspuren und Bewegungsunschärfe vorbei. Schiffe, Projektile und HUD bleiben scharf.

Asteroiden und unzerstörbare Blockaden erscheinen nur auf freien Bahnen in The Armada und Event Horizon. Rote Energiesperren mit Totenkopf warnen vor tödlichem Kontakt. Vier Hangarformen und sechs Industrieanlagen zeigen je nach Schaden intakte Dächer, aufgerissene Flächen oder ausgebrannte Ruinen. Panzer und Schiffe patrouillieren, drehen ihre Geschütze zum Spieler und eröffnen gezielt das Feuer. Im Überflug bringt ein Panzer 150 Punkte, ein Brückenabschnitt oder ein Nest 200, ein Hangar oder eine Relaisstation 300, ein Depot 400 und ein Schiff 450. Hauptwaffen, Spezialgeschosse und Novas treffen die Ziele. Wracks und Brandspuren bleiben auch nach dem Respawn auf deiner Karte. Die Bodenziele zählen für den Punktestand und ändern weder die Abschussserie noch die Häufigkeit von Kapseln.

Bei Vorhut und Endboss bremst das Scrolling in 1,35 Sekunden bis zum Stillstand. Nach der Explosion beschleunigt es in 1,55 Sekunden auf das Tempo der aktuellen Flughöhe. Beim Sektorwechsel gehen die Landschaften mit vertikaler Bewegungsunschärfe ineinander über. Über 100 Prozent Tempo erscheinen am Rand Geschwindigkeitslinien. Das HUD zeigt oben die Wirkung und verbleibende Zeit einer Sabotage. Spiegelung, Waffenstörung, EMP und Schatten dauern jeweils zehn Sekunden, auch während des Wiedereinstiegs. Ab einem erfolgreichen Angriff ist der Pilot für alle anderen als Ziel gesperrt. Die Sperre beträgt je nach Platzierung beim Treffer 10 bis 30 Sekunden. Die Sabotage lädt sich vom ersten bis zum letzten Platz linear um bis zu 5 % schneller auf. Laufende Verstärkungen und Lenkraketen müssen ebenfalls verschwunden sein. Die Rangliste zeigt die Restzeit. Wenn mehrere Piloten gleichzeitig dasselbe Ziel angreifen, zählt nur der erste erfolgreiche Angriff. Alle anderen behalten ihre Ladung. Bei jedem Schattenangriff liegen die langsam wandernden dunklen Bereiche an anderen Stellen. Eine dünne rote Linie kündigt den Schuss der Railgun an. Der helle Strahl trifft für eine Viertelsekunde entlang dieser Linie und verursacht pro Schuss höchstens einmal Schaden.

Jeder Sektor hat ein eigenes Chiptune-Stück. Bei Bossen läuft sein Thema schneller und bekommt eine zusätzliche Begleitstimme. Die Musik entsteht offline per Web Audio. Für eine Hörprobe aller zehn Stücke in PowerShell `$env:GALAXY_AUDIO="1"` setzen und `node tests/galaxy-browser.cjs` ausführen. Die Datei entsteht unter `shots/galaxy-music.wav`. Der Animationstest `node tests/galaxy-motion.cjs` benötigt `sharp` und `@napi-rs/canvas`. Er rendert einen inszenierten Sektorwechsel samt Boss und Sabotage nach `shots/galaxy-motion.webp`.

| Neue Gegner | Energie | Verhalten |
|---|---:|---|
| Heckjäger | 4 | Greifen nach einer Pfeilwarnung von unten an und feuern paarweise nach oben. |
| Nadeljäger | 1 | Fliegen in Schlangenlinie und feuern geradeaus. |
| Abfangjäger | 6 | Feuern drei gezielte Schüsse und stürzen sich auf den Piloten. |
| Scharfschützen | 9 | Halten an und markieren vor dem Schuss ihre Schussbahn. |
| Kreisel | 16 | Schießen rotierende Salven in acht Richtungen. |
| Minenleger | 18 | Legen auf dem Querflug Minen und feuern im Nahbereich direkt. |
| Träger | 28 | Starten Jägerpaare und feuern im Vorbeiflug aus zwei Kanonen. |

Die Waffenauswahl wechselt zwischen Plasma, Laser, Streuung, Suchraketen, Bodenraketen, Prisma, Blitz und Flamme. Im Tastenmenü ein Feld anklicken und die gewünschte Taste drücken. Für eine Mausbelegung im selben Bereich mit der gewünschten Maustaste klicken. Auf Touchgeräten links lenken und rechts die Aktionen antippen. Englische Ansagen nutzen eine lokale englische Systemstimme, sofern verfügbar.

Die Simulation liegt in `app/games/galaxy`, der Client mit Pixelgrafik, Synthesizer und gemeinsamen Spieldaten in `app/public/galaxy`. Die zehn Sektorkarten sind als WebP enthalten. Mit `node build/galaxy-terrain.cjs` lassen sie sich neu berechnen. `node tests/galaxy-art.cjs` rendert eine Prüfansicht aller zehn Sektoren unter `shots/galaxy-sectors.png`. Für diese beiden optionalen Werkzeuge wird `@napi-rs/canvas` benötigt. Mit `node build/galaxy-poster.cjs` lässt sich die Spielkarte aus den Sprites neu erzeugen.

## Aim Gott · 1 bis 12 Spieler

Als Host kannst du am Schießstand die Stufe „Leicht“, „Mittel“ oder „Schwer“ wählen und mit „+ Bot hinzufügen“ einen freien Platz besetzen. Du kannst die Stufen mischen, direkt am Bot ändern oder ihn mit × entfernen. Vor dem Start haben neu beitretende Spieler Vorrang. Bots belegen Plätze in der Rangliste und erhalten keine Partypunkte.

Wähle CT oder T und teste die Mausempfindlichkeit am grünen Fadenkreuz. Pro Waffe gibt es zwei Runden, zuerst mit festen und dann mit beweglichen Scheiben. Auf die Pistole folgen M4 oder Kalaschnikow und schließlich die AWP. Nur der erste Treffer auf eine Scheibe zählt. Drei Treffer einer Person oder drei Minuten beenden die Runde. Die Summe aller sechs Runden bestimmt die Platzierung. Gleichstände bleiben bestehen.

Mit der Maus zielen und links klicken oder direkt auf die Scheibe tippen. Esc gibt die Maus frei. Alternativ mit WASD oder Pfeiltasten zielen und mit der Leertaste schießen. Rechtsklick, Z oder „Zoom“ wechselt bei der AWP die Vergrößerung. Siehe auch [Regeln, Technik und Prüfungen](docs/Aim-Gott.md).

**Gamepad** · Drücke im Spielfenster eine Taste, bis „Gamepad verbunden“ erscheint. Ziele mit einem der beiden Sticks. RT/R2 oder A (×) schießt. Halten aktiviert Dauerfeuer bei M4 und Kalaschnikow. LT/L2 oder LB/L1 wechselt den AWP-Zoom.

Teste beide Sticks am grünen Fadenkreuz. Mit A (×) setzt du es zurück in die Mitte. Ändere die Gamepad-Empfindlichkeit am Schießstand per Regler, Zahlenfeld oder mit LB/RB (L1/R1). Während der Runde geht das mit Steuerkreuz links/rechts. Maus und Gamepad haben getrennte Werte von 0,1 bis 10,0, die dein Browser für dich speichert. Die Vorgabe ist jeweils 2,5.

Mit Steuerkreuz links/rechts wählst du CT oder T. Der Host wählt mit oben/unten die Bot-Stufe, fügt mit X (□) einen Bot hinzu und entfernt mit Y (△) den letzten. Start/Options startet die Partie oder die Revanche. Bei der Siegerehrung geht es mit A weiter, X zeigt die Statistik und B geht zurück. Der Browser muss dem Spielfenster Zugriff auf das Gamepad geben.

## Galopp Blitz

**Zuschauen** · Klicke oder tippe in der Live-Rangliste auf einen Reiter, um ihm zu folgen. Auf kleinen Bildschirmen öffnet das Podiumsymbol die Liste. Mit R oder Y am Gamepad blendest du sie ein und aus. Mit ↑/↓, dem Steuerkreuz oder dem linken Stick nach oben und unten wechselst du nach Platzierung. Im Ziel steht die Zeit neben dem Namen. Ausgeschiedene Reiter sind mit „Aus“ markiert.

Mit A/D, ←/→, LB/RB oder den Pfeilen neben dem Namen wechselst du nach Bahn. Die Kamera bleibt beim Überholen am gewählten Reiter. Sobald er das Ziel erreicht oder ausscheidet, folgt sie dem nächsten. Auch nach deinem eigenen Zieleinlauf kannst du wechseln. Unter **F2 → Galopp Blitz → Tastatur oder Gamepad → Zuschauen** passt du die Belegung unabhängig vom Rennen an.

**KI-Gegner** · Wähle als Host in den Startboxen Leicht, Mittel oder Schwer und drücke „+ KI hinzufügen“. Du kannst bis zu elf Gegner hinzufügen, ihre Stärke einzeln ändern und sie mit × entfernen. Am Gamepad wählst du die Stärke mit LB/RB, fügst mit Y eine KI hinzu und entfernst mit B die letzte. Bei einer Revanche bleibt die Auswahl erhalten. Sind alle zwölf Plätze belegt, macht vor dem Start die letzte KI für einen neuen Gast Platz.

Stärkere Gegner treffen den Takt genauer, überspringen mehr Hürden und setzen häufiger ihren Seitenhieb ein. Für alle gelten dieselben Temporegeln. Die KI kann in der Party-Session Podiumsplätze belegen, bekommt aber keine Session-Punkte.

**Gamepad** · Drücke im Spielfenster eine Taste, um den Controller zu aktivieren. Mit A (×) startest du die Taktprobe und schlägst im Takt. B (○) oder Steuerkreuz oben löst den Sprung aus. Für den Seitenhieb nimm LB/RB (L1/R1) oder das Steuerkreuz links/rechts. Jeder Druck zählt einmal. Der Host startet mit Start/Options. Bei der Siegerehrung geht es mit A weiter, X (□) öffnet die Statistik, B geht zurück und Start beginnt die Revanche, sofern die entsprechende Schaltfläche verfügbar ist.

Nach dem Countdown geht es mit 61 km/h aus der Startbox auf die 1.600-Meter-Strecke. Mit „♫ Takt proben“ kannst du vor dem Rennen die Musik hören und dein Timing üben. Die Musik entsteht im Browser und läuft offline. Auf dem Handy schaltest du mit der Probe auch den Ton für den Start frei.

Drück bei jeder Blitzlinie die Leertaste oder tippe auf „Gerte“. Zum Start kommen fünf Schläge, zwei freie Schläge, drei Schläge, zwei freie Schläge und wieder fünf. Danach wechseln sich Dreier- und Fünfergruppen mit Pausen ab. Die Musik läuft bei 120 BPM weiter. Die hellen Holzschläge markieren die spielbaren Blitze. Die Anzeige oben verrät schon in der Pause, wie viele als Nächstes kommen.

Bis 95 Millisekunden vor oder nach dem Blitz zählt der Treffer, bis 40 Millisekunden ist er perfekt. Die Gerte zieht eine leuchtende Spur und du hörst einen Ton aus dem aktuellen Akkord. Jeder achte Treffer in Folge gibt eine Extra-Tempostufe. Pausen erhalten deine Serie, ein ausgelassener Blitz beendet sie. Ein Schlag daneben oder in der Pause löst einen tiefen Fehlerton und einen roten Schwung aus. Dein Pferd tritt aus, fällt etwas zurück und verliert eine Tempostufe.

Ab der zweiten Hälfte folgen auf drei oder fünf Blitze insgesamt acht Hürden. Die erste steht bei 880 Metern. Die Schlagfolgen richten sich nach deinem Tempo und lassen Platz zum Abspringen. Drück bei „Spring!“ W oder ↑ oder tippe auf „Sprung“. Eine gerissene Hürde kostet Tempo. Im Endspurt kommen zehn Blitze am Stück. Im Ziel siehst du deine perfekten Treffer, die längste Serie und die Zahl der geschafften Sprünge.

Einmal pro Rennen kannst du mit A / ← oder D / → links oder rechts den nächsten Jockey treffen. Die Gerte trifft die Reithose oberhalb des Sattels. Das Pferd des getroffenen Jockeys tritt aus und kommt kurz aus dem Takt. Ohne gültiges Ziel bleibt der Seitenhieb verfügbar. Auf dem Handy gibt es dafür zwei eigene Tasten.

## Eigene Tasten

Drücke **F2** oder öffne **Tasten** in der Lobby oder im Spiel. Jedes der zehn Spiele und die Lobby haben eine eigene Belegung mit bis zu zwei Tasten pro Aktion. Klicke ein Feld an und drücke die gewünschte Taste. Belegte Tasten tauschen die Plätze. Esc bricht die Eingabe ab, Entf entfernt eine Zweittaste. „Standard“ setzt nur das gewählte Spiel, Gerät und den geöffneten Bereich zurück. Bei laufender Runde geht das Spiel für alle weiter.

Für Controller öffnest du **F2 → Spiel → Gamepad**. Wähle eine Aktion und drücke eine Taste oder bewege einen Stick. Alternativ kannst du die Taste oder Stickrichtung aus der Liste wählen, auch ohne angeschlossenen Controller. LS und RS bezeichnen den linken und rechten Stick. Mit dem Plus ergänzt du eine zweite Eingabe.

Jedes Spiel zeigt nur die verfügbaren Bereiche an. In Castle Carnage und Throne Wars lässt sich das Menü mit dem Controller bedienen. Die anderen acht Spiele bieten auch eine Belegung für die laufende Runde. Menü, Zuschauen und Siegerehrung können je nach Spiel eigene Tasten haben. So darf A im Spiel schießen und im Menü bestätigen. Änderungen greifen sofort.

Die Belegung wird lokal in diesem Browser pro Serveradresse einschließlich Port gespeichert. Bei gekoppeltem LANDashboard-Profil bleibt sie auch nach einer Umbenennung erhalten. Für Gäste gilt der lokale Spielername. Ist der Browserspeicher gesperrt, gilt die Belegung für diese Sitzung. Die Touch-Bedienung bleibt verfügbar.

## DAGEBÄM! · Gamepad

Unter **Tasten → DAGEBÄM! → Gamepad** wählst du **Kampf**, **Menü**, **Zuschauen** oder **Siegerehrung**. Klicke ein Feld an und drücke eine Taste, bewege einen der beiden Sticks oder nutze die Auswahlliste. Pro Aktion sind zwei Eingaben möglich. Dieselbe Taste kann in jedem Bereich eine andere Aufgabe haben. Änderungen gelten sofort für dein Profil. „Standard“ setzt nur den gewählten Bereich zurück.

Drücke im Spielraum eine Taste am Gamepad. Im Menü wechselst du standardmäßig mit dem linken Stick oder Steuerkreuz nach links und rechts durch die Fighter. Y zeigt den Spezialangriff, X öffnet die Hilfe und B schließt sie. Als Host änderst du mit ↑ ↓ die Anzahl der Kämpfer, mit LB/RB den Modus und mit LT/RT die Arenagröße. Start beginnt den Kampf.

Mit der Standardbelegung bewegst du dich im Kampf mit dem linken Stick oder Steuerkreuz. X (□) greift an, B (○) trifft im Umkreis und Y (△) löst den Spezialangriff aus. Mit A (×) springst du, mit LB oder LT (L1 oder L2) duckst du dich.

Bei der Siegerehrung schaltet standardmäßig A weiter, X öffnet die Statistik und B schließt sie. Im Einzelspiel kann der Host mit LB die Platzierungen überspringen und mit RB direkt zum Endstand wechseln, sobald die jeweilige Aktion verfügbar ist. Am Endstand startet der Host mit Start eine neue Runde oder kehrt mit B zur Auswahl zurück.

Pro Gerät steuert das Gamepad den eigenen Platz. Falls der Browser den Gamepad-Zugriff über die LAN-Adresse sperrt, bleiben Tastatur und Touch verfügbar.

## Kickring

**Tastatur** · Mit **J** schießt du, mit **K** grätschst du. Halte J für einen Powerschuss. Die **Leertaste** bleibt als Kombitaste erhalten und schießt mit Ball oder grätscht ohne Ball. Unter **F2 → Kickring → Tastatur** kannst du „Nur schießen“, „Nur grätschen“ und die Kombitaste unabhängig belegen. Falls J oder K in deinem bisherigen Profil schon vergeben ist, erhält die neue Aktion eine freie Taste.

**Gamepad anpassen** · Öffne **F2 → Kickring → Gamepad**, klicke auf eine Belegung und drücke die gewünschte Taste oder bewege einen Stick. Alternativ kannst du die Eingabe aus der Liste wählen. Pro Aktion sind zwei Eingaben möglich. LS und RS stehen für den linken und rechten Stick. Spiel, Menü, Zuschauen und Siegerehrung haben eigene Belegungen. „Standard“ setzt nur den gewählten Bereich zurück.

**Gamepad** · Drücke im Spielfenster eine Taste. Mit linkem Stick oder Steuerkreuz läufst du, mit RT oder RB sprintest du. A (×) schießt mit Ball und grätscht ohne Ball. X (□) schießt ausschließlich, B (○) grätscht ausschließlich. Halte A oder X mit Ball für einen Powerschuss. Y (△) öffnet und schließt die Rangliste.

Der Host wählt mit ↑ ↓ die Einstellung und ändert den Wert mit ← →. Start (Options) gibt den Anpfiff, pausiert und setzt das Spiel fort. Bei der Siegerehrung geht es mit A weiter. X zeigt die Statistik, B geht zurück und Start beginnt die Revanche, wenn sie verfügbar ist. Pro Browser steuert das Gamepad den eigenen Feldspieler. Falls der Browser über die LAN-Adresse keinen Controller freigibt, bleiben Tastatur und Touch verfügbar.

Jede Person steuert einen Feldspieler. Der Torwart spielt automatisch. Es gibt keine Auswahl der Feldspielerzahl und keinen Spielerwechsel. Die Arena bleibt für zwei bis acht Teams offen. Auch ältere Clients können pro Team nur einen Feldspieler anfordern.

Unter „Betäubung nach Grätsche“ wählt der Host vor dem Anpfiff 0,82 s (Standard), 1,3 s oder 1,9 s. Die Auswahl gilt für alle Feldspieler, auch Bots. Sie bleibt im selben Spielraum für die nächste Runde erhalten. Nach dem Aufstehen sind die Spieler noch 0,63 s vor weiteren Grätschen geschützt. Ein Powerschuss betäubt weiterhin für 0,49 s.

## Jetoni Wars Finale

**Gamepad** · Drücke im aktiven Spielfenster eine Taste am Controller. Die Belegung folgt dem Xbox-Schema und setzt voraus, dass der Browser ein Standard-Gamepad bereitstellt. Bei einer unverschlüsselten LAN-Adresse kann der Browser den Zugriff sperren. Tastatur und Touch bleiben verfügbar.

Unter **Tasten → Jetoni Wars → Gamepad** kannst du „Spiel“, „Pechrad“ und „Menü & Shop“ getrennt anpassen. Wähle ein Feld und drücke eine Taste, bewege einen Stick oder nutze die Liste. Jede Aktion hat Platz für zwei Eingaben. LS und RS bezeichnen den linken und rechten Stick. Mit „Standard“ setzt du nur den aktuellen Reiter zurück. LANcade speichert die Belegung pro Profil in diesem Browser.

Mit „Bahn nach links/rechts“ wechselst du beim Halten mehrfach die Bahn. „Einzelschritt“ wechselt pro Druck genau eine Bahn. Die Shop-Aktionen gelten beim Einkaufen, damit du z. B. A zum Bestätigen und am Tisch zum Einwerfen nutzen kannst.

| Aktion | Gamepad (Standard) |
|---|---|
| Bahn wechseln | Steuerkreuz ← →, linker Stick oder LB/RB |
| Jetoni einwerfen oder Pechrad drehen | A oder RT |
| Fangschale bewegen | Rechter Stick ← → |
| Auto ein- oder ausschalten | Y |
| Shop, Kasse, Don Jetoni | X, Steuerkreuz ↑, B |
| Menü, Spielregeln | Start, Ansicht/Select |
| Menüpunkt wählen, Wert ändern | ↑ ↓, ← → |
| Bestätigen, zurück, scrollen | A, B, rechter Stick ↑ ↓ |

Mit der Standardbelegung wählt A im Shop zuerst den Artikel und bestätigt danach den Empfänger. Mit LB/RB und RT könnt ihr währenddessen weiterspielen.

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
    node --test tests/brickstorm.test.mjs
    node tests/brickstorm-lan.cjs .\LANcade.exe
    node tests/brickstorm-browser.cjs .\LANcade.exe
    node --test tests/panic.test.mjs
    node --test tests/series.test.mjs tests/results.test.mjs tests/galopp.test.mjs
    .\tests\Protection.ps1
    .\tests\Updates.ps1
    (Start-Process .\LANcade.exe -ArgumentList '--check-wifi' -Wait -PassThru).ExitCode
    node tests/load.cjs .\LANcade.exe

Ohne EXE-Argument verwendet der Lasttest die Quellversion mit kompiliertem Jetoni-Helfer. LONG_TEST=1 als Umgebungsvariable verlängert ihn von 20 auf 90 Sekunden. Der Test nutzt 26 Party-Sitzungen mit insgesamt 28 Spielverbindungen. Der Host hat in Kickring, DAGEBÄM! und Jetoni Wars je einen Platz. Der Test verwendet lokale Verbindungen und misst keine Funkreichweite oder WLAN-Kapazität. Der separate Session-Browsertest spielt ein Rennen mit zwei Teilnehmern, prüft die doppelte Wertung und wechselt über eine Wiederholung zu Kickring.

`tests/Updates.ps1` prüft die Sperre und den Austausch einer laufenden Test-EXE in einem isolierten Ordner. Mit `-Live` lädt der Test das aktuelle öffentliche Paket ohne GitHub-CLI oder Zugangsdaten herunter und verifiziert es ohne Ausführung. Die gebaute EXE prüft auch für `--test` und `--no-browser` die Version. Bei `--check-update` erfolgt nur die Prüfung ohne Spielstart oder Installation (Exitcode 0 aktuell, 2 Update nötig, 1 Fehler). Für lokale Entwicklung ohne GitHub-Abfrage direkt `node app/server.mjs --test` verwenden.

Optionaler Browser-Test mit lokal verfügbarem Playwright und Chrome auf einem PC mit privater Netzwerkadresse.

    node tests/kickring-gamepad.cjs .\runtime\LANcade.exe
    node tests/browser.cjs .\LANcade.exe
    node tests/room-switch.cjs .\runtime\LANcade.exe
    node test-dagebaem/gamepad-browser.cjs .\runtime\LANcade.exe
    node tests/desktop.cjs .\LANcade.exe
    node tests/panic-browser.cjs .\LANcade.exe
    node tests/series-browser.cjs .\LANcade.exe
    node tests/series-transitions.cjs .\runtime\LANcade.exe
    node --test tests/galaxy.test.mjs
    node tests/galaxy-browser.cjs .\LANcade.exe
    node tests/galaxy-lan.cjs .\LANcade.exe
    node tests/galopp-browser.cjs .\LANcade.exe
    node tests/galopp-gamepad.cjs .\runtime\LANcade.exe
    node tests/galopp-watch.cjs .\runtime\LANcade.exe
    node tests/galopp-music.cjs
    node tests/brawl-browser.cjs .\LANcade.exe
    node tests/keys-browser.cjs .\runtime\LANcade.exe
    node tests/pad-navigation.cjs .\runtime\LANcade.exe
    node tests/start-menus.cjs .\runtime\LANcade.exe
    node tests/jetoni-browser.cjs .\LANcade.exe
    node tests/wifi-browser.cjs

Protection.ps1 testet das Filtermodell, die Datenstrukturen und die lokale Schnittstellenerkennung ohne Installation von Filtern. --check-wifi lädt die Windows-Schnittstellen ohne Funkstart. wifi-browser.cjs verwendet einen simulierten Zugangspunkt, bindet nur lokal und prüft QR-Codes, Gastrechte, Abbruch, Fehlerfälle, Wiederherstellung und mehrere Host-Tabs. Die dabei angelegten Testbilder und Daten unter shots enthalten ausschließlich simulierte WLAN-Zugangsdaten.

browser.cjs prüft Kickring und DAGEBÄM! mit Host und Gästen in Chrome. jetoni-browser.cjs testet Training, Einladungslinks, Mobilansicht, Tastatur, Shop, Neuladen, Sieg, Revanche und das Schließen des Spielraums. Aufnahmen liegen danach in shots. Das ersetzt keine Probe mit mehreren Handys am Veranstaltungsort.

## Gemeinsame Siegerehrung

Alle Spiele zeigen zuerst die Platzierungen, anschließend die vergebenen Titel und danach den Endstand. „Weiter“ schaltet die Auszeichnungen für alle gleichzeitig weiter. In einer Einzelpartie darf der Host die Anzeige abkürzen. Die Punkte bleiben gleich. Die Statistik lässt sich nach der Platzvergabe öffnen.

Nur spielinterne Bonuspunkte können die Reihenfolge noch ändern. Ehrentitel wie „Blitzreaktion“ in Aim Gott verändern die Platzierung nicht. Die Party-Session zeigt ihre Punkte erst nach der Siegerehrung. Wer währenddessen in der Lobby landet, kann über „Zur Siegerehrung“ wieder einsteigen.

Die gemeinsamen Oberflächen liegen in `app/public/ui.css` und `ui.js`. Die Siegerehrung nutzt `ceremony.js`, `ceremony.css` und `reveal.js`. Der Server prüft die Übergänge in `app/presentation.mjs`. Die Spielmodule liefern Wertung und Statistik.

## Gestaltung

Die Lobby zeigt zwölf wählbare Figuren vor einer Skyline im Pixelstil. Das Tastatur-Logo und die Figuren wurden für LANcade gestaltet. Die Spielgrafiken stammen aus den jeweiligen Originalprojekten.

