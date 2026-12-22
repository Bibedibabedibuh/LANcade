"""Compare rendered canvases against the original RGB565 capture, excluding the split and HUD rows."""
from pathlib import Path
import struct
import numpy as np
from PIL import Image

root = Path('out/kart95-snes')
pairs = root / 'pairs'
previous = root / 'pre-camera'


def score(file, ref):
    with Image.open(file) as im:
        assert im.size == (1180, 348)
        screenshot = np.asarray(im.convert('RGB'), dtype=np.int16)
    # Right canvas in tests/kart95-pairs.mjs is 480x270 at (648, 50).
    # Read the screen pixel at the centre of each corresponding SNES pixel.
    y, x = np.ogrid[30:107, 0:256]
    sample = screenshot[50+((y+.5)*270/112).astype(int), 648+((x+.5)*480/256).astype(int)]
    delta = np.abs(sample-ref)
    return delta.mean(), 100*(delta.max(axis=2) < 10).mean()


def measure(file):
    raw = file.with_suffix('.raw').read_bytes()
    assert struct.unpack_from('<II', raw) == (256, 224)
    pixels = np.frombuffer(raw, '<u2', offset=8).reshape((224, 256))[30:107].astype(np.int32)
    ref = np.stack([(pixels >> 11)*8, ((pixels >> 5) & 63)*4, (pixels & 31)*8], axis=2)
    old = previous / file.name
    return (score(old, ref) if old.exists() else (None, None)) + score(file, ref)


def fmt(n):
    return '–' if n is None else f'{n:.4f}'.replace('.', ',')


report = ['# Bildabweichung der Fahransicht', '',
          'Pro Bild vergleichen wir die SNES-Zeilen 30 bis 106 mit der entsprechenden Stelle im 480 × 270 Pixel großen Bild. Ein kleiner mittlerer absoluter Unterschied pro Farbkanal ist besser. Die Prozentzahl gibt den Anteil der Pixel mit weniger als zehn Stufen Abweichung in jedem RGB-Kanal an. Auch Fahrer, Effekte und verdeckte Bodenpixel gehen in die Messung ein.', '',
          '| Aufnahme | RGB vorher | Anteil vorher in % | RGB jetzt | Anteil jetzt in % |',
          '| --- | ---: | ---: | ---: | ---: |']
same = []
worse = []
files = [p for p in sorted(pairs.glob('*.png')) if p.with_suffix('.raw').exists()]
assert len(files) == 593

# Mario's 98 opaque pixels, including the eight tyre pixels. The two
# mirrored halves differ in height by one row during the sideways return.
mask = np.array([0xe000, 0xf800, 0xfc00, 0xf800, 0xfc00, 0xff00, 0xff80, 0xe780])
rows, cols = np.where((mask[:, None] >> np.arange(16)) & 1)
for pack in ('classic', 'horizons'):
    for tick, x, y in ((31, 112, 86), (43, 112, 85), (78, 96, 72), (146, 122, 84)):
        file = pairs / f'{pack}-crush-{tick}.png'
        raw = np.frombuffer(file.with_suffix('.raw').read_bytes(), '<u2', offset=8).reshape((224, 256))
        with Image.open(file) as im:
            image = np.asarray(im.convert('RGB'), dtype=np.int32)
        px = x + np.r_[cols, 31-cols]
        py = y + 7 + np.r_[rows, rows + int(tick == 78)]
        r, g, b = image[50+((py+.5)*270/112).astype(int), 648+((px+.5)*480/256).astype(int)].T
        shown = (r >> 3)*2048 + (g >> 3)*64 + (b >> 3)
        assert np.array_equal(shown, raw[py, px] & 0xffdf), file
    print(pack, '4 flattened poses verified at all 98 opaque pixel centres')

# Confirm all eight visible colour phases on the actual rendered kart.
# Sample the centre of the helmet and torso, clear of the two balloons.
for pack in ('classic', 'horizons'):
    phases = set()
    for age in range(2, 10):
        file = pairs / f'{pack}-star-still-{age}.png'
        raw = np.frombuffer(file.with_suffix('.raw').read_bytes(), '<u2', offset=8).reshape((224, 256))
        target = frozenset(raw[75:88, 124:132].flat)
        with Image.open(file) as im:
            sample = np.asarray(im.convert('RGB'), dtype=np.int32)[225:273, 871:905]
        r, g, b = sample.transpose(2, 0, 1)
        shown = set(((r >> 3)*2048 + (g >> 2)*32 + (b >> 3)).flat)
        assert target <= shown, (file, target-shown)
        phases.add(target)
    assert len(phases) == 8
    print(pack, '8 star palettes verified')
for file in files:
    values = measure(file)
    if values[0] is not None:
        same.append(values)
        if values[0] < values[2]:
            worse.append(file.stem)
    report.append(f'| [{file.stem}](pairs/{file.name}) | ' + ' | '.join(map(fmt, values)) + ' |')
if same:
    print('matched', len(same), 'improved', sum(v[0] > v[2] for v in same), 'means', np.mean(same, axis=0))
    print('higher RGB error', worse)
    report.append(f'| Mittel der {len(same)} gemeinsamen Bilder | ' + ' | '.join(map(fmt, np.mean(same, axis=0))) + ' |')
(root / 'camera-images.md').write_text('\n'.join(report)+'\n', encoding='utf8')
