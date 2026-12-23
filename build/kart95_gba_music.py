"""Render the European GBA pack's M4A music using the MKSC Neo build tools.

Build dependency: https://github.com/arcanite24/mksc-neo at
cd23c2814a64ea8821a7279c4b00d4ef00ec6e73 in out/k95-scref.
No external recordings, emulator or music player are shipped.
"""
from pathlib import Path
import base64
import hashlib
import os
import struct
import subprocess
import sys
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
TOOLS = ROOT / 'out/kart-audio-tools'
NEO = ROOT / 'out/k95-scref'
CACHE = TOOLS / 'super-circuit'
FFMPEG = TOOLS / 'imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe'
sys.path.insert(0, str(NEO / 'tools/portable'))
from audio_rom import RomAudio, RomBankFlattener, SONG_TABLE, SONG_COUNT, PCM
from export_audio_sequence import export_sequence
from export_audio_sample import normalize_pcm, normalize_psg

class CircuitAudio(RomAudio):
    """AMKP uses the same song, tone and tuning layout as AMKE.
    Only read the music banks used in the course definitions.
    """
    def __init__(self, data):
        if hashlib.sha256(data).hexdigest() != '8f942be288124bb909559356c462460132b0ccbc6397db402aeabea60c4597bb':
            raise ValueError('Expected European Super Circuit revision 0')
        self.data = data
        self.samples = {}
        self.headers = {}
        banks = set()
        for song in range(1, SONG_COUNT):
            ptr = self.pointer(SONG_TABLE + 8*song)
            if data[ptr]:
                self.headers[song] = ptr
                banks.add(self.pointer(ptr + 4))
        self.banks = sorted(banks)
        # Instrument arrays can share child key maps and sample data.
        bounds = banks | {SONG_TABLE}
        todo = banks.copy()
        visited = set()
        while todo:
            start = todo.pop()
            visited.add(start)
            end = min(start+128*12, min((n for n in bounds if n>start), default=len(data)))
            for addr in range(start, end-11, 12):
                flags = data[addr]
                if flags & 0xc0:
                    child = self.pointer(addr+4)
                    bounds.add(child)
                    if child not in visited:
                        todo.add(child)
                    if not flags & 0x80:
                        bounds.add(self.pointer(addr+8))
                elif flags & 7 in (0,3):
                    bounds.add(self.pointer(addr+4))
        self.boundaries = sorted(bounds)

    def sequence(self, number):
        header = self.headers[number]
        bank = self.pointer(header+4)
        player = struct.unpack_from('<H', self.data, SONG_TABLE+number*8+4)[0]
        self.samples.clear()
        voices = RomBankFlattener(self).export(bank, 1)
        seq = export_sequence(self.data, header, self.pointer, number, 1,
                              clocks=self.read(0xF3444,49), player_index=player)
        parts = [self.player_rules()[23:], seq, voices]
        for (kind,addr), idx in self.samples.items():
            if kind == PCM:
                size = struct.unpack_from('<I',self.data,addr+12)[0]
                parts.append(normalize_pcm(self.read(addr,size+17),idx))
            else:
                parts.append(normalize_psg(self.read(addr,16),idx))
        return parts

def compile_player():
    CACHE.mkdir(parents=True,exist_ok=True)
    exe = CACHE / 'render.exe'
    src = NEO / 'portable/audio'
    parts = ['song_runtime', 'sequence_asset', 'sequence_player', 'voice_bank_asset',
             'sample_asset', 'pcm_mixer', 'psg_mixer']
    if exe.exists() and exe.stat().st_mtime >= (ROOT/'build/kart95-gba-audio.c').stat().st_mtime:
        return exe
    subprocess.run([TOOLS/'ziglang/zig.exe','cc','-O2','-I',src,ROOT/'build/kart95-gba-audio.c',
                    *(src/('audio_'+p+'.c') for p in parts),'-o',exe],check=True,
                   env={**os.environ,'ZIG_LOCAL_CACHE_DIR':str(TOOLS/'zig-local'),
                        'ZIG_GLOBAL_CACHE_DIR':str(TOOLS/'zig-cache')})
    return exe

def render(exe, parts, tempo):
    source = struct.pack('<I', len(parts)-3)
    source += b''.join(struct.pack('<I',len(p))+p for p in parts)
    result = subprocess.run([exe,str(tempo)],input=source,capture_output=True)
    if result.returncode:
        raise RuntimeError(result.stderr.decode())
    start, stop, hz = map(int,result.stderr.split())
    pcm = np.frombuffer(result.stdout,'<i2').reshape(-1,2).astype(float)
    return pcm, start, stop, hz

def encode(pcm, start, stop, hz, level=2150):
    # Move the seam a few frames into the repetition so a note at the
    # loop point keeps its attack. Match both sides before Vorbis encoding.
    clip = {}
    if stop:
        offset = 12 * 176
        start += offset
        stop += offset
        fade = 176
        blend = np.linspace(0,1,fade)[:,None]
        pcm[stop-fade:stop] = pcm[stop-fade:stop]*(1-blend)+pcm[start-fade:start]*blend
        clip.update(loopStart=start/hz,loopEnd=stop/hz)
        pcm = pcm[:stop+hz//8]
    rms = np.sqrt(np.mean(pcm**2))
    if not 100 < rms < 15000:
        raise ValueError('Silent or overloaded music sequence')
    pcm = np.rint(pcm*min(level/rms, 29000/np.max(np.abs(pcm)))).astype('<i2')
    ogg = subprocess.run([FFMPEG,'-nostdin','-loglevel','error','-f','s16le','-ar',str(hz),
                          '-ac','2','-i','pipe:0','-ar','24000','-c:a','libvorbis','-q:a','5',
                          '-fflags','+bitexact','-flags:a','+bitexact','-f','ogg','pipe:1'],
                         input=pcm.tobytes(),stdout=subprocess.PIPE,check=True)
    clip['data'] = base64.b64encode(ogg.stdout).decode('ascii')
    return clip

def soundtrack(rom, songs, classic):
    audio = CircuitAudio(rom)
    player = compile_player()
    bank = {k:v for k,v in classic.items() if not k.startswith('theme') and k!='arena'}
    for number in sorted(songs):
        key = 'gba-'+str(number)
        # Rainbow Road's initial sequence switches to song 28 via MEMACC.
        # Subsequent music restores and the last lap go directly to 28.
        parts = audio.sequence(28 if number==36 else number)
        pcm, start, stop, hz = render(player,parts,256)
        if not stop:
            raise ValueError(f'No loop found in course song {number}')
        if number==36:
            intro = render(player,audio.sequence(36),256)[0]
            bank[key+'-resume'] = encode(pcm.copy(),start,stop,hz)
            pcm = np.concatenate((intro,pcm))
            start += len(intro)
            stop += len(intro)
        bank[key] = encode(pcm,start,stop,hz)
        if number!=18:
            # mPlayTempoControl changes the sequencer clock, leaving pitch intact.
            bank[key+'-final'] = encode(*render(player,parts,320))
    lap = struct.unpack_from('<H',rom,0x3b950)[0] & 255
    for name,number in [('star',10), ('final',19), ('lap',lap)]:
        bank[name] = encode(*render(player,audio.sequence(number),256),level=1750)
    return bank
