"""Local build of Jump Prix's WebAssembly module from the original user cartridge."""
from pathlib import Path
from bank import pack
import os,sys,subprocess as sp,concurrent.futures as cf
from hashlib import sha256
here=Path(__file__).resolve().parent
root=here.parents[1]
base=root/'out/jumpprix'
w=base/'wasm'
source=base/'phase1/source'
s=source/'SuperMarioWorldRecomp-0.15.17'
e=source/'snesrecomp-af3c34538dcd59c0c690fac1a7f97945c1d7915a'
a=e/'runner/src'
clang=str(Path(os.getenv('WASI_SDK_PATH',w/'sdk'))/'bin/clang.exe')
gen=w/'gen'
obj=w/'obj'
obj.mkdir(parents=True,exist_ok=True)
if not (gen/'funcs.h').is_file() or '--generate' in sys.argv:
    rom=Path(os.getenv('LANCADE_SMW_ROM',root/'Privatarchiv/Quellen/Super Mario World (USA).sfc')).resolve()
    if sha256(rom.read_bytes()).hexdigest()!='0838e531fe22c077528febe14cb3ff7c492f1f5fa8de354192bdff7137c27f5b':
        sys.exit('US cartridge mismatch')
    if (w/'cargo/bin/cargo.exe').is_file():
        os.environ.update(CARGO_HOME=str(w/'cargo'),RUSTUP_HOME=str(w/'rustup'),
                          RUSTUP_TOOLCHAIN='1.97.1-x86_64-pc-windows-gnu',
                          PATH=str(w/'cargo/bin')+os.pathsep+os.environ['PATH'])
    os.environ['CARGO_TARGET_DIR']=str(w/'rustbin')
    sp.run([sys.executable,'-B',e/'snesrecomp_cli.py','generate','--project-root',s,
            '--rom',rom,'--cfg-dir','recomp','--out-dir',gen,'--funcs-h',gen/'funcs.h','--cfg-roots'],check=True)
flags=['-O1','-DNDEBUG','-ffunction-sections','-fdata-sections','-fno-strict-aliasing','-fwrapv','-w','-D_WASI_EMULATED_PROCESS_CLOCKS']
for path in [here/'include',gen,s/'src',a,a/'snes',e/'runner',e/'host']:
    flags+=['-I',str(path)]
sources=[a/(name+'.c') for name in 'cpu_state common_cpu_infra common_rtl recomp_hw execution_mode program_module program_sources'.split()]
sources+=[a/'snes'/(name+'.c') for name in 'apu cart color_lut cpu dma dsp dsp_clock interp_bridge interp816 joypad last_cycle ppu ppu_legacy snes snes_other spc'.split()]
sources+=[s/'src'/(name+'.c') for name in 'smw_rtl smw_00 gen_stubs'.split()]
# A synchronous browser step consumes one NTSC frame (~533 stereo samples).
# Keep a small interpolation reserve. The desktop's asynchronous cushion
# and old PCM accumulated during bulk SPC uploads are unnecessary here.
audio=w/'common_rtl.c'
body=(a/'common_rtl.c').read_text()
assert '#define RTL_AUDIO_TARGET_NATIVES 2136u' in body
body=body.replace('#define RTL_AUDIO_TARGET_NATIVES 2136u','#define RTL_AUDIO_TARGET_NATIVES 720u')
# This reactor can feed ~537 natives for 533 output samples. The
# desktop's 0.5% rate adjustment cannot catch up even at full trim.
assert '#define RTL_AUDIO_SERVO_MAX      0.005' in body
body=body.replace('#define RTL_AUDIO_SERVO_MAX      0.005','#define RTL_AUDIO_SERVO_MAX      0.015')
site='  rtl_render_native(g_snes->apu->dsp, audio_buffer, samples);'
assert body.count(site)==1
body=body.replace(site,'''  if (dsp_available(g_snes->apu->dsp) > 1600)
    dsp_trimSamples(g_snes->apu->dsp, RTL_AUDIO_TARGET_NATIVES);
'''+site)
if not audio.exists() or audio.read_text()!=body:audio.write_text(body)
sources[sources.index(a/'common_rtl.c')]=audio
sources+=list(gen.glob('*.c'))
# Apply the race rules only to copies of the generated banks. Direct reference
# runs keep the cartridge behavior. Never change the ROM or generator inputs.
def race_bank(name, edits):
    source=gen/(name+'_v2.c')
    text=source.read_text()
    for old,new in edits:
        assert old in text,(name,old)
        text=text.replace(old,new)
    text='extern int jp_race, jp_contact;\n'+text
    target=w/('race_'+source.name)
    if not target.exists() or target.read_text()!=text:target.write_text(text)
    sources[sources.index(source)]=target

