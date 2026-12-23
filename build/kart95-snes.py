"""Headless SNES input replay. Reads WRAM. 150 cc uses a transient SRAM unlock. Cartridge files stay unchanged."""
import ctypes as c
import os, sys, struct, zlib, json, base64
from pathlib import Path
out=Path('out/kart95-snes').resolve()
out.mkdir(parents=True,exist_ok=True)
core=c.CDLL(str(out/'snes9x_libretro.dll'))
diagnostic=sys.argv[1:]==['--dsp-distance']
if diagnostic:
    from kart95_distance import cartridge,vectors
    rom=cartridge()
else:
    rom=Path(sys.argv[1]).read_bytes()
    assert zlib.crc32(rom)==0xcd80db86
duel='--gp-duel' in sys.argv
control='--gp-control' in sys.argv
follow='--gp-follow' in sys.argv
independent='--gp-new-two' in sys.argv
gp_view=independent or '--gp-view' in sys.argv
cross=follow or gp_view or '--gp-cross' in sys.argv
assert sum((follow,gp_view,'--gp-cross' in sys.argv))<=1
assert not (cross and control)
holdout=cross or control or '--gp-holdout' in sys.argv
gp_pictures='--gp-pictures' in sys.argv
pair_all='--gp-pair-fast-all' in sys.argv
pair_fast=pair_all or '--gp-pair-fast' in sys.argv
paired=pair_fast or duel or holdout or gp_pictures or '--gp-pair' in sys.argv
assert sum((pair_fast,duel,holdout,gp_pictures,'--gp-pair' in sys.argv))<=1
checking='--gp-check' in sys.argv
validation='--gp-validation' in sys.argv
pipe_check='--pipes-check' in sys.argv
pipes=pipe_check or '--pipes' in sys.argv
finish_check='--finish-check' in sys.argv
finish_run=finish_check or '--finish' in sys.argv
circuit_check='--circuit-check' in sys.argv
circuit_slow='--circuit-slow' in sys.argv
circuit_coast='--circuit-coast' in sys.argv
circuit_blind='--circuit-blind' in sys.argv
circuit_objects=circuit_blind or '--circuit-objects' in sys.argv
terrain_holdout='--terrain-holdout' in sys.argv
terrain_check=terrain_holdout or '--terrain-check' in sys.argv
release_check='--release-check' in sys.argv
release_offsets='--release-offsets' in sys.argv
release_pictures='--release-pictures' in sys.argv
release_roster=release_pictures or release_offsets or '--release-roster' in sys.argv
release_drive=release_check or release_roster or '--release-drive' in sys.argv
stripe_extra=release_drive or '--stripe-extra' in sys.argv
stripe_control=stripe_extra or '--stripe-control' in sys.argv
stripe_drive=stripe_control or '--stripe-drive' in sys.argv
stripe_check=terrain_check or stripe_drive or '--stripe-check' in sys.argv
hop_check='--hop-wall-check-v1' in sys.argv
hop_wall=hop_check or '--hop-wall-v1' in sys.argv
bump_control='--bump-control' in sys.argv
bump_check=bump_control or '--bump-check' in sys.argv
maneuvers=bump_check or stripe_check or hop_wall or '--maneuvers-v1' in sys.argv or '--acceptance-v1' in sys.argv
circuit=maneuvers or circuit_objects or circuit_check or circuit_slow or circuit_coast or '--circuit' in sys.argv
stripe_scan='--stripe-scan' in sys.argv
timing=circuit or finish_run or pipes or '--clock' in sys.argv or stripe_scan
route_check='--gp-route-check' in sys.argv
route_holdout='--gp-route-holdout' in sys.argv
route_wall='--gp-route-wall' in sys.argv
route_pass='--gp-route-pass' in sys.argv
route_mix='--gp-route-mix' in sys.argv
route_modes=(route_check,route_holdout,route_wall,route_pass,route_mix,'--gp-route' in sys.argv)
assert sum(route_modes)<=1
gp_coast_verify='--gp-coast-verify' in sys.argv
gp_coast_probe=gp_coast_verify or '--gp-coast-probe' in sys.argv
assert not (gp_coast_verify and '--gp-coast-probe' in sys.argv)
gp_coast_check='--gp-coast-check' in sys.argv
gp_coast_fast='--gp-coast-fast' in sys.argv
gp_coast=gp_coast_fast or gp_coast_probe or gp_coast_check or '--gp-coast' in sys.argv
assert sum(flag in sys.argv for flag in ('--gp-rivals-fast','--gp-rivals-fast-check','--gp-rivals-fast-audit'))<=1
cup_index=int(sys.argv[sys.argv.index('--cup-index')+1]) if '--cup-index' in sys.argv else 0
if '--gp-blocks' in sys.argv:assert '--gp-rivals-fast' in sys.argv and cup_index==3 and '--patch' in sys.argv
extra_road=cup_index in (1,2,3) and '--gp-road-check' in sys.argv and '--gp-coast-fast' in sys.argv
assert 0<=cup_index<=3 and (not cup_index or extra_road or '--gp-slalom' in sys.argv or '--gp-rivals-fast' in sys.argv or
                            cup_index in (1,2,3) and '--gp-rivals-fast-check' in sys.argv or
                            cup_index in (1,2,3) and '--gp-rivals-fast-audit' in sys.argv)
fast_audit='--gp-rivals-fast-audit' in sys.argv
fast_check=fast_audit or '--gp-rivals-fast-check' in sys.argv
rival_fast=fast_check or '--gp-rivals-fast' in sys.argv
rival_contact='--gp-rivals-contact' in sys.argv
rival_margin='--gp-rivals-margin' in sys.argv
rival_audit='--gp-rivals-audit' in sys.argv
rival_check='--gp-rivals-check' in sys.argv
rival_holdout='--gp-rivals-holdout' in sys.argv
rival_control='--gp-rivals-control' in sys.argv
job_rivals='--gp-jobs-rivals' in sys.argv
gp_jobs=job_rivals or '--gp-jobs' in sys.argv
rival_items=rival_fast or gp_jobs or gp_coast or rival_contact or rival_margin or rival_audit or rival_holdout or rival_control or rival_check or '--gp-rivals' in sys.argv
assert sum((*route_modes,rival_fast,gp_jobs,gp_coast_fast,gp_coast_probe,gp_coast_check,'--gp-coast' in sys.argv,rival_contact,rival_margin,rival_check,rival_control,rival_holdout,rival_audit,'--gp-rivals' in sys.argv))<=1
gp_route=any(route_modes) or rival_items
signal='--signal' in sys.argv
assert sum((gp_route,signal,checking,paired,validation,'--launch' in sys.argv))<=1
launch=gp_route or signal or paired or checking or validation or '--launch' in sys.argv
hops='--hops' in sys.argv
water='--water' in sys.argv
navigation='--navigation' in sys.argv
camera='--camera' in sys.argv
pictures='--pictures' in sys.argv
fish='--fish' in sys.argv
ramps='--ramps' in sys.argv
lava='--lava' in sys.argv
warning='--warning' in sys.argv
ice='--ice' in sys.argv
shell='--shell' in sys.argv
order='--order' in sys.argv
hazards='--hazards' in sys.argv
empty='--empty' in sys.argv
contacts='--contacts' in sys.argv
star_audio='--star-audio' in sys.argv
star=star_audio or '--star' in sys.argv
feather='--feather' in sys.argv
boo='--boo' in sys.argv
coin_item='--coins' in sys.argv
traps='--traps' in sys.argv
projectiles='--projectiles' in sys.argv
panels='--panels' in sys.argv
photo='--photo' in sys.argv
crush='--crush' in sys.argv
lightning=crush or '--lightning' in sys.argv
match_end=lightning or photo or '--duel' in sys.argv or '--duel-check' in sys.argv
assert sum((match_end,timing,launch,star,feather,boo,coin_item,traps,projectiles,camera,water,hops,navigation,pictures,fish,ramps,lava,warning,panels,contacts,empty,hazards,order,shell,ice))<=1
pack='classic'
if '--patch' in sys.argv:
    import subprocess
    assert '--cup-icons' in sys.argv or match_end or timing or launch or star or feather or boo or coin_item or traps or projectiles or camera or hops or navigation or pictures or fish or lava or warning or panels or contacts or empty or hazards or order or ice, 'Use --patch with --crush, --lightning, --photo, --duel, --duel-check, --clock, --launch, --star, --feather, --boo, --coins, --traps, --projectiles, --camera, --ice, --hops, --pictures, --fish, --lava, --warning, --contacts, --empty, --hazards, --order, --panels or --navigation'
    patch=sys.argv[sys.argv.index('--patch')+1]
    script="import {sources} from './build/kart95-import.mjs';process.stdout.write(sources(...process.argv.slice(1))[1])"
    rom=subprocess.check_output(['node','--input-type=module','-e',script,sys.argv[1],patch])
    assert zlib.crc32(rom)==0x590679e5
    pack='horizons'
P,N,U,B,S=c.c_void_p,c.c_size_t,c.c_uint,c.c_bool,c.c_char_p
class Game(c.Structure):
    _fields_=[('path',S),('data',P),('size',N),('meta',S)]
class Info(c.Structure):
    _fields_=[('name',S),('version',S),('ext',S),('full',B),('extract',B)]
callbacks=[]
buttons=[0,0]
capture=None
hoist_column=None
panel_pixels=None
boo_pixels=None
clock_pixels=None

root=os.fsencode(out)
def bind(name,ret,*args):
    def register(f):
        callback=c.CFUNCTYPE(ret,*args)(f)
        callbacks.append(callback)
        getattr(core,'retro_set_'+name)(callback)
        return f
    return register
@bind('environment',B,U,P)
def env(cmd,data):
    if cmd in (9,31):
        c.cast(data,c.POINTER(S))[0]=root
        return True
    if cmd==10:
        return c.cast(data,c.POINTER(U))[0]==2
    return False
@bind('video_refresh',None,P,U,U,N)
def video(buf,w,h,pitch):
    if hoist_column is not None and buf and (w,h)==(256,224):
        hoist_column.append([y for y in range(112)
                             if c.c_uint16.from_address(buf+y*pitch+254).value in (0xffff,0xd7ff)])
    if clock_pixels is not None and buf and (w,h)==(256,224):
        clock_pixels.append(b''.join(c.string_at(buf+y*pitch+352,128) for y in range(8,19)))
    if panel_pixels is not None and buf and (w,h)==(256,224):
        # The two 16 x 14 interiors of the item windows, without borders.
        for top in (7,119):
            pixels=b''.join(c.string_at(buf+y*pitch+304,32) for y in range(top,top+14))
            panel_pixels.append(zlib.crc32(pixels))
    if boo_pixels is not None and buf and (w,h)==(256,224):
        # Both helmet outlines are distinct from the road at rest.
        colour=struct.pack('<H',0x145 if pack=='classic' else 0x1082)
        for port in (0,1):
            x=128 if port==owner else 195 if port else 57
            scan=b''.join(c.string_at(buf+y*pitch+2*(x-14),56) for y in range(70+112*port,82+112*port))
            boo_pixels.append(scan.count(colour))
    if capture and buf:
        capture.write_bytes(struct.pack('<II',w,h)+b''.join(c.string_at(buf+i*pitch,w*2) for i in range(h)))
@bind('input_state',c.c_int16,U,U,U,U)
def key(port,device,index,k):
    return int(port<2 and device==1 and k<16 and buttons[port]>>k&1)
bind('input_poll',None)(lambda:None)
bind('audio_sample',None,c.c_int16,c.c_int16)(lambda a,b:None)
pcm=None
@bind('audio_sample_batch',N,P,N)
def audio_batch(data,size):
    if pcm is not None:pcm.extend(c.string_at(data,size*4))
    return size
core.retro_get_memory_data.restype=P
core.retro_get_memory_size.restype=N
core.retro_serialize_size.restype=N
for f in [core.retro_load_game,core.retro_serialize,core.retro_unserialize]: f.restype=B
info=Info()
core.retro_get_system_info(c.byref(info))
core.retro_init()
buf=c.create_string_buffer(rom)
game=Game(b'distance.sfc' if diagnostic else b'smk.sfc',c.addressof(buf),len(rom),None)
assert core.retro_load_game(c.byref(game))
assert core.retro_get_memory_size(2)==131072
ram=(c.c_ubyte*131072).from_address(core.retro_get_memory_data(2))
def word(i):return struct.unpack_from('<H',ram,i)[0]
def signed(i):return struct.unpack_from('<h',ram,i)[0]
def run(n,keys='',second=''):
    for p,s in enumerate([keys,second]):
        buttons[p]=sum(1<<'BYsSUDLRAXlr'.index(k) for k in s)
    for i in range(n):
        core.retro_run()
def save():
    size=core.retro_serialize_size()
    data=c.create_string_buffer(size)
    assert core.retro_serialize(data,size)
    return data.raw
def restore(data):
    assert core.retro_unserialize(data,len(data))
def done():
    core.retro_unload_game()
    core.retro_deinit()

if diagnostic:
    try:
        for i in range(200):
            run(1)
            if ram[4096]==0x42:break
        else:raise AssertionError('DSP distance program did not finish')
        results=[[x,y,word(65536+2*j)] for j,(x,y) in enumerate(vectors())]
        assert len(results)==32768 and results[0][2]==16383 and results[24576][2]==0
        data=dict(core=info.name.decode()+' '+info.version.decode(),crc=hex(zlib.crc32(rom)),
                  command=0x28,results=results)
        (out/'dsp-distance.json').write_text(json.dumps(data,separators=(',',':')))
        print(data['core'],data['crc'],len(results))
    finally:done()
    sys.exit(0)

def tap(key='S',wait=100):
    run(3,key);run(wait)

def snapshot(base):
    x=word(base+0x18)+word(base+0x16)/65536
    y=word(base+0x1c)+word(base+0x1a)/65536
    speed=word(base+0xea)+word(base+0xe8)/65536
    return [x,y,speed,signed(base+0xa4),signed(base+0xa2),signed(base+0x2a),
            signed(base+0xb2),word(base+0x68),word(0xe00+((base-4096)>>7)),
            signed(base+0x20)+word(base+0x1e)/65536,signed(base+0x26),word(base+0xac),
            word(base+0xc0)&127,word(base+0xcc),word(base+0xce),signed(base+0xd0)]

runs=[]
def record(name,profile,state,actions,pair=False):
    restore(state)
    players=[4096,4352] if pair else [4096]
    initial=[snapshot(p) for p in players]
    if not navigation and not ramps and not lava:
        assert initial[0][:3]==([176,272,0] if water else [928,572,0])
    frames=[]
    pads=[]
    visuals=[]
    warning_data=[]
    start_clock=word(0x38)
    for count,key in actions:
        for i in range(count):
            run(1,*key.split('/'))
            frames.append([snapshot(p) for p in players])
            if warning or water:
                warning_data.append([word(0x38),int(bool(word(0x1010)&1024)),word(0x1c04),
                                     word(0x1c1e),signed(0x1c20),word(0x1c36)])
            if lava or navigation or water:
                # The upper viewport uses the first OBJ page at VRAM $8000.
                sprites=[(x,(y+48)%256-48,t,p) for x,y,t,p in
                         (ram[i:i+4] for i in range(0x200,0x3c0,4))]
                cloud=next((y for x,y,t,p in sprites if x==97 and t==66 and p==106),None)
                if lava:
                    splash=[t for x,y,t,p in sprites if x==112 and p&15==14 and 69<=y<=90]
                    sound=[word(0xe6c+i) for i in range(0,word(0xe6a),2)]
                    blocks=[signed(a+31) for a in range(0x1800,0x1a00,128)]
                    visuals.append([cloud,splash,sound,blocks])
                else:
                    driver=next((y for x,y,t,p in sprites if x==112 and t==128 and p&15==3),None)
                    visuals.append([cloud,driver])
            if water or lava:
                # Controller as latched by the game. Keep external button
                # timings in actions as well, including skipped polls.
                pads.append(word(0x20))
    runs.append(dict(name=name,profile=profile,actions=actions,initial=initial,frames=frames))
    if water or lava:
        runs[-1]['pads']=pads
    if visuals:runs[-1]['visuals']=visuals
    if warning_data:runs[-1].update(start_clock=start_clock,warning=warning_data)

