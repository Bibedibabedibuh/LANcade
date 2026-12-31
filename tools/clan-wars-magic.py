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
    combat = data('full-client/combat')

    def row(group, name, level=1):
        # Native level rows inherit unchanged columns from previous levels.
        rows = combat[group][name]
        assert 1 <= level <= len(rows)
        return {key: value for entry in rows[:level] for key, value in entry.items()}

    def number(record, key, scale=1, default=0):
        return int(record.get(key, default)) / scale

    def item(name, level):
        gear = row('items', name, level)
        ability = row('abilities', gear['MainAbilities'], int(gear['MainAbilityLevels']))
        return ability, int(gear.get('HealOnActivation', 0))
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
    for key, skin in zip(['archerQueen','barbarianKing','grandWarden','royalChampion','minionPrince'], profiles):
        hero = heroes[key]
        curves[skin[0]] = [r['recovery'] for r in hero['levels'] if r['level'] in (1, 5, 10, 15, 20)]
    gear = []
    for level in range(1, 6):
        kit = {}
        for key, name in [('queen', 'Invisibility Vial'), ('king', 'Rage Vial'),
                          ('warden', 'Eternal Tome'), ('champion', 'Seeking Shield'),
                          ('prince', 'Dark Orb')]:
            a, heal = item(name, level)
            part = kit[key] = dict(heal=heal, duration=number(a, 'DeactivateAfterTime', 1000))
            if key == 'queen':
                part['flat'] = int(a['ExtraDamageFlat'])
            if key == 'king':
                part.update(damage=number(a, 'BoostDamagePercentage', 100), speed=number(a, 'SpeedBoost', 100))
            if key == 'warden':
                aura = row('spells', a['AuraSpell'], int(a['AuraSpellLevel']))
                part.update(radius=number(aura, 'Radius', 100), interval=number(aura, 'TimeBetweenHitsMS', 1000),
                            pulses=int(aura['NumberOfHits']), linger=number(aura, 'ShieldTime', 1000))
            if key in ('champion', 'prince'):
                shot = row('projectiles', a['ProjectileOnActivation'])
                part.update(hit=int(a['Damage']), speed=number(shot, 'Speed', 100))
                if key == 'champion':
                    part.update(delay=number(a, 'PreActivationDelayTime', 1000),
                                targets=1+int(a['ProjectileBounces']), range=number(shot, 'MaxBounceDistance', 100))
                else:
                    part.update(radius=number(a, 'PenetratingRadius', 100), duration=number(shot, 'MaxTravelTime', 1000),
                                chill=number(a, 'FrostOnHitTime', 1000), slow=number(a, 'FrostOnHitPercent', 100))
        for key, name, kind in [('queen','Archer Puppet',2), ('king','Barbarian Puppet',0),
                                ('prince','Henchmen Puppet',10)]:
            a, heal = item(name, level)
            unit = row('characters', a['SpawnedTroop'], int(a.get('TroopLevel', 1)))
            given = row('abilities', a['GivenAbility'], int(a['GivenAbilityLevel'])) if 'GivenAbility' in a else {}
            kit[key]['puppet'] = dict(k=kind, heal=heal, count=int(a['TroopCount']), batch=int(a['SpawnnedTroopsPerHit']),
                gap=number(a,'SpawnDelayBetweenHitsMS',1000), hp=int(unit['Hitpoints']), dps=int(unit['DPS']),
                interval=number(unit,'AttackSpeed',1000), speed=number(unit,'Speed',100), reach=number(unit,'AttackRange',100),
                hide=number(a,'DeactivateAfterTime',1000) if a.get('IsInvisible')=='TRUE' else 0,
                invisible=given.get('IsInvisible')=='TRUE', duration=number(given,'DeactivateAfterTime',1000),
                extraSpeed=number(given,'SpeedBoost',100), damage=number(given,'BoostDamagePercentage',100))
        gem, _ = item('Royal Gem', level)
        kit['champion']['gem'] = int(gem['HealOnActivation'])
        gem, _ = item('Life Gem', level)
        life = row('spells', gem['AuraSpell'], int(gem['AuraSpellLevel']))
        kit['warden']['life'] = dict(radius=number(life,'Radius',100), interval=number(life,'TimeBetweenHitsMS',1000),
                                     bonus=number(life,'ExtraHealthPermil',1000), cap=int(life['ExtraHealthMax']))
        gear.append(kit)
    levels = {}
    for name in ['Lightning', 'Healing', 'Freeze', 'Earthquake', 'Rage', 'Ice Block']:
        rows = []
        for lvl in spells[name]['levels'][:3]:
            row = {key: lvl[key] for key in ['cost', 'damage', 'heal', 'damageBoost', 'speedBoost'] if lvl[key]}
            row.update(lvl['mechanics'])
            native = combat['spells'][name][0]
            row['delay'] = sum(number(native, k, 1000) for k in ('DeployTimeMS','ChargingTimeMS','HitTimeMS'))
            if name == 'Ice Block':
                spell = combat['spells'][name][len(rows)]
                shield = combat['abilities']['IceBlockSpell'][int(spell['GivenSpecialAbilityLevel'])-1]
                row['protection'] = number(shield, 'ShieldProtectionPercent', 100)
            if name == 'Healing':
                row['heroScale'] = number(native, 'HeroDamageMultiplier', 100)
            if name == 'Rage':
                row['heroScale'] = number(combat['globals']['HERO_RAGE_MULTIPLIER'][0], 'NumberValue', 100)
                row['heroSpeed'] = number(combat['globals']['HERO_RAGE_SPEED_MULTIPLIER'][0], 'NumberValue', 100)
            rows.append(row)
        levels[name] = rows
    for name in ['rage-vial', 'eternal-tome']:
        file = f'equipment-{name}.png'
        (target / 'ui' / file).write_bytes(source.read('web-coc-main/public/assets/catalog-native/roster/' + file))

lines = ['// Generated from web-coc by tools/clan-wars-magic.py.']
for key, value in dict(profiles=profiles, journey=journey, curves=curves, gear=gear, levels=levels).items():
    lines.append(f'export const {key}=' + json.dumps(value, separators=(',', ':')))
(target / 'magic-data.js').write_text('\n'.join(lines)+'\n', encoding='utf8', newline='\n')