# These loads test the sign bit of Funky's passed flag, not a path event.
# Preserve the real completion flag for navigation, saves and course replays.
for name in ['bank00_part05','bank01_part03','bank01_part07','bank02_part04','bank02_part05','bank0c']:
    edits=[]
    for width,address,mask in [(8,'1eeb','0x7f'),(16,'1eea','0x7fff')][:2 if name=='bank00_part05' else 1]:
        read=f'cpu_read{width}(cpu, cpu->DB, (uint16)(0x{address}))'
        edits.append((read,f'({read} & (jp_race ? {mask} : 0xffff))'))
    race_bank(name,edits)
# Skip the cartridge countdown, including its hurry music and timeout.
race_bank('bank00_part01',[('L_8E28_M1X1:', 'L_8E28_M1X1: if(jp_race)goto L_8E6F_M1X1;')])
# A live map normally reuses Layer 2 from the last visit. Rebuild the
# graphics from the active event bits, without restoring an old save
# ($A0F3) or enabling the dark continue-screen color math ($A105).
race_bank('bank00_part04',[
    # Both map layers have now been rebuilt. Edit them before the PPU upload.
    ('L_A12A_M1X1:', '''L_A12A_M1X1:
    if(jp_race){extern void jp_trim_map(void);jp_trim_map();}'''),
    ('goto L_A11B_M1X1; }','if(jp_race)goto L_A101_M1X1; goto L_A11B_M1X1; }'),
    ('L_A105_M1X1:', '''L_A105_M1X1:
    if(jp_race && !cpu_read8(cpu,cpu->DB,0x13c9)){
      cpu_write_a_m(cpu,0x30);
      cpu_write_x_x(cpu,0x15);
      goto L_A11B_M1X1;
    }''')])
# UpdateSaveBuffer ($04:904F) keeps the in-memory progress, but never
# queues the Save & Continue window in a match. No synthetic button input.
prompt='cpu_write8(cpu, cpu->DB, (uint16)(0x1b87), _v7);'
race_bank('bank04_part02',[(prompt,'if(!jp_race)'+prompt)])
# Bank 04, CheckIfDestroyTileEventIsActive. No ruins or demolitions.
race_bank('bank04_part0c',[('L_E6B3_M1X0:',
    'L_E6B3_M1X0: if(jp_race)goto L_E684_M1X0;')])
# Sprite B9 still runs SolidSprite ($01B44F) on all four faces. Cancel its
# bump timer before the draw offset and delayed message/sound are evaluated.
race_bank('bank03_part01',[('L_8D73_M1X1:', '''L_8D73_M1X1:
    if(jp_race)cpu_write8(cpu,0,0x1558+cpu->X,0);''')])
# Only the small-player damage branch is a recoverable contact. A direct
# call to the kill routine (crushing, timeout, lava) must restart the room.
race_bank('bank00_part0e',[('RecompReturn _tc = DamagePlayer_Kill_M1X1(cpu);',
    'jp_contact=1; RecompReturn _tc = DamagePlayer_Kill_M1X1(cpu);')])
sources+=[here/'browser.c',here/'disabled.c',here/'players.c',here/'renderer.c',here/'scene.c']
if not (w/'custom.h').exists():
    sys.exit('Run build/jumpprix-sprites.cjs with the local player archives first')
