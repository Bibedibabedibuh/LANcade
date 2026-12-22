"""Compare the rendered Match Race labels and winner music with both ROM captures."""
from pathlib import Path
import numpy as np
from PIL import Image
import json
from kart95_spectrum import decode,spectrum

out=Path('out/kart95-snes')

def project(x):
    return int(np.floor(x*270/112+.5))

def labels(pack,winner):
    samples=errors=0
    ages=(12,32,64,80,96,110,160,240,336)
    frames={age:np.fromfile(out/'pairs'/f'{pack}-duel-0-{winner}-{age}.raw',
                          '<u2',offset=8).reshape((224,256)) for age in ages}
    stable=np.all(np.array(list(frames.values()))==frames[12],axis=0)
    for age,raw in frames.items():
        key=out/'pairs'/f'{pack}-duel-0-{winner}-{age}'
        with Image.open(key.with_suffix('.png')) as im:
            r,g,b=np.asarray(im.convert('RGB'),dtype=int)[50:320,648:1128].transpose(2,0,1)
        canvas=(r>>3)*2048+(g>>2)*32+(b>>3)
        # Read the positions directly from the SNES upper viewport. Only
        # test the white and grey ink, excluding the moving road behind.
        for x,y in [(143,43),(167,43),(152,57)]+[(x,y) for x in
                [72,80,88,108,144,168]+([96] if winner else []) for y in (52,60)]:
            region=raw[y:y+8,x:x+8]
            dy,dx=np.where(np.isin(region,[65535,52861]) & stable[y:y+8,x:x+8])
            left,top=240+project(x-128),project(y)
            w,h=240+project(x+8-128)-left,project(y+8)-top
            sx=left+np.floor((dx+.5)*w/8).astype(int)
            sy=top+np.floor((dy+.5)*h/8).astype(int)
            samples+=len(dx)
            errors+=int((canvas[sy,sx]!=region[dy,dx]).sum())
    print(pack,winner,'ink samples',samples,'errors',errors)
    assert samples>2300 and not errors

def theme(pack,winner,audio):
    pcm=np.fromfile(out/f'duel-0-{winner}-{pack}.pcm','<i2').reshape(-1,2).mean(axis=1)
    clip=decode(audio['rank'+str(winner*4)])
    size=110000
    ref=spectrum(clip[:size])
    def score(t):
        i=round(len(pcm)*t/336)
        return float(np.mean(np.sum(ref*spectrum(pcm[i:i+size]),axis=1)))
    best,tick=max((score(t),t) for t in range(110))
    print(pack,winner,'music onset',tick,'similarity',round(best,4))
    assert tick==(6 if pack=='horizons' and winner==1 else 4) and best>.8

def other_kart(stem):
    # The green driver stays on screen after both clocks have stopped.
    # Restrict the colour mask to the road left of the local driver.
    key=out/'pairs'/stem
    raw=np.fromfile(key.with_suffix('.raw'),'<u2',offset=8).reshape((224,256))[:112]
    source=np.stack(((raw>>11)*8,((raw>>5)&63)*4,(raw&31)*8),axis=-1)
    with Image.open(key.with_suffix('.png')) as im:
        actual=np.asarray(im.convert('RGB'))[50:320,648:1128]

    def centre(a):
        h,w=a.shape[:2]
        r,g,b=a.transpose(2,0,1)
        y,x=np.where((g>=220)&(r<80)&(b<100))
        inside=(x<100*w/256)&(y>65*h/112)&(y<107*h/112)
        assert inside.sum()*256*112/(w*h)>45,stem
        return np.array([x[inside].mean()*256/w,y[inside].mean()*112/h])

    delta=centre(actual)-centre(source)
    print(stem,'other kart centre offset',delta.round(3))
    # Visibility regression bound, not a claim of pixel equivalence.
    assert max(abs(delta))<3,stem

for key in ('classic-stripe-0-both-contact-1-6','classic-photo-0-v0-12','classic-stripe-0-one-contact0-6'):
    other_kart(key)

for pack in ('classic','horizons'):
    audio=json.loads(Path('runtime/kart95-packs',pack+'.kart95').read_bytes())['audio']
    for winner in range(2):
        labels(pack,winner)
        theme(pack,winner,audio)
