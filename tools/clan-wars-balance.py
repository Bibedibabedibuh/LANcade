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
        ranges = {i: int(village[k]['levels'][0]['range']) for i,k in enumerate(kinds)
                  if k in ('archertower','cannon','monolith','airdefense','mortar')}
        combat = table('full-client/combat')
        actors = combat['characters']
        changes = table('troops/research-gaps-19')['changes']

    lines = ['// Generated from web-coc by tools/clan-wars-balance.py. Do not edit by hand.',
             f'export const footprints={sizes}',
             f'export const ranges={json.dumps(ranges)}',
             '// First strike after acquiring a target, in milliseconds (garrison-kinds.ts).',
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
              'export const troops={']
    for name in ACTORS:
        row = dict(actors[name][0])
        for key, change in changes.get(name, {}).get('1', {}).items():
            row[key] = change[1]
        stats = [int(row[k]) for k in ('HousingSpace', 'Hitpoints', 'DPS', 'AttackSpeed')]
        stats.extend([int(row.get('PreferedTargetDamageMod', 1)), int(row['Speed']),
                      int(row['AttackRange']), first_hit(row), int(row.get('BurstCount', 1)),
                      int(row.get('BurstDelay', 0))])
        lines.append(f" '{name}':{stats},")
    lines += ['}', '']
    target = Path(__file__).resolve().parents[1] / 'app/public/kronenkrawall/balance-data.js'
    target.write_text('\n'.join(lines), encoding='utf8', newline='\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('archive', type=Path)
    extract(parser.parse_args().archive)

