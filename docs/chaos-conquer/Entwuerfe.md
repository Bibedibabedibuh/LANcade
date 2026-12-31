# Chaos & Conquer · Stahlhafen

[Zur interaktiven Galerie](index.html) · [Zum Mehrspielerkonzept](../Chaos-und-Conquer.md)

Alle Bilder sind generierte Stilproben für eine spätere 3D-Umsetzung. Die Anzeigen dienen als Platzhalter. Im Spiel braucht ein umkämpfter Mast zusätzlich ein eigenes Symbol und der Partner eine erkennbare Befehlsmarkierung. Für die taktische Übersicht soll man weiter hinauszoomen können als in diesen Ausschnitten.

### [01 · Schrottplatz-Comic](01.png)

Dicke Tuschelinien trennen Panzerplatten und Reifen. Aus der Ferne müssen die kleinsten Linien ausblenden.

### [02 · Pixelhafen](02.png)

Eine grobe Pixelauflösung gibt der 3D-Szene den Look eines alten Strategiespiels. Für das Zoomen wären feste Stufen sinnvoll.

### [03 · Sperrzone](03.png)

Der Hafen wirkt verlassen und gefährlich. Bei Regen brauchen kleine Trupps helle Helme, damit sie vor dem grauen Boden auffallen.

### [04 · Blechmodell](04.png)

Die Insel wirkt wie eine handgebaute Spielplatte. Bei normalem Spielzoom sollten auch die Ränder scharf bleiben.

### [05 · Rostsonne](05.png)

Helle Felskanten zeigen den Höhenunterschied zum Wasser. Der dunkle Asphalt verbindet beide Brücken. Mein Favorit für die normale Spielansicht.

### [06 · Rostgemälde](06.png)

Große Farbflächen ersetzen viele feine Rostdetails. Der Pinselstrich soll mit dem Modell mitwandern, wenn es sich dreht.

### [07 · Voxelwerft](07.png)

Der ganze Hafen folgt einem sichtbaren Raster. Die kleinen Figuren brauchen deutlich verschiedene Kopfformen und Werkzeuge.

### [08 · Nachtstrom](08.png)

Scheinwerfer zeigen die Fahrtrichtung. Warmes Ofenlicht und kalte Kai-Strahler führen zum Ziel. Eine zweite Lichtstimmung für dieselbe Karte.

### [09 · Kantenschrott](09.png)

Reduzierte Formen lassen Teamfarben und Silhouetten wirken. Der Schrottcharakter muss vor allem aus der Form kommen.

### [10 · Ödland-Rallye](10.png)

Große Haken und gezahnte Schilde verraten den Fahrzeugtyp. Die Karomuster würde ich für die Banden reservieren.

## Was aus der Referenz für Stahlhafen zählt

