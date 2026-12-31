"""Extract only the web-coc values used for LANcade's timed matches."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile

BUILDINGS = ('townhall goldmine collector goldstorage barracks camp laboratory wall '
             'archertower cannon mortar airdefense bomb workshop wizardtower spellfactory').split()
ACTORS = ['Barbarian', 'Giant', 'Archer', 'Hog Rider', 'Goblin', 'Wall Breaker',
          'Wall Wrecker', 'Flame Flinger', 'Wizard', 'Healer', 'Minion', 'Dragon']


def first_hit(row):
    period = int(row['AttackSpeed'])
    cap = 200 if int(row['DPS']) < 0 else 1500
    recovery = int(row.get('CoolDownOverride', 0)) or max(0, period - cap)
    delay = int(row.get('NewTargetAttackDelay', 0))
    return max(0, (min(period, delay) if delay else period) - recovery)


def extract(path):
    with ZipFile(path) as archive:
        def table(name):
            return json.loads(archive.read(f'web-coc-main/reference/{name}.json'))
        profile = table('shop/construction-19')
        village = table('full-client/progression')['buildings']
        # Role equivalents for LAN-only structures, in rules.js order.
        kinds = ('townhall goldmine collector collector barracks barracks barracks workshop '
                 'archertower cannon laboratory spellfactory blacksmith clancastle goldstorage '
                 'monolith wall wall bomb camp goldstorage airdefense builder mortar').split()
        sizes = [int(village[k]['levels'][0]['size']) for k in kinds]
        building_hp = []
        for kind in kinds:
            count = 5 if kind == 'townhall' else 3
            values = [int(r['hp']) for r in village[kind]['levels'][:count]]
            assert len(values) == count and min(values) > 0
            building_hp.append(values)
        combat = table('full-client/combat')
        archer = table('archer-tower/defenders-source')
        monolith = table('monolith/combat')
        mortar = table('mortar/combat')
        actors = combat['characters']
        changes = table('troops/research-gaps-19')['changes']
        shot = combat['projectiles'][actors['Flame Flinger'][0]['Projectile']][0]
        fire = combat['spells'][shot['HitSpell']][int(shot['HitSpellLevel'])-1]
        pool = dict(radius=int(fire['Radius'])/100, pulses=int(fire['NumberOfHits']),
                    delay=int(fire['HitTimeMS'])/1000, linger=int(fire['BoostTimeMS'])/1000,
                    interval=int(fire['TimeBetweenHitsMS'])/1000, hit=int(fire['Damage']),
                    wall=int(fire['PreferredTargetDamageMod']), dps=int(fire['PoisonDPS']))

    lines = ['// Generated from web-coc by tools/clan-wars-balance.py. Do not edit by hand.',
             f'export const footprints={sizes}',
             'export const buildingHP=[',
             *(f' {row}, // {kind}' for row, kind in zip(building_hp, kinds)),
             ']',
             f'export const firePool={json.dumps(pool)}',
             '// Normal weapons, LAN levels 1 to 3. Distances in tiles, times in seconds.',
             'export const weapons={']
    for i, kind in enumerate(kinds):
        if kind not in ('archertower', 'cannon', 'monolith', 'airdefense', 'mortar', 'bomb'):
            continue
        rows = village[kind]['levels'][:3]
        row = rows[0]
        weapon = {key: row[key] for key in ('targets', 'range', 'minRange', 'splash', 'rate')}
        assert all(all(r[k] == value for k, value in weapon.items()) for r in rows)
        if kind == 'bomb':
            weapon['range'] = int(combat['traps']['Bomb'][0]['TriggerRadius']) / 100
            weapon['delay'] = 1.5  # src/game/data.ts, BUILDINGS.bomb.trap
            weapon['hit'] = [r['damage'] for r in rows]
        else:
            weapon['dps'] = [r['dps'] for r in rows]
        if kind == 'archertower':
            # towerArcherAttackTiming: release marker in the resident's attack clip.
            graph = archer['graph']
            draws = []
            for level in archer['levels'][:3]:
                moves = archer['animations'][level['DefenderCharacter']]['rows']
                attack = next(m for m in moves if m['Name'] == 'attack')
                clip = graph['clips'][str(graph['exports'][attack['ExportName'] + '_3'])]
                draws.append(int(attack['ActionFrame']) / clip['fps'])
            assert len(set(draws)) == 1
            weapon['windup'] = draws[0]
        if kind == 'monolith':
            weapon['windup'] = (monolith['attackSpeedMs'] - monolith['coolDownOverrideMs']) / 1000
            weapon['bonus'] = [r['hpDamage'] for r in rows]
        if kind == 'mortar':
            speeds = [int(combat['projectiles'][r['projectile']][0]['Speed']) / 100
                      for r in mortar['levels'][:3]]
            assert len(set(speeds)) == 1
            weapon['speed'] = speeds[0]
        lines.append(f' {i}:{json.dumps(weapon, separators=(",", ":"))},')
    lines += ['}', '// First strike after acquiring a target, in milliseconds (garrison-kinds.ts).',
             'export const heroFirst=' + json.dumps([first_hit(combat['heroes'][name][0]) for name in
                 ('Archer Queen', 'Barbarian King', 'Grand Warden', 'Royal Champion', 'Minion Prince')]),
             '// Construction prices and seconds, starting at level one.',
             'export const quotes={']
    for kind in BUILDINGS:
        count = 5 if kind == 'townhall' else 3
        rows = profile['buildings'][kind]['quotes'][:count]
        assert len(rows) == count and all(len(row) == 2 for row in rows)
        lines.append(f' {kind}:{json.dumps(rows, separators=(",", ":"))},')
    lines += ['}', '// Production per hour. Three LAN tiers sample levels 1, 2 and 4.',
              'export const output={']
    for kind in ['goldmine', 'collector']:
        values = [profile['production'][kind][i][0] / 100 for i in (0, 1, 3)]
        lines.append(f' {kind}:{values},')
    lines += ['}', '// Housing, HP, DPS, ms, target multiplier, speed and range in 1/100 tiles, first hit ms, burst count and gap ms.',
              '// Then splash, death damage and radius, hero multiplier, heal immunity, HP decay and interval ms.',
              'export const troops={']
    for name in ACTORS:
        row = dict(actors[name][0])
        for key, change in changes.get(name, {}).get('1', {}).items():
            row[key] = change[1]
        stats = [int(row[k]) for k in ('HousingSpace', 'Hitpoints', 'DPS', 'AttackSpeed')]
        bonus = int(row.get('PreferedTargetDamageMod', 1))
        if row.get('DamageMultiplierTarget') == 'Wall':
            bonus *= int(row['DamageMultiplierPercent']) / 100
        stats.extend([bonus, int(row['Speed']),
                      int(row['AttackRange']), first_hit(row), int(row.get('BurstCount', 1)),
                      int(row.get('BurstDelay', 0)), int(row.get('DamageRadius', 0))/100,
                      int(row.get('DieDamage', 0)), int(row.get('DieDamageRadius', 0))/100,
                      int(row.get('HeroDamageMultiplier', 100))/100,
                      int(row.get('ImmuneToHealing') == 'TRUE'),
                      int(row.get('LoseHpPerTick', 0)), int(row.get('LoseHpInterval', 0))])
        lines.append(f" '{name}':{stats},")
    lines += ['}', '']
    target = Path(__file__).resolve().parents[1] / 'app/public/kronenkrawall/balance-data.js'
    target.write_text('\n'.join(lines), encoding='utf8', newline='\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('archive', type=Path)
    extract(parser.parse_args().archive)

