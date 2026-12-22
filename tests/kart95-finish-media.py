"""Independent checks of the time trial finish against SNES9x AV captures."""
from pathlib import Path
import base64, io, json
from PIL import Image
import numpy as np
from kart95_spectrum import decode, spectrum

out = Path('out/kart95-snes')
media = json.loads((out/'finish-media.json').read_text())

def rgb565(pic):
    r,g,b = pic[:,:,:3].astype(int).transpose(2,0,1)
    return (r>>3)*2048+(g>>2)*32+(b>>3)

def snes(file):
    return np.fromfile(file,'<u2',offset=8).reshape(224,256)

def project(v):
    return int(np.floor(v*270/112+.5))

def visuals(pack, assets):
    track = assets['cups'][0]['tracks'][0]
    def image(field):
        raw = base64.b64decode(assets['images'][track[field]])
        return np.array(Image.open(io.BytesIO(raw)).convert('RGBA'))
    poses = image('victoryArt')
    wheel = image('wheelArt') if 'wheelArt' in track else np.zeros((256,672,4),dtype=np.uint8)
    data = json.loads((out/f'finish-{pack}.json').read_text())
    total, errors, old = 0,0,0
    turns = image('turns')
    for i,pose in enumerate(np.split(poses,8)):
        for t in range(85,185):
            if t>101 and (t-85)%16>1:continue
            show,dark = media[pack]['poses'][i][t-85]
            tile = pose if show else turns[i*32:(i+1)*32,320:352]
            mask = tile[:,:,3]>0
            x = 640 if show else 320
            shade = wheel[i*32:(i+1)*32,x:x+32]
            rolling = np.where(shade[:,:,3]>0,rgb565(shade),rgb565(tile))
            raw = snes(out/f'{pack}-pose-{i}-{t}.raw')[70:102,112:144]
            ref = rolling if dark else rgb565(tile)
            diff = mask & (raw!=ref)
            old += int((mask & (raw!=rgb565(tile))).sum())
            total += int(mask.sum())
            errors += int(diff.sum())
            assert not diff.any(), (pack,i,t,int(diff.sum()))
    assert total==(140094 if pack=='classic' else 141230)
    print(pack,'victory pixels',total,'errors',old,'->',errors)
    flags = np.split(image('finishArt'),3,axis=1)
    font = image('timeFont')
    counts = [0,0]
    for age in [64,80,96,112,128,160,192,256,288,320,336]:
        file = out/'pairs'/f'{pack}-finish-{age}.png'
        raw = snes(file.with_suffix('.raw'))
        with Image.open(file) as im:
            canvas = rgb565(np.array(im.convert('RGB'))[50:320,648:1128])
        total, missed, render = 0,0,0
        parts = []
        if age<248:
            x,y,_,_ = data['runs'][0]['frames'][age-1][6]
            phase = [0,1,2,1,2,1][((age-2)//17)%6]
            parts.append(((x%65536>>8)-16,(y>>8)-32,flags[phase]))
        else:
            for x,y,tile,phase in media[pack]['tiles'][str(age)]:
                parts.append((x,y,font[8*phase:8*phase+8,8*tile:8*tile+8]))
        for x,y,tile in parts:
            dy,dx = np.where(tile[:,:,3]>0)
            valid = (y+dy>=(3 if pack=='classic' else 0)) & ~((x+dx>=147)&(y+dy<23)&(age<248))
            dx,dy = dx[valid],dy[valid]
            left,top = 240+project(x-128),project(y)
            h,w = tile.shape[:2]
            width = project(w) if age<248 else 240+project(x+w-128)-left
            height = project(h) if age<248 else project(y+h)-top
            sx = left+np.floor((dx+.5)*width/w).astype(int)
            sy = top+np.floor((dy+.5)*height/h).astype(int)
            ref = raw[dy+y,dx+x]
            target = rgb565(tile)[dy,dx]
            missed += int((target!=ref).sum())
            render += int((target!=canvas[sy,sx]).sum())
            total += len(ref)
        assert not missed and not render, (pack,age,missed,render)
        counts[int(age>=248)] += total
    assert counts==([3783,8583] if pack=='classic' else [3734,9144]), counts
    print(pack,'flag and lap table pixels',counts)

def sounds(pack,assets):
    clip = decode(assets['audio']['checkered'])
    rom = np.fromfile(out/f'finish-{pack}.pcm','<i2').reshape(-1,2).mean(axis=1)
    start = media[pack]['start']
    clip = clip[:min(len(clip),len(rom)-round((start+4)*len(rom)/337))]
    expected = spectrum(clip)
    def score(tick):
        i = round(tick*len(rom)/337)
        return float(np.sum(expected*spectrum(rom[i:i+len(clip)]),axis=1).mean())
    best,lag = max((score(start+d),d) for d in range(-4,5))
    value = score(start)
    assert value>.89 and lag==0, (pack,value,lag)
    print(pack,'finish music',start,'similarity',round(value,4),'peak offset',lag)

for pack in ('classic','horizons'):
    assets = json.loads(Path('runtime/kart95-packs',pack+'.kart95').read_text(encoding='utf8'))
    visuals(pack,assets)
    sounds(pack,assets)