pack(root,w/'players.h')
# The optional comparison module uses the previous rasterizer. None of its
# sprite or pixel patches are applied to the shipped game.
reference='--reference' in sys.argv
if reference:
    # At the final pixel write only, let the costume mask suppress the old body.
    ppu=w/'reference_ppu.c'
    native=(a/'snes/ppu.c').read_text()
    site='if (pixel == 0) continue;\n        if (ws_clip_left'
    assert native.count(site)==1
    body=('extern unsigned char jp_hide[128],jp_tint[128]; extern unsigned jp_ending; extern unsigned jp_plane(int,int,int,unsigned); extern unsigned short jp_color(int,int,int);\n'+native.replace(site,
          'if (pixel == 0 || jp_hide[slot]) continue;\n        if (ws_clip_left'))
    fetch='uint32 plane = addr[0] | addr[8] << 16;'
    assert body.count(fetch)==1
    body=body.replace(fetch,fetch+'''
                if (jp_tint[index>>1]>=3 || jp_ending)
                  plane=jp_plane(index>>1,usedTile,row,plane);''')
    write='dst[0] = z + pixel;\n                if(ppu->extraObjectCount)'
    assert body.count(write)==1
    body=body.replace(write,'''dst[0] = z + pixel;
                    if(ppu->extraObjectCount)
                      ppu->objectColors[dst-ppu->objBuffer.data]=jp_color(slot,pixel,usedTile);
                    if(ppu->extraObjectCount)''')
    if not ppu.exists() or ppu.read_text()!=body:ppu.write_text(body)
    sources[sources.index(a/'snes/ppu.c')]=ppu
flags+=['-I',str(w),'-I',str(here)]
# The generated dispatcher expects a RecompReturn also for unused sprite $36.
# Its implementation only calls Die. Leave the upstream worktree untouched.
rtl=w/('reference_rtl.c' if reference else 'smw_rtl.c')
body=(s/'src/smw_rtl.c').read_text().replace('void SmwRejectUnusedSprite36','RecompReturn SmwRejectUnusedSprite36')
site='    ppu_runLine(g_ppu, i);'
assert body.count(site)==1
# SmwRendererCaptureLine now emits the game scene directly.
if reference:
    hook='    SmwRendererCaptureLine(g_ppu, i);'
    assert body.count(hook)==1
    body=body.replace(hook,'')
    sources.append(here/'reference.c')
    driver=w/'reference_browser.c'
    before=(here/'browser.c').read_text().replace('  jp_sample();',
        '  PpuBeginDrawing(g_ppu,(uint8_t*)pixels,1024,kPpuRenderFlags_NewRenderer);\n  jp_sample();')
    before=before.replace('else SmwDrawPpuFrame();','else {extern void jp_reference_frame(void);jp_reference_frame();}')
    if not driver.exists() or driver.read_text()!=before:driver.write_text(before)
    sources[sources.index(here/'browser.c')]=driver
else:
    body=body.replace(site,'')
if not rtl.exists() or rtl.read_text()!=body:rtl.write_text(body)
sources[sources.index(s/'src/smw_rtl.c')]=rtl
headers=max(f.stat().st_mtime for d in (here/'include',gen,a,s/'src') for f in d.rglob('*.h'))
def compile(p):
    # Legacy generated ppu.c used the same stem as the stock device file.
    o=obj/('device_ppu.o' if p==a/'snes/ppu.c' else p.stem+'.o')
    if not p.exists():return (p,'missing')
    deps=(here/'renderer.h').stat().st_mtime if p.stem in ('scene','renderer','browser','reference_browser') else 0
    if p.stem in ('scene','players','reference'):deps=max(deps,(here/'appearance.h').stat().st_mtime)
    if '--clean' not in sys.argv and o.exists() and o.stat().st_mtime>max(p.stat().st_mtime,headers,deps,max((w/'players.h').stat().st_mtime,(w/'custom.h').stat().st_mtime) if p.stem=='players' else 0):return o
    res=sp.run([clang,*flags,'-c',str(p),'-o',str(o)],stdout=sp.PIPE,stderr=sp.STDOUT)
    if res.returncode:
        msg=res.stdout.decode(errors='replace')
        (obj/(p.stem+'.log')).write_text(msg)
        return (p,next((l.split('error: ')[-1] for l in msg.splitlines() if 'error:' in l),msg[:120]))
    return o
if __name__=='__main__':
    with cf.ThreadPoolExecutor(5) as pool:
        out=list(pool.map(compile,sources))
    errors={}
    for result in out:
        if isinstance(result,tuple):errors.setdefault(result[1],[]).append(result[0].name)
    for k,v in errors.items():print(k,', '.join(v[:8]),len(v))
    print(len(out),'sources')
    if errors:sys.exit(1)
    sp.run([clang,'-mexec-model=reactor','-O2','-Wl,-z,stack-size=2097152','-Wl,--allow-undefined-file='+str(here/'imports.txt'),'-Wl,--fatal-warnings','-lwasi-emulated-process-clocks','-o',str(w/('world-reference.wasm' if reference else 'world.wasm')),*map(str,out)],check=True)
