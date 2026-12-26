"""Prepare the optional local audio fixture. Reads only the supplied shareware
data file, without installing or running anything from the distribution.

Usage: python tests/galaxy-audio-import.py <raptor12.zip> <ffmpeg.exe>
Requires numpy and an FFmpeg build with libvorbis.
"""
import hashlib
import io
from pathlib import Path
import re
import struct
import subprocess
import sys
import tempfile
import wave
import zipfile

import numpy as np


RATE = 33600  # exactly 240 samples per MUS tick at 140 Hz
TICK = RATE // 140
DEST = Path(__file__).resolve().parents[1] / 'app/public/galaxy/raptor-local'
SOURCE = 'c8f10943bf5e023758ebcaf764261a411c27f6db54b48dd9603ad099503a6438'


def parse_mus(data, start):
    length, offset = struct.unpack_from('<HH', data, start + 4)
    pos = start + offset
    end = pos + length
    tick = 0
    program = [0] * 16
    velocity = [100] * 16
    controls = [{3: [(0, 100)], 4: [(0, 64)], 5: [(0, 127)], 2: [(0, 128)]}
                for _ in range(16)]
    held, notes = {}, []
    while pos < end:
        code = data[pos]
        pos += 1
        channel, op = code & 15, (code >> 4) & 7
        if op == 6:
            if pos != end or held:
                raise ValueError('Incomplete score')
            return tick, notes, controls
        arg = data[pos]
        pos += 1
        if op == 0:
            stack = held[channel, arg]
            notes.append((*stack.pop(0), tick))
            if not stack:
                del held[channel, arg]
        elif op == 1:
            if arg & 128:
                velocity[channel] = data[pos]
                pos += 1
            key = arg & 127
            patch = key + 93 if channel == 15 else program[channel]
            held.setdefault((channel, key), []).append((channel, patch, key, velocity[channel], tick))
        elif op == 2:
            controls[channel][2].append((tick, arg))
        elif op == 4:
            value = data[pos]
            pos += 1
            if arg == 0:
                program[channel] = value
            else:
                controls[channel][arg].append((tick, value))
        else:
            raise ValueError('Unexpected MUS event')
        if code & 128:
            delay = 0
            while True:
                part = data[pos]
                pos += 1
                delay = delay * 128 + (part & 127)
                if part < 128:
                    break
            tick += delay
    raise ValueError('Missing end marker')


# Two-operator FM approximation using the archive's GENMIDI patch parameters.
# No replacement instruments or additional musical events.
def operator(params, phase, t, gate, modulation=0):
    flags, ad, sr, waveform, scale, level = params
    ratio = (.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 12, 12, 15, 15)[flags & 15]
    attack = max(.001, 2.8 * 2 ** (-(ad >> 4)))
    envelope = np.minimum(1, t / attack) ** .55
    decay = np.maximum(0, np.minimum(t, gate) - attack) * 2 ** (ad & 15) / 9
    sustain = (sr >> 4) * .5
    if flags & 32:
        decay = np.minimum(decay, sustain)
    else:
        decay = np.minimum(decay, sustain) + np.maximum(0, t-attack) * 2 ** (sr & 15) / 10
    release = np.maximum(t-gate, 0) * max(15, 2 ** (sr & 15) / 9)
    envelope *= np.exp2(-decay-release-level/8)
    if flags & 128:
        envelope *= .94 + .06 * np.cos(2*np.pi*3.7*t)
    angle = phase * ratio + modulation
    if flags & 64:
        angle += .17 * np.sin(2*np.pi*6.1*t)
    signal = np.sin(angle)
    if waveform == 1:
        signal = np.maximum(signal, 0)
    elif waveform == 2:
        signal = np.abs(signal)
    elif waveform == 3:
        signal = np.where(np.cos(angle) > 0, np.abs(signal), 0)
    return envelope * signal


