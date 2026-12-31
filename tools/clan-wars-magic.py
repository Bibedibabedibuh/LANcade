"""Extract level curves and two equipment icons without executing archive code."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile

parser = argparse.ArgumentParser()
parser.add_argument('archive', type=Path)
target = Path(__file__).resolve().parents[1] / 'app/public/kronenkrawall'
with ZipFile(parser.parse_args().archive) as source:
    def data(key):
        return json.loads(source.read('web-coc-main/reference/' + key + '.json'))

    heroes = data('heroes/catalog')['heroes']
    tome = data('full-client/combat')['spells']['Eternal Tome Aura']
    vial = data('equipment/catalog')['abilities']['rage']
    spells = data('troops/catalog')['spellRoster']
    profiles = []
    animations = {}
    folder = target / 'champions'
    folder.mkdir(exist_ok=True)
    for key, skin in [('archerQueen', 'queen'), ('barbarianKing', 'king'),
                      ('grandWarden', 'warden'), ('royalChampion', 'champion'),
                      ('minionPrince', 'prince')]:
        hero = heroes[key]
        rows = [[row['hp'], row['dps']] for row in hero['levels'] if row['level'] in (1, 5, 10, 15, 20)]
        profiles.append([skin, hero['speed'], hero['range'], hero['attackSpeed'],
                         hero['flying'], hero['airTargets'], rows])
        path = 'web-coc-main/public/assets/heroes-native/' + skin + '/'
        atlas = json.loads(source.read(path + 'atlas.json'))
        animations[skin] = {}
        for state in ('idle', 'walk', 'attack', 'die'):
            anim = atlas['states'][state]
            frames = anim['frames']
            image = frames[0][0]['image']
            assert len(frames) == 8 and all(f['image'] == image for seq in frames for f in seq)
            name = skin + '-' + image
            (folder / name).write_bytes(source.read(path + image))
            cells = [[[f[k] for k in ('x','y','w','h','anchorX','anchorY')] for f in seq] for seq in frames]
            animations[skin][state] = [name, anim['fps'], anim['actionFrame'], cells]
    (target / 'champion-frames.js').write_text('export const animations=' +
        json.dumps(animations, separators=(',', ':')) + '\n', encoding='utf8', newline='\n')
    journey = data('heroes-journey/catalog')['questStars']
    curves = {}
    for key in ['archerQueen', 'grandWarden', 'barbarianKing', 'royalChampion', 'minionPrince']:
        curves[key] = [row['heal'] for row in heroes[key]['ability']['tiers'][:5]]
    gear = [[row['damage'], row['speed'], row['seconds'],
             int(tome[i]['NumberOfHits']) * int(tome[0]['TimeBetweenHitsMS']) / 1000]
            for i, row in enumerate(vial[:5])]
    levels = {}
    for name in ['Lightning', 'Healing', 'Freeze', 'Earthquake', 'Rage', 'Ice Block']:
        rows = []
        for lvl in spells[name]['levels'][:3]:
            row = {key: lvl[key] for key in ['cost', 'damage', 'heal', 'damageBoost', 'speedBoost'] if lvl[key]}
            row.update(lvl['mechanics'])
            rows.append(row)
        levels[name] = rows
    for name in ['rage-vial', 'eternal-tome']:
        file = f'equipment-{name}.png'
        (target / 'ui' / file).write_bytes(source.read('web-coc-main/public/assets/catalog-native/roster/' + file))

lines = ['// Generated from web-coc by tools/clan-wars-magic.py.']
for key, value in dict(profiles=profiles, journey=journey, curves=curves, gear=gear, levels=levels).items():
    lines.append(f'export const {key}=' + json.dumps(value, separators=(',', ':')))
(target / 'magic-data.js').write_text('\n'.join(lines)+'\n', encoding='utf8', newline='\n')
