"""Super Circuit AMKP terrain. Use the same input and renderer as the course importer."""
import json
import struct
from kart95_gba_music import CircuitAudio, compile_player, render, encode, ROOT, np
from course_rom import surface_sound_rules

def surfaces(rom, pack):
    audio = CircuitAudio(rom)
    player = compile_player()
    def values(address, fmt):
        return struct.unpack_from('<'+fmt, rom, address)
    def rows(address, fmt):
        return [values(address+i*struct.calcsize('<'+fmt), fmt) for i in range(8)]
    def theme(track):
        course = int(track['id'].split('-')[1])
        return rom[values(0xe7fec+course*4,'I')[0]-0x8000000+16]

    # 8039B38/803A578 select the row, 803C1BC builds the class limits.
    themes = {t['id']:theme(t) for cup in pack['cups'] for t in cup['tracks']}
    samples, repeats = {}, {}
    class Reader:
        def span(self, address, count):
            return rom[address:address+count]
    for key in sorted(set(themes.values())):
        block = surface_sound_rules(Reader(),key)
        samples[key] = struct.unpack_from('<16H',block,8)
        for song,delay in zip(samples[key],block[40:56]):
            if delay:
                repeats[song] = delay
    data = dict(themes=themes, songs=samples, repeats=repeats, brake=values(0xecb70,'4H'),
                fallVoices=[row[:2] for row in rows(0xecc08,'4H')], panelVoices=rows(0xecc48,'2H'),
                limits=rows(0xec078,'6h'), offsets=values(0xec7c0,'3h'),
                selectors=values(0xec1e8,'16i'), grip=values(0xec228,'8i'),
                response=rows(0xebe28,'8h'), drag=values(0xebea8,'8h'),
                steeringRows=[[row[i:i+4] for i in (0,4,8)] for row in rows(0xec0d8,'16h')],
                launch={angle:[values(0xe645c+4*k,'i')[0] for k in (angle,256-angle)]
                        for angle in (32,52,56,248)})
    # The last 60 rendered frames are release padding. Keep the attack,
    # trim only trailing silence of one-shots before gain normalization.
    numbers = {n for row in samples.values() for n in row} | set(data['brake'])
    numbers.update((124,125,138,139,155,157,158,159,161,162,165,168,169,170,182,381))
    for row in data['fallVoices'] + data['panelVoices']:
        numbers.update(row)
    for n in sorted(numbers):
        pcm,start,stop,hz = render(player,audio.sequence(n),256)
        if not stop:
            pcm = pcm[:np.nonzero(pcm)[0][-1]+1+hz//40]
        pack['audio']['floor-'+str(n)] = encode(pcm,start,stop,hz,level=1750)
    lines = ['// Generated from AMKP by build/kart95_gba_surfaces.py.']
    for key,value in data.items():
        lines.append('export const '+key+'='+json.dumps(value,separators=(',',':')))
    (ROOT/'app/public/kart95/gba-materials.js').write_text('\n'.join(lines)+'\n',encoding='utf-8')
