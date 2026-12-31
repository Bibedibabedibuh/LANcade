"""Read the supplied web-coc archive, without running any code from it."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile

# IDs from src/game/native-campaign.ts, mapped to the 13x13 LANcade board.
BUILDINGS = {1000004: 1, 1000002: 2, 1000006: 4, 1000009: 8, 1000008: 9,
             1000007: 12, 1000011: 15, 1000000: 19, 1000005: 20,
             1000012: 21, 1000013: 23}
TROOPS = {'Giant': 1, 'Hog Rider': 3, 'Goblin': 4, 'Wall Breaker': 5,
          'Wall Wrecker': 6, 'Wizard': 8, 'Healer': 9, 'Minion': 10, 'Dragon': 11}


def extract(path):
    with ZipFile(path) as archive:
        def table(name):
            return json.loads(archive.read(f'web-coc-main/reference/{name}.json'))
        practice = {row['stage']: row for row in table('practice/catalog')['levels']}
        campaign = {row['stage']: row for row in table('campaign/runtime')['stages']}
        recipes = {row['id']: row for row in table('army-recipes/catalog')['recipes']}

    def roster(pairs):
        return {TROOPS[key]: n for key, n in pairs if key in TROOPS}

    def emit(obj):
        return json.dumps(obj, separators=(',', ':'))

    lines = ['// Generated from web-coc by tools/clan-wars-bots.py.',
             '// Building offsets relative to the town hall, and supported troop counts.',
             'export const plans=[']
    for number in [91, 93, 95, 94]:
        stage = campaign[number]['buildings']
        _, cx, cy, _ = next(b for b in stage if b[0] == 1000001)
        offsets = {}
        for key, x, y, _ in stage:
            if key in BUILDINGS:
                offsets.setdefault(BUILDINGS[key], []).append([x-cx, y-cy])
        army = roster((a['unit'], a['count']) for a in practice[number]['army'])
        assert army and offsets[8]
        lines.append(f' {{stage:{number},army:{emit(army)},plots:{emit(offsets)}}},')
    lines += [']', '// EV_TH12_HotHogSummer, excluding units without a local equivalent.',
              'export const cavalry=' + emit(roster(recipes['EV_TH12_HotHogSummer']['troops'])), '']
    target = Path(__file__).resolve().parents[1] / 'app/games/kronenkrawall/bot-plans.mjs'
    target.write_text('\n'.join(lines), encoding='utf8', newline='\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('archive', type=Path)
    extract(parser.parse_args().archive)

