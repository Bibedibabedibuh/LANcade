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
    delayed = []
    # Reuse the independent time-trial glyphs for two-player starts.
    # A VBlank can repeat while the simulation counter is still unchanged.
    for run in json.loads((out/f'gp-pictures-{pack}.json').read_text())['runs']:
        tag = 'gp-turn' if run['name']=='2-right' else 'gp'
        # Compare every start tick with the live upper clock text exported
        # by kart95-clock.mjs. Neither race has a finish in this interval.
        raw = np.fromfile(out/f'clock-{tag}-{pack}.bin','<u2').reshape(-1,11,64)
        assert len(raw) == len(run['clocks']) == 80
        masks = (raw==65535).reshape(-1,11,8,8).transpose(0,2,1,3)[:,digits]
        match = np.stack([np.where(masks[:,:,g].all(axis=-1),g.sum(),0) for g in glyphs])
        assert np.all(match.max(axis=0)>0)
        minutes,seconds,hundredths = (match.argmax(axis=0).reshape(-1,3,2) @ [10,1]).T
        nominal = np.array([int(s.split(':')[0])*6000+int(s.split(':')[1].replace('.',''))
                            for s in actual[:len(raw)]])
        lag = nominal-(minutes*6000+seconds*100+hundredths)
        count,limit = {'classic':{'gp':(4,4),'gp-turn':(2,4)},
                       'horizons':{'gp':(11,6),'gp-turn':(23,13)}}[pack][tag]
        print(pack,tag,'delayed ticks',np.flatnonzero(lag).tolist(),'max cs',lag.max())
        assert lag.min()>=0 and lag.max()<=limit and np.count_nonzero(lag)<=count
        for t in run['ticks']:
            data = np.fromfile(out/'pairs'/f'{pack}-{tag}-{t}.raw','<u2',offset=8).reshape(224,256)
            assert np.array_equal(data[8:19,176:240],raw[t])
            cells = (data[8:19,176:240]==65535).reshape(11,8,8).transpose(1,0,2)[digits]
            score = np.stack([np.where(cells[:,g].all(axis=-1),g.sum(),0) for g in glyphs])
            assert np.all(score.max(axis=0)>0)
            m,s,cs = score.argmax(axis=0).reshape(3,2) @ [10,1]
            seen = 6000*m+100*s+cs
            predicted = max(0,t//2*2-1)*166//100
            if predicted!=seen:
                delayed.append((tag,t,int(seen),predicted,run['clocks'][t][0]))
    expected = [('gp-turn',42,64,68,388),('gp-turn',45,68,71,392),('gp',44,68,71,388)]
    assert sorted(delayed)==(sorted(expected) if pack=='horizons' else []), (pack,delayed)
    print(pack,'GP clock exceptions (case, frame, ROM cs, nominal cs, video counter)',delayed)
