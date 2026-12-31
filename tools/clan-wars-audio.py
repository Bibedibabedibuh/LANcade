"""Select local Clan Wars cues from the supplied web-coc archive. No network access."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import zipfile

game = Path(__file__).resolve().parents[1] / 'app/public/kronenkrawall'


def pack(archive):
    root = 'web-coc-main/'
    samples, tracks, recordings = {}, {}, {}

    def reference(name):
        return json.loads(archive.read(root + 'reference/' + name + '.json'))

    def recording(path, sha=None):
        name = Path(path).stem
        if not re.fullmatch(r'[\w-]+', name) or not path.endswith('.ogg'):
            raise ValueError(path)
        data = archive.read(root + 'public/' + path)
        if not data.startswith(b'OggS') or (sha and hashlib.sha256(data).hexdigest() != sha):
            raise ValueError(path)
        if recordings.setdefault(name, data) != data:
            raise ValueError('Conflicting filenames: ' + name)
        return name

    def cue(key, catalog, rows):
        samples[key] = []
        for row in rows:
            info = catalog['sounds'][row['sound']]
            name = recording(info['path'], info['sha256'])
            samples[key].append([name, row['volume'], row['minPitch'], row['maxPitch'], row.get('delay', 0)])

    def native(key, folder, name, volume, pitch=1, high=None):
        sample = recording('assets/' + folder + '-native/' + name + '.ogg')
        samples.setdefault(key, []).append([sample, volume, pitch, high or pitch, 0])

    village = reference('village-sounds/sounds')
    for key, effect in {
        'gold': 'Collect Gold', 'mana': 'Collect Elixir', 'build': 'Start Building',
        'ready': 'Building Ready', 'pick': 'Generic Pick Up', 'age': 'TH Upgrade Jingle',
        'train': 'Troop Upgrade Start', 'trained': 'Troop Upgrade Finished', 'boost': 'Boost Start'
    }.items():
        cue(key, village, [village['effects'][effect]])
    native('click', 'audio/village', Path(village['click']).stem, .45)
    native('invalid', 'buildings/freeze-trap', 'bad_move_06', .5)
    native('warning', 'buildings/eagle-artillery', 'ancient_target_02', .8)
    native('chime', 'audio/inferno-dragon', 'infdragon_lvl_up_03', .55)
    native('reload', 'buildings/xbow', 'bow_load', .55)
    native('work', 'buildings/builder-hut', 'clash_b_nail_gun_02', .28, .85, 1.1)

    troops = reference('troop-sounds/sounds')
    # Knight and griffin use the nearest armoured and winged sound sets.
    for k, unit in enumerate(['swordsman', 'pekka', 'archer', 'ruinknight', 'goblin', 'wallbreaker',
                              'wallwrecker', 'flameflinger', 'wizard', 'healer', 'phoenix', 'dragon']):
        for action in ('deploy', 'attack', 'hit', 'die'):
            effect = troops['troops'][unit].get(action)
            if effect:
                cue(action + str(k), troops, troops['effects'][effect[0] if isinstance(effect, list) else effect])
    for key, effect in {
        'destroy': troops['destroyed'], 'air': 'Air Defense Barrel Hit',
        'spell0': 'FireballActivationEffect', 'spell1': 'Heal area', 'spell2': 'Freeze deploy lvl1',
        'spell3': 'EarthQuake_deploy_0', 'spell4': 'Rage deploy', 'spell5': 'ps_spells_iceblock_explode'
    }.items():
        cue(key, troops, troops['effects'][effect])

    for kind, k, label, attack, hit in [
        ('cannon', 9, 'Basic Turret', 'Cannon Attack', 'Generic Hit'),
        ('mortar', 23, 'Mortar', 'Mortar Attack', 'Mortar Hit')
    ]:
        effects = reference(kind + '/effects')['effects']
        for key, event in [('pick', label + ' Pickup'), ('place', label + ' Placing'),
                           ('fire', attack), ('impact', hit)]:
            for row in effects[event]:
                if row.get('Sound'):
                    native(key + str(k), 'buildings/' + kind, Path(row['Sound']).stem,
                           *[float(row[key]) / 100 for key in ('Volume', 'MinPitch', 'MaxPitch')])

    for k, folder, pick, place in [
        (8, 'audio/archer-tower', 'archer_tower_pick_01', 'archer_tower_place_02'),
        (10, 'buildings/wizard-tower', 'wizard_tower_pickup_02', 'wizard_tower_drop_01'),
        (11, 'buildings/spell-tower', 'spell_tower_pickup_01', 'spell_tower_place_01'),
        (15, 'buildings/monolith', 'monolith_pickup_01', 'monolith_place_01'),
        (21, 'buildings/xbow', 'bow_pickup', 'bow_place'),
    ]:
        native('pick' + str(k), folder, pick, .58)
        native('place' + str(k), folder, place, .62)
    for i in range(1, 4):
        native('fire15', 'buildings/monolith', 'monolith_atk_sfx_0' + str(i), .65)
    native('trap', 'buildings/bombtower', 'bomb_tower_hit_01', .8)
    native('fire21', 'buildings/air-sweeper', 'air_cannon_fire_04', .65)
    native('fire0', 'buildings/xbow', 'bow_attack', .5, .92, 1.04)
    native('blast', 'buildings/eagle-artillery', 'ancient_explo_01', .65, .95, 1.05)
    music = reference('music/catalog')['tracks']
    for scene in ('home', 'combat'):
        tracks[scene] = [recording(track['path'], track['sha256']) for track in music[scene]]

    folder = game / 'audio'
    folder.mkdir(exist_ok=True)
    for name, data in recordings.items():
        (folder / (name + '.ogg')).write_bytes(data)
    lines = ['// Generated by tools/clan-wars-audio.py. Takes: file, gain, low/high pitch, delay (seconds).',
             'export const samples={']
    for key, takes in samples.items():
        lines.append(' ' + key + ':' + json.dumps(takes, separators=(',', ':')) + ',')
    lines += ['}', 'export const tracks=' + json.dumps(tracks)]
    (game / 'audio-data.js').write_text('\n'.join(lines) + '\n', encoding='utf8')
    print(len(samples), 'cues,', len(recordings), 'recordings,', sum(map(len, recordings.values())), 'bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('archive', type=Path)
    with zipfile.ZipFile(parser.parse_args().archive) as source:
        pack(source)
