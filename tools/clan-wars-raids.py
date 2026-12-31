"""Copy native campaign markers, loot and battle milestones from the supplied archive."""
from pathlib import Path
import argparse
import json
from zipfile import ZipFile

parser = argparse.ArgumentParser()
parser.add_argument('archive', type=Path)
target = Path(__file__).resolve().parents[1] / 'app/public/kronenkrawall/ui'
with ZipFile(parser.parse_args().archive) as archive:
    levels = json.loads(archive.read('web-coc-main/reference/practice/catalog.json'))['levels']
    steps = next(p for p in levels if p['stage'] == 91)['steps']
    assert [s.get('unit') for s in steps[:5:2]] == ['Giant', 'Wall Breaker', 'Giant']
    first = steps[1]['duration'] / 1000
    times = [0, first, first + steps[3]['duration'] / 1000]
    (target.parent / 'raid-data.js').write_text(
        '// Generated from web-coc practice 91 by tools/clan-wars-raids.py.\n'
        f'export const breachTimes = {json.dumps(times)}\n', encoding='utf8', newline='\n')
    for sheet, keys in {
        'goblin-map': ['open', 'active', 'locked'],
        'battle-loot': ['gold'],
        'battle-score': ['empty', 'earned', 'fill', 'track'],
    }.items():
        assets = json.loads(archive.read(f'web-coc-main/reference/hud/{sheet}-19.json'))['assets']
        for key in keys:
            path = assets[key]['path']
            (target / Path(path).name).write_bytes(archive.read('web-coc-main/public/' + path))
