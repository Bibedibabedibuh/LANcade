"""Compare both GP finish commands with the mix captured during play."""
from pathlib import Path
import numpy as np, json
from kart95_spectrum import decode,spectrum
out=Path('out/kart95-snes')
for pack in ('classic','horizons'):
    bank=json.loads(Path('runtime/kart95-packs',pack+'.kart95').read_text(encoding='utf8'))['audio']
    clips={k:decode(bank[k]) for k in ('checkered','defeat')}
    for series in ('gp-coast','gp-coast-check','gp-coast-probe','gp-coast-verify'):
        data=json.loads((out/f'{series}-{pack}.json').read_text())
        for run in data['runs']:
            driver=run['driver']
            frames=run['frames'][-241:]
            register=sorted(set(f[25][0] for f in frames))
            out_of_places=frames[0][10]>(4 if pack=='classic' else 7)
            assert register==([11] if out_of_places else [9])
            key='defeat' if out_of_places else 'checkered'
            pcm=np.fromfile(out/f'{series}-{pack}-{driver}.pcm','<i2').reshape(-1,2).mean(axis=1)
            clip=clips[key][:min(len(clips[key]),len(pcm)*145//241)]
            sig=spectrum(clip)
            def score(tick):
                i=round(tick*len(pcm)/241)
                return float(np.sum(sig*spectrum(pcm[i:i+len(clip)]),axis=1).mean())
            value,best=max((score(tick),tick) for tick in range(64,73))
            current=score(68)
            assert current>.80 and abs(best-68)<=1, (series,pack,driver,current,best)
            print(pack,series,driver,key,best-68,round(current,4))
