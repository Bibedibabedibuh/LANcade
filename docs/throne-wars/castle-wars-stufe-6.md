# Castle Wars · Schlachtfeld und Ton

## Eine Runde spielen

Oben siehst du das Burgleben, dein Gold, deine Truppenzahl und die beiden Uhren für Nachschub und Spielende. Klicke links auf einen Bauplatz oder wähle den Helden. Über der Karte zeigt der Balken rechts das Ziel der nächsten Welle. Bereits marschierende Verbände behalten ihren bisherigen Auftrag. Im Hochformat stehen die Befehle unter der Karte.

**Mausrad** zoomt. **Umschalt + Mausrad** neigt das Gelände bis 28 Grad. Castle Carnage und Castle Wars teilen sich die Einstellung. Ohne WebGL 2 bleibt die Draufsicht aktiv. **F** öffnet die Übersicht. **Leertaste** zentriert die eigene Burg.

## Was die Truppen selbst entscheiden

- Eine Einheit bevorzugt Gegner, die sie bereits treffen kann. Entfernung, Rolle, bisheriger Gegner und kürzlich erlittene Angriffe entscheiden zwischen mehreren Zielen. Die Zielburg bleibt für Belagerungsgeräte besonders wichtig. Ein ausdrücklicher Heldenbefehl hat Vorrang.
- Heiler versorgen im selben Spielschritt verschiedene Verwundete. Schamanen warten auf ein Gefecht und verstärken bis zu zwei Verbündete. Stärkere Effekte lassen sich nicht durch mehrere gleichartige Zauber addieren.
- Bot-Helden berücksichtigen Verwundungen, Gegnergruppen und bereits aktive Stärkungen. In kleinen Teams variiert ihre Rollenwahl mit der Karte.
- Katapultsteine schlagen dort auf, wo sich das Ziel beim Abschuss befand. Der direkte Treffer erfordert höchstens 32 Pixel Abstand zum Einschlag oder eine getroffene Burg. Bis zu drei weitere Gegner im Umkreis nehmen ein Drittel des Grundschadens. Verbündete bleiben verschont.
- Die Aufstellung, die Schlacht und der Endstand verwenden die jeweiligen lokalen Wiedergabelisten von Castle Carnage. Die Landschaft bestimmt die Musik der Schlacht. Der Ton startet nach der ersten Eingabe im Spielraum. Angriffe und Einschläge sind getrennte Ereignisse. Entfernte Geräusche werden leiser und nahe Kämpfe sind in Stereo zu orten.

## Gemeinsame Technik und Referenz

Die Spiele nutzen dieselben Module für Kamera, Geländeprojektion, Licht, Wetter, Geschosse, Animationen, Ton und Musik sowie das gemeinsame [HUD-Design](../../app/public/castle/command.css). Castle Wars verbindet sie mit seiner eigenen Simulation für 2 bis 12 Plätze und beliebig geteilte Burgen.

Referenz ist [Tidewater d759f55](https://github.com/nlwstein/tidewater/tree/d759f5586e87f07aa13b7b18b1d42649786dc030). Die [Zielbewertung](https://github.com/nlwstein/tidewater/blob/d759f5586e87f07aa13b7b18b1d42649786dc030/crates/sim/src/acquire.rs), [Zauberentscheidungen](https://github.com/nlwstein/tidewater/blob/d759f5586e87f07aa13b7b18b1d42649786dc030/crates/sim/src/caster_ai.rs), [Trefferregeln](https://github.com/nlwstein/tidewater/blob/d759f5586e87f07aa13b7b18b1d42649786dc030/crates/sim/src/battle.rs) und [Klangzuordnungen](https://github.com/nlwstein/tidewater/blob/d759f5586e87f07aa13b7b18b1d42649786dc030/crates/client/src/sound.rs) dienen als Vorbild. Die Regeln sind für den 100-ms-Takt, die automatischen Marschrouten und die bestehenden Klassen in JavaScript umgesetzt. Der LAN-Server bestätigt Treffer auch bei doppeltem Spieltempo. Das Spiel benötigt zur Laufzeit weder Tidewater noch einen Internetzugang.
