# Turbo Rally · Entwürfe für die Musikproduktion

Diese Briefings gehören zum [Konzept](02-MUSIC-BIBLE.md). Die IDs und Streckennamen dienen der lokalen Zuordnung. Für einen Generator nur den gemeinsamen Rahmen und den jeweiligen englischen Absatz verwenden. Keine Produktion oder externe Übermittlung in dieser Phase.

## Gemeinsamer Rahmen

Compose an entirely original instrumental racing cue. Write fresh themes, harmony, bass parts, drum patterns and transitions. Use no borrowed audio, imitations, speech, vocals, countdown sounds or game effects. Begin with immediate motion that also works in a lobby. Let the music develop across the whole duration. End on a rhythmically complete phrase that connects directly to the beginning in a continuous game loop. Keep transients clear, the low end centered and the midrange open for engine changes. Deliver clean stereo with headroom, without a fade or silent padding.

## 2 · Moosebit Falls

Build about five minutes of mischievous electro-rock around a springy 112–114 BPM pulse. Contrast short gritty electric-string gestures with a rounded moving filter bass. Keep the kick compact and the snare dry. Give the guitar a pause whenever the bass comes forward. Bring in a small stereo response with a softer attack, thin out the texture well after the midpoint, then build one last burst of energy. Carry a short filter tail around the loop. Avoid a wall of distortion or oversized rock drums.

Abnahme bei hohen Drehzahlen. Die angeraute Stimme muss vom Motor unterscheidbar bleiben.

## 3 · Gold Rush ’88

Develop a long syncopated breakbeat piece, 116–118 BPM, around six minutes and forty-five seconds. Let dry kick and snare clusters leave audible pockets of space. Use crisp hats selectively. Trade a compact elastic bass with broader bright metallic synth gestures. Over several clearly different sections, move the energy from the upper percussion to deeper toms, then open out into wide rhythmic replies. Use short room reflections and retain sharp attacks. Finish with a light drum pickup into the opening. Avoid long risers, festival drops and continuous cymbal wash.

Abnahme über die volle Laufzeit. Schlagzeugpausen sollen auch gegen die Streckengeräusche klar bleiben.

## 4 · Snakebyte Island

Create a light, sunny electronic funk track at 113–115 BPM lasting just under five minutes. Set a steady dance pulse beneath rounded bass and playful offbeat keyboard and muted plucked accents. Alternate warm short chords with a delicate high synth voice, each leaving space for the other. Add subtle hand percussion and a soft, wider background layer. Let the middle breathe while the offbeat continues. Bring the instruments together briefly before handing the groove back to the opening. Avoid exaggerated tropical novelty sounds or a sharp whistling lead.

Abnahme mit Countdown und NOS. Die verspielten Antworten sollen von den kurzen Signalen abgesetzt sein.

## 5 · Lost Pixel Ruins und Alpine Overdrive

Write a kinetic percussion-led electronic piece at 128–130 BPM, about four and a half minutes. Start lean with rounded drum strikes, syncopated hand percussion and a restrained dry shaker. Gradually introduce a tactile resonant synth bass and short pitched percussion answers. Shape two distinct waves of intensity with a clear breathing space between them. Build the second wave through low rhythmic interplay while keeping the top end smooth. Reduce the final texture to interlocking drums ready to join the opening. Avoid abrasive hiss, dramatic impacts or location-specific sound effects.

Abnahme in beiden Umgebungen. Die späte Verdichtung darf weder die Straßenbahn noch die Signale der Ruinen maskieren.

## 6 · Yodel Peaks ’94 und Cape Thor 16-Bit

Compose roughly four minutes and forty seconds with a broad 76–78 BPM half-time weight and lively double-time movement underneath. Feature a thick electric-string tone with gentle pitch inflection and a compact low bass. Use a firm backbeat, agile percussion fills and a contrasting softer electronic reply. Keep the strings wide above a centered foundation. Let a brief spacious section gather into a late high point. Maintain the quick undercurrent while clearing room for a seamless return, with a short room tail across the join. Avoid orchestral drama, endless guitar solos and an extended fade.

