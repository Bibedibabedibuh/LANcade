"""Copy the selected web-coc control art from the supplied local archive."""
import argparse
from pathlib import Path
from zipfile import ZipFile

assets = {
    'shop-native/v19': 'card clock info all army resources defenses active inactive close',
    'hud-native/v19': 'menu-builder army-minus training-blue training-silver training-timer '
                      'button-green button-orange button-blue button-red deployment-unit '
                      'deployment-highlight deployment-tray editor-placement army-attack attack-menu-wood'
}


def pack(archive):
    folder = Path(__file__).resolve().parents[1] / 'app/public/kronenkrawall/ui'
    folder.mkdir(exist_ok=True)
    files = [f'{group}/{name}.png' for group, names in assets.items() for name in names.split()]
    files += ['fonts-native/headline.woff2']
    with ZipFile(archive) as source:
        for path in files:
            data = source.read('web-coc-main/public/assets/' + path)
            if not data.startswith(b'wOF2' if path.endswith('.woff2') else b'\x89PNG'):
                raise ValueError(path)
            (folder / Path(path).name).write_bytes(data)
    print(len(files), 'interface assets in', folder)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('archive', type=Path)
    pack(parser.parse_args().archive)