Betrachtet wurden die 102 eingebetteten Bilder der [OpenZ-Galerie](https://github.com/playopenz/OpenZ/blob/main/docs/SCREENSHOTS.md). Die Dateinummern unten beziehen sich auf die Originaldateien.

- **Wege.** In `openz_screenshot_02.jpg` führen dunkle Straßen über hellen Sand und durch deutlich abgegrenzte Wasserläufe. Bei uns zeigt die Kante aus Salz und Beton, wo die Abschlepper zum Kanal hin abbremsen müssen.
- **Licht.** In `openz_screenshot_35.jpg` und `openz_screenshot_89.jpg` erklären Scheinwerfer Ausrichtung und Bewegung. Auf Stahlhafen bleibt das Brückendeck auch außerhalb der Lichtkegel sichtbar. Eine Nachtrunde sollte dieselben Informationen bieten wie eine Tagrunde.
- **Maßstab.** Zwischen der Übersicht in `openz_screenshot_55.jpg` und der Nahansicht in `openz_screenshot_40.jpg` ändern sich die wichtigen Details. Bei uns müssen Haken, Überrollbügel und Rammschild in der Übersicht allein zum Erkennen des Typs reichen.
- **Produktion.** In `openz_screenshot_65.jpg` sind Bauoptionen und Kosten am gewählten Gebäude sichtbar. Im Doppelkommando ergänzen wir, wer die Bauliste zuletzt geändert hat. Die fast fertige Einheit muss auch für das angreifende Team erkennbar sein.

## Herstellung

Erzeugt mit dem integrierten Bildgenerator. Die Referenzen für die Varianten waren die eigenen Entwürfe 01 und 05. Die OpenZ-Bilder dienten zur Sichtung. Für jeden Prompt folgt auf den jeweiligen Grundtext die unten aufgeführte Stilvorgabe.

### Grundtext 01

```text
Use case: ui-mockup. Make one gorgeous, convincingly playable in-game screenshot for an original German 2v2 real-time strategy game "Chaos & Conquer". Landscape widescreen 16:9 edge-to-edge. Fixed high 65 degree top down orthographic RTS camera, zoomed OUT for gameplay. No horizon. No foreground character, no posters or concept borders. Small vehicles about 7% of screen width. The abandoned post-collapse industrial port of Stahlhafen in a dry salt basin, two rival human salvage crews improvised war machines from heavy dock equipment. A last murky green canal runs vertically through the middle. One compact rectangular concrete island occupies middle third, connected to west and east banks by two horizontal rusted steel road bridges aligned at mid-height. Upper half of island: ONE distinctive working foundry with two short red-white striped smokestacks, sawtooth metal roof, incandescent furnace mouth, orange sparks and short smoke. Lower half of island: a single highly visible orange pennant on a mast with a thin split cyan/orange capture ring on ground, open apron. Left shore lower left features yellow port crane. Upper right rusting beached freighter hull, dry cracked earth, scrap barriers, a few shipping containers, industrial road markings. Keep navigable terrain uncluttered.
Freeze action: west team vividly painted TURQUOISE, two asymmetrical armored tow trucks with steel ploughs on west bridge, three small adult turquoise helmeted scavengers approaching flag on foot, thin cyan selection ellipses under them. East team vividly painted ORANGE, one heavy improvised six-wheel orange ram truck and dune buggy on right bridge, small orange defenders. A couple thin tracer shots and one small dust burst. Clearly separate faction colors and silhouettes at normal play zoom, tiny slim health strips. Functional minimal screen space HUD in impeccably legible German: small centered top bar with cyan flag icon and "3" then countdown "03:42" then orange flag icon and "4". Small square sector minimap in bottom left corner with 2 bases and coastline, small centered bottom strip with 3 square illustrated unit portraits, bottom right a compact factory panel "GIESSEREI" over "RAMMBOCK" with nearly full golden segmented production bar. Only that text, no title or watermark. No existing game characters or logos.\nArt direction:
```

### Grundtext 02–04 mit Bild 01

```text
Use case: style-transfer. This is a fixed-composition art direction test for an original 2v2 RTS. Completely re-render the whole reference image in the new medium specified below. Use the image as a layout blueprint ONLY. Discard its comic rendering style and re-create every single surface, unit, portrait, HUD and environment authentically in the new style, not a color filter. Keep EXACTLY the same widescreen 16:9 camera framing, top-down RTS view, layout, relative small unit scales, foundry with twin striped stacks, vehicles and foot soldiers, orange capture flag and cyan/orange ring, two bridges, shipwreck, crane and game action. No horizon. Cyan team on left vs orange team on right. Preserve precise HUD placement, shapes and content: top cyan flag 3, 03:42, orange flag 4; bottom left minimap, bottom center 3 character portraits and bottom right "GIESSEREI" and "RAMMBOCK" factory panel with nearly full amber progress bar. No additional text. This must look like an actual gameplay screenshot in the new art style. 
NEW ART DIRECTION, essential:
```

### Grundtext 05

```text
Use case: ui-mockup. Make a single absolutely stunning, plausible gameplay screenshot of original 2v2 3D real time strategy game Chaos & Conquer. Full bleed 16:9 widescreen, no title or watermark. Tactical camera FAR ABOVE the map, zoomed OUT, tilted down 55 degrees with a little perspective, NO horizon. Camera orbits 24° to the right, looking diagonally across the square grid of the port, so the main road runs diagonally from bottom LEFT to upper RIGHT. Show lots of playable ground including both intersections. Fairly small units (one truck is 5% frame width). Looks like a real working high quality 3D RTS.
STAHLHAFEN: post-apocalyptic dried seaport. A navigable ribbon of cracked dark asphalt with dashed ivory center line leads across TWO short steel road bridges separated by a raised, broadly square, concrete island in a deep canal with glistening green sea water. Each bank has open curving side roads, one branching intersection, clustered salt rocks, scrub, rusty container stacks, bits of wreckage only at the edges. Conspicuous yellow dock crane at lower left and rusted shipwreck aground at top right. Strong height changes, exposed stratified banks above the water, hazard stripes along quay edges. In the center the island is just 30 percent of the screen width. On the back of island one small iconic squat industrial foundry, sawtooth metal roof, two white and rust striped stacks with wisps of sooty smoke, glowing furnace with fiery sparks. On open front apron of island a single orange flag on pole with thin half-cyan half-orange circular capture zone.
Action: human salvage gangs battle for the foundry. Left bridge TWO asymmetric chunky armor-plated TURQUOISE painted junkyard tow trucks with steel ploughs and big tow hooks, dust tails; THREE little turquoise-helmeted human scrappers on foot with thin cyan selection circles moving toward flag. Right bridge ONE ORANGE six wheel ram truck and a nimble orange dune buggy, small orange defenders. Vehicles facing each other. A couple tracer rounds and dramatic explosive impact in front of one truck with sparks arcing, no obscuration of the flag. Keep main combat lane clear and easy to read. Slim health bars. Compact HUD hugs edges. Top center thin scoreboard showing cyan flag 3 then "03:42" then orange flag 4. Lower left small square tactical sector minimap. Bottom center three tiny square portraits of salvagers. Bottom right small production panel "GIESSEREI" over "RAMMBOCK" with a nearly full gold progress bar and a truck icon. Only this text. No other UI or typography.
Art direction:
```

### Grundtext 06–10 mit Bild 05

```text
Use case: style-transfer. This is a fixed-composition art direction test for an original 2v2 RTS. Completely re-render the whole reference image in the new medium specified below. Use the image as a layout blueprint ONLY. Discard its existing rendering style and re-create every single surface, unit, portrait, HUD and environment authentically in the new style, not a color filter. Keep EXACTLY the same widescreen 16:9 camera framing, oblique 3D tactical RTS view, diagonal road, layout, relative small unit scales, foundry with twin striped stacks, vehicles and foot soldiers, orange capture flag and cyan/orange ring, two bridges, shipwreck, crane and game action. No horizon. Cyan team on left vs orange team on right. Preserve precise HUD placement, shapes and content: top cyan flag 3, 03:42, orange flag 4; bottom left minimap, bottom center 3 character portraits and bottom right "GIESSEREI" and "RAMMBOCK" factory panel with nearly full amber progress bar. No additional text. This must look like an actual gameplay screenshot in the new art style. 
NEW ART DIRECTION, essential:
```

### Stilvorgabe 01 · Schrottplatz-Comic

Bold inked graphic novel cel shading throughout the terrain AND vehicles. Thick and thin confident dark key lines, cut two-tone shadows, hand-inked panel seams, subtle halftone under eaves, chunky angular expressive vehicles. Sun-bleached ochre, turquoise water, glowing vermilion, dry afternoon. Charming, irreverent, razor crisp and beautifully legible, with screen printed stencil HUD.

### Stilvorgabe 02 · Pixelhafen

Authentic meticulously hand-placed low-resolution 2D pixel art like an outstanding 1990s PC strategy game. Conspicuous square pixels everywhere, chunky stepped sprite contours, deliberate clusters, hard 1-bit shadows and 32-color indexed rusty tan and muted olive palette, rich dither, bitmap UI with chunky metallic bevels. No smooth gradients, no smooth painting or vector outlines.

### Stilvorgabe 03 · Sperrzone

Photorealistic gritty tactical 3D game. Rain just stopped over a contaminated salt port, cold leaden gray-green overcast, soot and oxidized steel, wet mud, puddle reflections, pools of toxic green algae, bare trees, amber industrial lamps. High detail physically based materials. Somber abandoned industrial Eastern European atmosphere, documentary, plausible human scale. Restrained utilitarian military HUD. Avoid any line art or comic look.

### Stilvorgabe 04 · Blechmodell

A macro photograph of a real hobbyist hand-built miniature tabletop wargame, carefully drybrushed scale models made from kitbashed plastic, miniature weathered brass, fine scenic flock, resin water and model railway gravel, tiny metal adult human figurines on round gaming bases. Studio skylight, beautiful contact shadows, faint tilt shift only at far edges. Tangible, tactile, bright, charming, sharply focused. Brass instrument HUD.

### Stilvorgabe 05 · Rostsonne

A premium, joyful, rugged stylized 3D real-time strategy game in motion, in-engine volumetric game lighting and clean beveled chunky 3D meshes, bold proportions, restrained painted textures with physical metal reflections on edges and soft ambient occlusion, absolutely NO illustration or ink. Golden late afternoon sunlight from upper left in a dusty salt desert, long soft cool purple cast shadows to the right, pale apricot stone cliffs with ivory salt seams above the sand. Deep petrol water with pale foam. Sun-bleached ochre concrete, very dark graphite asphalt, rusty umber. Vivid saturated turquoise and orange reserved exclusively for the two gangs. Tiny glowing headlamps and flaring impact sparks with local light. Stylish compact charcoal instrument-panel UI with creamy condensed sans type, thin amber dials and wry illustrated portraits.

### Stilvorgabe 06 · Rostgemälde

Hand-painted gouache textures wrapped over solid sculpted low-detail three-dimensional meshes. Big expressive planes, broad dry brush strokes and thick flecks of oil impasto visible on every surface, evocative painterly environment art, smoky gold evening light and cool blue violet shadows. Richly painted little unit portraits in an elegant distressed brass HUD. Absolutely no black ink contours.

### Stilvorgabe 07 · Voxelwerft

Deliberately chunky true 3D voxel sculpture built entirely out of clearly visible little colored CUBES. Stepped cube ruins, blocky brick built trucks, chunky voxel figures, cube smoke, cubic waves, tiny projected voxel shadows and ambient occlusion, sunny clear pastel salmon ground and jade water, blocky icon HUD. Not 2D pixels, no smooth geometry.

### Stilvorgabe 08 · Nachtstrom

Floodlit industrial midnight. Realistic cinematic 3D lighting, thick cool indigo night air, mercury blue dock spotlights, glistening concrete, vibrant aquamarine vs tangerine lacquered armor, bright hot furnace and edge-lit gantries, sparks reflected on black water. Strong beams from headlights visibly sweep the road ahead of each vehicle, long oblique cast shadows, warm lights pool at each bridge entry. High visibility moonlit geometry and saturated team colors. Restrained luminous dashboard HUD, glowing outlines only on interactive elements.

### Stilvorgabe 09 · Kantenschrott

Modern minimalist low-poly 3D game, aggressively reduced chunky angular block forms and visible triangular facets, matte flat shaded surfaces, no outlines, almost no texture, geometric smoke puffs, strong ambient occlusion, long clean angled purple shadows, bright sandstone and mint green. Effortless graphic clarity. Clean geometric HUD.

### Stilvorgabe 10 · Ödland-Rallye

Adrenaline fueled punk garage racing aesthetic in a stylized high quality real-time 3D engine. Exaggerate the geometry into custom over-the-top hot rods. Massive treaded tires, bug catcher air intakes, shark-tooth plows, vertical chrome exhaust pipes, absurd oversized tow hooks, iconic turquoise slashes and orange checkerboard flags, spoiler fins, chunky ramshackle foundry with snarling furnace jaws. Strong carved metallic highlights, sculpted rubber, slashes of chipped enamel, roaring engine dust and sparks, strong bold shadows, bright sun-bleached warm surfaces. Keep simple clean road. HUD like a battered racing speedometer with checkerboard tape and anarchic grease monkey character portraits. No words beyond prescribed UI. No existing franchises.