Abnahme an beiden Strecken mit Motor und Fallen. Das Fundament muss auf kleinen Lautsprechern rhythmisch lesbar bleiben.

## 7 · Tokyo Bullet EX

Make about five minutes and twenty-five seconds of precise, playful digital funk at 118–120 BPM. Use a dry syncopated kit and a rounded, nimble synth bass. Let clipped keyboard colors trade places with a softer, grainy electronic lead. Keep the middle clear and place brief replies toward the sides. Alternate short rhythmic stops with flowing bass-led runs, an early lift and a more spacious late variation. Connect the ending through the bass pulse. Avoid alarm-like bleeps, siren sweeps and dark cinematic pads.

Abnahme in Mono und Stereo. Die musikalischen Akzente dürfen sich nicht wie Countdown oder Warnsignale anhören.

## Produktion nach Konzeptfreigabe

Der obere Teil dokumentiert die freigegebene Entwurfsphase. Produziert wurden acht neue Anfänge und 24 Fortsetzungen in OpenAI Sound, insgesamt 32 WAV-Teile mit Begleitdaten. Die eingesetzte Skill-Fassung war 1.0.25. Exakte Modellrevision und reproduzierbarer Seed sind nicht ausgewiesen. Die Briefings dokumentieren die Produktionsrichtung, kein vollständiges Anfrageprotokoll. Die Fortsetzungen entwickelten das Ausgangsmaterial mit kontrastierendem B-Teil, Entlastung und variierter Rückkehr. Die Auswahl ist im [Manifest](04-TRACK-MANIFEST.json) pro ID aufgeführt.

### Zweite Fassung für 5

Die erste Fassung blieb im Bass zu dünn. Überarbeitete Richtung für Switchback Current

> Funky acid breaks, big punchy electronic dance floor groove at exactly 129 BPM. Prominent melodic, rubbery resonant acid synth bass in the center that opens its filter and plays a winding, joyous syncopated bass hook. Powerful punchy four-on-floor kick, gated snare on the backbeat, dancing hand drums and bright, disciplined shuffling shakers. Chiming mallet synth replies and playful offbeat chord stabs.

Für den Einstieg verbindet eine zwölf Takte lange Mischung die Percussion der ersten Fassung mit dem Bass der zweiten. Die Schlaganfänge wurden dafür zeitlich ausgerichtet.

### Zweite Fassung für 6

Der erste Ansatz klang zu orchestral. Überarbeitete Richtung für Basalt Clutch

> Sporty gritty guitar-driven funk rock with laid back 77 BPM backbeat and double time 154 BPM tight electronic breakbeat. A real growling heavily overdriven electric guitar playing a catchy, chunky, low-register playful riff in short bursts of palm-muted chords and slinky bluesy bends. Powerful picked bass guitar, live kit with a big snare, fast hi-hats and wide distorted guitar answers. Retro electronic colors under the rock band. No orchestral instruments or strings.

Zwei störende Pausen der Gitarrenfassung wurden mit rhythmischen Überlappungen von 1,6 und 1,1 Sekunden entfernt. Teil 24 ist die letzte Fortsetzung von Titel 6.

### Schnitt und Mastering

[Mastering-Skript](../../../tools/funtracks/music-master.py) mit NumPy und FFmpeg 6.1.1. Stereoquellen mit 48 kHz und 16 Bit. Pegelverlauf, Tiefen, Tiefmitten, Präsenz und Stereobreite wurden bearbeitet. Der Schleifenschnitt richtet die Transienten über zwei Takte aus. Kurze Randblenden und ein Limiter mit Vorlauf begrenzen die Spitzen. Die Lautheit und echten Spitzen wurden am dekodierten Opus-Export kontrolliert. Der WAV-Master verwendet 24 Bit für das bearbeitete Signal. Die Quellauflösung bleibt 16 Bit. MP3 dient zum Anhören, im Spiel läuft ausschließlich Opus. Editierbar sind die einzelnen Stereo-Takes und Schnittparameter. Es liegen keine separaten Instrumentenspuren, MIDI-Dateien oder DAW-Projekte vor.
