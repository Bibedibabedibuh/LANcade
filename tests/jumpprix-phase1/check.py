"""Run from the repository root with Python 3.11+, numpy and Pillow."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import tomllib
import wave

from PIL import Image
import numpy as np
from reference import replay, rgb555

here = Path(__file__).resolve().parent
game = here.parents[1] / 'out/jumpprix/Phase-1'
rom = Path(sys.argv[1] if len(sys.argv) > 1 else here.parents[1] / 'Privatarchiv/Quellen/Super Mario World (USA).sfc').resolve()
library = game / 'windows/snes9x_libretro.dll'
script = here / 'input.txt'
count = 6901
assert sha256(rom.read_bytes()).hexdigest() == '0838e531fe22c077528febe14cb3ff7c492f1f5fa8de354192bdff7137c27f5b'
assert sha256(library.read_bytes()).hexdigest() == '06c1f39b267764f5edb17470f792d74881e2486c14cb1ebe2b45146fd02730ab'

def run(exe, folder, n, save=None, image=rom):
    cmd = [game/exe, '--test', image, folder, script, str(n)]
    if save:
        cmd.append(save)
    result = subprocess.run(cmd, capture_output=True, timeout=90)
    if image == rom:
        if result.returncode:
            raise RuntimeError((cmd, result.returncode, result.stderr[-500:]))
    else:
        assert result.returncode == 1 and not folder.exists()

def native_frame(folder, t):
    with Image.open(folder/'frames'/f'frame_{t:06}.png') as im:
        assert im.size == (256,224)
        return np.array(im.convert('RGB'))

def main(tmp):
    # Invalid cartridges must be rejected before creating a save directory.
    for exe in ['Jump Prix.exe','SNES-Original.exe']:
        run(exe,tmp/'bad',10,image=script)
    # Exercise the live keyboard polling and NTSC clock without touching
    # desktop focus, the user's audio device or any real profile.
    clock = time.monotonic()
    subprocess.run([game/'SNES-Original.exe','--test',rom,tmp/'clock','--realtime','121'],
                   timeout=15,check=True)
    elapsed = time.monotonic() - clock
    assert 1.95 < elapsed < 5, elapsed
    print('Real-time input loop: 121 frames in %.2fs including startup.' % elapsed)
    host, native = tmp/'snes', tmp/'native'
    run('SNES-Original.exe',host,count)
    screens, states, sound, digest, sram, hashes = replay(library,rom,tmp,script,count)
    fields = (host/'fields.bin').read_bytes()
    assert len(fields) == 32 * count == len(hashes) * 32
    for i, expected in enumerate(hashes):
        assert fields[i*32:(i+1)*32] == expected, i+1
    assert (host/'video.sha256').read_text() == digest
    assert (host/'audio.s16').read_bytes() == sound and any(sound)
    assert (host/'save.srm').read_bytes() == sram
    assert (host/'frames.rgb565').read_bytes() == b''.join(im.tobytes() for im in screens.values())
    assert states[2001][0] == 14  # overworld
    assert states[2501][:2] == (20,42)  # Yoshi's Island 2
    assert states[3501][-1] == 1  # mounted
    assert states[6201][0] == 14  # returned through goal
    assert states[6851][:2] == (20,39)  # Yoshi's Island 3
    print('SNES: %d fields, %d stereo samples and SRAM match direct Libretro replay.' % (count,len(sound)//4))
    run('Jump Prix.exe',native,count)
    report = json.loads((native/'last_run_report.json').read_text())
    assert report['execution_share']['frame'] == count
    assert report['wram']['GameMode_0100'][0] == 20
    assert report['wram']['DP_0080'][20:22] == [40,1]  # 296 px in next level
    mods = tomllib.loads((native/'mods/preloaded/state.toml').read_text())['feature']
    assert len(mods) >= 5 and not any(m['enabled'] for m in mods)
    assert (native/'saves/save.srm').stat().st_size == 2048
    with wave.open(str(native/'audio.wav')) as audio:
        assert audio.getnchannels() == 2 and audio.getframerate() == 48000
        assert abs(audio.getnframes()-count*48000/60.0988) < 2
        assert any(audio.readframes(audio.getnframes()))
    # Regression markers of the pinned native release, independent of the
    # Snes9x comparison below. No game images are stored in the repository.
    markers = {1251:'6483a3ab5d449684',3501:'7f6e00f4ebf1590c',
               5601:'60c7e7c415d7d3b5',6201:'5cb8d9127da1e01b',6851:'bc0a3f3baa817a67'}
    delta = {}
    for t, screen in screens.items():
        frame = native_frame(native,t)
        if t in markers:
            assert sha256(frame.tobytes()).hexdigest().startswith(markers[t]), t
        # The extra low green bit of RGB565 is outside the SNES palette.
        delta[t] = int(np.count_nonzero(rgb555(frame) != (screen & 0xffdf)))
    print('Native: Yoshi, goal, map and next level reached. %d/%d sampled frames differ from Snes9x.' %
          (sum(d != 0 for d in delta.values()),len(delta)))
    # Reload exactly the SRAM that each emulated cartridge produced.
    run('SNES-Original.exe',tmp/'again',1251,host/'save.srm')
    run('Jump Prix.exe',tmp/'again-native',1251,native/'saves/save.srm')
    assert (tmp/'again/frames.rgb565').read_bytes()[-256*224*2:] != screens[1251].tobytes()
    assert not np.array_equal(native_frame(tmp/'again-native',1251),native_frame(native,1251))
    print('Both profiles resumed from their own save.')
    evidence = game/'Pruefung'
    evidence.mkdir(exist_ok=True)
    (evidence/'vergleich.json').write_text(json.dumps(dict(
        frames=count, snes_video_sha256=digest, snes_pcm_sha256=sha256(sound).hexdigest(),
        snes_samples=len(sound)//4, native_vs_snes9x_different_pixels=delta),indent=2))
    for t,label in [(401,'Titel'),(3501,'Yoshi'),(5601,'Ziel'),(6201,'Karte'),(6851,'Island-3')]:
        im=screens[t]
        channels=np.stack((im>>11,(im>>6)&31,im&31),axis=2)
        Image.fromarray(((channels<<3)|(channels>>2)).astype('uint8')).save(evidence/f'SNES-{label}.png')
        Image.fromarray(native_frame(native,t)).save(evidence/f'Recomp-{label}.png')

if __name__ == '__main__':
    with tempfile.TemporaryDirectory(prefix='smw-test-',dir=game.parent) as temp:
        main(Path(temp))