core.retro_set_controller_port_device(0,1)
core.retro_set_controller_port_device(1,1)
run(420)
if '--cup-icons' in sys.argv:
    # Capture the moving border of the supplied GP selectors, not the
    # inventory icons. The fourth cup combines motifs, use its gold trophy.
    import numpy as np
    from PIL import Image
    try:
        sram=(c.c_ubyte*2048).from_address(core.retro_get_memory_data(0))
        sram[0x7f2:0x7f6]=[1]*4
        sram[0x7f0:0x7f2]=[2,2]
        tap();tap();tap();tap('D',22);tap();tap();tap();tap();tap()
        strip=Image.new('RGBA',(64,16))
        starts={'classic':[69,67,65],'horizons':[67,65,64]}
        for index in range(4):
            capture=out/(pack+'-cup.raw')
            run(1)
            raw=capture.read_bytes()
            capture=None
            pixels=np.frombuffer(raw,'<u2',offset=8).reshape(224,256)
            x,y=(43,143) if index==3 else (starts[pack][index],40)
            region=pixels[y:y+16,x:x+16]
            rgb=[((region>>shift)&31)*255//31 for shift in (11,6,0)]
            alpha=(region!=pixels[40,100])*255
            if not 35<np.count_nonzero(alpha)<244:raise ValueError('Missing GP icon')
            strip.paste(Image.fromarray(np.stack(rgb+[alpha],axis=-1).astype('uint8')),(index*16,0))
            tap('D',25)
        strip.save(Path(__file__).resolve().parents[1]/'app/public/kart95'/('cups-'+pack+'.png'))
    finally:
        done()
    sys.exit(0)
title=save()
tap();tap();tap('D',20);tap();tap()
menu=save()
def choose_course(course,index):
    restore(course)
    tap('L',25)
    if index>=15:
        for key in 'lrlrllrrA':tap(key,10)
    for _ in range(index//5):tap('D',25)
    tap('R',25)
    for _ in range(index%5):tap('D',20)
    tap();tap()
    if not timing:run(412)

if timing:
    folder=out/'pairs'
    folder.mkdir(exist_ok=True)
    def clock_at(addr):
        v=word(addr)
        return (int('%x'%word(addr+4))*60+int('%x'%word(addr+2)))*10000+int('%x'%v)
    def clock_state(driver,index):
        restore(menu)
        if driver>=4:tap('D',20)
        for _ in range(driver%4):tap('R',16)
        for _ in range(3):tap()
        choose_course(save(),index)
        for _ in range(450):
            if word(0x38)==336 and word(0x1c04)==0xdc1a:break
            run(1)
        assert word(0x38)==336 and clock_at(256)==0
        assert word(0x1012)==2*[0,3,2,5,1,7,4,6][driver]
        return save()
    last=None
    if '--clock-limit' in sys.argv:
        # Keep the actual clock and kart untouched through saturation.
        # Then drive the saved five-lap inputs from a stationary start.
        clock_state(0,0)
        case=next(q for q in json.loads((out/f'clock-input-{pack}.json').read_text())
                  if q['driver']==0 and q['name']=='five')
        wait=36150
        samples=[]
        laps=[]
        previous=ram[0x10f9]
        for t in range(wait+len(case['keys'])+4):
            key=case['keys'][t-wait] if wait<=t<wait+len(case['keys']) else ''
            run(1,key)
            if t%600==0 or wait-20<=t<=wait+10:
                samples.append([t,word(0x38),clock_at(256)])
            if ram[0x10f9]!=previous:
                previous=ram[0x10f9]
                laps.append([t,previous-128,clock_at(0xf32+6*(previous-129)) if previous>128 else None])
        finish=None if word(0x10f6)==65535 else clock_at(0x10f2)
        print(pack,samples[-12:],laps,finish,flush=True)
        (out/f'clock-limit-{pack}.json').write_text(json.dumps(dict(pack=pack,crc=hex(zlib.crc32(rom)),
            wait=wait,keys=case['keys'],samples=samples,laps=laps,finish=finish)))
        done()
        sys.exit(0)
    if stripe_scan:
        # Isolate one crossing. Preserve the actual velocity, Y, clock,
        # input and kart state. Only the integer X in work RAM is varied.
        for index in range(20):
            start=clock_state(0,index)
            for tick in range(300):
                run(1,'B')
                if ram[0x10c1]==128:break
            else:raise AssertionError(('no crossing',index))
            restore(start)
            run(tick,'B')
            assert ram[0x10c1]==ram[0x10f9]==127
            before=save()
            x,y=snapshot(4096)[:2]
            line=word(0x14a)
            rows=[]
            def sample(column):
                restore(before)
                struct.pack_into('<H',ram,0x1018,column)
                run(1,'B')
                rows.append([column,*snapshot(4096)[:2],ram[0x10c1]-128,ram[0x10f9]-128])
            for column in range(0,1024,8):sample(column)
            for a,b in zip(rows[:],rows[1:]):
                if a[3]!=b[3]:
                    for column in range(a[0]+1,b[0]):sample(column)
            # Separate synthetic sequence. Keep the lap bytes live while
            # imposing repeated passes and a detour around the stripe.
            outside=next(row[0] for row in rows if row[3]==-1)
            restore(before)
            sequence=[]
            for col in [int(x),int(x),int(x),outside,int(x),int(x),int(x),outside,int(x)]:
                reverse=len(sequence)%2
                struct.pack_into('<H',ram,0x1018,col)
                struct.pack_into('<I',ram,0x101a,(line-reverse)*65536)
                struct.pack_into('<hh',ram,0x1022,0,256 if reverse else -256)
                run(1,'B')
                sequence.append([col,line-reverse,*snapshot(4096)[:2],ram[0x10c1]-128,ram[0x10f9]-128])
            edges=[]
            for a,b in zip(sorted(rows),sorted(rows)[1:]):
                if a[3]==b[3]:continue
                assert b[0]==a[0]+1
                for height in [0,6]:
                    for dx in [-256,256]:
                        for dy in [-256,256]:
                            restore(before)
                            col=a[0] if dx>0 else b[0]
                            old=line-int(dy>0)
                            struct.pack_into('<H',ram,0x1018,col)
                            struct.pack_into('<I',ram,0x101a,old*65536)
                            struct.pack_into('<I',ram,0x101e,height*65536)
                            struct.pack_into('<hh',ram,0x1022,dx,dy)
                            run(1,'B')
                            edges.append([col,old,height,*snapshot(4096)[:2],ram[0x10c1]-128,ram[0x10f9]-128])
            runs.append(dict(index=index,tick=tick,x=x,y=y,line=line,rows=sorted(rows),
                             sequence=sequence,edges=edges))
            print(pack,index,tick,y,line,sum(row[3]==0 for row in rows),flush=True)
        (out/f'stripe-scan-{pack}.json').write_text(json.dumps(dict(
            core=info.name.decode()+' '+info.version.decode(),pack=pack,
            crc=hex(zlib.crc32(rom)),runs=runs)))
        done()
        sys.exit(0)
    if finish_run:
        # Eight final screens supply the composed OBJ font, including
        # the small grey portions of the digits. No track pixels are copied.
        glyphs=[None]*36
        def read_result_font():
            assert core.retro_get_memory_size(3)==65536
            tiles=c.string_at(core.retro_get_memory_data(3)+0xb000,75*32)
            def glyph(slot,i):
                tile=tiles[i*32:(i+1)*32]
                assert glyphs[slot] is None or glyphs[slot]==tile
                glyphs[slot]=tile
            for i in range(8):glyph(i,i)
            for i in range(12):glyph(i+21,53+i)
            for i in range(3):glyph(i+33,65+i)
            glyph(18,8);glyph(19,11);glyph(20,14)
            prev=0
            for i in range(5):
                total=clock_at(0xf32+i*6)//100
                split=total-prev
                prev=total
                value=f'{split//6000}{split//100%60:02}{split%100:02}'
                for j,offset in enumerate([10,12,13,15,16]):
                    glyph(8+int(value[j]),offset+9*i)
        # Keep the entire approach. The console keeps moving while the
        # display camera stops and the result is written one tile at a time.
        for case in json.loads((out/f'clock-input-{pack}.json').read_text()):
            if case['name']!='five':continue
            driver=case['driver']
            restore(clock_state(driver,case['index']))
            keys=case['keys']
            if finish_check:
                # A separate approach, with held steering or coasting.
                # Locate the crossing by reading the finish latch only.
                keys=keys[:-18]
                for key in keys:run(1,key)
                hold=['','Y','BR','BL'][driver%4]
                entry=save()
                for _ in range(60):
                    keys.append(hold)
                    run(1,hold)
                    if word(0x10f6)!=65535:break
                else:raise AssertionError('no finish')
                restore(entry)
                run(len(keys)-len(case['keys'])+17,hold)
            else:
                for key in keys[:-1]:run(1,key)
            assert word(0x10f6)==65535
            state=save()
            ticks=[0,16,32,64,80,96,112,128,160,192,224,256,288,320,336] if not driver and not finish_check else []
            def rollout(held,pictures):
                global capture,pcm
                frames=[]
                if pictures and not driver:pcm=bytearray()
                for t in range(337):
                    if pictures and t in ticks:capture_file=folder/f'{pack}-finish-{t}.raw'
                    else:capture_file=None
                    if pictures and (85<=t<=101 or 102<=t<=184 and (t-85)%16 in (0,1)):
                        capture_file=out/f'{pack}-pose-{driver}-{t}.raw'
                    capture=capture_file
                    run(1,keys[-1] if not t else held)
                    capture=None
                    assert word(0x10f6)!=65535
                    kart=[*snapshot(4096)[:7],signed(0x1022),signed(0x1024),signed(0x10ee)+word(0x10ec)/65536,
                          word(0x10c4),word(0x10c0)&127,signed(0x10fa),word(0x1010),word(0x10a6)]
                    camera=[signed(a) for a in (0x58,0x5e,0x4c,0x52,0x94,0xdc)]+[word(0x644+j*13) for j in range(4)]
                    objects=[[x,(y+64)%256-64,tile,attr] for i in range(0x200,0x400,4)
                             for x,y,tile,attr in [ram[i:i+4]] if attr&15 in (3,10) and (y<112 or y>=208)]
                    guide=[signed(a) for a in (0x1c1e,0x1c20,0x1c36,0x1c04)]
                    frames.append([word(0x38),word(0x34),clock_at(0x10f2),kart,camera,objects,guide,ram[0xe18],signed(0x10c6)])
                if pictures and not driver:
                    (out/f'finish-{pack}.pcm').write_bytes(pcm)
                    pcm=None
                    (folder/f'{pack}-finish-96.raw').write_bytes((out/f'{pack}-pose-0-96.raw').read_bytes())
                return frames
            frames=rollout('',not finish_check)
            if not finish_check:read_result_font()
            restore(state)
            # Do not let a held button interrupt the timing of the results.
            forced=rollout('BRr',False)
            for t,(a,b) in enumerate(zip(frames,forced)):
                if a[:5]!=b[:5] or a[8]!=b[8]:break
            else:t=None
            print(pack,driver,'first input difference',t,flush=True)
            runs.append(dict(driver=driver,index=case['index'],keys=keys,ticks=ticks,frames=frames,input_delta=t))
        meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),mode='trial',cc=100)
        if not finish_check:
            assert all(glyphs),[i for i,g in enumerate(glyphs) if g is None]
            meta['font']=base64.b64encode(b''.join(glyphs)).decode()
        name='finish-check' if finish_check else 'finish'
        (out/f'{name}-{pack}.json').write_text(json.dumps(dict(**meta,runs=runs)))
        done()
        sys.exit(0)
    prefix='bump-control' if bump_control else 'bump-check' if bump_check else 'terrain-holdout' if terrain_holdout else 'terrain-check' if terrain_check else 'stripe-check' if stripe_check else 'hop-wall-check-v1' if hop_check else 'hop-wall-v1' if hop_wall else 'maneuvers-v1' if maneuvers else 'circuit-blind' if circuit_blind else 'circuit-objects' if circuit_objects else 'circuit-coast' if circuit_coast else 'circuit-slow' if circuit_slow else 'circuit-check' if circuit_check else 'circuit' if circuit else 'pipes-check' if pipe_check else 'pipes' if pipes else 'clock'
    if '--acceptance-v1' in sys.argv:prefix='acceptance-v1'
    if stripe_drive:prefix='stripe-extra' if stripe_extra else 'stripe-control' if stripe_control else 'stripe-drive'
    if release_drive:prefix='release-check' if release_check else 'release-drive'
    if release_roster:prefix='release-offsets' if release_offsets else 'release-roster'
    cases=json.loads((out/f'{prefix}-input-{pack}.json').read_text())
    if release_pictures:
        refs=json.loads((out/f'{prefix}-{pack}.json').read_text())['runs']
        cases=[]
        for ref in refs:
            if ref['driver']!=0:continue
            down=next(t for t,f in enumerate(ref['frames']) if f[11]==4)
            up=next(t for t,f in enumerate(ref['frames']) if t>down and f[11]!=4)
            ticks=[down-1,down,down+1,down+5,down+11,down+31,down+65,
                   up-46,up-28,up-15,up-4,up-1,up,up+1,up+13,up+40]
            cases.append(dict(name='rescue',driver=0,index=ref['index'],keys=ref['keys'],ticks=ticks))
        prefix='release-pictures'
    for case in cases:
        name,index,driver=case['name'],case['index'],case['driver']
        if last!=(driver,index):
            state=clock_state(driver,index)
            last=(driver,index)
        restore(state)
        start=snapshot(4096)
        frames=[]
        times=[]
        laps=[]
        last_lap=ram[0x10f9]
        if name=='five' and driver==0:clock_pixels=[]
        for t,key in enumerate(case['keys']+(['']*4 if name=='five' else [])):
            if t in case.get('ticks',[]):capture=folder/f'{pack}-clock-{t}.raw'
            if release_pictures and t in case['ticks']:capture=folder/f'{pack}-rescue-{index}-{t}.raw'
            run(1,key)
            capture=None
            x,y,v,d,h,*_=snapshot(4096)
            frames.append([word(0x38),word(0x34),clock_at(256),x,y,v,d,h,ram[0x10c1]-128,
                           ram[0x10f9]-128,word(0x1020),word(0x10ac),word(0x20)])
            if circuit:
                frames[-1].extend([signed(0x1022),signed(0x1024),signed(0x10b2),signed(0x10a8),signed(0x10aa),
                                   signed(0x10ee)+word(0x10ec)/65536,word(0x1068),word(0x10c0)&127])
            if maneuvers:frames[-1].extend([signed(0x101f),signed(0x1026)])
            if release_drive:
                sprites=[(x,(y+48)%256-48,t,p) for x,y,t,p in
                         (ram[i:i+4] for i in range(0x200,0x3c0,4))]
                frames[-1].extend([
                    next((y for x,y,t,p in sprites if x==97 and t==66 and p==106),None),
                    next((y for x,y,t,p in sprites if x==112 and t==128 and p&15==3),None)])
                if release_roster:
                    frames[-1].append([(x,y,t,p) for x,y,t,p in sprites if x in (112,128) and -32<y<112])
            if circuit_objects:
                slots=[[word(a+24),word(a+28),signed(a+31),word(a+40),word(a+106),signed(a+102)]
                       for a in range(0x1800,0x1a00,128)]
                frames[-1].extend([word(0x1f26),slots])
            if pipes:
                bank=[(word(i+24),word(i+28)) for i in range(0x1800,0x1a00,128)]
                frames[-1].extend([bank,signed(0x1022),signed(0x1024),signed(0x10b2),
                                   word(0x105e),word(0x1050),signed(0x10ee)+word(0x10ec)/65536,
                                   [signed(i+44) for i in range(0x1800,0x1a00,128)]])
            if ram[0x10f9]!=last_lap:
                last_lap=ram[0x10f9]
                laps.append(t)
                if last_lap>128:times.append(clock_at(0xf32+6*(last_lap-129)))
        if clock_pixels is not None:
            assert len(clock_pixels)==len(frames)
            (out/f'clock-hud-{pack}.bin').write_bytes(b''.join(clock_pixels))
            clock_pixels=None
        finish=clock_at(0x10f2) if word(0x10f6)!=65535 else None
        if name=='five':
            print(pack,driver,laps,finish,flush=True)
            if driver==0:
                run(340)
                capture=out/f'clock-result-{pack}.raw'
                run(1)
                capture=None
        runs.append(dict(**case,initial=start,frames=frames,laps=laps,times=times,finish=finish,
                         line=word(0x14a),map=word(0x124)))
    meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),mode='trial',cc=100)
    (out/f'{prefix}-{pack}.json').write_text(json.dumps(dict(**meta,runs=runs)))
    done()
    sys.exit(0)

