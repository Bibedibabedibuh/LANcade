"""Reproduce the local imports in a scratch directory, never run archive code."""
import argparse
from hashlib import sha256
from pathlib import Path
import json
import shutil
import subprocess
import sys
import tempfile
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('archive', type=Path)
archive = parser.parse_args().archive.resolve()
game = Path('app/public/kronenkrawall')
failures = []
with ZipFile(archive) as source:
    def reference(key):
        return json.loads(source.read('web-coc-main/reference/' + key + '.json'))
    roster = reference('troops/catalog')
    print('ZIP catalog entries:', {
        'buildings': len(reference('shop/construction-19')['buildings']),
        'units': len(roster['roster']), 'spells': len(roster['spellRoster']),
        'heroes': len(reference('heroes/catalog')['heroes']),
        'practice': len(reference('practice/catalog')['levels']),
        'campaign': len(reference('campaign/runtime')['stages'])})
    library = root / 'out/kronenkrawall/web-coc'
    manifest = library / 'checksums.json'
    if manifest.exists():
        records = json.loads(manifest.read_text(encoding='utf-8'))
        for name, digest in records.items():
            local = (library / name).resolve()
            if (not local.is_relative_to(library) or not local.is_file()
                    or sha256(local.read_bytes()).hexdigest() != digest
                    or sha256(source.read('web-coc-main/' + name)).hexdigest() != digest):
                failures.append(name)
        print(len(records), 'cached source files checked against ZIP')
    else:
        print('Source library unavailable, checking runtime imports only')
    art = root / game / 'art'
    sprites = [path for path in art.rglob('*') if path.is_file()]
    for path in sprites:
        name = path.relative_to(art).as_posix()
        if path.read_bytes() != source.read('web-coc-main/public/assets/' + name):
            failures.append(name)
    print(len(sprites), 'original sprites compared')

with tempfile.TemporaryDirectory(prefix='clan-wars-') as tmp:
    scratch = Path(tmp)
    (scratch / 'tools').mkdir()
    (scratch / game / 'ui').mkdir(parents=True)
    (scratch / 'app/games/kronenkrawall').mkdir(parents=True)
    for name in ['ui','tutorial','balance','raids','bots','audio','magic']:
        script = 'clan-wars-' + name + '.py'
        local = scratch / 'tools' / script
        shutil.copyfile(root / 'tools' / script, local)
        subprocess.run([sys.executable, '-B', str(local), str(archive)], check=True, cwd=scratch)
    imported = set()
    for path in (scratch / 'app').rglob('*'):
        if not path.is_file():
            continue
        rel = path.relative_to(scratch)
        imported.add(rel)
        live = root / rel
        text = path.suffix in ('.js', '.mjs')
        def content(file):
            return file.read_text(encoding='utf-8-sig') if text else file.read_bytes()
        if not live.is_file() or content(path) != content(live):
            failures.append(str(rel))
    for directory in ['audio', 'ui', 'champions']:
        for path in (root / game / directory).rglob('*'):
            if path.is_file() and path.relative_to(root) not in imported:
                failures.append('Unexpected ' + str(path))
    print(len(imported), 'reproduced files compared')
if failures:
    sys.exit('Differences: ' + ', '.join(failures))
