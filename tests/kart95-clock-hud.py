"""Read the upper SNES clock directly from the 64 x 11 white digit strokes."""
import json
from pathlib import Path
import numpy as np

out = Path('out/kart95-snes')
for pack in ('classic','horizons'):
    pixels = np.fromfile(out/f'clock-hud-{pack}.bin','<u2').reshape(-1,11,64)
    white = (pixels==65535).reshape(-1,11,8,8).transpose(0,2,1,3)
    # Learn from the units of whole seconds, well away from every rollover.
    # Clouds can put additional white pixels outside the black glyph outline.
    glyphs = np.stack([white[i*60+20,4] for i in range(10)])
    assert len({g.tobytes() for g in glyphs}) == 10
    scores = np.stack([np.where(white[:,:,glyph].all(axis=-1),glyph.sum(),0) for glyph in glyphs])
    digits = [0,1,3,4,6,7]
    assert np.all(scores.max(axis=0)[:,digits]>0)
    decoded = scores.argmax(axis=0)[:,digits]
    actual = json.loads((out/f'clock-text-{pack}.json').read_text())
    assert len(actual) == len(decoded)
    for t,(row,text) in enumerate(zip(decoded,actual)):
        m,s,cs = row.reshape(3,2) @ [10,1]
        assert text == f'{m}:{s:02}.{cs:02}',(pack,t,text,m,s,cs)
    print(pack,len(decoded),'HUD frames including the held finish',actual[-1])
