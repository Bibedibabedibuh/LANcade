"""Compare SNES output against the actual installed Ogg, at its scheduled time.
Input units: 32 kHz stereo samples. A spectral match does not imply sample parity.
"""
import numpy as np
from pathlib import Path
import json
from kart95_spectrum import decode,spectrum
out=Path('out/kart95-snes')
# Look for a residual delay in 4 ms steps around the scheduled time.
# Use the same portion of audio at every lag. Report both the unshifted
# similarity and the best lag, never change the replay or its start time.
def check(reference,clip):
    end=min(262000,len(reference)-5000)
    expected=spectrum(clip[8000:end])
    def similarity(shift):
        v=spectrum(reference[8000+shift:end+shift])
        return float(np.sum(v*expected,axis=1).mean())
    peak,lag=max((similarity(k),k) for k in range(-4480,4481,128))
    return dict(score=similarity(0),lagMs=lag/32,peak=peak)
results=[]
events=json.loads((out/'star-audio-comparison.json').read_text())
for pack in ['classic','horizons']:
    data=json.loads(Path('runtime/kart95-packs/'+pack+'.kart95').read_text())['audio']
    clips={k:decode(data[k]) for k in ['star','arena']}
    for r in json.loads((out/f'star-audio-{pack}.json').read_text())['runs']:
        name=r['name']
        game=next(e for e in events if e['name']==name and e['pack']==pack)
        x=np.fromfile(out/f'star-audio-{pack}-{name}.pcm','<i2').reshape(-1,2).mean(axis=1)
        assert len(x)==r['boundaries'][-1]
        scheduled=game['scheduled'][0][1:]
        for i,(start,key) in enumerate(scheduled):
            tick=game['expected'][i+1][0]
            stop=scheduled[i+1][0]-1 if i+1<len(scheduled) else -1
            samples=x[r['boundaries'][start-1]:r['boundaries'][stop]]
            measured=check(samples,clips[key])
            print(pack,name,key,start-tick,round(measured['score'],4),measured['lagMs'])
            results.append(dict(pack=pack,name=name,key=key,command=tick,start=start,**measured))
assert len(results)==30
(out/'star-audio-spectrum.json').write_text(json.dumps(results,indent=2))
for key in ['star','arena']:
    group=[r for r in results if r['key']==key]
    print(key,len(group),'cosine mean/min',np.mean([r['score'] for r in group]),min(r['score'] for r in group),
          'lag absolute mean/max (ms)',np.mean([abs(r['lagMs']) for r in group]),max(abs(r['lagMs']) for r in group))
    assert all(r['score']>.85 and abs(r['lagMs'])<1000/60 for r in group)
