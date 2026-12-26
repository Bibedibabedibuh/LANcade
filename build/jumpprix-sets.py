"""Only read declared player graphics and palettes. Never extract paths or run patches."""
import base64
import json
from pathlib import Path
import sys
import zipfile


def read(archive, files):
    data = {}
    with zipfile.ZipFile(Path(sys.argv[1]) / archive) as z:
        for entry in z.infolist():
            name = Path(entry.filename).name
            if name not in files or entry.filename.startswith('With Super Leaf/'):
                continue
            if name in data or entry.file_size != files[name]:
                raise ValueError(f'{archive}: invalid {name}')
            data[name] = base64.b64encode(z.read(entry)).decode('ascii')
    if data.keys() != files.keys():
        raise ValueError(f'{archive}: missing {files.keys()-data.keys()}')
    return data


standard = {'GFX00.bin':4096, 'GFX10.bin':4096, 'GFX22.bin':4096,
            'GFX24.bin':4096, 'GFX28.bin':2048, 'GFX32.bin':23808}
wide = {k:v for k,v in standard.items() if k != 'GFX32.bin'}
wide['PlayerGFX.bin'] = 131072
shared = {'Shared_palette.pal':2018, 'Overworld_palette.pal':768}
result = {
    'Rosalina': read('Rosalina Player Sprite.zip', {**standard, 'Overworld_palette.pal':768}),
    'Vivian': read('Vivian_v1.0.0.zip', {**standard, **shared}),
    'Birdo': read('Modern Birdo Player GFX.zip', {**wide, 'birdo.pal':2018, 'birdo_submap.pal':768}),
    'Peach': read('SMW-Styled Princess Peach.zip', {**standard, 'SMW_Shared princess.pal':2018, 'map.pal':768}),
    'Daisy': read('Daisy_v1.1.0.zip', {**standard, **shared}),
    'Toad': read('SMW Toad - SMM2.zip', {**{k:v for k,v in wide.items() if k != 'GFX00.bin'},
                                       'Main Palette.pal':2018, 'OW Yoshis.pal':768}),
    'Yoshi': read('Yoshi.zip', {**{k:v for k,v in standard.items() if k != 'GFX22.bin'},
                                'Yoshi Pallette.pal':2016}),
    'Wario': {**read('WarioBrosplayer.zip', {'Wario.bin':23808, 'Wario Shared Palette.pal':2018}),
              **read('wl4ow.zip', {'GFX10.bin':4096, 'wl4.pal':768})},
}
print(json.dumps(result))
