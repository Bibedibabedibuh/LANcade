"""Import the supplied web-coc artwork, keeping unused graphics outside the build."""
import argparse
import hashlib
import json
import re
import zipfile
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
library = root / 'out/kronenkrawall/web-coc'
game = root / 'app/public/kronenkrawall'
images = {'.png', '.webp', '.avif', '.jpg', '.jpeg', '.svg', '.gif', '.ico'}


def extract(archive):
    manifest = {}
    with zipfile.ZipFile(archive) as source:
        for info in source.infolist():
            path = info.filename.removeprefix('web-coc-main/')
            if path not in ('reference/troops/camp-metrics-19.json', 'reference/cannon/runtime.json',
                            'reference/mortar/runtime.json', 'reference/full-client/world-portraits.json', 'src/game/world-scale.json') and Path(path).suffix.lower() not in images and not (
                path.startswith('public/assets/') and path.endswith('.json')
            ):
                continue
            dest = (library / path).resolve()
            if not dest.is_relative_to(library) or not re.fullmatch(r'[\w./ -]+', path):
                raise ValueError(path)
            data = source.read(info)
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
            manifest[path] = hashlib.sha256(data).hexdigest()
    (library / 'checksums.json').write_text(json.dumps(manifest, indent=2), encoding='utf8')
    print(len(manifest), 'files in', library)


def pack():
    # Keep the original bytes. Only measure transparent margins and frame geometry.
    metrics = json.loads((library / 'reference/troops/camp-metrics-19.json').read_text())['troops']
    checksums = json.loads((library / 'checksums.json').read_text())
    asset_dir = library / 'public/assets'
    packed = {}

    def sprite(path):
        if path in packed:
            return packed[path]
        data = (asset_dir / path).read_bytes()
        if hashlib.sha256(data).hexdigest() != checksums['public/assets/' + path]:
            raise ValueError(path)
        dest = game / 'art' / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        with Image.open(dest) as im:
            x, y, right, bottom = im.getbbox()
            anchor = []
            # Keep baked shadows but center buildings on opaque masonry.
            if '/level-' in path and 'A' in im.getbands():
                pixels = im.load()
                xx = [i for i in range(im.width) if any(pixels[i,j][3] > 200 for j in range(im.height))]
                anchor = [(min(xx)+max(xx)+1)/2-x, max(xx)-min(xx)+1]
        packed[path] = ['art/' + path, x, y, right-x, bottom-y, *anchor]
        return packed[path]

    index = json.loads((library / 'reference/full-client/world-portraits.json').read_text())
    origins = {family['slug']: family['origins'] for family in index.values()}

    def levels(kind, *numbers):
        frames = []
        offsets = origins.get(kind, [])
        for level in numbers:
            row = sprite(f'catalog-native/{kind}/level-{level}.png')
            if level <= len(offsets) and offsets[level-1]:
                x, y = offsets[level-1]
                row.extend([x + row[1], y + row[2]])
            frames.append(row)
        return frames

    def custom(index):
        # Hand placed gutters of the new 4 by 3 sheet.
        y = [16, 362, 714][index // 4]
        return ['village.png', index % 4 * 362 + 8, y, 346, 344]

    def roster(kind):
        return sprite('catalog-native/roster/' + kind + '.png')

    def portrait(index):
        return ['council.png', index % 2 * 635, index // 2 * 631, 619, 623]

    def hud(kind):
        return sprite('hud-native/v19/' + kind + '.png')

    def magic(kind):
        return sprite('magic-items-native/' + kind + '.png')

    def actor(name):
        if isinstance(name, int):
            return {'frame': custom(name), 'origin': 0.94, 'walk': 0}
        row = metrics[name]
        path = 'camp-troops/' + row['texture'] + '.webp'
        src = sprite(path)[0]
        cell = row['cell']
        with Image.open(asset_dir / path) as im:
            assert im.size == (cell*(row['walkFrames']+1), cell)
        return {'frame': [src, 0, 0, cell, cell], 'origin': row['origin'],
                'walk': row['walkFrames'], 'ms': row['frameMs'],
                'span': row['span'], 'body': row['body']}

    # In the same order as rules.js. The five ages and three upgrades sample
    # progressively stronger designs from the much longer source progression.
    catalog = dict(
        pixelsPerSourceUnit=json.loads((library / 'src/game/world-scale.json').read_text())['pixelsPerSourceUnit'],
        buildings=[
            levels('town-hall', 1, 5, 8, 12, 15), levels('gold-mine', 1, 6, 12),
            [custom(0)], [custom(1)], levels('barracks', 1, 5, 10), [custom(2)],
            [custom(3)], levels('siege-workshop', 1, 4, 7), levels('archer-tower', 1, 6, 12),
            levels('cannon', 1, 6, 12), levels('laboratory', 3, 7, 11), [custom(4)],
            levels('blacksmith', 1, 4, 8), levels('clan-castle', 6, 10, 13), [custom(5)],
            levels('monolith', 1, 2, 3), levels('wall', 1, 3, 9), [custom(6)],
            levels('bomb', 1, 5, 9), levels('army-camp', 1, 4, 7), levels('gold-storage', 1, 6, 12),
            levels('air-defense', 1, 6, 12), levels('builders-hut', 1, 3, 5),
            levels('mortar', 1, 4, 10)
        ],
        actors=[actor(n) for n in ['swordsman', 'pekka', 'archer', 'hogrider', 'goblin', 'wallbreaker',
                                   'wallwrecker', 'flameflinger', 'wizard', 'healer', 'minion', 'dragon']],
        units=[roster('troop-' + n) if isinstance(n, str) else custom(n)
               for n in ['barbarian', 'pekka', 'archer', 'hog-rider', 'goblin', 'wall-breaker', 'wall-wrecker',
                         'flame-flinger', 'wizard', 'healer', 'minion', 'dragon']],
        spells=[roster(n) for n in ['equipment-fireball', 'spell-healing', 'spell-freeze',
                                     'spell-earthquake', 'spell-rage', 'equipment-seeking-shield']],
        heroes=[roster('hero-archer-queen'), portrait(0), roster('hero-grand-warden'),
                roster('troop-super-archer'), roster('hero-barbarian-king'), portrait(1),
                portrait(2), portrait(3)],
        research=[magic('hammer-of-fighting'), hud('unit-hp'), magic('resource-potion')],
        stock=[hud('result-gold'), custom(10), custom(11), hud('result-elixir')],
        tabs=dict(build=magic('hammer-of-building'), magic=magic('book-of-spells'),
                  map=hud('layout-home'), rank=hud('chief-trophy')),
        ruins=[sprite('environment/ruins-' + kind + '.webp') for kind in ['wood', 'stone']],
        terrain=sprite('environment/terrain-field-v4.webp'),
        forest=sprite('environment/trees.webp'),
    )
    js = '// Generated by tools/clan-wars-art.py. Frames are [url, x, y, width, height, center?, bodyWidth?, originX?, originY?].\n'
    for key, items in catalog.items():
        js += 'export const ' + key + '=' + json.dumps(items, separators=(',', ':')).replace('],[', '],\n [') + '\n'
    (game / 'catalog.js').write_text(js, encoding='utf8')
    print(len(packed), 'original files in', game / 'art')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('archive', type=Path, nargs='?')
    args = parser.parse_args()
    if args.archive:
        extract(args.archive)
    pack()
