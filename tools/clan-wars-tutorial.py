"""Extract only the practice pointer and the supported opening drill steps."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile

parser = argparse.ArgumentParser()
parser.add_argument('archive', type=Path)
target = Path(__file__).resolve().parents[1] / 'app/public/kronenkrawall'
with ZipFile(parser.parse_args().archive) as archive:
    def data(name):
        return json.loads(archive.read(f'web-coc-main/reference/{name}.json'))

    arrow = data('hud/battle-controls-19')['assets']['arrow']
    pointer = archive.read('web-coc-main/public/' + arrow['path'])
    practice = data('practice/catalog')['levels']
    drills = {}
    for stage in (91, 93):
        exercise = next(x for x in practice if x['stage'] == stage)
        steps = [x for x in exercise['steps'] if x.get('unit')]
        assert [x['unit'] for x in steps[:2]] == ['Giant', 'Wall Breaker']
        drills[stage] = [x['count'] for x in steps[:2]]

source = arrow['source']
values = dict(fps=source['fps'], motion=source['motion'], drills=drills)
lines = ['// Generated from web-coc by tools/clan-wars-tutorial.py.']
for key, value in values.items():
    lines.append(f'export const {key}=' + json.dumps(value, separators=(',', ':')))
(target / 'practice-arrow.png').write_bytes(pointer)
(target / 'practice-data.js').write_text('\n'.join(lines)+'\n', encoding='utf8', newline='\n')