if launch:
    # $38 reaches 337 on the first drive tick in all four modes. Start
    # recording at 157, before the first motor sample in the three seconds.
    def unlock_fast():
        # $85:87E0 reads $30:67F5. Set the progression flag only
        # in this fresh libretro save, then select 150 cc by pad.
        assert core.retro_get_memory_size(0)==2048
        sram=(c.c_ubyte*2048).from_address(core.retro_get_memory_data(0))
        sram[0x7f5]=(sram[0x7f5]&252)|1
        if cup_index:
            # $84:F669 reads the gold results for the first three cups.
            # $84:FC9A sums both result words for the save checksum.
            sram[0x7f2:0x7f6]=[1]*4
            sram[0x7f0:0x7f2]=[2,2]
    def prepare(mode,driver,cc):
        if mode in ('race','arena'):
            restore(title)
            tap();tap('D',20);tap();tap('D',20)
            if mode=='arena':tap('D',20)
            tap();tap()
            for _ in range(2):
                run(4,'B');run(10);run(4,'','B');run(90)
            tap('S',122)
            if mode=='arena':tap('D',25)
            tap('S',122)
            tap('S',85 if signal else 122)
            if not signal:tap('S',127)
        else:
            if mode=='cup':
                restore(title)
                if cc==2 or cup_index==3:unlock_fast()
                tap();tap();tap()
                for _ in range(cc):tap('D',22)
                tap();tap()
            else:restore(menu)
            if driver>=4:tap('D',20)
            for _ in range(driver%4):tap('R',16)
            for press in range(5 if mode=='cup' else 4):
                if press==3 and mode=='cup':
                    for _ in range(cup_index):tap('D',25)
                tap()
            tap('S',30 if signal else 100)
            if not signal:run(130 if mode=='cup' else 160)
        if signal:
            for _ in range(220):
                if word(0x38)==1 and word(0x1c04)==0xdc06:return save()
                run(1)
            raise AssertionError((mode,word(0x38),hex(word(0x1c04))))
        assert word(0x2c)==dict(cup=0,race=2,trial=4,arena=6)[mode]
        assert word(0x124)==(23 if mode=='arena' else ([7,18,13,11] if pack=='classic' else [7,2,12,9])[cup_index]),(pack,cup_index,word(0x124))
        assert word(0x1012)==2*[0,3,2,5,1,7,4,6][driver]
        if mode=='cup':assert word(0x30)==2*cc
        assert word(0x10b4)==[912,880,944,864][driver%4]+[-128,0,160][cc]
        assert 90<word(0x38)<=157
        run(157-word(0x38))
        return save()
    if '--gp-pad-scan' in sys.argv:
        assert cup_index==2 and pack=='classic'
        for cc in range(3):
            for driver in range(8):
                prepare('cup',driver,cc)
                run(179)
                assert word(0x38)==336
                seed=word(0x1f26)
                retained=[]
                for t in range(480):
                    run(1,'BL' if t%2 else 'BR')
                    assert word(0x38)==337+t
                    if word(0x20)!=(0x8200 if t%2 else 0x8100):retained.append(t)
                runs.append(dict(cc=cc,driver=driver,seed=seed,retained=retained))
        (out/'gp-pad-scan.json').write_text(json.dumps(runs),encoding='utf8')
        done()
        sys.exit(0)
    if '--gp-slalom' in sys.argv:
        assert not signal
        control='--gp-slalom-control' in sys.argv
        reserve='--gp-slalom-reserve' in sys.argv
        assert not (reserve and control)
        probe='--gp-slalom-probe' in sys.argv
        scan='--gp-force-scan' in sys.argv
        display_holdout='--gp-display-holdout' in sys.argv
        display_control=display_holdout or '--gp-display-control' in sys.argv
        load_trace='--gp-transfer-trace' in sys.argv
        if load_trace:
            assert scan and '--gp-force-irq' not in sys.argv
            transfers=[]
        if display_control:assert cup_index==2 and not (reserve or control or scan)
        scan_irq='--gp-force-irq' in sys.argv
        irq_check='--gp-force-check' in sys.argv
        profile_lines='--gp-line-profile' in sys.argv
        if profile_lines:
            assert scan_irq
            samples=[]
            early='--gp-early-lines' in sys.argv
        if irq_check:assert scan_irq
        if scan_irq:
            assert scan
            from kart95_irq import IrqProbe
            sampler=IrqProbe(rom,core.retro_serialize_size())
            interrupts=[]
        if scan:
            assert cup_index==2 and pack=='classic' and not (reserve or control)
            probe=True
        for cc in ((1,2) if cup_index==3 else (0,2)):
            for driver in range(8):
                if scan and (cc,driver)!=(2,5 if irq_check else 1):continue
                prepare('cup',driver,cc)
                run(179)
                assert word(0x38)==336
                start=save()
                for side,opposite in [('L','R'),('R','L')]:
                    for delay in (range(56,88) if scan else [64,80] if display_holdout else [67,86] if display_control else [73,89] if reserve else [69,101] if control else [75,95]):
                        restore(start)
                        grid=[word(j+18)//2 for j in range(4096,6144,256)]
                        seed=word(0x1f26)
                        actions=[(delay,'B'),(42,'B'+side+'r'),(23,'B'+opposite+'r'),(16,'B'),
                                 (27,'Y'+opposite),(58,'B'+opposite),(24,'B'+side),(63,'B')]
                        if reserve:
                            actions=[(delay,'B'),(38,'B'+side+'r'),(29,'B'+opposite+'r'),(12,'B'),
                                     (21,'Y'+opposite),(62,'B'+opposite),(34,'B'+side),(72,'B')]
                        frames=[]
                        if display_control:
                            actions=[(delay,'B'),(44,'B'+side+'r'),(19,'B'+opposite+'r'),(17,'B'),
                                     (26,'Y'+opposite),(55,'B'+opposite),(29,'B'+side),(64,'B')]
                        if display_holdout:
                            actions=[(delay,'B'),(41,'B'+side+'r'),(24,'B'+opposite+'r'),(14,'B'),
                                     (25,'Y'+opposite),(64,'B'+opposite),(23,'B'+side),(66,'B')]
                        if scan and not scan_irq and not load_trace:actions=actions[:2]
                        if irq_check:
                            actions=[(delay,'B'),(39,'B'+side+'r'),(26,'B'+opposite+'r'),(13,'B'),
                                     (24,'Y'+opposite),(61,'B'+opposite),(28,'B'+side),(62,'B')]
                        for count,key in actions:
                            for _ in range(count):
                                if load_trace and len(frames)>=149:break
                                if profile_lines:
                                    if early and len(frames) in (89,145):
                                        previous=save()
                                        last_keys=sum(1<<'BYsSUDLRAXlr'.index(k) for k in key)
                                    if len(frames) in (90,146):
                                        mask=sum(1<<'BYsSUDLRAXlr'.index(k) for k in key)
                                        samples.append((side,delay,len(frames),previous if early else save(),mask,last_keys if early else None))
                                    if len(frames)>146:break
                                elif scan_irq and (337+len(frames))%4==3:
                                    mask=sum(1<<'BYsSUDLRAXlr'.index(k) for k in key)
                                    registers=sampler.sample(save(),mask)
                                    interrupts.append([side,delay,len(frames),*registers])
                                run(1,key)
                                if load_trace:
                                    smoke=sum((ram[i+3]&63)==63 and ram[i+1]<112 for i in range(512,960,4))
                                    transfers.append([side,delay,len(frames),word(0x4a)//6,smoke])
                                assert word(0x38)==337+len(frames)
                                frames.append([snapshot(4096),word(0x20),
                                    [[word(j+24)+word(j+22)/65536,word(j+28)+word(j+26)/65536,
                                      word(j+230)//2+1,word(j+192)&127] for j in range(4096,6144,256)]])
                                if probe:
                                    # Diagnostic only. Projection scratch, driving style,
                                    # target, facing, engine force and speed after each step.
                                    frames[-1].append([word(0x18),signed(0x1c),
                                        [[signed(j+k) for k in (0xc8,0xfa,0x2a,0xee,0xea)]
                                         for j in range(4096,6144,256)]])
                        runs.append(dict(cc=cc,driver=driver,course=word(0x124),grid=grid,seed=seed,actions=actions,frames=frames))
        meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
        tag='gp-slalom-reserve' if reserve else 'gp-slalom-control' if control else 'gp-slalom'
        if scan:tag='gp-force-irq' if scan_irq else 'gp-force-scan'
        if irq_check:tag='gp-force-check'
        if load_trace:
            assert len(transfers)==64*149
            (out/'gp-transfer-trace.json').write_text(json.dumps(transfers))
            done()
            sys.exit(0)
        if display_control:tag='gp-display-holdout' if display_holdout else 'gp-display-control'
        if cup_index:tag+=f'-cup{cup_index}'
        if scan_irq:
            sampler.close()
            if profile_lines:
                # Sweep the end-of-budget IRQ on disposable copies only. Never
                # advance the reference emulator from a modified state.
                assert rom[0x8b84:0x8b89]==bytes.fromhex('a9 d3 8d 09 42')
                assert len(samples)==128
                if early:tag+='-early'
                for line in (range(8,108) if early else range(116,212)):
                    image=bytearray(rom)
                    if early:
                        # The previous field arms the first IRQ. Select an
                        # unused handler so the previous one still completes.
                        assert image[0x8bac:0x8bb1]==bytes.fromhex('02 85 d0 a9 6b')
                        image[0x8bac]=6
                        image[0x8bb0]=line
                    else:image[0x8b85]=line
                    for attempt in range(3):
                        probe=IrqProbe(image,core.retro_serialize_size(),early=early)
                        rows=[[side,delay,t,line,*probe.sample(state,keys,prev)] for side,delay,t,state,keys,prev in samples]
                        try:
                            probe.close()
                        except RuntimeError as err:
                            # A Windows handle error on process teardown invalidates
                            # this batch. Rerun the whole scanline in a fresh worker.
                            if attempt==2 or '0xc0000008' not in str(err):raise
                            continue
                        interrupts.extend(rows)
                        break
                (out/f'{tag}-{pack}-lines.json').write_text(json.dumps(interrupts))
                done()
                sys.exit(0)
            assert len(interrupts)==sum((len(r['frames'])+1)//4 for r in runs)
            (out/f'{tag}-{pack}-irq.json').write_text(json.dumps(interrupts))
        (out/f'{tag}-{pack}.json').write_text(json.dumps(dict(**meta,runs=runs)),encoding='utf8')
        print(pack,tag,len(runs))
        done()
        sys.exit(0)
    if rival_items:
        # Navigation is used only to drive the console pad. The comparison
        # replays the resulting bit stream without following the reference.
        import math
        def steer(last,cap,ahead=0,gain=10):
            x,y=word(0x1018),word(0x101c)
            # No navigation cell outside the 1024-square map. Release
            # the controller until the kart returns to the playfield.
            if x>=1024 or y>=1024:return '',signed(0x10a4)
            if ahead:
                # Read the navigation bearing ahead of the front axle.
                # Only the controller buttons change, never the kart state.
                x=max(0,min(1023,x+round(ahead*signed(0x1022)/768)))
                y=max(0,min(1023,y+round(ahead*signed(0x1024)/768)))
            cell=(x>>4)+(y>>4)*64
            bearing=signed(0x14000-1+cell)//256*256
            z=ram[0x10c0]&127
            heading=signed(0x10a4)
            delta=(bearing-heading+32768)%65536-32768
            if abs(delta)>12000:
                target=math.atan2(word(0x900+z*2)-x,y-word(0xa00+z*2))*32768/math.pi
                delta=(target-heading+32768)%65536-32768
            delta-=((heading-last+32768)%65536-32768)*gain
            turn='L' if delta<-512 else 'R' if delta>512 else ''
            return ('B' if word(0x10ea)<cap else '')+turn,heading
        def neighbor(offset):
            j=word(0x1000+offset)
            if not j:return []
            assert 0x1100<=j<=0x1780 and j%256==0,hex(j)
            return [j//256-16,word(j+18),word(j+16),signed(j+44),word(j+134),
                    word(j+24),word(j+28),word(j+172)]
        def rivals_frame():
            fields=[word(i) for i in range(0xfe6,0xff0,2)]
            objects=[]
            for j in range(0x1a00,0x1c00,128):
                if not word(j+18)&32768:continue
                objects.append([j,word(j+106),word(j+112),word(j+102),word(j+94),
                                *[signed(j+i)*256+ram[j+i-1] for i in (24,28,32)],
                                signed(j+34),signed(j+36),signed(j+38),word(j+16)])
            return [*fields,word(0x1f26),word(0x1f06),word(0x1010),word(0x10c0),
                    word(0x10ea),word(0x10e6)//2+1,word(0x1090),word(0x1092),
                    neighbor(148),neighbor(150),objects,
                    [word(j+134) for j in range(0x1100,0x1800,256)],
                    *snapshot(0x1000)[:3],word(0x10f9)&255,word(0x34),
                    [[word(j+24)*256+ram[j+23],word(j+28)*256+ram[j+27],signed(j+31),
                      signed(j+42),ram[j+192],word(j+172)] for j in range(0x1100,0x1800,256)],
                    [signed(0x1022),signed(0x1024),signed(0x10ee)+word(0x10ec)/65536,
                     signed(0x10a4),signed(0x10a2),signed(0x102a),signed(0x10b2),
                     signed(0x10a8),signed(0x10aa),word(0x10a6),word(0x10ac),
                     word(0x10c4),word(0x105e),word(0xe00),word(0x1068),signed(0x101f)]]
        if '--gp-blocks' in sys.argv:
            assert rival_fast and cup_index==3 and pack=='horizons'
            # From the normal grid, cross the line and stop on the
            # second lap. No position, timer or object state is written.
            prepare('cup',3,2)
            run(57);run(122,'B')
            seed=word(0x1f26)
            last=0
            samples=[]
            for t in range(3300):
                key,last=steer(last,920)
                if ram[0x10f9]>=129:key='Y'
                run(1,key)
                assert word(0x38)==337+t
                slots=[]
                for j in range(0x1800,0x1a00,128):
                    assert word(j+4)==0xe18b
                    slots.append([word(j+24),word(j+28),signed(j+31),signed(j+95),
                                  signed(j+102),word(j+104),word(j+106)])
                samples.append([key,word(0x10c0),word(0xd34)//2,word(0x1f26),slots])
            assert ram[0x10f9]==129
            (out/'gp-blocks-horizons.json').write_text(json.dumps(dict(pack=pack,crc=hex(zlib.crc32(rom)),
                core=info.name.decode()+' '+info.version.decode(),seed=seed,frames=samples),separators=(',',':')))
            print(pack,len(samples),min(q[4][0][3] for q in samples))
            done()
            sys.exit(0)
        if gp_jobs:
            # Separate read-only capture, never consumed by race logic.
            cases=[]
            if job_rivals:
                selections=[('rivals',7),('rivals-check',6)] if pack=='classic' else [('rivals-check',1),('rivals-control',0)]
            else:
                assert pack=='horizons'
                selections=[('coast-check',0),('coast-check',1),('coast-verify',4)]
            def read_jobs():
                return [[signed(j+238),ram[j+200],signed(j+250),signed(j+46),signed(j+44),word(j+6)]
                        for j in range(0x1100,0x1800,256)]
            for series,driver in selections:
                source=json.loads((out/f'gp-{series}-{pack}.json').read_text())
                assert source['crc']==hex(zlib.crc32(rom))
                sample=source['runs'][driver]
                prepare('cup',driver,sample['cc'])
                run(179+source['first'])
                run(-source['first'],'B')
                jobs=[]
                stalls=[]
                for t,key in enumerate(sample['keys']):
                    run(1,key)
                    while word(0x38)==336+t:
                        stalls.append(t)
                        assert len(stalls)<=len(sample['stalls'])
                        jobs[-1]=read_jobs()
                        run(1,key)
                    assert word(0x38)==337+t
                    assert list(snapshot(0x1000)[:3])==sample['frames'][t][17:20]
                    jobs.append(read_jobs())
                assert stalls==sample['stalls']
                cases.append(dict(series=series.removeprefix('coast-'),driver=driver,jobs=jobs))
            name=f'gp-jobs-rivals-{pack}.json' if job_rivals else 'gp-jobs-horizons.json'
            (out/name).write_text(json.dumps(cases,separators=(',',':')))
            done()
            sys.exit(0)
        if '--gp-bonus' in sys.argv:
            # Isolate the finish routine. Only the heat index and prior
            # placements in work RAM change. Never patch the ROM or finish rank.
            assert gp_coast_fast and not cup_index
            samples=[]
            boundary=4 if pack=='classic' else 7
            for place,driver,cc,hold,cap in [
                (1,1,0,121,786) if pack=='classic' else (1,5,0,121,802),
                (4,3,0,123,800) if pack=='classic' else (7,1,1,123,831)
            ]:
                prepare('cup',driver,cc)
                run(336-hold-157)
                run(hold,'B')
                keys=[]
                last=0
                for tick in range(12500):
                    if tick%120==0:
                        checkpoint=save()
                        keys=[]
                    key,last=steer(last,cap)
                    keys.append(key)
                    run(1,key)
                    if ram[0x10f9]==133:break
                assert ram[0x10f9]==133 and word(0x10e6)==2*(place-1)
                other=boundary if place==1 else 1
                for history in [[],[place,other],[place,place],[place,other,place],[place,other,place,other]]:
                    restore(checkpoint)
                    ram[0x152]=len(history)
                    for j,rank in enumerate(history):ram[0x1f3a+j]=2*(rank-1)
                    start=word(0x154)
                    for key in keys:run(1,key)
                    assert ram[0x10f9]==133 and word(0x10e6)==2*(place-1)
                    flag=word(0x1064)
                    changes=[]
                    previous=start
                    for age in range(1,901):
                        run(1)
                        if word(0x154)!=previous:
                            previous=word(0x154)
                            changes.append([age,previous])
                    samples.append(dict(history=history,place=place,start=start,flag=flag,changes=changes,after=previous))
                    print(pack,history,place,flag,changes,flush=True)
            (out/f'gp-bonus-{pack}.json').write_text(json.dumps(samples))
            done()
            sys.exit(0)
        control_castle='--gp-castle-control' in sys.argv
        validation=next((k for k in ('validation','reserve','reserve2') if '--gp-irq-'+k in sys.argv),None)
        irq_validation=validation is not None
        irq_check='--gp-irq-check' in sys.argv or irq_validation
        assert not (irq_check and control_castle)
        irq_audit=irq_check or '--gp-irq' in sys.argv
        projection_audit='--gp-projection' in sys.argv or irq_audit
        lap_audit='--gp-laps' in sys.argv
        alternative='--gp-road-alt' in sys.argv
        fresh_cup='--gp-road-check' in sys.argv or alternative
        repeat_items='--gp-repeat-items' in sys.argv
        if repeat_items:assert fresh_cup and cup_index==0 and '--gp-panel-audit' in sys.argv
        repeat_control=next((k for k in ('coast','right','lift','straight') if '--gp-repeat-'+k in sys.argv),None)
        if repeat_control:assert repeat_items and alternative and pack=='horizons'
        road_series='gp-road-alt' if alternative else 'gp-road-check'
        cup_probe='--gp-cup-probe' in sys.argv
        if cup_probe:assert extra_road and cup_index==2
        if extra_road:
            assert not alternative and not irq_audit
            road_series=f'gp-road-cup{cup_index}'
            if cup_probe:road_series+='-probe'
        branches={'queue':(3,3054,3240),'crowd':(4,5020,5210),'load':(5,2740,2890)}
        branch_tag=next((k for k in branches if '--gp-'+k+'-check' in sys.argv),None)
        load_check=branch_tag is not None
        if load_check:
            assert fresh_cup and not alternative and pack=='classic' and not irq_audit
            branch_run,branch_start,branch_end=branches[branch_tag]
            controls=json.loads((out/f'gp-road-check-classic-{branch_run}.json').read_text())['keys']
        if fresh_cup:
            assert not (control_castle or irq_check or '--gp-projection' in sys.argv or lap_audit)
            projection_audit=False
        complete=control_castle or projection_audit or lap_audit or fresh_cup or '--gp-complete' in sys.argv
        if '--gp-block-order' in sys.argv:
            assert complete and not fresh_cup
            irq_audit=False
        if '--gp-series' in sys.argv or complete:
            assert gp_coast_fast and (not cup_index or extra_road)
            driver=1 if pack=='classic' else 5
            road_cc=1 if cup_index==3 else 0
            prepare('cup',driver,road_cc)
            karts=range(4096,6144,256)
            if complete:
                plan=[(0,786,10),(0,786,10),(36,820,7),(32,900,5),(44,810,7)]
                if extra_road:
                    plan=[(28,825,7)]*5
                elif pack=='horizons':
                    plan=[(0,802,10),(12,850,8)]+[(13,670,8)]*3
                    routes=json.loads((out/'gp-complete-lines.json').read_text())
                def controller(last,idx):
                    ahead,cap,gain=plan[heat]
                    if alternative:cap+=[-6,-6,4,-4,-4][heat] if number==heat else 0
                    elif fresh_cup:cap+=[-12,10,-8,12,8][heat]
                    if control_castle and heat==3:cap=780 if pack=='classic' else 686
                    if irq_check and heat==3:cap=800 if pack=='classic' else 678
                    if irq_validation and heat==3:
                        cap={'validation':(815,690),'reserve':(792,682),'reserve2':(824,698)}[validation][int(pack=='horizons')]
                    if not extra_road and pack=='horizons' and heat>=2:
                        line=routes[heat]
                        x,y=word(0x1018),word(0x101c)
                        heading=signed(0x10a4)
                        def dist(i):
                            u,v=line[i%len(line)]
                            return (u-x)**2+(v-y)**2
                        idx=min(range(idx-5,idx+10),key=dist)%len(line)
                        if dist(idx)>96**2:idx=min(range(len(line)),key=dist)
                        u,v=line[(idx+ahead)%len(line)]
                        target=math.atan2(u-x,y-v)*32768/math.pi
                        delta=(target-heading+32768)%65536-32768
                        delta-=((heading-last+32768)%65536-32768)*gain
                        last=heading
                        key=('B' if word(0x10ea)<cap else '')+('L' if delta<-512 else 'R' if delta>512 else '')
                        return key,last,idx
                    key,last=steer(last,cap,ahead,gain)
                    return key,last,idx
            def series_frame():
                frame=rivals_frame()
                if complete:
                    frame.append([[word(j+24),word(j+28),signed(j+31),signed(j+102),word(j+104),word(j+106)] for j in range(0x1800,0x1a00,128)])
                frame.append([[word(j+200),signed(j+238),signed(j+250),signed(j+44),signed(j+46),
                               word(j+6),word(j+230)//2+1,signed(j+34),signed(j+36),word(j+234)]
                              for j in karts])
                frame.append([word(0x1094),word(0x1090),word(0x1092)])
                return frame
            def ranks():return [word(j+230)//2+1 for j in karts]
            def scores():return [word(j+240) for j in karts]
            def board():return [(word(0xf70+i)-4096)//256 for i in range(0,16,2)]
            records=[]
            heat=0
            for number in range(9):
                reset_seed=word(0x1f26)
                school_heat=fresh_cup and pack=='horizons' and (not extra_road and heat==4 or cup_probe and heat==1)
                if school_heat:
                    school_start=[]
                for _ in range(600):
                    if word(0x38)==215:break
                    if school_heat:
                        school_start.append([word(0x38),word(0x34),word(0x1f26),word(0x1818),word(0x181c),signed(0x181f),signed(0x1826)])
                    run(1)
                if school_heat:
                    (out/f'{road_series}-{pack}-{number}-pan.json').write_text(json.dumps(school_start))
                countdown=[]
                for _ in range(121):
                    run(1,'B')
                    countdown.append('B' if word(32)&32768 else '')
                assert word(0x38)==336
                row=dict(heat=heat,course=word(0x124),start=word(0x154),grid=ranks(),
                         drivers=[word(j+18)//2 for j in karts],xy=[[word(j+24),word(j+28)] for j in karts],
                         total=scores(),board=board(),seed=word(0x1f26),keys=[],frames=[],pads=[],stalls=[],initial=rivals_frame())
                if complete:row['countdown']=countdown
                if cup_probe:row['projection']=[]
                if cup_probe and school_heat:row['lowerSchool']=[]
                if fresh_cup:
                    row['cc']=road_cc
                    if number and word(0x124)==11:row['resetSeed']=reset_seed
                    row['priority']=[word(j+0xda) for j in karts]
                    if heat==3 and (irq_audit or '--gp-contact-locks' in sys.argv):row['locks']=[]
                    if school_heat:row['school']=[]
                    print('grid',number,row['grid'],row['priority'],flush=True)
                if projection_audit and heat==3:projection_rows=[]
                school_probe=None
                if 'school' in row and '--fish-anchors' in sys.argv:
                    from kart95_irq import IrqProbe
                    school_probe=IrqProbe(rom,core.retro_serialize_size(),fish=True)
                    row['jumps']=[]
                if irq_audit and heat==3:
                    from kart95_irq import IrqProbe
                    irq_probe=IrqProbe(rom,core.retro_serialize_size())
                    irq_rows=[]
                def race_field(key):
                    if school_probe and any(signed(j+31)<0 for j in range(0x1800,0x1a00,128)):
                        keys=sum(1<<'BYsSUDLRAXlr'.index(k) for k in key)
                        row['jumps'].append([tick,*school_probe.sample(save(),keys)])
                    if irq_audit and heat==3:
                        keys=sum(1<<'BYsSUDLRAXlr'.index(k) for k in key)
                        probe=irq_probe.sample(save(),keys)
                    run(1,key)
                    if irq_audit and heat==3:
                        irq_rows.append([tick,*probe[:-1],word(0x34),word(0x38),word(0xe8c),probe[-1]])
                if lap_audit or fresh_cup:
                    row['crossings']=[]
                    previous=None
                last=idx=0
                if fresh_cup and '--gp-panel-audit' in sys.argv:
                    panel_rows=[]
                    panel_tiles=struct.unpack_from('<9H',rom,0x1b320)
                for tick in range(12500):
                    if tick==6320 and '--gp-map-scan' in sys.argv:
                        assert repeat_items and alternative and pack=='horizons' and not repeat_control
                        offset=8 if '--gp-map-holdout' in sys.argv else 4 if '--gp-map-validation' in sys.argv else 0
                        from kart95_irq import IrqProbe
                        audit=IrqProbe(rom,core.retro_serialize_size())
                        origin=save()
                        samples=[]
                        try:
                            for action in ('L','B','BR'):
                                for duration in range(13):
                                    if not duration and action!='L':continue
                                    restore(origin)
                                    heading,route=last,idx
                                    sample=dict(action=action,duration=duration,keys=[],frames=[],stalls=[])
                                    for n in range(6320,6370):
                                        key,heading,route=controller(heading,route)
                                        if 6320+offset<=n<6320+offset+duration:key=action
                                        if n==6357:
                                            mask=sum(1<<'BYsSUDLRAXlr'.index(k) for k in key)
                                            sample['irq']=audit.sample(save(),mask)
                                        run(1,key)
                                        while word(0x38)==336+n:
                                            assert len(sample['stalls'])<50
                                            sample['stalls'].append(n)
                                            sample['frames'][-1]=series_frame()
                                            run(1,key)
                                        assert word(0x38)==337+n,(action,duration,n,word(0x38))
                                        sample['keys'].append(key)
                                        sample['frames'].append(series_frame())
                                    samples.append(sample)
                        finally:
                            audit.close()
                        filename={0:'gp-map-scan.json',4:'gp-map-validation.json',8:'gp-map-holdout.json'}[offset]
                        (out/filename).write_text(json.dumps(samples,separators=(',',':')))
                        print('Rear view branches',len(samples))
                        done()
                        sys.exit(0)
                    if load_check and number==branch_run and tick==branch_start:
                        # Independent controller branches before the hit. Replay
                        # only the prefix held in memory, never patch kart RAM.
                        from kart95_irq import IrqProbe
                        probe=IrqProbe(rom,core.retro_serialize_size())
                        origin=save()
                        trials=[('base','',0),('left','BL',4),('right','BR',4),
                                ('coast','',8),('wide','BR',12),('tight','BL',12)]
                        trials.extend((f'{key}{length}',key,length)
                                      for key in ('BL','BR') for length in (2,6,10))
                        if '--gp-odd-turns' in sys.argv:
                            trials=[(f'{key}{length}',key,length)
                                    for key in ('BL','BR') for length in (1,3,5,7,9,11)]
                        if '--gp-lift-turns' in sys.argv:
                            first_length=1 if '--gp-odd-turns' in sys.argv else 2
                            trials=[(f'{key}{length}',key,length)
                                    for key in ('L','R') for length in range(first_length,13,2)]
                        finish_trials='--gp-branch-finish' in sys.argv
                        if finish_trials:
                            selected=sys.argv[sys.argv.index('--gp-branch-finish')+1].split(',')
                            trials=[trial for trial in trials if trial[0] in selected]
                            assert len(trials)==len(selected)
                        for label,turn,duration in trials:
                            restore(origin)
                            sample={**row,'pads':row['pads'][:],'frames':row['frames'][:],'rows':[],'stalls':[],'branch':tick}
                            assert not row['stalls']
                            for n in range(tick,branch_end):
                                key=turn if n<tick+duration else controls[n]
                                while True:
                                    keys=sum(1<<'BYsSUDLRAXlr'.index(k) for k in key)
                                    values=probe.sample(save(),keys)
                                    run(1,key)
                                    sample['rows'].append([n,*values[:-1],word(0x34),word(0x38),word(0xe8c),values[-1]])
                                    if word(0x38)==337+n:break
                                    assert word(0x38)==336+n and len(sample['stalls'])<32
                                    sample['frames'][-1]=series_frame()
                                    sample['stalls'].append(n)
                                sample['pads'].append(''.join(k for k,bit in zip('BLR',[0x8000,0x200,0x100]) if word(32)&bit))
                                sample['frames'].append(series_frame())
                            if finish_trials:
                                # Resume steering from the actual console state. Preserve the
                                # short recording separately, including its original IRQ trace.
                                pictures=('--gp-branch-pictures' in sys.argv and branch_tag=='load' and label=='BR1')
                                if pictures:
                                    (out/'pairs').mkdir(exist_ok=True)
                                    sample['line_pixels']={}
                                    sample['hoist_coins']={}
                                    sample['ticks']=[9291,9298,9300,9308,9320,9334,9346,9354,9364,9372,9380,9412,9450,9492]
                                sample['keys']=row['keys'][:]+[turn]*duration+controls[tick+duration:branch_end]
                                sample['crossings']=row['crossings'][:]
                                heading,route=signed(0x10a4),idx
                                def branch_step(n,key):
                                    audit='--gp-branch-irq' in sys.argv
                                    if audit:
                                        keys=sum(1<<'BYsSUDLRAXlr'.index(k) for k in key)
                                        values=probe.sample(save(),keys)
                                    run(1,key)
                                    if audit:
                                        sample['rows'].append([n,*values[:-1],word(0x34),word(0x38),word(0xe8c),values[-1]])
                                for n in range(branch_end,20000):
                                    if n==6797 and '--gp-clip-check' in sys.argv and branch_tag=='load' and label=='right':
                                        # Vary only the buttons before the two block rows separate.
                                        saved=save()
                                        checks=[]
                                        for button,length in [('BL',0)]+[(k,d) for d in (2,6,1,3,4,5,7,8) for k in ('B','BR','')]:
                                            restore(saved)
                                            clip=dict(button=button,length=length,start=n,frames=[],pads=[],stalls=[])
                                            for tick_id in range(n,n+104):
                                                pad=button if tick_id<n+length else 'BL'
                                                run(1,pad)
                                                while word(0x38)==336+tick_id:
                                                    assert clip['frames'] and len(clip['stalls'])<32
                                                    clip['frames'][-1]=series_frame()
                                                    clip['stalls'].append(tick_id)
                                                    run(1,pad)
                                                assert word(0x38)==337+tick_id
                                                clip['pads'].append(''.join(k for k,bit in zip('BLR',[0x8000,0x200,0x100]) if word(32)&bit))
                                                clip['frames'].append(series_frame())
                                            checks.append(clip)
                                        restore(saved)
                                        (out/'gp-clip-check.json').write_text(json.dumps(checks,separators=(',',':')))
                                    key,heading,route=controller(heading,route)
                                    sample['keys'].append(key)
                                    if pictures and n in sample['ticks']:
                                        capture=out/'pairs'/f'{pack}-gp-hoist-{n}.raw'
                                    if pictures and 9291<=n<=9450:hoist_column=[]
                                    branch_step(n,key)
                                    while word(0x38)==336+n:
                                        assert len(sample['stalls'])<500
                                        sample['frames'][-1]=series_frame()
                                        sample['stalls'].append(n)
                                        key,heading,route=controller(heading,route)
                                        branch_step(n,key)
                                    capture=None
                                    if hoist_column is not None:
                                        sample['line_pixels'][n]=hoist_column[-1]
                                        hoist_column=None
                                    assert word(0x38)==337+n
                                    if pictures and n>=9200:sample['hoist_coins'][n]=word(0xe00)
                                    sample['frames'].append(series_frame())
                                    sample['pads'].append(''.join(k for k,bit in zip('BLR',[0x8000,0x200,0x100]) if word(32)&bit))
                                    counters=[[ram[j+0xc1]-128,ram[j+0xf9]-128] for j in karts]
                                    if counters!=sample['crossings'][-1][1]:
                                        sample['crossings'].append([n,counters])
                                    if ram[0x10f9]==133:break
                                assert ram[0x10f9]==133
                                sample.update(finish=word(0x38),line=ranks())
                            print(label,sample['stalls'],flush=True)
                            suffix='-finish' if finish_trials else ''
                            (out/f'gp-{branch_tag}-{label}{suffix}.json').write_text(json.dumps(sample,separators=(',',':')))
                        probe.close()
                        done()
                        sys.exit(0)
                    if complete:key,last,idx=controller(last,idx)
                    else:key,last=steer(last,786 if pack=='classic' else 802)
                    if repeat_items:
                        # Independent inputs before the rear-to-map transition.
                        if repeat_control=='coast' and 6320<=tick<6326:key='L'
                        if repeat_control=='right' and 6320<=tick<6323:key='BR'
                        if repeat_control=='lift' and 6320<=tick<6323:key='L'
                        if repeat_control=='straight' and 6320<=tick<6325:key='B'
                        # Request the first usable field. The alternate run also
                        # stops the roulette early with a separate button edge.
                        status=word(0xd70)>>12
                        if status==12 or alternative and status==10 and signed(0xd78)==176:
                            key+='A'
                    row['keys'].append(key)
                    race_field(key)
                    while word(0x38)==336+tick:
                        assert tick and len(row['stalls'])<500
                        row['frames'][-1]=series_frame()
                        row['stalls'].append(tick)
                        if complete:key,last,idx=controller(last,idx)
                        race_field(key)
                    assert word(0x38)==337+tick
                    row['frames'].append(series_frame())
                    if fresh_cup and '--gp-panel-audit' in sys.argv:
                        top=word(0xc26)
                        panel_rows.append([word(0x1f26),word(0x1ee4)//2,word(0xe00),
                                           word(0xd70),signed(0xd78),ram[0xd7c],word(0xd74),
                                           panel_tiles.index(top) if top in panel_tiles else -1])
                    if heat==3 and '--gp-block-order' in sys.argv:
                        # The lower viewport has its own four linked slots.
                        ptr=0xc4
                        order=[]
                        for _ in range(4):
                            ptr=word(ptr+2)
                            assert ptr in range(0x1840,0x1a00,128)
                            order.append((ptr-0x1840)//128)
                        assert word(ptr+2)==0xc4
                        row.setdefault('lower',[]).append([word(0x1858),word(0x185c),*order])
                    if 'locks' in row:
                        row['locks'].append([[word(j+offset) for offset in (0x50,0x52,0x5a,0x5c,0x5e,0xa0)] for j in karts])
                    if 'school' in row:
                        row['school'].append([[word(j+24)*256+ram[j+23],word(j+28)*256+ram[j+27],
                            signed(j+34),signed(j+36),word(j+40),word(j+42)] for j in range(0x1800,0x1a00,128)])
                    if cup_probe:
                        row['projection'].append([word(0x18),signed(0x1c),word(0x1094),word(0x1096),word(0x1090),word(0x1092)])
                        if school_heat:
                            row['lowerSchool'].append([[word(j+24),word(j+28),word(j+40),word(j+42)] for j in range(0x1840,0x1a00,128)])
                    if projection_audit and heat==3:
                        projection_rows.append([word(0x18),signed(0x1c),word(0x1ef8),word(0x1efc),
                                                word(0x1094),word(0x11c8),word(0x105e),word(0x1090),word(0x1096)])
                    if lap_audit or fresh_cup:
                        counters=[[ram[j+0xc1]-128,ram[j+0xf9]-128] for j in karts]
                        if counters!=previous:
                            row['crossings'].append([tick,counters])
                            previous=counters
                    row['pads'].append(''.join(k for k,bit in zip('BYLRA' if repeat_items else 'BYLR',[0x8000,0x4000,0x200,0x100,0x80]) if word(32)&bit))
                    if ram[0x10f9]==133:break
                assert ram[0x10f9]==133
                if school_probe:school_probe.close()
                finish=word(0x38)
                row.update(finish=finish,line=ranks())
                if repeat_items:
                    row['panels']=panel_rows
                    suffix=repeat_control or ('early' if alternative else 'auto')
                    (out/f'gp-repeat-{pack}-{suffix}.json').write_text(json.dumps(row,separators=(',',':')))
                    print(pack,suffix,finish,[i for i,k in enumerate(row['pads']) if 'A' in k],flush=True)
                    done()
                    sys.exit(0)
                if 'lower' in row:
                    source=validation or ('check' if irq_check else 'control' if control_castle else 'complete')
                    (out/f'gp-block-order-{source}-{pack}.json').write_text(json.dumps(
                        dict(course=row['course'],pads=row['pads'],rows=row['lower']),separators=(',',':')))
                    done()
                    sys.exit(0)
                if fresh_cup and irq_audit and heat==3:
                    irq_probe.close()
                    (out/f'{road_series}-{pack}-{number}-irq.json').write_text(json.dumps(
                        dict(course=row['course'],pads=row['pads'],rows=irq_rows,stalls=row['stalls']),
                        separators=(',',':')))
                elif projection_audit and heat==3:
                    series='control' if control_castle else 'complete'
                    if irq_audit:
                        irq_probe.close()
                        if irq_check:
                            series=validation or 'check'
                            (out/f'gp-projection-{series}-{pack}.json').write_text(json.dumps(
                                dict(course=row['course'],pads=row['pads'],rows=projection_rows),separators=(',',':')))
                            source=validation+'-source' if irq_validation else 'source'
                            (out/f'gp-irq-{source}-{pack}.json').write_text(json.dumps(
                                dict(driver=driver,runs=[row]),separators=(',',':')))
                        (out/f'gp-irq-{series}-{pack}.json').write_text(json.dumps(
                            dict(course=row['course'],pads=row['pads'],rows=irq_rows,stalls=row['stalls']),
                            separators=(',',':')))
                        done()
                        sys.exit(0)
                    (out/f'gp-projection-{series}-{pack}.json').write_text(json.dumps(
                        dict(course=row['course'],pads=row['pads'],rows=projection_rows),separators=(',',':')))
                    done()
                    sys.exit(0)
                if lap_audit or fresh_cup:
                    def stamp(addr):
                        return (int('%x'%word(addr+4))*60+int('%x'%word(addr+2)))*10000+int('%x'%word(addr))
                    row['times']=[stamp(0xf32+6*i) for i in range(5)]
                    if lap_audit:del row['frames']
                if control_castle and heat==3:
                    # Same Cup start and three preceding heats. Keep the
                    # fourth race even when the new inputs miss qualification.
                    (out/f'gp-castle-control-{pack}.json').write_text(json.dumps(dict(driver=driver,runs=[row]),separators=(',',':')))
                    print('control',pack,finish,row['line'],row['stalls'],flush=True)
                    done()
                    sys.exit(0)
                minimum=row['start']
                if fresh_cup:tail=[]
                for age in range(4000):
                    run(1,'S' if age>940 and age%80<3 else '')
                    if fresh_cup and age<=940:
                        tail.append([word(0x38),word(0x34),[
                            [word(j+24)*256+ram[j+23],word(j+28)*256+ram[j+27],
                             word(j+230)//2+1,word(j+200),signed(j+238),signed(j+250),
                             signed(j+34),signed(j+36),word(j+234),ram[j+249]-128,word(j+16)]
                            for j in karts]])
                    minimum=min(minimum,word(0x154))
                    if age==240:row.update(coast=ranks())
                    if age==940:row.update(result=ranks(),points=scores(),standing=board())
                    if complete and age==1400:row.update(points=scores(),standing=board(),after=word(0x154))
                    if word(0x38)<500:break
                row.update(minimum=minimum,elapsed=age+1)
                records.append(row)
                print(pack,number,heat,row['grid'],row['result'],row['points'],row['standing'],minimum,flush=True)
                if fresh_cup and '--gp-panel-audit' in sys.argv:
                    (out/f'{road_series}-{pack}-{number}-panels.json').write_text(json.dumps(
                        dict(course=row['course'],pads=row['pads'],rows=panel_rows),separators=(',',':')))
                    records.clear()
                elif load_check:
                    records.clear()
                elif fresh_cup:
                    (out/f'{road_series}-{pack}-{number}-tail.json').write_text(json.dumps(tail,separators=(',',':')))
                    (out/f'{road_series}-{pack}-{number}.json').write_text(json.dumps(row,separators=(',',':')))
                    records.clear()
                elif complete:
                    assert minimum==row['start'] and 'after' in row
                    print('scored',row['after'],len(row['stalls']),flush=True)
                if minimum==0:break
                if minimum==row['start']:heat+=1
                if heat==5:break
            if fresh_cup:
                assert heat==5 or minimum==0
                done()
                sys.exit(0)
            series='gp-laps' if lap_audit else 'gp-complete' if complete else 'gp-series'
            (out/f'{series}-{pack}.json').write_text(json.dumps(dict(driver=driver,runs=records),separators=(',',':')))
            done()
            sys.exit(0)
        retry_control='--gp-retry-control' in sys.argv
        retry_clock='--gp-retry-clock' in sys.argv or retry_control
        if '--gp-retries' in sys.argv or retry_clock:
            assert gp_coast_fast and not cup_index
            prepare('cup',0,2)
            records=[]
            for attempt in range(4):
                while word(0x38)<215:run(1)
                run(121,'B')
                assert word(0x38)==336
                seed=word(0x1f26)
                start=word(0x154)
                assert start==4-attempt
                grid=[word(j+18)//2 for j in range(4096,6144,256)]
                last=0
                keys=[]
                for _ in range(12500):
                    key,last=steer(last,913)
                    keys.append(key)
                    run(1,key)
                    if ram[0x10f9]==133:break
                assert ram[0x10f9]==133 and word(0x10e6)==14
                finish=word(0x38)
                probes=[]
                edges=[]
                if retry_clock:
                    state=save()
                    if retry_control:
                        # Independent one-field presses on the two middle
                        # retries and the final rank-out. No repeated input.
                        for edge in ((612,837) if start==1 else (473,512,701)):
                            restore(state)
                            changes=[]
                            previous=start
                            freeze=None
                            for tick in range(1,901):
                                run(1,'S' if tick==edge else '')
                                if word(0x154)!=previous:
                                    previous=word(0x154)
                                    changes.append([tick,previous])
                                if word(0x38)<finish+tick:
                                    freeze=tick
                                    break
                            edges.append([edge,changes,freeze])
                    elif attempt in (0,3):
                        run(455)
                        window=save()
                        delays=range(25,41) if start>1 else range(98,112)
                        for delay in (*delays,90,141):
                            restore(window)
                            run(delay-1)
                            run(1,'B')
                            spent=None
                            for tick in range(455+delay,800):
                                if word(0x154)!=start and spent is None:spent=tick
                                if word(0x38)<finish+tick:break
                                run(1)
                            edges.append([455+delay,spent if start>1 else None,tick if tick<799 else None])
                        print('edges',attempt,edges,flush=True)
                    for button in (() if retry_control else ('','S','B','held')):
                        restore(state)
                        events=[]
                        previous=None
                        for tick in range(1,2401):
                            run(1,'B' if button=='held' else button if tick%12==1 else '')
                            now=[word(0x154),word(0x38)-finish-tick,
                                 [word(j+230)//2+1 for j in range(4096,6144,256)]]
                            if now!=previous:
                                events.append([tick,*now])
                                previous=now
                            if word(0x38)<finish:break
                        probes.append(dict(button=button,events=events,elapsed=tick))
                        print(pack,attempt,button,tick,events[:3],events[-1],flush=True)
                    restore(state)
                minimum=start
                for age in range(2400):
                    run(1,'S' if age>=940 and age%80<3 else '')
                    minimum=min(minimum,word(0x154))
                    if word(0x38)<finish:break
                assert age<2399
                records.append(dict(attempt=attempt+1,start=start,grid=grid,place=8,finish=finish,seed=seed,
                                    minimum=minimum,after=word(0x154),elapsed=age+1,keys=keys))
                if retry_clock:records[-1].update(probes=probes,edges=edges)
                print(pack,attempt+1,start,minimum,word(0x154),age+1,flush=True)
            prefix='gp-retry-control' if retry_control else 'gp-retry-clock' if retry_clock else 'gp-retries'
            (out/f'{prefix}-{pack}.json').write_text(json.dumps(records,separators=(',',':')))
            done()
            sys.exit(0)
        for driver in range(8):
            if gp_coast:
                cc=(1 if gp_coast_check else 0)^(1-(driver//2)%2)
                cap=(829 if cc else 794)+driver*2 if not gp_coast_check else (828 if cc else 782)+driver*4
                hold=121 if gp_coast_check else 123
                if gp_coast_probe:
                    cc=1-((driver^(driver>>1))&1)
                    cap=(843 if cc else 791)-driver*2
                    hold=120
                if gp_coast_verify:
                    cc=driver%2
                    cap=(818 if cc else 801)+driver
                    hold=119
                if gp_coast_fast:
                    cc=2
                    cap=913+driver*4
                    hold=121
            elif rival_fast:
                cc=2
                cap=965-driver*5 if fast_check else 896+driver*8
                hold=120 if fast_check else 122
                if fast_audit:
                    cap=874+driver*3
                    hold=125
            elif rival_contact:
                cc=(driver^(driver>>1))&1
                cap=(847 if cc else 775)+driver*3
                hold=122
            elif rival_margin:
                cc=1-(driver//2)%2
                cap=(829 if cc else 794)+driver*2
                hold=123
            elif rival_audit:
                cc=(driver//2)%2
                cap=(836 if cc else 785)+driver*3
                hold=124
            elif rival_holdout:
                cc=1-driver%2
                cap=(857 if cc else 797)-driver*4
                hold=126
            elif rival_control:
                cc=driver%2
                cap=(815 if cc else 746)+driver*5
                hold=125
            else:
                cc=0 if rival_check else 1
                cap=770+driver*8 if rival_check else 860
                hold=127
            prepare('cup',driver,cc)
            grid=[word(j+18)//2 for j in range(4096,6144,256)]
            run(179-hold)
            run(hold,'B')
            assert word(0x38)==336
            initial=rivals_frame()
            def mole_slots():
                return [[word(a+24),word(a+28),signed(a+31),word(a+40),word(a+106),signed(a+102)]
                        for a in range(0x1800,0x1a00,128)]
            has_moles=(cup_index,pack) in ((3,'classic'),(1,'horizons'))
            if has_moles:initial.append(mole_slots())
            ice=cup_index==2 and pack=='horizons'
            if ice:
                floor=bytes(ram[0x10000:0x14000])
                blocks=[i for i,tile in enumerate(floor) if tile==122]
                assert blocks
                prior=[122]*len(blocks)
            keys=[]
            pads=[]
            stalls=[]
            frames=[]
            last=0
            finish_tick=None
            views=(7,4,1) if pack=='classic' else (3,2,4)
            shots=[5,24,66,100,200] if gp_coast and not gp_coast_fast and not gp_coast_probe and not gp_coast_check and driver in views else []
            if shots:(out/'pairs').mkdir(exist_ok=True)
            for t in range(2100 if cup_index else 11000 if gp_coast or rival_fast else 5300):
                key,last=steer(last,cap)
                if gp_coast and finish_tick is None and ram[0x10f9]==132:pcm=bytearray()
                if finish_tick is not None:key='Y' if gp_coast_verify else 'BL' if gp_coast_probe else 'BR' if gp_coast_check else ''
                if finish_tick is not None and t-finish_tick in shots:
                    capture=out/'pairs'/f'{pack}-gp-coast-{driver}-{t}.raw'
                run(1,key)
                capture=None
                while word(0x38)==336+t:
                    assert t>0 and len(stalls)<500
                    frames[-1]=rivals_frame()
                    stalls.append(t)
                    run(1,key)
                assert word(0x38)==337+t
                keys.append(key)
                pads.append(''.join(k for k,bit in zip('BYLR',[0x8000,0x4000,0x200,0x100]) if word(32)&bit))
                frames.append(rivals_frame())
                if ice:
                    # Only record changed tiles, independently of kart contacts.
                    changes=[]
                    for i,cell in enumerate(blocks):
                        tile=ram[0x10000+cell]
                        if tile!=prior[i]:
                            changes.append([cell,tile])
                            prior[i]=tile
                    frames[-1].append(changes)
                if has_moles:frames[-1].extend([mole_slots(),word(0x10da),word(0x10fe)])
                if cup_index==3 and pack=='horizons':
                    assert all(word(j+4)==0xe18b and signed(j+31)==4096 for j in range(0x1800,0x1a00,128))
                if gp_coast and (finish_tick is not None or ram[0x10f9]>=133):
                    frames[-1].append([signed(a) for a in (0x58,0x5e,0x4c,0x52,0x94)]+
                                      [word(0x644+j*13) for j in range(4)])
                    frames[-1].append([ram[0xe18],signed(0x1c1e),signed(0x1c20),word(0x1c04)])
                if finish_tick is None and ram[0x10f9]>=133:
                    finish_tick=t
                    if not gp_coast:break
                if finish_tick is not None and t>=finish_tick+240:break
            if rival_fast and not cup_index:assert finish_tick is not None, (pack,driver,cap)
            runs.append(dict(cc=cc,driver=driver,grid=grid,initial=initial,keys=keys,pads=pads,
                             frames=frames,stalls=stalls,cap=cap))
            if gp_coast:
                assert finish_tick is not None and pcm
                runs[-1]['shots']=[finish_tick+age for age in shots]
                series='gp-coast-fast' if gp_coast_fast else 'gp-coast-verify' if gp_coast_verify else 'gp-coast-probe' if gp_coast_probe else 'gp-coast-check' if gp_coast_check else 'gp-coast'
                (out/f'{series}-{pack}-{driver}.pcm').write_bytes(pcm)
                pcm=None
            print(pack,cc,driver,len(frames),len(stalls),sum(f[3]==180 for f in frames),flush=True)
        data=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),
                  mode='cup',index=cup_index*5,map=word(0x124),first=-hold,runs=runs)
        prefix='gp-rivals'+('-fast-audit' if fast_audit else '-fast-check' if fast_check else '-fast' if rival_fast else '-contact' if rival_contact else '-margin' if rival_margin else '-audit' if rival_audit else '-holdout' if rival_holdout else '-control' if rival_control else '-check' if rival_check else '')
        if cup_index:prefix+=f'-cup{cup_index}'
        if gp_coast:prefix='gp-coast-fast' if gp_coast_fast else 'gp-coast-verify' if gp_coast_verify else 'gp-coast-probe' if gp_coast_probe else 'gp-coast-check' if gp_coast_check else 'gp-coast'
        (out/f'{prefix}-{pack}.json').write_text(json.dumps(data,separators=(',',':')))
        done()
        sys.exit(0)
    if gp_route:
        def road_frame():
            return [[*snapshot(j)[:3],signed(j+162),signed(j+34),signed(j+36),
                     signed(j+238)+word(j+236)/65536,signed(j+250),word(j+200),
                     word(j+230)//2+1,word(j+192)&127,ram[j+193]-128,word(j+218),
                     word(j+172),word(j+16),word(j+160),word(j+46)]
                    for j in range(4096,6144,256)]
        # Long parked starts isolate AI from driver input. Other seats
        # exercise launch, pass, brake and steering in different classes.
        for cc in (0,1):
            for driver in range(8):
                prepare('cup',driver,cc)
                grid=[word(j+18)//2 for j in range(4096,6144,256)]
                kinds=[('park',0,0,'',1800),('boost',-124,0,'B',480),
                       ('turn',-127,8,'BL',480),('drive',0,0,'B',480),
                       ('wait',0,0,'',1800),('coast',-126,36,'',480),
                       ('counter',-122,13,'BR',480),('brake',-135,25,'BY',480)]
                name,gas,hold,button,length=kinds[driver]
                if route_check:
                    name='release'
                    gas=[-128,-132,-125,-130,-124,-120,-126,-129][driver]
                    hold=17+4*driver
                    button=['B','BR','BY','BL'][driver%4]
                    length=640
                if route_holdout or route_wall:
                    name='wall' if route_wall else 'tap'
                    gas=-129+driver
                    hold=8+2*driver
                    button=['BY','BL','B','BR'][driver%4]
                    length=720
                if route_pass:
                    name='pass'
                    gas=-126+(driver%5)
                    hold=11+driver
                    button='BL' if driver%2 else 'BR'
                    length=600
                if route_mix:
                    name='mix'
                    gas=-126+driver%3
                    hold=6+driver
                    button='B' if driver%2 else 'BL'
                    length=768
                keys=[]
                pads=[]
                frames=[]
                stalls=[]
                for t in range(-179,length):
                    pad=('B' if t>=gas else '') if t<0 else button if t<hold or not hold else 'B'
                    if route_check and 96+2*driver<=t<134+3*driver:pad=''
                    if route_holdout or route_wall:
                        if 73+driver<=t<81+driver:pad='BY'
                        if 125+driver<=t<152+driver:pad=''
                        if 184<=t<200:pad='BL'
                        if route_wall:
                            if 65<=t<70:pad=''
                            if 184<=t<200:pad='B'
                            if 317<=t<336:pad='BY'
                    if route_pass:
                        if 44<=t<54:pad='BY'
                        if 85<=t<124+driver:pad=''
                        if 157<=t<167:pad='BR' if driver%2 else 'BL'
                    if route_mix:
                        if 38+driver<=t<46+driver:pad='BR'
                        if 66+driver<=t<79+driver:pad='BY'
                        if 116<=t<146:pad=''
                        if 185<=t<201:pad='BL'
                    run(1,pad)
                    if word(0x38)==336+t:
                        assert t>0
                        frames[-1]=road_frame()
                        stalls.append(t)
                        run(1,pad)
                    assert word(0x38)==337+t,(t,word(0x38))
                    keys.append(pad)
                    pads.append(''.join(k for k,bit in zip('BYLR',[0x8000,0x4000,0x200,0x100]) if word(32)&bit))
                    if t>=0:frames.append(road_frame())
                run(1,pad)
                if word(0x38)==336+length:
                    frames[-1]=road_frame()
                    stalls.append(length)
                runs.append(dict(cc=cc,driver=driver,name=name,grid=grid,keys=keys,pads=pads,frames=frames,stalls=stalls))
        data=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),
                  mode='cup',index=0,first=-179,limits=[ram[0x800+2*j]&3 for j in range(128)],runs=runs)
        prefix=next(s[2:] for s in sys.argv if s.startswith('--gp-route'))
        (out/f'{prefix}-{pack}.json').write_text(json.dumps(data,separators=(',',':')))
        print(pack,data['core'],len(runs),'runs',sum(len(q['frames']) for q in runs),'steps')
        done()
        sys.exit(0)
    if signal:
        folder=out/'pairs'
        folder.mkdir(exist_ok=True)
        ticks=[-301,-260,-222,-158,-157,-93,-92,-28,-27,0,40,41,70,94,103]
        runs=[]
        for mode in ('trial','cup','race','arena'):
            state=prepare(mode,0,1)
            for throttle in ('idle','full','lift'):
                restore(state)
                frames=[]
                if throttle=='idle':pcm=bytearray()
                while word(0x38)<337+104:
                    before=word(0x38)
                    assert len(frames)<500
                    t=before-336
                    if mode=='trial' and pcm is not None and t in ticks:capture=folder/f'{pack}-signal-{t}.raw'
                    gas=throttle=='full' or throttle=='lift' and not -108<=t<-96
                    run(1,'B' if gas and t<0 else '')
                    capture=None
                    if word(0x38)==before:continue
                    assert word(0x38)==before+1
                    objects=[[x,(y+64)%256-64,tile,attr] for i in range(0x200,0x400,4)
                             for x,y,tile,attr in [ram[i:i+4]] if (x==63 and tile>=251 and attr==40)
                             or (x in (36,52) and attr==106 and tile in (64,66,68,70,74,76))]
                    frames.append([t,word(0x10c2),word(0x10c4),word(0x10e2)&1,word(0x10e0)&1,
                                   word(0x1c04),signed(0x1c20),objects,word(0x1018),word(0x101c),ram[0xe18]])
                runs.append(dict(mode=mode,throttle=throttle,frames=frames))
                if pcm is not None:
                    (out/f'signal-{pack}-{mode}.pcm').write_bytes(pcm)
                    pcm=None
        (out/f'signal-{pack}.json').write_text(json.dumps(dict(pack=pack,crc=hex(zlib.crc32(rom)),ticks=ticks,runs=runs)))
        print(pack,len(runs),'start light runs')
        done()
        sys.exit()
    def read(base):
        return [*snapshot(base)[:7],signed(base+34),signed(base+36),
                signed(base+238)+word(base+236)/65536,word(base+194),word(base+224)&1,
                word(base+226)&1,word(base+172),word(base+252),word(0xe00+((base-4096)>>7))]
    def record_start(mode,driver,cc,state,name,on,off=0,again=0,after='B',other=None,length=80,hold=15,second_after='B',begin=0):
        global capture,clock_pixels
        tag='gp-turn' if name=='2-right' else 'gp'
        clock_rows=[]
        ticks=([42,43,45,46,47,50] if tag=='gp-turn' else [0,22,23,31,44,45,59,79]) if gp_pictures else []
        if ticks:(out/'pairs').mkdir(exist_ok=True)
        restore(state)
        count=2 if paired or mode in ('race','arena') else 1
        grid=[[word(base+j) for j in (0x18,0x1c,0x12,0xe6)] for base in
              range(4096,4096+256*(8 if mode=='cup' else count),256)]
        keys=[]
        frames=[]
        pads=[]
        rivals=[]
        repeats=[]
        clocks=[]
        rank=[]
        def cpu_values():
            return [[*read(j)[:3],signed(j+162),signed(j+34),signed(j+36),
                     signed(j+238)+word(j+236)/65536,signed(j+250),word(j+200),word(j+78)]
                    for j in range(4096+count*256,6144,256)]
        def places():
            return [[word(j+230)//2+1,word(j+192),signed(j+46),signed(j+52)] for j in range(4096,6144,256)]
        # $81:82E8 and $81:8328 link the eight karts separately.
        # The comparison uses the links, not a sort of the newly
        # projected sprite sizes, as at most one pair swaps per list.
        views=[]
        def projection(index):
            j=word(178+12*index)
            order=[]
            while j>=256:
                assert len(order)<16
                if 4096<=j<6144:order.append((j-4096)//256)
                j=word(j+2+8*index)
            assert sorted(order)==list(range(8))
            result=[order,[word(j+6+8*index) for j in range(4096,6144,256)]]
            if gp_view:
                # The two original cameras select neighbours independently.
                # Preserve raw projections for a separate, isolated DSP test.
                h=4096+256*index
                result.extend([word(136+2*index),word(140+2*index),signed(148+2*index),
                               word(h+148),word(h+144),[[signed(j+44+6*index),signed(j+46+6*index)] for j in range(4096,6144,256)]])
            return result
        def settle(t,a,b):
            # The counter increments BEFORE movement. An extra VBlank
            # can still be part of the preceding tick. Archive the early
            # observation and compare the last sample of that same tick.
            assert t>0 and word(0x38)==336+t
            repeats.append([t,a,b,frames[-1],rivals[-1],rank[-1],word(0x34)])
            frames[-1]=[read(4096),read(4352)]
            rivals[-1]=cpu_values()
            rank[-1]=places()
            if cross:views[-1]=[projection(i) for i in range(2)]
        for t in range(-179,length):
            a='B' if on<=t<off or again<=t<0 else ''
            if t>=0:a=after if begin<=t<hold else 'B'
            b='B' if other!=None and t>=other else ''
            if (duel or holdout or gp_pictures) and begin<=t<hold:b=second_after
            if t in ticks:capture=out/'pairs'/f'{pack}-{tag}-{t}.raw'
            if gp_pictures and t>=0:clock_pixels=[]
            run(1,a,b)
            # A second viewport can exhaust one display interval. Keep
            # those samples separately from the next simulation tick.
            if paired and word(0x38)==336+t:
                settle(t,a,b)
                run(1,a,b)
            if gp_pictures and t>=0:
                # Sample the same video field as capture, before any
                # later correction to the karts from settle().
                clock_rows.append(clock_pixels[-1])
                clock_pixels=None
            capture=None
            assert word(0x38)==337+t,(pack,mode,driver,cc,name,t,word(0x38))
            keys.append([a,b][:count])
            pads.append([''.join(k for k,bit in zip('BYLR',[0x8000,0x4000,0x200,0x100]) if word(32+2*i)&bit) for i in range(count)])
            frames.append([read(4096+256*i) for i in range(count)])
            if mode=='cup' and t>=0:
                rank.append(places())
                if cross:views.append([projection(i) for i in range(2)])
                clocks.append([word(0x34),word(0xe8c)])
                rivals.append(cpu_values())
        assert word(0x38)==336+length
        if paired:
            run(1,a,b)
            if word(0x38)==336+length:settle(length,a,b)
        runs.append(dict(name=name,mode=mode,driver=driver,cc=cc,grid=grid,keys=keys,pads=pads,frames=frames,rivals=rivals,repeats=repeats,clocks=clocks,rank=rank))
        if cross:runs[-1]['views']=views
        if gp_pictures:
            assert not any(t-1 in ticks for t,*_ in repeats)
            runs[-1]['ticks']=ticks
            (out/f'clock-{tag}-{pack}.bin').write_bytes(b''.join(clock_rows))
    # Traverse the actual selection screen without stepping onto the
    # other cursor. The two players start on Mario and Luigi.
    slots=[0,3,2,5,1,7,4,6]
    def pair_grids():
        from collections import deque
        todo=deque([(0,4,[])])
        paths={}
        while todo:
            a,b,path=todo.popleft()
            if (a,b) in paths:continue
            paths[a,b]=path
            for port,i in enumerate((a,b)):
                for key,dest in [('R',i+1),('L',i-1),('D' if i<4 else 'U',i^4)]:
                    if key in ('L','R') and i//4!=dest//4:continue
                    if dest not in (a,b):
                        todo.append((a if port else dest,dest if port else b,path+[(port,key)]))
        assert len(paths)==56
        for cc in ((2,) if pair_fast else (0,1)):
            restore(title)
            if pair_fast:unlock_fast()
            tap();tap('D',20);tap();tap()
            for _ in range(cc):tap('D',22)
            tap();tap()
            select=save()
            for (driver,second),path in paths.items():
                if pair_fast and not pair_all and (driver,second)!=(0,4):continue
                if gp_pictures and (cc,driver,second) not in ((1,0,4),(0,3,2)):continue
                if duel and (second-driver)%8 not in (1,4):continue
                if holdout and (second-driver)%8 not in ((1,) if independent else (3,) if gp_view else (1,5) if follow else (7,) if cross else (3,6) if control else (2,5)):continue
                restore(select)
                for port,key in path:
                    run(3,'' if port else key,key if port else '');run(20)
                for _ in range(2):
                    run(4,'B');run(10);run(4,'','B');run(90)
                for _ in range(4):tap('S',122)
                run(60)
                assert 90<=word(0x38)<=157 and word(0x2c)==word(0x2e)==0,(pack,driver,second,path,word(0x38),word(0x2c),word(0x2e))
                assert word(0x30)==2*cc and word(0x124)==7 and word(0x10b4)==[912,880,944,864][driver%4]+[-128,0,160][cc],(pack,cc,driver,second,path,word(0x1012),word(0x1112),word(0x10b4))
                assert [word(i) for i in (0x1012,0x1112)]==[2*slots[driver],2*slots[second]],(driver,second,path)
                run(157-word(0x38))
                state=save()
                if gp_pictures:
                    if cc:record_start('cup',driver,cc,state,'4-both',-124,other=-124)
                    else:record_start('cup',driver,cc,state,'2-right',-123,other=-127,after='BR',second_after='BR',begin=27,hold=36)
                    continue
                if holdout:
                    cases=[
                        ('start',-125,-124,'B','B',0,9),
                        ('ease',-122,-124,'B','',14,30),
                        ('coast',-124,-125,'','B',20,39),
                        ('in',-123,-125,'BL','BR',1,5),
                        ('out',-123,-126,'BR','BL',2,5),
                        ('left',-127,-122,'BL','BL',28,34)] if independent else [
                        ('inside',-126,-124,'BL','BR',0,6),
                        ('outside',-127,-122,'BR','BL',0,4),
                        ('late',-124,-127,'BL','BR',2,6),
                        ('brake',-142,-138,'BY','B',0,6),
                        ('return',-125,-124,'BR','BR',29,38),
                        ('coast',-123,-125,'B','',17,39)] if gp_view else [
                        ('left',-125,-126,'BL','BL',30,36),
                        ('right',-124,-125,'BR','BR',26,35),
                        ('split',-127,-123,'BL','BR',0,4),
                        ('throttle',-124,-125,'','B',16,33)] if follow else [
                        ('left',-127,-122,'BL','BL',29,35),
                        ('right',-123,-127,'BR','BR',27,36),
                        ('split',-122,-128,'BL','BR',1,5),
                        ('throttle',-127,-124,'','B',17,36)] if cross else [
                        ('release',-125,-124,'','B',14,34),
                        ('recover',-124,-126,'B','',20,27),
                        ('counter',-124,-123,'BL','BL',28,34)] if control else [
                        ('coast',-126,-123,'B','',19,38),
                        ('bend',-125,-124,'BR','BR',30,37),
                        ('restart',-140,-125,'BY','B',7,20)]
                    for name,on,other,a,b,start,end in cases:
                        record_start('cup',driver,cc,state,str(second)+'-'+name,on,other=other,after=a,second_after=b,begin=start,hold=end)
                    continue
                if duel:
                    for name,on,other,a,b,n in [
                        ('out',-125,-123,'BR','BL',6),
                        ('in',-123,-125,'BL','BR',5),
                        ('brake',-135,-144,'BY','B',7),
                        ('lift',-126,-124,'','B',18)]:
                        record_start('cup',driver,cc,state,str(second)+'-'+name,on,other=other,after=a,second_after=b,hold=n)
                    continue
                for name,on,other in [('zero',0,0),('first',-124,0),('second',0,-124),('both',-124,-124),('mixed',-150,-128)]:
                    record_start('cup',driver,cc,state,str(second)+'-'+name,on,other=other)
    if paired:pair_grids()
    modes=[('cup',0),('cup',1)]
    if not (checking or validation):modes=[('trial',1),('race',1),('arena',1)]+modes
    for mode,cc in ([] if paired else modes):
        for driver in range(8 if mode in ('trial','cup') else 1):
            state=prepare(mode,driver,cc)
            def case(name,on,*args,**kw):
                # Record the full run-up, including the first CPU contact
                # in GP. Short opening duels avoid the central item panel.
                length=28 if mode=='arena' else 80
                record_start(mode,driver,cc,state,name,on,*args,length=length,**kw)
            if validation:
                case('right-10',-127,after='BR',hold=10)
                case('left-18',-122,after='BL',hold=18)
                case('tap',-167,-93,-78)
                case('brake-20',-129,after='Y',hold=20)
                continue
            if checking:
                case('coast',-126,after='')
                case('pulse',-154,-68,-58)
                case('early-brake',-135,after='BY')
                case('left',-124,after='BL')
                continue
            case('early',-179)
            case('boost',-124)
            case('late',-8)
            case('zero',0)
            if driver==0:
                for tick in range(-132,-117):
                    if tick!=-124:case('gate'+str(tick),tick)
                case('release',-124,-1)
                case('cool',-166,-32,-12)
                case('recover',-157,-56,-45)
                case('brake',-135,after='BY')
                case('lift',-123,after='')
                case('steer',-125,after='BR')
                if mode in ('race','arena'):
                    for tick in [-150,-129,-127,-125,-122,-120,-5]:
                        case('second'+str(tick),-124,other=tick)
            if mode=='trial':
                case('check-release',-149,-40,-32)
                case('check-pulse',-158,-48,-36)
                case('check-early',-137,after='BL')
                case('check-brake',-125,after='Y')
    result=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),
                first=-179,clock=337,settled=paired,runs=runs)
    prefix='gp-pair-fast-all-' if pair_all else 'gp-pair-fast-' if pair_fast else 'gp-new-two-' if independent else 'gp-view-' if gp_view else 'gp-follow-' if follow else 'gp-cross-' if cross else 'gp-pictures-' if gp_pictures else 'gp-control-' if control else 'gp-holdout-' if holdout else 'gp-duel-' if duel else 'gp-pair-' if paired else 'gp-check-' if checking else 'gp-validation-' if validation else 'launch-'
    (out/(prefix+pack+'.json')).write_text(json.dumps(result,separators=(',',':')),encoding='utf8')
    print(pack,result['core'],len(runs),'starts',sum(len(r['frames']) for r in runs),'frames')
    done()
    sys.exit()

# The same turns also supply the synchronized pictures. The last two
# approaches per pack are reserved for checking the fitted movement rules.
castle=[(141,'B'),(56,'BR')]
jungle=[(54,'BL')]
if camera:
    for _ in range(3):tap()
    course=save()
    coeff=None
    folder=out/'pairs'
    folder.mkdir(exist_ok=True)
    def registers():
        # Upper viewport. The PPU uses last frame's offsets and the
        # current four indirect HDMA pointers, each spanning 84 lines.
        return [signed(a) for a in (0x58,0x5e,0x4c,0x52,0x94)]+[word(0x644+j*13) for j in range(4)]
    for index in range(20):
        choose_course(course,index)
        if coeff is None:coeff=bytes(ram[0x4000:0x10000])
        assert bytes(ram[0x4000:0x10000])==coeff
        state=save()
        plans=[('start',[(720,'B')])]
        if not index:
            plans.extend([('drift',[(94,'B'),(32,'BLr'),(12,'BRr'),(8,'Br')]),
                          ('turn',[(80,'B'),(180,'BR'),(40,'B')] if pack=='classic' else [(140,'B'),(160,'BL'),(40,'B')])])
            if pack=='classic':
                plans.append(('circle',[(80,'B'),(420,'BR'),(280,'BLr')]))
                for duration in (78,79,80,85):
                    plans.append(('wall-'+str(duration),[(80,'B'),(420,'BR'),(duration,'BLr'),(64,'B')]))
            for side in ('L','R'):
                for duration in (72,73,74,90):
                    plans.append(('charge-'+side+str(duration),[(duration,'B'+side+'r'),(60,'B')]))
        if index==8 and pack=='classic':plans.append(('lava',castle+[(403,'B')]))
        if index==10 and pack=='classic':plans.append(('water',[(160,'B'),(550,'BR')]))
        if index==15 and pack=='horizons':plans.append(('lava',jungle+[(326,'B')]))
        for label,inputs in plans:
            restore(state)
            before=registers()
            clock=word(0x38)
            ticks=[72,73,74,95,120,121] if label=='charge-L73' else [519,557,569,580,630,684] if label=='circle' else []
            frames=[]
            for n,keys in inputs:
                for _ in range(n):
                    tick=len(frames)+1
                    if tick in ticks:capture=folder/f'{pack}-camera-{tick}.raw'
                    run(1,keys)
                    capture=None
                    frames.append(registers()+snapshot(4096)[:4]+[word(0x10ac),word(0x10ca),word(0x10fc),
                                  word(0x10e2)&64,word(0x10a6),signed(0x10ee),signed(0x10b2)])
            runs.append(dict(index=index,name=label,inputs=inputs,before=before,frames=frames,clock=clock,ticks=ticks))
    meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
    (out/('camera-'+pack+'.bin')).write_bytes(coeff)
    (out/('camera-'+pack+'.json')).write_text(json.dumps(dict(**meta,runs=runs)),encoding='utf8')
    print(pack,meta['core'],len(runs),'camera runs')
    done()
    sys.exit(0)
if ice:
    for _ in range(3):tap()
    course=save()
    folder=out/'pairs'
    folder.mkdir(exist_ok=True)
    starts={}
    def blocks(index,label,inputs,ticks=()):
        global capture
        if index not in starts:
            choose_course(course,index)
            starts[index]=save()
        restore(starts[index])
        clock=word(0x38)
        initial=snapshot(4096)
        floor=bytes(ram[0x10000:0x14000])
        block=31 if word(0x126)==0 else 122
        cells=[i for i,t in enumerate(floor) if t==block]
        assert cells
        phase=word(0x1de32)//4
        phases={}
        updates=[]
        frames=[]
        for count,keys in inputs:
            for _ in range(count):
                f=len(frames)+1
                if f in ticks:capture=folder/f'{pack}-ice-{f}.raw'
                run(1,keys)
                capture=None
                frames.append(snapshot(4096)+[signed(4096+j) for j in (0x22,0x24,0xee,0xa6,0xaa,0x5e,0x52,0xa8)]+[word(0x20),word(0x38)])
                for i in cells:
                    tile=ram[65536+i]
                    if tile!=phases.get(i,block):
                        phases[i]=tile
                        updates.append([f,i,tile])
        runs.append(dict(index=index,map=word(0x124),name=label,clock=clock,phase=phase,initial=initial,
                         inputs=inputs,ticks=ticks,frames=frames,updates=updates))
    if pack=='classic':
        for pause,bend in [(240,62),(250,74),(260,74)]:
            blocks(12,'lake-'+str(pause),[(105,'B'),(51,'BR'),(pause,'B'),(bend,'BR'),(700-156-pause-bend,'B')])
        for stop,hit,key in [(176,349,'BR'),(177,383,'BL'),(181,388,'BR')]:
            blocks(18,'return-'+str(stop),[(55,'B'),(stop-55,'BR'),(hit-stop,'B'),(60,key)])
        for i in [2,6,17]:blocks(i,'rail-'+str(i),[(720,'B')])
        for stop in (173,174,175,176,177,178,179,180,181):
            blocks(18,'right-'+str(stop),[(55,'B'),(stop-55,'BR'),(460-stop,'B')],
                   [344,349,354,362,370,378] if stop==176 else [])
    else:
        # Rice Terrace 2. Ten frames per symbol. Follow the open route
        # around the perimeter and enter the central corridor from the north.
        ribbon=('554445656565554555655566664644544654506646666665600646455445444555'
                '54456665665666665655560065656554656646466066666665054556556555664')
        controls={'4':'B','5':'BL','6':'BR','0':''}
        path=[(10,controls[k]) for k in ribbon]
        blocks(17,'terrace',path+[(92,'B')],[1298,1306,1307,1314,1315,1339])
        for shift in (-3,-1,1,3):
            blocks(17,'corridor-'+str(shift),path[:-2]+[(10+shift,'BR'),(102-shift,'B')])
        for stop,hit,key in [(36,221,'B'),(39,226,'BR'),(40,211,'BL'),(61,123,'BL')]:
            blocks(10,'return-'+str(stop),[(stop,'BL'),(hit-stop,'B'),(55,key)])
        for i in [8,14]:blocks(i,'rail-'+str(i),[(720,'B')])
        for stop in (47,50,62,65):
            blocks(10,'left-'+str(stop),[(stop,'BL'),(238-stop,'B')],
                   [115,121,124,132,140,148] if stop==65 else [])
    meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
    (out/('ice-'+pack+'.json')).write_text(json.dumps(dict(**meta,runs=runs)),encoding='utf8')
    print(pack,meta['core'],len(runs),'ice runs')
    done()
    sys.exit(0)
if lava:
    for _ in range(3):tap()
    course=save()
    plans=[
      (8,'jump-and-fall',castle+[(403,'B')]),
      (8,'coast-on-hook',castle+[(190,'B'),(213,'')]),
      (13,'two-ramps',[(117,'B'),(54,'BL'),(245,'B')]),
      (8,'late-throttle',[(15,'')]+castle+[(403,'B')]),
      (8,'coast-before-edge',castle+[(158,'B'),(18,''),(227,'B')])
    ] if pack=='classic' else [
      (15,'edge',jungle+[(326,'B')]),
      (15,'coast-on-hook',jungle+[(135,'B'),(191,'')]),
      (15,'inner',[(60,'B'),(18,'BL'),(322,'B')]),
      (15,'short-turn',[(21,'B'),(34,'BL'),(325,'B')]),
      (15,'early-turn',[(12,'B'),(42,'BL'),(326,'B')])
    ]
    previous=None
    for i,(index,name,inputs) in enumerate(plans):
        if previous!=index:
            choose_course(course,index)
            state=save()
            previous=index
        record(name,0,state,inputs)
        runs[-1].update(index=index,control=i>=len(plans)-2)
    meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
    (out/('lava-'+pack+'.json')).write_text(json.dumps(dict(**meta,runs=runs)),encoding='utf8')
    print(pack,len(runs),'lava and ramp runs')
    done()
    sys.exit(0)
if shell:
    # Bowser Castle 1. The second black ball crosses the start straight.
    restore(title)
    tap();tap('D',20);tap();tap('D',20);tap();tap()
    for _ in range(2):
        run(4,'B');run(10);run(4,'','B');run(90)
    tap('S',122)
    for _ in range(3):tap('D',25)
    for _ in range(3):tap('S',122)
    run(320)
    assert word(0x124)==17 and word(0x1af0)==6
    state=save()
    clock=word(0x38)
    slot=word(0x1ee4)//2
    phase=word(0x1ee6)//2
    folder=out/'pairs'
    folder.mkdir(exist_ok=True)
    plans=[(0,j,'B') for j in range(3,15)]+[(1,j,'B') for j in range(4)]
    plans.extend([(0,6,''),(0,6,'BL'),(0,8,'BR'),(1,1,'')])
    for player,delay,after in plans:
        restore(state)
        base=0x1000+256*player
        frames=[]
        ticks=[260,274,286,320,355,392] if player==0 and delay==6 and after=='B' else []
        for f in range(1,431):
            if f in ticks:capture=folder/f'classic-shell-{f}.raw'
            gas=after if f>=262 else 'B' if f>delay else ''
            run(1,'' if player else gas,gas if player else '')
            capture=None
            hit=bool(word(0x1ac2)&0x8000)
            start=0x1fc00+player*256
            coins=None
            if word(0xfc0+2*player)==10:
                coins=[word(start+14),[[word(j+2),word(j+4),signed(j+6),signed(j+8),word(j+12)]
                       for j in range(start,start+64,16)]]
                port=0x200+544*player
                coins.append([[x,y-112*player,t] for x,y,t,p in
                             (ram[k:k+4] for k in range(port,port+512,4))
                             if t in (96,134,162) and p==44 and y!=224])
            frames.append(snapshot(base)[:10]+[signed(base+o) for o in (0x22,0x24,0xee,0xa6,0xaa,0x5c,0x5e)]+[int(hit),
                [signed(0x1a98)*256+ram[0x1a97],signed(0x1a9c)*256+ram[0x1a9b],
                 signed(0x1aa0)*256+ram[0x1a9f]] if word(0x1a92)&0x8000 else None,coins,signed(0x94+player*2)])
            if f==delay+265 and not hit:break
        runs.append(dict(player=player,delay=delay,after=after,frames=frames,ticks=ticks))
    result=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),clock=clock,slot=slot,phase=phase,runs=runs)
    (out/'shell-classic.json').write_text(json.dumps(result),encoding='utf8')
    print(pack,result['core'],len(runs),'black ball approaches')
    done()
    sys.exit(0)

if match_end:
    # First two-player Match Race, 100 cc. Start the recording on the
    # last red field, before either player moves. Keep both input ports.
    restore(title)
    tap();tap('D',20);tap();tap('D',20);tap();tap()
    select=save()
    folder=out/'pairs'
    folder.mkdir(exist_ok=True)
    prefix='duel-check' if '--duel-check' in sys.argv else 'duel'
    duel_font=None
    def read_port(i):
        b=4096+256*i
        lap=ram[b+0xc1]-128
        stamp=None if word(b+0xf6)==65535 else int('%x'%word(b+0xf6))*600000+int('%x'%word(b+0xf4))*10000+int('%x'%word(b+0xf2))
        return snapshot(b)[:10]+[signed(b+0x22),signed(b+0x24),signed(b+0xee)+word(b+0xec)/65536,
             word(b+0xe6)//2+1,lap,stamp,word(b+0xc4),signed(b+0xc6),signed(b+0xfa),word(b+0xa6),
             signed(0x94+2*i),signed(0x58+2*i),signed(0x5e+2*i),word(b+0x10),word(b+0x52),word(b+0x86)]
    def snap():
        return [read_port(0),read_port(1),[word(0x38),word(0x34),word(0x100),word(0x102),word(0x104),
            word(0xe18),word(0x1c04),word(0x1c84),word(0x1c1e),signed(0x1c20),word(0x1c9e),signed(0x1ca0)]]
    def match_grid(profiles):
        restore(select)
        first,second=profiles
        for _ in range(first):tap('R',22)
        run(4,'B');run(10)
        for _ in range(second):
            run(4,'','R');run(22)
        run(4,'','B');run(90)
        run(4,'B');run(10);run(4,'','B');run(90)
        for _ in range(4):tap('S',122)
        for _ in range(320):
            if word(0x38)==336 and word(0x1c04)==0xdc1a:break
            run(1)
        assert word(0x38)==336 and word(0x100)==0 and word(0x2c)==2
        assert word(0x1012)==2*[0,3,2,5][first] and word(0x1112)==2*[1,7,4,6][second]
        return [word(0x1f26),word(0x1ee4)//2,word(0x1ee6)//2,snap()]

    if lightning:
        initial=match_grid([0,0])
        def shock_frame():
            result=[]
            for i in range(2):
                b=4096+256*i
                result.append(read_port(i)+[word(b+0x84),signed(b+0xaa),word(b+0xe4),word(0xd70+2*i),word(b+0xe2),word(b+0x30),word(b+0x5c)])
            return result
        keys=json.loads((out/f'lightning-input-{pack}.json').read_text())
        frames=[]
        for a,b in keys:
            run(1,a,b)
            frames.append(shock_frame())
        assert word(0xd72)==0xa000 and word(0x1f26)&31==31
        assert frames[-1][1][13:15]==[2,1]
        route=json.loads((out/f'duel-input-{pack}.json').read_text())[0]['keys']
        keys.extend([[a,'Y'] for a,_ in route[len(keys):len(keys)+570]]+[['Y','Y']]*300)
        for a,b in keys[-870:]:
            run(1,a,b)
            frames.append(shock_frame())
        assert word(0xd72)==0xc008
        ready=save()
        if '--bolt-hud' in sys.argv:
            for t in range(72):
                capture=folder/f'{pack}-bolt-hud-{t}.raw'
                run(1,'','A' if not t else '')
                capture=None
                if not t:assert shock_frame()[0][26]==1087
            done()
            sys.exit(0)
        if crush:
            cases=json.loads((out/f'crush-input-{pack}.json').read_text())
            def crush_frame():
                pair=shock_frame()
                for i,k in enumerate(pair):
                    base=4096+256*i
                    k.extend(word(base+x) for x in (0x70,0x72,0x76,0x7a,0x80,0x5e,0x58,0xba,0x48))
                return pair
            branches={}
            for case in cases:
                cut=case['end']-110
                crush_keys=case['keys']
                key=tuple(tuple(v) for v in crush_keys[:cut])
                if key not in branches:
                    restore(ready)
                    path=[]
                    for a,b in crush_keys[:cut]:
                        run(1,a,b)
                        path.append(crush_frame())
                    branches[key]=(save(),path)
                state,path=branches[key]
                restore(state)
                stream=path.copy()
                ticks=[0,3,7,31,43,78,146,176,180,202,229] if case['name']=='held' else []
                for i,(a,b) in enumerate(crush_keys[cut:],cut):
                    age=i-case['end']
                    if age in ticks:capture=folder/f'{pack}-crush-{age}.raw'
                    run(1,a,b)
                    capture=None
                    stream.append(crush_frame())
                case['frames']=stream
                case['ticks']=ticks
            data=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),
                      mode='race',cc=100,index=0,initial=initial,keys=keys,frames=frames,cases=cases)
            (out/f'crush-{pack}.json').write_text(json.dumps(data,separators=(',',':')))
            print(pack,len(keys),len(cases),sum(len(c['keys']) for c in cases))
            done()
            sys.exit(0)
        cases=[]
        for name,delay,before,after,n in [
            ('still',0,'','',1125),('start',0,'','B',250),('gas',90,'B','B',210),
            ('left',90,'BL','BL',140),('right',90,'BR','BR',140),
            ('brake',85,'B','Y',160),('coast',94,'B','',180),
            ('opposite',86,'BR','BL',170),('switch',77,'BL','BR',160),
            ('run',139,'B','B',170),('control',90,'B','B',140),
            ('resume',104,'B','',1120),
            ('slow',24,'BR','BL',135),('slowLeft',51,'BL','BR',142),
            ('release',97,'B','R',191),('change',67,'B','BR',185),
            ('late',98,'B','',1145),('early',68,'B','B',233),
            ('hold',115,'B','Y',160),('turn',80,'BR','B',150)
        ]+[(f'hop{j}',90+j,'B','Br',135) for j in (0,1,2,3,7,12,16,17,18,19,5,14)]:
            restore(ready)
            trace=[]
            inputs=[]
            for t in range(-delay,n):
                a=before if t<0 else after
                if name.startswith('hop') and t+delay>=90:a='Br'
                if name=='resume' and t>=984:a='B'
                if name=='late' and t>=1021:a='B'
                if name=='change' and t>=56:a='BL'
                if name=='early' and t>=187:a='Y'
                b='A' if not t and name!='control' else ''
                if name=='still' and t in (0,2,8,16,32,63,64,69,70,1024,1060,1087,1088,1090,1100,1115,1118):
                    capture=folder/f'{pack}-lightning-{t}.raw'
                run(1,a,b)
                capture=None
                inputs.append([a,b])
                trace.append(shock_frame())
            assert trace[delay][0][26]==(0 if name=='control' else 1087)
            cases.append(dict(name=name,delay=delay,keys=inputs,frames=trace))
        data=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),
                  mode='race',cc=100,index=0,initial=initial,keys=keys,frames=frames,cases=cases)
        (out/f'lightning-{pack}.json').write_text(json.dumps(data,separators=(',',':')))
        print(pack,len(keys),len(cases),sum(len(c['keys']) for c in cases))
        done()
        sys.exit(0)

    if photo:
        # Use the same two controller streams through all five laps.
        # Branch only at the input change. No console memory is patched.
        groups=[]
        series='stripe' if '--stripe' in sys.argv else 'photo'
        for port in (0,1):
            plan=json.loads((out/f'{series}{port}-input-{pack}.json').read_text())
            initial=match_grid(plan['profiles'])
            frames=[]
            assert len(plan['keys'])==plan['base']
            for a,b in plan['keys']:
                run(1,a,b)
                frames.append(snap())
            assert all(f[14]==4 and f[15] is None for f in frames[-1][:2])
            line=save()
            for case in plan['cases']:
                restore(line)
                suffix=[]
                contact=case['name'] in ('one-contact0','both-contact-1')
                for i,(a,b) in enumerate(case['input']):
                    if contact and i+1==len(case['input']):
                        capture=folder/f"{pack}-stripe-{port}-{case['name']}-0.raw"
                    run(1,a,b)
                    capture=None
                    suffix.append(snap())
                assert all(k[15] is None for k in suffix[-2][:2]),case['name']
                assert any(k[15] is not None for k in suffix[-1][:2]),case['name']
                picture=case['name'] in ('y1','v0')
                for t in range(1,337):
                    if picture and t in (12,32,96,336):
                        capture=folder/f"{pack}-photo-{port}-{case['name']}-{t}.raw"
                    if contact and t in (1,6,36):
                        capture=folder/f"{pack}-stripe-{port}-{case['name']}-{t}.raw"
                    run(1,'BLr','BRr')
                    capture=None
                    suffix.append(snap())
                case['frames']=suffix
            groups.append(dict(**plan,initial=initial,frames=frames))
        data=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),
                  mode='race',cc=100,index=0,groups=groups)
        (out/f'{series}-{pack}.json').write_text(json.dumps(data,separators=(',',':')))
        print(pack,'photo finishes',sum(len(g['cases']) for g in groups))
        done()
        sys.exit(0)

    for case in json.loads((out/f'{prefix}-input-{pack}.json').read_text()):
        initial=match_grid(case['profiles'])
        frames=[]
        name=case['name']
        ticks=[1,12,32,64,80,96,110,160,240,336] if prefix=='duel' and name in ('0-0','0-1') else []
        end=None
        for t,(left,right) in enumerate(case['keys']):
            run(1,left,right)
            frames.append(snap())
            if any(k[15] is not None for k in frames[-1][:2]):
                end=t
                break
        if end is not None:
            line=save()
            if ticks:pcm=bytearray()
            for age in range(1,337):
                if age in ticks:capture=folder/f'{pack}-duel-{name}-{age}.raw'
                run(1,'BRr','BLr')
                capture=None
                frames.append(snap())
                if ticks and age==96:
                    assert core.retro_get_memory_size(3)==65536
                    font=c.string_at(core.retro_get_memory_data(3)+0xa500,0x500)
                    assert duel_font is None or duel_font==font
                    duel_font=font
            if ticks:
                (out/f'duel-{name}-{pack}.pcm').write_bytes(pcm)
                pcm=None
            restore(line)
            for age in range(1,337):
                run(1)
                assert all(a[:16]==b[:16] for a,b in zip(snap()[:2],frames[end+age][:2])),(name,age)
        else:ticks=[]
        print(prefix,pack,name,end,len(case['keys'])-1,[k[15] for k in frames[-1][:2]],flush=True)
        runs.append(dict(**case,initial=initial,frames=frames,end=end,ticks=ticks))
    data=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),
              mode='race',cc=100,index=0,runs=runs)
    if duel_font:data['font']=base64.b64encode(duel_font).decode()
    (out/f'{prefix}-{pack}.json').write_text(json.dumps(data,separators=(',',':')))
    done()
    sys.exit(0)

if hazards:
    # $80:F56D creates the items placed in Match Race before the start.
    # Record both ports at rest and all four projectile slots, including
    # empty ones. No later position is used to initialize the game.
    restore(title)
    tap();tap('D',20);tap();tap('D',20);tap();tap()
    for _ in range(2):
        run(4,'B');run(10);run(4,'','B');run(90)
    tap('S',122)
    courses=save()
    def projectile(base):
        if not word(base+0x12)&0x8000:return None
        return [word(base+0x70),signed(base+0x18)*256+ram[base+0x17],
                signed(base+0x1c)*256+ram[base+0x1b],signed(base+0x22),signed(base+0x24),
                word(base+0x56),signed(base+0x06),signed(base+0x0e)]
    def objects():
        return [projectile(b) for b in range(0x1a00,0x1c00,128)]
    for index in range(20):
        restore(courses)
        if index>=5:
            tap('L',25)
            if index>=15:
                for key in 'lrlrllrrA':tap(key,10)
            for _ in range(index//5):tap('D',25)
            tap('R',25)
        for _ in range(index%5):tap('D',25)
        for _ in range(3):tap('S',122)
        # Match Race projectiles already move during the introduction.
        # Both packages start the race timer on field 337.
        for _ in range(320):
            if word(0x38)==336 and word(0x1c04)==0xdc1a:break
            run(1)
        assert word(0x2c)==2 and word(0x38)==336 and word(0x100)==0
        assert word(0x1ee4)==0 and word(0x1ee6)==2
        initial=objects()
        clock=word(0x38)
        start=[snapshot(4096),snapshot(4352)]
        frames=[]
        for _ in range(720):
            run(1)
            frames.append(objects())
        runs.append(dict(index=index,map=word(0x124),clock=clock,start=start,initial=initial,frames=frames))
    assert sorted(r['map'] for r in runs)==list(range(20))
    result=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),runs=runs)
    (out/('hazards-'+pack+'.json')).write_text(json.dumps(result),encoding='utf8')
    print(pack,result['core'],len(runs),'Match Race object runs')
    done()
    sys.exit(0)

if contacts or empty or order:
    # First race in Match Race, top row against bottom row. Delaying the
    # faster kart brings both profiles abreast without changing game state.
    restore(title)
    tap();tap('D',20);tap();tap('D',20);tap();tap()
    select=save()
    folder=out/'pairs'
    folder.mkdir(exist_ok=True)
    def coin(i):
        if word(0xfc0+2*i)!=18:return None
        slot=0x1fc00+256*i
        start=0x200+544*i
        coin_obj=next(([x,y-i*112,t] for x,y,t,p in
            (ram[k:k+4] for k in range(start,start+512,4))
            if t in (96,134,162) and p==44 and x!=224),None)
        return [word(slot+14),word(slot+2),word(slot+4),signed(slot+6),signed(slot+8),coin_obj]
    def kart(i):
        base=4096+i*256
        fields=(0x22,0x24,0x5e,0x52,0xa8,0xee,0x4e,0x06,0x0e,0x2c,0x32,0x02,0x0a)
        values=snapshot(base)[:10]+[signed(base+o) for o in fields]+[coin(i)]
        if empty:
            values.extend(signed(base+o) for o in (0xa6,0xaa,0xac,0xe2,0xe4))
            # The next object in each viewport can differ at the four-pixel
            # boundary. Log its successor, depth and position for diagnosis.
            for link in (0x02,0x0a):
                addr=word(base+link)
                values.append([word(addr+link),signed(addr+link+4),word(addr+0x18),word(addr+0x1c)]
                              if 0x1000<=addr<0x2000 else None)
        return values
    delays=[0,-32,32,-13,32,0,62,19,-32,-62,0,-45,13,-19,45,0]
    early=[0,-30,21,-13,30,0,51,18,-21,-51,0,-33,13,-18,33,0]
    rank_hud='--rank-hud' in sys.argv
    coin_hud=rank_hud or '--contact-hud' in sys.argv
    hud_tag='rank-hud' if rank_hud else 'contact-hud'
    if coin_hud:
        assert contacts and not (order or empty)
        previous=json.loads((out/f'contacts-{pack}.json').read_text())['runs']
    for pair,delay in enumerate(delays):
        first,second=divmod(pair,4)
        if empty and first!=second or order and pair!=10:continue
        restore(select)
        for _ in range(first):tap('R',22)
        run(4,'B');run(10)
        for _ in range(second):
            run(4,'','R');run(22)
        run(4,'','B');run(90)
        run(4,'B');run(10);run(4,'','B');run(90)
        for _ in range(4):tap('S',122)
        run(320)
        assert word(0x1012)==2*[0,3,2,5][first] and word(0x1112)==2*[1,7,4,6][second]
        state=save()
        plans=[('aligned',90,delay),('early',64,early[pair]),('edge',90,delay+2),('pass',90,delay+10),
               ('stagger',90,delay),('hop',90,delay),('hop-both',64,early[pair]),('release',90,delay)]
        if empty:
            plans=[(n,90,0) for n in ('hold','coast','steer')]
            if first==2:plans.append(('earlier',87,0))
        if order:plans=[('turn-'+str(t),t,0) for t in (85,86,88,89,91,92,93,94)]
        for name,turn,lag in plans:
            if coin_hud and name not in ('aligned','early'):continue
            if name=='release' and pair not in (0,10,11,14):continue
            restore(state)
            initial=[kart(0),kart(1)]
            grid_clock=word(0x38)
            frames=[]
            keys=[]
            ticks=[110,122,126,133] if pair==11 and name=='aligned' else []
            if coin_hud:
                old=next(r for r in previous if r['profiles']==[first,second] and r['name']==name)
                loss=next((i+1 for i,f in enumerate(old['frames']) if f[0][8]<3),None)
                if loss is None:continue
                ticks=list(range(loss-2,loss+3))
                if rank_hud:
                    ticks=[]
                    rank=word(0x10e6)
                    swaps=[]
            if empty and first==0 and name=='hold':ticks=[248,257,269,290,320,327]
            seed=word(0x1f26)
            slot=word(0x1ee4)//2
            phase=word(0x1ee6)//2
            for f in range(1,261 if order else 361 if empty else 181 if name=='release' else turn+53):
                left=('B' if f>lag else '')+('R' if f>turn else '')
                right=('B' if f>-lag else '')+('L' if f>turn else '')
                if (name=='release' or empty or order) and f>126:left=right='B'
                if name=='coast' and f>280:left=right=''
                if name=='steer' and 280<f<=334:left='BL';right='BR'
                if name=='stagger' and turn<f<=turn+3:right=right.replace('L','')
                if name=='hop' and f==turn+20:left+='r'
                if name=='hop-both' and f==turn+25:left+='r';right+='r'
                if f in ticks:capture=folder/f'{pack}-{"empty" if empty else "contact"}-{f}.raw'
                if coin_hud and f in ticks:capture=folder/f'{pack}-{hud_tag}-{name}-{pair}-{f}.raw'
                run(1,left,right)
                capture=None
                if rank_hud and word(0x10e6)!=rank:
                    rank=word(0x10e6)
                    swaps.append([f,rank//2+1])
                    ticks.extend(range(f+1,f+16))
                keys.append([left,right])
                frames.append([kart(0),kart(1)])
            if coin_hud:assert keys==old['keys'] and frames==old['frames']
            if rank_hud:
                ticks=sorted(set(t for t in ticks if t<=len(frames)))
                if not ticks:continue
            runs.append(dict(name=name,profiles=[first,second],initial=initial,keys=keys,frames=frames,seed=seed,slot=slot,phase=phase,ticks=ticks,grid_clock=grid_clock))
            if rank_hud:runs[-1]['swaps']=swaps
    result=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),runs=runs)
    (out/((hud_tag+'-' if coin_hud else 'order-' if order else 'empty-' if empty else 'contacts-')+pack+'.json')).write_text(json.dumps(result),encoding='utf8')
    print(pack,result['core'],len(runs),'contact runs')
    done()
    sys.exit(0)

if star:
    # Battle has a star in the first item pool. The first lap of Match Race
    # excludes it. Record every arena's two original starting positions.
    restore(title)
    tap();tap('D',20);tap();tap('D',20);tap('D',20);tap();tap()
    for _ in range(2):
        run(4,'B');run(10);run(4,'','B');run(90)
    tap('S',122)
    arena_menu=save()
    grids=[]
    def kart(i):
        base=4096+256*i
        return [*snapshot(base)[:12],signed(base+34),signed(base+36),
                signed(base+238)+word(base+236)/65536,word(0xd70+2*i),
                word(base+134),signed(0x94+2*i),signed(base+170),
                word(base+78),word(base+226),word(base+228)]
    for i in range(4):
        restore(arena_menu)
        for _ in range(i):tap('D',25)
        for _ in range(3):tap('S',122)
        run(320)
        assert word(0x2c)==6 and word(0x124)==[22,23,20,21][i]
        grids.append(dict(index=20+i,map=word(0x124),start=[kart(0),kart(1)]))
        if i==1:state=save()
    restore(state)
    initial=[word(0x1f26),word(0x1ee4)//2,word(0x1ee6)//2,word(0x38)]
    delay=98 if pack=='classic' else 32
    balloons='--balloons' in sys.argv
    # $81:BE77 scans three object pointers for each port. A live
    # balloon has bit 13 set in the object's word at offset $12.
    def balloon_count(i):
        table=0x1beaf+8*i
        slots=struct.unpack_from('<4H',rom,table)
        assert slots[-1]==0 and all(slots[:3])
        return sum(bool(word(slot+18)&0x2000) for slot in slots[:3])
    if '--balloon-route' in sys.argv:
        plans=json.loads((out/f'balloon-route-input-{pack}.json').read_text())
        for plan in plans:
            restore(state)
            trace=[]
            pads=[]
            losses=[]
            for t,(a,b) in enumerate(plan['keys']+[['','']]*180,1):
                run(1,a,b)
                lives=[balloon_count(i) for i in range(2)]
                if trace and trace[-1][2]!=lives:losses.append([t,lives])
                trace.append([kart(0),kart(1),lives,word(0x38),word(0x2c),word(0x102)])
                pads.append([''.join(k for k,bit in zip('BYLRA',[0x8000,0x4000,0x200,0x100,0x80])
                             if word(0x20+i*2)&bit) for i in range(2)])
            print(pack,losses,trace[-1][3:])
            runs.append(dict(frames=trace,pads=pads,keys=plan['keys'],losses=losses))
        data=dict(pack=pack,crc=hex(zlib.crc32(rom)),initial=initial,index=21,runs=runs)
        (out/f'balloon-route-{pack}.json').write_text(json.dumps(data,separators=(',',':')))
        done()
        sys.exit()
    if star_audio:
        # Capture both pads and the sound driver, including the second
        # player's music changes. Never inject an item or APU command.
        spc=state.index(b'SND:')+11
        assert state[spc+0x800:spc+0x806]==bytes.fromhex('20 cd cf bd e8 00')
        for name,first,second in [('mario',1,0),('luigi',0,1),('together',1,1),
                                  ('relay',1,100),('reverse',75,1),('late',1,493)]:
            restore(state)
            both=first and second
            offset,lag,gas,direction=(90,21,84,'L') if pack=='classic' else (14,4,76,'R')
            if not both:offset,lag,gas=delay if first else 18,0,94
            frames=[]
            keys=[]
            ports=[]
            boundaries=[0]
            pcm=bytearray()
            for t in range(1-offset,301+max(first,second)+690):
                age=t-300
                a=b=''
                if first and t>0:
                    a='B' if t<=gas else 'Y' if t<=280 else ''
                    if both and 15<t<=85:a+=direction
                    if t==145 or age==first:a+='A'
                if second and t>lag:
                    b='B' if t<=lag+94 else 'Y' if t<=280 else ''
                    if t==145 or age==second:b+='A'
                keys.append([a,b])
                run(1,a,b)
                boundaries.append(len(pcm)//4)
                if age==0:
                    assert (not first or word(0xd70)==0xc002) and (not second or word(0xd72)==0xc002)
                frames.append([kart(0)[:3],kart(1)[:3],word(0x1086),word(0x1186),word(0xe10),
                               ram[0xe18],word(0xe0c),word(0x20),word(0x22),word(0xe6a)])
                if any(trigger and 0<=age-trigger<=10 for trigger in (first,second,max(first,second)+512)):
                    blob=save()
                    ports.append([age,blob[spc+244],struct.unpack_from('<H',blob,spc+64)[0]])
            assert len(pcm)>0
            (out/f'star-audio-{pack}-{name}.pcm').write_bytes(pcm)
            pcm=None
            runs.append(dict(name=name,offset=offset,keys=keys,frames=frames,ports=ports,boundaries=boundaries))
        result=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),
                    index=21,initial=initial,runs=runs)
        (out/('star-audio-'+pack+'.json')).write_text(json.dumps(result),encoding='utf8')
        print(pack,result['core'],len(runs),'music runs')
        done()
        sys.exit()
    folder=out/'pairs'
    folder.mkdir(exist_ok=True)
    cases=[
        ('still',[(530,'')]),('brake',[(36,'Y'),(14,'B'),(32,'Y')]),
        ('coast',[(23,'B'),(124,'')]),('short',[(24,'BR'),(54,'Y')]),
        ('spin-left',[(45,'BL'),(48,'YL')]),('spin-right',[(45,'BR'),(48,'YR')]),
        ('slalom',[(18,'BL'),(14,'BR'),(12,'B'),(60,'Y')]),
        ('hit',[(68,'B'),(102,'Y')]),('hit-coast',[(30,'B'),(140,'')]),
        ('hit-slow',[(20,'B'),(155,'')]),('hit-brake',[(37,'B'),(133,'Y')]),
        ('wall',[(106,'BR'),(70,'Y')]),('wall-left',[(106,'BL'),(70,'Y')]),
        ('expire',[(108,'BR'),(425,'Y')]),('late',[(490,''),(24,'BL'),(72,'Y')]),
        ('late-gas',[(510,''),(74,'B')]),('held',[(36,'A'),(36,'B')]),
        ('control-coast',[(19,'BR'),(108,'')]),('control-switch',[(21,'BR'),(16,'BL'),(60,'YR')]),
        ('control-late',[(505,'Y'),(16,'BR'),(66,'')])]
    cases.extend([('check-brake',[(14,'BL'),(48,'YR'),(24,'B')]),
                  ('check-end',[(472,''),(30,'BR'),(18,'Y'),(38,'BL')]),
                  ('check-hit',[(27,'B'),(120,'')])])
    if pack=='horizons':
        cases.append(('limit',[(17,'BL'),(56,'BR'),(24,'BL'),(232,'BR')]))
    for name,actions in cases:
        restore(state)
        offset=delay+((14 if pack=='classic' else 8) if name.startswith('control') else 0)
        keys=['']*offset+['B']*94+['Y']*186+['']*20
        keys[offset+144]+='A'
        button=len(keys)+1
        for n,k in actions:keys.extend([k]*n)
        if 'A' not in keys[button-1]:keys[button-1]+='A'
        frames=[]
        pads=[]
        lives=[]
        ticks=[1,25,39,48,64,100] if name=='hit' else [12,35,52,66,100] if name=='wall' else []
        if name=='still':ticks=[2,3,4,5,6,7,8,9]
        if name=='limit':ticks=[150,297,298]
        for f,k in enumerate(keys,1):
            age=f-button+1
            if age in ticks:capture=folder/f'{pack}-star-{name}-{age}.raw'
            run(1,k)
            capture=None
            upper=next((ram[i+3]>>1&7 for i in range(0x200,0x3c0,4)
                        if ram[i] in (112,128) and 66<=ram[i+1]<=72 and ram[i+2]==128 and ram[i+3]&1),None)
            frames.append([kart(0)+[upper,word(0x38)],kart(1)])
            if balloons:lives.append([balloon_count(i) for i in range(2)])
            pads.append(''.join(k for k,bit in zip('BYLRA',[0x8000,0x4000,0x200,0x100,0x80]) if word(0x20)&bit))
        assert frames[button-2][0][15]==0xc002,(name,offset)
        runs.append(dict(name=name,keys=keys,pads=pads,button=button,frames=frames,ticks=ticks))
        if balloons:runs[-1]['lives']=lives
    meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
    (out/(('balloons-' if balloons else 'star-')+pack+'.json')).write_text(json.dumps(dict(**meta,index=21,initial=initial,grids=grids,runs=runs)),encoding='utf8')
    done()
    sys.exit()

if panels or projectiles or traps or coin_item or feather or boo:
    # Match Race. Both players confirm Mario/Luigi, then choose the second
    # Mushroom Cup course. Each driver approaches a different row of panels.
    restore(title)
    tap();tap('D',20);tap();tap('D',20);tap();tap()
    for _ in range(2):
        run(4,'B');run(10);run(4,'','B');run(90)
    tap('S',122);tap('D',25)
    if feather and pack=='classic':tap('D',25)
    for _ in range(3):tap('S',122)
    run(320)
    assert word(0x2c)==2 and word(0x10b4)==912 and word(0x11b4)==912
    grid_clock=word(0x38)
    state=save()
    def driver(i):
        base=4096+256*i
        return [*snapshot(base)[:4],word(base+0x68),word(0xe00+i*2),
                word(0xd70+i*2),signed(0xd78+i*2),ram[0xd7c+i*2],word(0xd74+i*2),
                word(base+0x58),word(0x20+i*2)]
    def hud(i):
        # $81:B31C points to each port's HUD tile list. Ignore placeholders
        # and empty frames, including the blank half of the flash interval.
        top=word(0xc26+128*i)
        tiles=struct.unpack_from('<9H',rom,0x1b320)
        return tiles.index(top) if top in tiles else -1
    def read_panel():
        return [word(0x1f26),word(0x1ee4)//2,word(0x1eb4),ram[0xd20],driver(0)+[hud(0)],driver(1)+[hud(1)]]
    folder=out/'pairs'
    folder.mkdir(exist_ok=True)
    if feather:
        # Match Race. Earn a feather, stop the roulette, vary the run-up.
        # Ghost Valley 1 has a breakable wall over a void at the north edge.
        classic=pack=='classic'
        index,delay,gas,stop,button=(2,2,182,202,341) if classic else (1,14,132,133,300)
        phase=word(0x1ee6)//2
        cases=[('standing',0,''),('low',12,'BR'),('roll',30,'B'),('brake',34,'YL'),
               ('left',36,'BL'),('right',36,'BR'),('coast',36,''),('reverse',38,'BR'),
               ('feather',60 if classic else 73,'BR'),('control-turn',31,'L'),
               ('control-gas',26,'B'),('control-brake',27,'Y'),('control-coast',29,'R'),
               ('held-left',32,'BL'),('held-right',32,'BR'),('held-switch',29,'BR')]
        if classic:
            cases+=[('edge-'+str(n),n,'B') for n in (42,43,44,45,46,47,51,52,62,63,64,65)]
        else:
            cases+=[('field-'+str(n),n,'B') for n in (1,5,16,24,46,54,58,66,69,71,72,74)]
        for name,n,action in cases:
            restore(state)
            initial=read_panel()
            frames=[]
            keys=[]
            ticks=[1,5,19,32,37,42]+([55,320,350] if classic else []) if name=='feather' else []
            last=380 if classic and n>=45 else 62
            offset=delay+4 if name.startswith('control') else delay
            for t in range(1-offset,button+last):
                age=t-button+1
                k='' if t<=0 else 'B' if t<=gas else 'Y' if t<button-n else 'B'
                if age==0 and name.startswith('held-'):k='BR' if name=='held-right' else 'BL'
                if age>=1:k='BL' if name=='reverse' and age>=18 else action
                if t in (stop,button):k+='A'
                if age in ticks:capture=folder/f'{pack}-{name}-{age}.raw'
                run(1,k)
                capture=None
                keys.append(k)
                top=None
                if 2<=age<=37:
                    top=next((ram[i+1] for i in range(0x200,0x3c0,4)
                              if ram[i] in (112,128) and ram[i+2]==128 and ram[i+3]&15==3),None)
                frames.append([*snapshot(4096)[:12],signed(0x1022),signed(0x1024),
                    signed(0x10ee)+word(0x10ec)/65536,word(0xd70),word(0x10e2),signed(0x94),top])
            assert frames[button+offset-2][15]==0xc001,(name,offset)
            runs.append(dict(name=name,initial=initial,keys=keys,frames=frames,button=button+offset,ticks=ticks))
        meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
        (out/('feather-'+pack+'.json')).write_text(json.dumps(dict(**meta,index=index,runs=runs,phase=phase,clock=grid_clock)),encoding='utf8')
        done()
        sys.exit()
    if boo:
        # Match Race. Delaying the first press changes the natural lottery
        # draw. Both pads stop the roulette, except in the transfer cases.
        classic=pack=='classic'
        phase=word(0x1ee6)//2
        for owner in (0,1):
            delay=([34,4] if classic else [12,0])[owner]
            gas=([60,0] if classic else [20,2])[owner]
            coin=([27,6] if classic else [2,36])[owner]
            shell=([7,4] if classic else [8,6])[owner]
            duplicate=([4,34] if classic else [0,12])[owner]
            # name, start of the other kart, use, roulette stop, opponent press,
            # second press of the user, time observed after use
            cases=[('ready',gas,305,133,0,0,1156),('empty',999,304,0,0,0,84),
                   ('roll',100,305,0,0,0,260),('flash',80,306,133,0,0,90),
                   ('same',coin,305,133,305,0,88),('before',coin,305,133,304,0,88),
                   ('after',coin,305,133,306,0,88),('blocked',coin,305,133,0,370,90),
                   ('use',coin,305,133,0,371,90),('double',duplicate,305,133,305 if owner else 306,0,95),
                   ('double-use',duplicate,305,133,0,371,150),
                   ('control-roll',90,283,0,0,289,160),('control-stop',105,282,133,0,0,125),
                   ('control-ready',shell,312,133,0,0,1156),('control-empty',999,301,0,0,0,89),
                   ('control-same',gas,306,133,306,0,90),('control-earlier',gas,306,133,305,0,90)]
            crossings={'entry':36,'middle':175,'exit':1030,'expired':1100}
            for direction in (0,1):
                for label,start in crossings.items():
                    cases.append((('control-' if direction else '')+'cross-'+label,gas,305,133,0,0,start+103))
            for name,other,button,stop,opposition,again,tail in cases:
                restore(state)
                initial=read_panel()
                frames=[]
                keys=[]
                ticks=[0,3,11,125,160,161,1029,1155] if name=='ready' else []
                for t in range(1,button+tail+1):
                    inputs=[]
                    for i in range(2):
                        age=t-(delay if i==owner else other)
                        key='B' if 0<age<=140 else 'Y' if 140<age<=210 else ''
                        press=133 if i==owner else stop
                        if not classic and i==1 and press:press=148
                        if (press and age==press) or (t in (button,again) if i==owner else t==opposition):key+='A'
                        if 'cross-' in name:
                            turn=int(name.startswith('control-'))
                            start=button+crossings[name.split('-')[-1]]
                            if t>=start+(0 if i==turn else (3 if classic else 4)):
                                key=('BR' if i else 'BL') if i==turn else 'B'
                        inputs.append(key)
                    if t-button in ticks:capture=folder/f'{pack}-boo-{owner}-{t-button}.raw'
                    panel_pixels=[]
                    if t>=button-2 and name in ('ready','control-ready'):boo_pixels=[]
                    run(1,*inputs)
                    capture=None
                    assert len(panel_pixels)==2
                    keys.append(inputs)
                    frames.append([word(0x1f26),word(0x1ee4)//2,*[
                        driver(i)+[word(0x1082+256*i),word(0xc26+128*i),panel_pixels[i],
                            signed(0x1022+256*i),signed(0x1024+256*i)] for i in range(2)]])
                    if boo_pixels is not None:
                        assert len(boo_pixels)==2
                        for port,count in enumerate(boo_pixels):frames[-1][2+port].append(count)
                        boo_pixels=None
                    panel_pixels=None
                assert frames[button-2][2+owner][6]==0xc006,(pack,owner,name)
                assert frames[button-1][2+owner][12]==1152,(pack,owner,name,frames[button-1])
                runs.append(dict(name=name,owner=owner,initial=initial,keys=keys,frames=frames,button=button,ticks=ticks))
        meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
        (out/('boo-'+pack+'.json')).write_text(json.dumps(dict(**meta,index=1,runs=runs,phase=phase,clock=grid_clock)),encoding='utf8')
        print(pack,len(runs),'Boo transfers')
        done()
        sys.exit()
    if coin_item:
        delay=6 if pack=='classic' else 36
        ready=214 if pack=='classic' else 221
        other=16 if pack=='classic' else 58
        for name,offset,gas,brake,button,action in [
            ('early',delay,132,260,ready-1,''),
            ('ready',delay,132,260,ready,''),
            ('first',delay,132,260,ready+1,'B'),
            ('standing',delay,132,280,300,''),
            ('rolling',delay,165,204,245,'B'),
            ('braking',delay,142,255,230,'Y'),
            ('control-left',other,132,218,285,'BL'),
            ('control-right',delay+1,132,218,285,'BR'),
            ('held',delay+1,132,265,280,'A')
        ]:
            restore(state)
            initial=read_panel()
            frames=[]
            keys=[]
            for t in range(1-offset,button+65):
                k='' if t<=0 else 'B' if t<=gas else 'Y' if t<=brake else ''
                if t>=button and button>ready:k=action
                if t in (133,button) and 'A' not in k:k+='A'
                run(1,k)
                keys.append(k)
                frames.append([*driver(0),signed(0x10ee),word(0x10fc),word(0x10ac),signed(0x1022),signed(0x1024)])
            grant=next(i+1 for i,f in enumerate(frames) if f[6]==0xc007)
            runs.append(dict(name=name,initial=initial,keys=keys,frames=frames,button=button+offset,ready=grant))
        meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
        (out/('coins-'+pack+'.json')).write_text(json.dumps(dict(**meta,runs=runs)),encoding='utf8')
        done()
        sys.exit()
    if traps:
        # The second port obtains an item, steers into the first port's
        # lane and drops it. The upper viewport shows the approaching kart.
        phase=word(0x1ee6)//2
        clock=word(0x38)
        starts=[state]
        for profile in (1,2,3):
            restore(title)
            tap();tap('D',20);tap();tap('D',20);tap();tap()
            for _ in range(profile):tap('R',22)
            for _ in range(2):
                run(4,'B');run(10);run(4,'','B');run(90)
            tap('S',122);tap('D',25)
            for _ in range(3):tap('S',122)
            # Driver loading can differ by one frame. Begin all inputs
            # at the same clock, including the phase of the second port.
            run(300)
            gap=clock-word(0x38)
            assert 18<=gap<=22
            run(gap)
            assert word(0x1012)==2*[0,3,2,5][profile] and word(0x38)==clock
            starts.append(save())
        for kind in ('banana','parked'):
            delay=(2 if pack=='classic' else 6) if kind=='banana' else 8
            plans=[
                ('gas',11,0,0,'B'),('odd',11,1,0,'B'),('brake',11,0,174,'Y'),
                ('coast',11,0,166,''),('left',11,0,174,'BL'),('early',11,0,151,'Y'),
                ('edge',10,0,0,'B'),('wide',13,0,0,'B'),('near',12,0,0,'B'),
                ('restart',11,0,255,'BR'),('hop',11,0,173,'Br'),
                ('check',11,3,155,'BY'),('check-turn',11,4,183,'BL'),
                ('control-brake',11,2,161,'Y'),('control-left',11,3,179,'BL'),
                ('control-hop',11,2,169,'Br'),('control-coast',11,1,160,'')
            ]
            trials=[(0,*s) for s in plans]
            for profile,start in [(1,140),(2,233),(3,162)]:
                trials.extend((profile,*s) for s in [
                    ('gas',11,0,0,'B'),('odd',11,1,0,'B'),
                    ('brake',11,2,start-16,'Y'),('coast',11,0,start-11,''),
                    ('left',11,0,start-2,'BL'),('hop',11,0,start-4,'Br'),
                    ('control-release',11,3,start+5,''),('control-hop',11,1,start-7,'Br')
                ])
            for profile,name,turn,wait,change,keys1 in trials:
                restore(starts[profile])
                initial=read_panel()
                frames=[]
                keys=[]
                tag=kind+'-'+(f'p{profile}-' if profile else '')+name
                ticks=[162,176,183,201,220,246,260,295] if not profile and name=='gas' else []
                for f in range(1,delay+620+(54 if profile==2 else 0)):
                    t=f-delay
                    first=t-300-wait
                    left='' if first<=0 else keys1 if first>=change else 'B'
                    right='' if t<=0 else 'B' if t<=132 else 'Y' if t<300 else 'B' if t<390 else 'Y'
                    if 132<t<=132+turn or 300<t<=345:right+='R'
                    if t==147:right+='A'
                    if t==300:
                        assert word(0xd72)==(0xc003 if kind=='banana' else 0xc004)
                        slot=next(b for b in range(0x1a00,0x1c00,128) if not word(b+0x12)&32768)
                        right+='A' if kind=='banana' else 'AD'
                    if first in ticks:capture=folder/f'{pack}-{tag}-{first}.raw'
                    run(1,left,right)
                    capture=None
                    keys.append([left,right])
                    obj=None
                    if t>=300 and word(slot+0x12)&32768:
                        obj=[signed(slot+j)*256+ram[slot+j-1] for j in (0x18,0x1c,0x20)]
                        obj+=[signed(slot+j) for j in (0x22,0x24,0x26)]+[word(slot+0x42)]
                    p=snapshot(4096)[:11]+[signed(4096+j) for j in (0x22,0x24,0xee,0xa6,0xaa,0xa8,0xac,0x5e,0xfa,0xe2)]
                    p+=[word(0x10ec),signed(0x94),word(0x10e4),word(0x1052),word(0xd70),word(0x10e8)]
                    frames.append([p,snapshot(4352)[:6],obj])
                runs.append(dict(name=tag,profile=profile,initial=initial,keys=keys,button=delay+300,wait=wait,ticks=ticks,frames=frames))
        meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
        (out/('traps-'+pack+'.json')).write_text(json.dumps(dict(**meta,runs=runs,phase=phase,clock=clock)),encoding='utf8')
        done()
        sys.exit()
    if projectiles:
        delays=(4,8,20) if pack=='classic' else (6,10,0)
        for item,delay in zip(('green','banana','red'),delays):
            for move in ('rest','roll','left','right','turn'):
                for back in range(1 if item=='red' else 2):
                    name=item+'-'+move+('-back' if back else '')
                    restore(state)
                    initial=read_panel()
                    keys=[]
                    frames=[]
                    button=300+delay
                    ticks={'green-rest':[8,80,150,166,182],'banana-turn':[8,40,82,85],
                           'red-rest':[7,22,44],'banana-rest-back':[8]}.get(name,[])
                    for f in range(1,button+240):
                        t=f-delay
                        key='' if t<=0 else 'B' if t<=132 else 'Y' if t<=218 else ''
                        if t==133:key+='A'
                        if move=='turn' and 133<=t<=206:key+='R'
                        if move not in ('rest','turn') and 227<=t<=305:key='B'
                        if move in ('left','right') and 267<=t<=299:key+='L' if move=='left' else 'R'
                        if f==button:
                            assert word(0xd70)==0xc000+dict(green=4,banana=3,red=5)[item],(name,hex(word(0xd70)))
                            slot=next(b for b in range(0x1a00,0x1c00,128) if not word(b+0x12)&32768)
                        age=f-button+1
                        if 1<=age<=3:
                            key+='A'+('U' if item=='banana' and not back else 'D' if back else '')
                        if age in ticks:capture=folder/f'{pack}-{name}-{age}.raw'
                        run(1,key)
                        capture=None
                        keys.append(key)
                        obj=None
                        if age>0 and word(slot+0x12)&32768:
                            obj=[signed(slot+j)*256+ram[slot+j-1] for j in (0x18,0x1c,0x20)]
                            obj+=[signed(slot+j) for j in (0x22,0x24,0x26,0x2a)]
                            obj+=[word(slot+j) for j in (0x70,0x68,0x42,0x5e,0x6c,0x72,0x14,0x40)]
                        frames.append([*snapshot(4096)[:6],word(0xd70),word(0x10ac),word(0xe00),signed(0x1022),signed(0x1024),[*snapshot(4352)[:3],word(0xe02),signed(0x1122),signed(0x1124)],obj])
                    runs.append(dict(name=name,initial=initial,keys=keys,button=button,back=bool(back),ticks=ticks,frames=frames))
        meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
        (out/('projectiles-'+pack+'.json')).write_text(json.dumps(dict(**meta,runs=runs,clock=grid_clock)),encoding='utf8')
        done()
        sys.exit()
    ticks=[86,109,121,128,134,144,162] if pack=='classic' else [96,116,124,132,142,155,179]
    first,second=(157,130) if pack=='classic' else (148,161)
    for name,delay,hop,a,b in [
        ('both',0,0,[],[]),
        ('stop',0,0,[137],[149]),
        ('held',0,0,list(range(101,245)),list(range(147,234))),
        ('jump',0,119,[172],[]),
        ('offset',7,0,[158],[146]),
        ('late',20,0,[305],[311]),
        ('control',4,0,[169],[164]),
        ('control-hop',9,123,[],[203]),
        *((f'window-{i}',0,0,[first+i],[second+i]) for i in range(4))
    ]:
        restore(state)
        initial=read_panel()
        frames=[]
        keys=[]
        for f in range(1,451):
            gas='' if f<=delay else 'B' if f<=170+delay else 'Y' if f<=245+delay else ''
            left=gas+('A' if f in a else '')+('r' if f==hop else '')
            right=gas+('A' if f in b else '')
            if name=='both' and f in ticks:capture=folder/f'{pack}-1-{f}.raw'
            panel_pixels=[]
            run(1,left,right)
            capture=None
            assert len(panel_pixels)==2
            keys.append([left,right])
            frames.append(read_panel()+panel_pixels)
            panel_pixels=None
        runs.append(dict(name=name,initial=initial,keys=keys,frames=frames))
    meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
    (out/('panels-'+pack+'.json')).write_text(json.dumps(dict(**meta,runs=runs,ticks=ticks)),encoding='utf8')
    # Reach a real mushroom via ordinary play. Use earlier/later controller
    # polls to exercise both edges of readiness, plus independent approaches.
    delay,manual,ready=(0,137,222) if pack=='classic' else (2,144,231)
    boosts=[]
    for name,throttle,brake,button,after,count in [
        ('before-ready',170,245,ready-1,'',5),
        ('on-ready',170,245,ready,'',5),
        ('first-ready',170,245,ready+1,'B',44),
        ('coast',132,238,245,'',51),
        ('brake',132,238,245,'Y',51),
        ('stationary',132,280,300,'B',45),
        ('wall',300,300,ready+1,'B',46),
        ('control-roll',136,236,255,'',46),
        ('control-turn',134,268,275,'BR',41),
        ('check-left',137,263,280,'BL',39),
        ('check-gas',133,258,263,'B',42)
    ]:
        restore(state)
        initial=read_panel()
        frames=[]
        keys=[]
        for f in range(1,button+count+1):
            t=f-delay
            k='' if t<=0 else 'B' if t<=throttle else 'Y' if t<=brake else ''
            if f>=button and button>ready:k=after
            if f in (manual,button):k+='A'
            run(1,k)
            keys.append(k)
            frames.append([*driver(0),signed(0x10ee),word(0x10fc),word(0x10ac),signed(0x1022),signed(0x1024)])
        boosts.append(dict(name=name,initial=initial,keys=keys,frames=frames,button=button,ready=ready))
    (out/('mushroom-'+pack+'.json')).write_text(json.dumps(dict(**meta,runs=boosts)),encoding='utf8')
    print(pack,meta['core'],len(runs),'two-player item runs')
    done()
    sys.exit(0)
if warning:
    for _ in range(3):tap()
    choose_course(save(),0)
    state=save()
    plans=[('left',[(360,'BL'),(90,'B')]),('right',[(80,'B'),(180,'BR'),(40,'B')]),
           ('short',[(90,'B'),(80,'BL'),(40,'B')]),
           ('late',[(140,'B'),(160,'BL'),(40,'B')]),
           ('early',[(30,'B'),(110,'BR'),(70,'B')]),
           ('control-right',[(75,'B'),(130,'BR'),(25,'B')]),
           ('control-left',[(13,'B'),(150,'BL'),(28,'B')]),
           ('check-rebound',[(55,'B'),(106,'BR'),(24,'B')])]
    for name,inputs in plans:
        record(name,0,state,inputs)
        runs[-1].update(control=name.startswith('control-'))
    meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
    (out/('warning-'+pack+'.json')).write_text(json.dumps(dict(**meta,runs=runs)),encoding='utf8')
    done()
    sys.exit(0)
if ramps:
    for _ in range(3):tap()
    choose_course(save(),17)
    state=save()
    for coast in (0,5,12,22,32,40,52,68,88):
        record('coast-'+str(coast),0,state,[(600,'B'),(coast,''),(156-coast,'B')])
    for release in (654,655,656,658,676,677):
        record('release-'+str(release),0,state,[(release,'B'),(756-release,'')])
    (out/'ramps.json').write_text(json.dumps(dict(runs=runs)),encoding='utf8')
    done()
    sys.exit(0)
if fish:
    for _ in range(3):tap()
    course=save()
    def school():
        objects=[]
        for a in range(0x1800,0x1a00,128):
            assert word(a+4)==0xdf7e
            objects.append([signed(a+j)*256+ram[a+j-1] for j in (24,28,32)]+
                           [signed(a+j) for j in (34,36,38,40,42)])
        return [word(0x1f26),word(0xd34)//2,objects]
    starts={}
    for index in ([10,16] if pack=='classic' else [4,11]):
        choose_course(course,index)
        start=save()
        starts[index]=school()
        start_clock=word(0x38)
        controls=(1,4,6,12,14,16,19,29,55,80,93,112,150,185,2,8,10,75,120) if pack=='horizons' and index==11 else ()
        for delay in (0,9,24,40,65)+controls:
            restore(start)
            frames=[]
            for f in range(320+max(0,delay-65)):
                run(1,'B' if f>=delay else '')
                frames.append([snapshot(4096),*school(),word(0x10a6),word(0x105e),word(0x20)])
            runs.append(dict(index=index,delay=delay,control=delay in controls,frames=frames,start_clock=start_clock))
    meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
    (out/('fish-start-'+pack+'.json')).write_text(json.dumps(dict(**meta,starts=starts)),encoding='utf8')
    (out/('fish-'+pack+'.json')).write_text(json.dumps(dict(**meta,runs=runs)),encoding='utf8')
    print(pack,meta['core'],len(runs),'fish runs')
    done()
    sys.exit(0)
if pictures:
    for _ in range(3):tap()
    course=save()
    folder=out/'pairs'
    folder.mkdir(exist_ok=True)
    plan=[(0,[(94,'B'),(32,'BLr'),(12,'BRr'),(8,'Br')],[1,88,104,121,138])]
    if pack=='classic':
        plan.append((0,[(80,'B'),(180,'BR'),(40,'B')],[148,149,154,183]))
        plan.append((10,[(160,'B'),(550,'BR')],[520,580,640,666,695,710]))
        plan.extend([(8,castle+[(403,'B')],[318,339,364,368,384,420,452,506]),
                     (2,[(611,'B')],[330,332,335,338,358,403,502,569,590,610]),
                     (10,[(682,'B')],[165,228,358,424,449,461,522,681]),(19,[(430,'B')],[225,266,326,429])])
    else:
        plan.append((0,[(140,'B'),(160,'BL'),(40,'B')],[282,290,300,320,334]))
        plan.extend([(15,jungle+[(326,'B')],[165,169,186,217,243,310]),
                     (2,[(419,'B')],[176,206,244,418]),(4,[(720,'B')],[194,536,719]),
                     (11,[(270,'B')],[174,188,195,206,225,253]),
                     (19,[(364,'B')],[160,239,363])])
    cases=[]
    for index,inputs,ticks in plan:
        choose_course(course,index)
        start_clock=word(0x38)
        shots=[]
        frame=0
        for count,keys in inputs:
            for _ in range(count):
                frame+=1
                if frame in ticks:capture=folder/f'{pack}-{index}-{frame}.raw'
                run(1,keys)
                if capture:
                    shots.append(dict(frame=frame,ref=snapshot(4096)))
                    capture=None
        cases.append(dict(start_clock=start_clock,index=index,inputs=inputs,shots=shots))
    (folder/(pack+'.json')).write_text(json.dumps(cases),encoding='utf8')
    print(pack,sum(len(c['shots']) for c in cases),'frames captured')
    done()
    sys.exit(0)
if navigation and '--slalom' in sys.argv:
    banks='--banks' in sys.argv
    confirm='--slalom-confirm' in sys.argv
    verify=confirm or '--slalom-check' in sys.argv
    assert not (verify and banks)
    driver=int(sys.argv[sys.argv.index('--slalom-driver')+1]) if '--slalom-driver' in sys.argv else 0
    assert 0<=driver<8
    if driver>=4:tap('D',20)
    for _ in range(driver%4):tap('R',16)
    for _ in range(3):tap()
    course=save()
    if '--slalom-rescue' in sys.argv:
        assert pack=='classic' and driver in (3,7)
        choose_course(course,17)
        assert word(0x1012)==2*[0,3,2,5,1,7,4,6][driver]
        grid=save()
        for delay in range(99,110):
            for steer in ('','L','R'):
                record('17',driver%4,grid,[(delay,'B'),(42,'BLr'),(23,'BRr'),(16,'B'),(27,'YR'),
                       (58,'BR'),(24,'BL'),(200,'B'),(100,'B'+steer),(60,'B')])
        meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),driver=driver)
        (out/f'slalom-rescue-classic-d{driver}.json').write_text(json.dumps(dict(**meta,runs=runs)),encoding='utf8')
        print(pack,driver,len(runs),'recovery runs')
        done()
        sys.exit(0)
    for index in range(20):
        if verify and index not in ([2,10,16,17] if pack=='classic' else [2,4,10,11]):continue
        if banks and index not in ([1,10,15,18] if pack=='classic' else [1,4]):continue
        choose_course(course,index)
        assert word(0x1012)==2*[0,3,2,5,1,7,4,6][driver]
        assert word(0x10b4)==[912,880,944,864][driver%4]
        clock=word(0x38)
        grid=save()
        for side,opposite in [('L','R'),('R','L')]:
            delays=[81,85,105,109] if banks else [82,84,106,108] if verify else [83,107]
            for delay in ([80,86,104,110] if confirm else delays):
                for pedal in (['Y','','r'] if banks else ['Y']):
                    record(str(index),driver%4,grid,[(delay,'B'),(42,'B'+side+'r'),(23,'B'+opposite+'r'),
                           (16,'B'),(27,pedal+opposite),(58,'B'+opposite),(24,'B'+side),(63,'B')])
                    runs[-1]['start_clock']=clock
    meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),driver=driver)
    suffix=f'-d{driver}' if driver else ''
    series='banks' if banks else 'slalom-confirm' if confirm else 'slalom-check' if verify else 'slalom'
    (out/(series+'-'+pack+suffix+'.json')).write_text(json.dumps(dict(**meta,runs=runs)),encoding='utf8')
    print(pack,meta['core'],driver,len(runs),'slalom runs')
    done()
    sys.exit(0)
if navigation:
    for _ in range(3):tap()
    course=save()
    maps=[]
    trial_crc=[]
    for index in range(20):
        choose_course(course,index)
        trial_crc.append(zlib.crc32(bytes(ram[0x10000:0x14000])))
        # The console converts the AI polygons to two 64 x 64 rasters.
        # $80:B373 reads a little-endian word ending at the target's direction byte.
        def encoded(begin,end):
            return base64.b64encode(bytes(ram[begin:end])).decode('ascii')
        maps.append(dict(block_phase=word(0x1de32)//4,zones=encoded(0x15000,0x16000),angles=encoded(0x13fff,0x15000),
                         targets=[[word(0x900+j*2),word(0xa00+j*2)] for j in range(128)]))
        record(str(index),0,save(),[(720,'B')])
    meta=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)))
    (out/('navigation-'+pack+'.json')).write_text(json.dumps(dict(**meta,maps=maps)),encoding='utf8')
    (out/('courses-'+pack+'.json')).write_text(json.dumps(dict(**meta,runs=runs,trial_crc=trial_crc)),encoding='utf8')
    print(pack,meta['core'],len(maps),'navigation grids and straight runs')
    done()
    sys.exit(0)
if water:
    assert not hops
    for _ in range(3):tap()
    tap('L',25);tap('D',25);tap('D',25);tap('R',25)
    tap();tap();run(412)
    state=save()
    for name,key in [('shore','BR'),('straight','B'),('coast',''),('left','BL')]:
        record(name,0,state,[(160,'B'),(550,key)])
    # Independent checks after tuning the original four continuous inputs.
    for name,actions in [
        ('delayed-right',[(195,'B'),(515,'BR')]),
        ('late-left',[(223,'B'),(487,'BL')]),
        ('resume',[(175,'B'),(71,''),(464,'B')]),
        ('reverse-steer',[(179,'B'),(58,'BL'),(473,'BR')])
    ]:
        record(name,0,state,actions)
    result=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,runs=runs)
    (out/'water-classic.json').write_text(json.dumps(result),encoding='utf8')
    print(result['core'],len(runs),'water runs')
    done()
    sys.exit(0)
if hops:
    for driver in range(8):
        restore(menu)
        if driver>=4:tap('D',20)
        profile=driver%4
        for _ in range(profile):tap('R',16)
        for _ in range(5):tap()
        run(411)
        assert word(0x1012)==2*[0,3,2,5,1,7,4,6][driver]
        assert word(0x10b4)==[912,880,944,864][profile]
        state=save()
        for name,actions in [
            ('still',[(1,'r'),(23,'')]),
            ('slow',[(5,'B'),(1,'Br'),(22,'B')]),
            ('held',[(89,'B'),(42,'Br')]),
            ('early',[(62,'B'),(1,'Br'),(16,'B'),(1,'Br'),(21,'B')]),
            ('repeat',[(62,'B'),(1,'Br'),(17,'B'),(1,'Br'),(21,'B')]),
            ('turn',[(89,'B'),(12,'BLr'),(9,'BRr'),(4,'B')])
        ]:
            record(name,profile,state,actions)
            runs[-1]['driver']=driver
    result=dict(core=info.name.decode()+' '+info.version.decode(),pack=pack,crc=hex(zlib.crc32(rom)),runs=runs)
    (out/('hops-'+pack+'.json')).write_text(json.dumps(result),encoding='utf8')
    print(pack,result['core'],len(runs),'runs',sum(len(r['frames']) for r in runs),'frames')
    done()
    sys.exit(0)
for profile in range(4):
    restore(menu)
    for _ in range(profile):tap('R',15)
    for _ in range(5):tap()
    run(411)
    state=save()
    assert word(0x10b4)==[912,880,944,864][profile]
    record('straight',profile,state,[(110,'B')])
    record('turn',profile,state,[(88,'B'),(32,'BL'),(15,'BR'),(8,'B')])
    record('coast',profile,state,[(91,'B'),(25,''),(14,'Y')])
    record('drift',profile,state,[(94,'B'),(32,'BLr'),(12,'BRr'),(8,'Br')])
    if not profile:
        record('front',0,state,[(256,'B')])
        record('oblique',0,state,[(90,'B'),(32,'BR'),(59,'B')])
        record('bend',0,state,[(110,'B'),(47,'BL'),(25,'B'),(35,'BL')])

restore(title)
tap();tap('D',20);tap();tap('D',20);tap();tap()
for _ in range(2):
    run(4,'B');run(10);run(4,'','B');run(90)
for _ in range(4):tap('S',122)
run(320)
record('contact',0,save(),[(90,'B/B'),(40,'BR/BL')],True)
result=dict(core=info.name.decode()+' '+info.version.decode(),runs=runs)
(out/'reference.json').write_text(json.dumps(result),encoding='utf8')
print(result['core'],len(runs),'runs',sum(len(r['frames']) for r in runs),'frames')
done()