def render(score, bank):
    ticks, notes, controls = score
    mix = np.zeros((ticks*TICK, 2))
    for channel in controls:
        for key, events in channel.items():
            lane = np.empty(ticks+1)
            for (at, value), (stop, _) in zip(events, events[1:]+[(ticks+1, 0)]):
                lane[at:stop] = value
            channel[key] = lane
    for ch, patch, key, velocity, start, stop in notes:
        pos = start*TICK
        size = min(len(mix)-pos, (stop-start+35)*TICK)
        if not size:
            continue
        t = np.arange(size)/RATE
        gate = (stop-start)/140
        lane = controls[ch]
        idx = start + np.arange(size)//TICK
        volume = velocity/127 * lane[3][idx]/127 * lane[5][idx]/127
        pan = lane[4][idx]/127
        flags, fine, fixed = struct.unpack_from('<HBB', bank, patch*36)
        if flags & 1:
            key = fixed
        tone = np.zeros(size)
        for voice in range(2 if flags & 4 else 1):
            at = patch*36+4+16*voice
            v = bank[at:at+16]
            offset = struct.unpack_from('<h', v, 14)[0] + (fine-128)*voice/64
            pitch = key+offset+(lane[2][idx]-128)/64
            phase = np.cumsum(440*2*np.pi/RATE * np.exp2((pitch-69)/12))
            mod = operator(v[:6], phase, t, gate)
            if v[6] & 1:
                tone += mod + operator(v[7:13], phase, t, gate)
            else:
                tone += operator(v[7:13], phase, t, gate, mod*(2+(v[6] >> 1)*.52))
        tone *= volume * np.clip((size/RATE-t)*100, 0, 1)
        mix[pos:pos+size, 0] += tone*np.sqrt(1-pan)
        mix[pos:pos+size, 1] += tone*np.sqrt(pan)
    if not np.isfinite(mix).all() or not np.any(mix):
        raise ValueError('Invalid audio')
    return mix.astype('<f4')


def convert(archive, ffmpeg, dest):
    raw = Path(archive).read_bytes()
    if hashlib.sha256(raw).hexdigest() != SOURCE:
        raise ValueError('Expected the supplied raptor12.zip')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        data = z.read('FILE0000.GLB')
    at = data.index(b'#OPL_II#')+8
    bank = data[at:at+175*36]
    scores = [parse_mus(data, m.start()) for m in re.finditer(b'MUS\x1a', data)]
    samples = [m.start() for m in re.finditer(re.escape(struct.pack('<HH', 3, 11025)), data)]
    if (len(scores), len(samples)) != (16, 26):
        raise ValueError('Unexpected sound library')
    for index in (1, 2, 3, 4, 5, 6, 8, 9, 11, 12, 13, 14, 18):
        at = samples[index]
        length, = struct.unpack_from('<I', data, at+4)
        # DMX samples have 16 padding bytes at each end.
        pcm = data[at+24:at+8+length-16]
        with wave.open(str(dest / f'fx{index}.wav'), 'wb') as out:
            out.setparams((1, 1, 11025, 0, 'NONE', ''))
            out.writeframes(pcm)
    for index in range(2, 16):
        audio = render(scores[index], bank)
        seconds = len(audio)/RATE
        print(f'MUS {index:02}  {seconds:.2f} s', flush=True)
        filters = ('highpass=f=35,lowpass=f=10500,loudnorm=I=-18:TP=-2:LRA=9,'
                   f'afade=t=in:d=0.005,afade=t=out:st={seconds-.015}:d=0.015')
        subprocess.run([ffmpeg, '-v', 'error', '-f', 'f32le', '-ar', str(RATE),
                        '-ac', '2', '-i', 'pipe:0', '-af', filters, '-ar', '32000',
                        '-c:a', 'libvorbis', '-q:a', '4', str(dest / f'mus{index}.ogg')],
                       input=audio.tobytes(), check=True)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as work:
        convert(*sys.argv[1:], Path(work))
        DEST.mkdir(exist_ok=True)
        for file in Path(work).iterdir():
            (DEST / file.name).write_bytes(file.read_bytes())
