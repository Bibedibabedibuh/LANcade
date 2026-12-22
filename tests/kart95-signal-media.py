"""Compare the released sprite pixels and scheduled sound with SNES9x."""
from pathlib import Path
import base64, io, json
from PIL import Image
import numpy as np
from kart95_spectrum import decode, spectrum

out = Path('out/kart95-snes')
pairs = out/'pairs'
timing = json.loads((out/'signal-timing.json').read_text())
assert len(timing) == 8

def rgb565(pic):
    r,g,b = pic[:,:,:3].astype(int).transpose(2,0,1)
    return (r>>3)*2048+(g>>2)*32+(b>>3)

def canvas(file):
    with Image.open(file) as im:
        return rgb565(np.array(im.convert('RGB'))[50:320,648:1128])

def visuals(pack, assets):
    data = json.loads((out/f'signal-{pack}.json').read_text())
    track = assets['cups'][0]['tracks'][0]
    def image(field):
        raw = base64.b64decode(assets['images'][track[field]])
        return np.array(Image.open(io.BytesIO(raw)).convert('RGBA'))
    lakitu,lights = image('lakitu'),image('lightArt')
    idle = next(r for r in data['runs'] if r['mode']=='trial' and r['throttle']=='idle')
    total, prior, old_matches, new_matches = 0,0,0,0
    assert len(data['ticks']) == 15
    for tick in data['ticks']:
        file = pairs/f'{pack}-signal-{tick}.png'
        raw = np.fromfile(file.with_suffix('.raw'),'<u2',offset=8).reshape(224,256)
        objects = idle['frames'][tick+334][7]  # OAM prepared one frame earlier
        # Compose the seven objects in priority order, retaining the target
        # canvas coordinate of every opaque pixel for nearest-neighbour sampling.
        ref = np.zeros_like(raw)
        visible = np.zeros_like(raw,dtype=bool)
        sx,sy = np.zeros_like(raw),np.zeros_like(raw)
        def paste(x,y,tile,left,top,width,height):
            dy,dx = np.where(tile[:,:,3]>0)
            valid = dy+y >= 0
            dx,dy = dx[valid],dy[valid]
            pos = dy+y,dx+x
            visible[pos] = True
            ref[pos] = rgb565(tile)[dy,dx]
            sx[pos] = left+np.floor((dx+.5)*width/tile.shape[1])
            sy[pos] = top+np.floor((dy+.5)*height/tile.shape[0])
        x,y,pose,_ = objects[3]
        offset = 32 if pose==74 else 0
        project = lambda v: int(np.floor(v*270/112+.5))
        top = project(y)
        paste(x,y,lakitu[:,offset:offset+32],68,top,77,77)
        for x1,y1,tile,_ in objects[:3]:
            offset = 8*(tile-251)
            start = project(y1-y)
            paste(x1,y1,lights[:,offset:offset+8],133,top+start,19,project(y1-y+8)-start)
        if pack=='classic':
            assert not raw[:3].any()
            visible[:3] = False  # black display border
        assert np.array_equal(ref[visible],raw[visible]), file
        pos = sy[visible],sx[visible]
        assert np.array_equal(canvas(file)[pos],raw[visible]), file
        total += int(visible.sum())
        if tick==0:
            old = out/'pre-signal'/f'{pack}-gp-0.png'
            if old.exists():
                prior = int(visible.sum())
                old_matches = int((canvas(old)[pos]==raw[visible]).sum())
                new_matches = int((canvas(pairs/old.name)[pos]==raw[visible]).sum())
                assert new_matches == prior
    assert total == (8484 if pack=='classic' else 8139)
    print(pack,'signal pixels',total,'GP frame 0 before/now/total',old_matches,new_matches,prior)

def sounds(pack,assets):
    for row in timing:
        if row['pack'] != pack:continue
        mode,start = row['mode'],row['start']
        clip = decode(assets['audio']['startcup' if mode=='cup' else 'start'])
        rom = np.fromfile(out/f'signal-{pack}-{mode}.pcm','<i2').reshape(-1,2).mean(axis=1)
        # Compare audible windows, excluding the gap between the short notes.
        windows = np.lib.stride_tricks.sliding_window_view(clip,2048)[::512]
        mask = np.sqrt(np.mean(windows**2,axis=1))>550
        expected = spectrum(clip)[mask]
        def score(tick):
            i = round((tick+335)*len(rom)/440)
            return float(np.sum(expected*spectrum(rom[i:i+len(clip)])[mask],axis=1).mean())
        best,lag = max((score(start+d),d) for d in range(-4,5))
        value = score(start)
        assert value>.89 and abs(lag)<=1 and row['music']==85, row
        print(pack,mode,'start',start,'similarity',round(value,4),'peak offset',lag)

for pack in ('classic','horizons'):
    assets = json.loads(Path('runtime/kart95-packs',pack+'.kart95').read_text(encoding='utf8'))
    visuals(pack,assets)
    sounds(pack,assets)
