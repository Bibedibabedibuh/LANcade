"""Offline mastering from local ElevenLabs WAV takes. Run from repository root with NumPy."""
import hashlib, io, json, struct, wave
from pathlib import Path
import numpy as np

work = Path('out/funtracks/eleven-sfx')
pack = Path('resources/turbo-rally')
docs = Path('docs/audio-remaster/funtracks')
assets = {a['id']: a for a in json.loads((docs/'manifest.json').read_bytes())['assets'] if a.get('master')}
jobs = json.loads((work/'jobs.json').read_bytes())
downloads = json.loads((work/'downloads.json').read_bytes())
assert len(jobs) == len(assets) == len({j['id'] for j in jobs}) == 127
S = 48000
def sha(data):
    return hashlib.sha256(data).hexdigest()

def rms(x):
    return np.sqrt(np.mean(x*x))

def frame(t):
    return round(t*S)

def read(name, sources):
    p = work/'raw'/(name+'.wav')
    digest = sha(p.read_bytes())
    if name in downloads:
        assert digest == downloads[name]['sha256']
    sources.append(dict(file=p.name, sha256=digest, download=downloads.get(name,{}).get('file')))
    with wave.open(str(p),'rb') as w:
        assert w.getsampwidth()==2 and w.getframerate()==S
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,w.getnchannels()).mean(1)/32768
    x -= x.mean()
    assert rms(x) > 1e-5
    return x

def trim(x):
    attack=np.flatnonzero(abs(x)>.045*np.max(abs(x)))[0]
    return x[max(0,attack-frame(.002)):]

def steady(x,n):
    # Match start/end timbre and prefer sustained rpm over a rev sweep.
    w=frame(.04)
    levels=np.array([rms(y) for y in np.array_split(x,len(x)//w)])
    def score(i):
        y=x[i:i+n]
        a=np.abs(np.fft.rfft(y[:w]))
        b=np.abs(np.fft.rfft(y[-w:]))
        m=levels[i//w:(i+n)//w]
        return (np.linalg.norm(a-b)/(np.linalg.norm(a+b)+1e-9)
                + (m.std()+.14*levels.max())/(m.mean()+1e-9))
    return min(range(w,len(x)-n,w//2),key=score)

def edit(job, sources):
    name=job['id']
    n=frame(job['duration_s']) + (frame(.05) if job['loop'] else 0)
    motor=name.startswith('motor')
    k=-1 if motor else int(name[3:])
    x=read({48:'boost-thrust',61:'evil',62:'lone'}.get(k,name),sources)
    if motor:
        start=steady(x,n)
        return x[start:start+n]
    if job['loop'] and k!=97:
        start=min(max(0,(len(x)-n)//2),frame(.11))
        y=x[start:start+n]
        if k==98:
            y=.6*y+.4*np.roll(y,frame(.103))
        return np.pad(y,(0,n-len(y)),mode='wrap')
    x=trim(x)
    out=np.zeros(n)
    def hit(src, at=0, seconds=None, pitch=1, gain=1):
        a=frame(at)
        length=min(n-a,frame(seconds) if seconds else n,int(len(src)/pitch))
        y=np.interp(np.arange(length)*pitch,np.arange(len(src)),src)
        fade=min(frame(.012),length//5)
        y[:min(48,fade)]*=np.linspace(0,1,min(48,fade))
        y[-fade:]*=np.linspace(1,0,fade)
        out[a:a+length]+=y*gain
    if k==50:
        # Four bright impulses. Keep the valve attack on the first pulse.
        for i in range(4):
            hit(x,.069*i,.057,2235/804)
        hit(x,0,.048,1,.25)
    elif k==64:
        hit(x,pitch=416/785)
    elif k==65:
        tone=trim(read('continuous',sources))
        hit(tone,pitch=523/1001,gain=rms(x)/rms(tone))
        hit(x,pitch=523/587,gain=.28)
    elif k==48:
        # A quick valve burst, then let the rising turbine carry the boost.
        rise=trim(read('boost-rise',sources))
        t=np.arange(len(rise))/S
        envelope=np.interp(t,[0,.09,.38,.94,1.26,1.58,1.72],[.28,.75,1,1,.68,.18,0])
        hit(x,pitch=1.08,gain=.74)
        hit(rise*envelope,.025,pitch=1.13,gain=rms(x)/rms(rise))
        # Fade in only the air tail, without repeating the valve transient.
        air=x[frame(.12):]
        hit(air*np.minimum(1,np.arange(len(air))/frame(.18)),.72,pitch=.94,gain=.45)
    elif k==67:
        layer=trim(read('magical',sources))
        hit(x)
        hit(layer,.018,gain=.65*rms(x)/rms(layer))
    elif k in (56,59,60,97):
        sequences={56:[(0,.27,1),(.34,.24,1.22),(.67,.72,1.06)],
                   59:[(0,.193,1),(.276,.246,1.04)],
                   60:[(0,.59,1),(.89,1.31,.97)],
                   97:[(0,1.33,1),(1.6,.69,1.02)]}
        for at,d,p in sequences[k]:
            hit(x,at+.05 if k==97 else at,d,p)
    elif k==165:
        hit(x,4160/11025)
        hit(x,0,.27,.87,.45)
    else:
        hit(x)
        if k==69:
            hit(x[frame(.067):],.043,.97,.86,1.5)
        if k==41:
            hit(x,.028,.29,.62,.86)
    return out

def master(j):
    sources=[]
    x=edit(j,sources)
    clock=j['source_clock']
    hz=clock*2 if clock<16000 else clock
    n=round(hz*j['duration_s'])
    # Suppress subsonic energy and aliasing before downsampling.
    pad=2400
    y=np.pad(x,pad,mode='reflect')
    f=np.fft.rfftfreq(len(y),1/S)
    eq=np.sin(np.clip((f-17)/27,0,1)*np.pi/2)**2
    eq*=np.cos(np.clip((f/hz-.414)/.078,0,1)*np.pi/2)**2
    # Restore the dominant bands of the asphalt squeal and the high dry
    # desert ambience. Suppress the pitched motor and bell in those takes.
    if j['id']=='fx-16':
        eq*=.29+2.6*np.exp(-.5*((f-760)/116)**2)+.55*np.exp(-.5*((f-1570)/300)**2)
    if j['id']=='fx-98':
        eq*=.007+.92*np.exp(-.5*((f-4610)/610)**2)+.24*np.exp(-.5*((f-5900)/1400)**2)
    x=np.fft.irfft(np.fft.rfft(y)*eq,n=len(y))[pad:-pad]
    preroll=round(hz*.05) if j['loop'] else 0
    full=np.interp(np.arange(n+preroll)*S/hz,np.arange(len(x)),x)
    x=full[preroll:].copy()
    start,end=[round(t*clock) for t in (j['markers'] or (0,0))]
    loop=j['loop']
    a,b=(start*hz//clock,end*hz//clock) if end else (0,n)
    if loop:
        # Fold the actual pre-roll into the tail without stretching the engine pulses.
        size=min(round(hz*.043),(b-a)//5)
        u=np.linspace(0,np.pi/2,size)
        pre=full[preroll+a-size:preroll+a]
        x[b-size:b]=x[b-size:b]*np.cos(u)+pre*np.sin(u)
        if b<n:
            tail=min(size,n-b)
            v=np.linspace(0,np.pi/2,tail)
            x[b:b+tail]=x[b:b+tail]*np.sin(v)+x[a:a+tail]*np.cos(v)
    if j['id']=='fx-16':
        # A long drift must still read as tire squeal in the quiet part of the take.
        windows=np.array_split(x,24)
        energy=np.array([rms(w) for w in windows])
        gain=np.minimum(3,(rms(x)/(energy+1e-6))**.67)
        x*=np.interp(np.arange(n),np.linspace(n/48,n-n/48,24),gain)
    x-=x.mean()
    if not loop or a:
        x[:24]*=np.linspace(0,1,24)
    if not loop or b<n:
        count=min(n-b if loop else n//8,round(hz*.022))
        if count:
            x[-count:]*=np.linspace(1,0,count)
    # Keep short local feedback prominent. Motor loudness is normalized in voiceLevel.
    cap=.32 if j['id'] in ('fx-64','fx-65') else .29
    target=.16 if j['id'].startswith('motor') else min(cap,j['rms'])
    x*=min(target/rms(x),2.85/np.max(abs(x)))
    x=np.sign(x)*(np.minimum(.68,abs(x))+.23*np.tanh(np.maximum(abs(x)-.68,0)/.23))
    if loop:
        x[b-1]=x[a]
    assert np.isfinite(x).all() and rms(x)>.008,j['id']
    return x,hz,(clock,start,end),sources

def wav(x,hz,meta=None):
    f=io.BytesIO()
    with wave.open(f,'wb') as w:
        w.setparams((1,2,hz,0,'NONE',''))
        w.writeframes(np.rint(x*32767).astype('<i2').tobytes())
    blob=bytearray(f.getvalue())
    if meta:
        blob+=struct.pack('<4sIIII',b'lcFX',12,*meta)
        struct.pack_into('<I',blob,4,len(blob)-8)
    return bytes(blob)

def save(p,blob):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_bytes(blob)
    return sha(blob)

hashes=json.loads((pack/'sha256.json').read_bytes())
bank=json.loads((pack/'sfx.json').read_bytes())
assert set(bank)=={j['id'] for j in jobs}
records=[]
for j in jobs:
    name=j['id']
    ref=assets[name]
    assert ref['hz']==j['source_clock'] and ref['loop_s']==j['markers'] and ref['runtime_s']==j['duration_s']
    x,hz,meta,sources=master(j)
    key=bank[name]
    assert key.startswith('sfx/') and '..' not in key and key.endswith('.wav') and key in hashes
    hashes[key]=save(pack/key,wav(x,hz,meta))
    records.append(dict(id=name,cues=ref['cue_ids'],family=ref['family'],description=j['description'],
                        source=sources,path=key,sha256=hashes[key],hz=hz,clock=meta[0],loop=j['loop'],
                        markers=j['markers'],seconds=len(x)/hz,rms=rms(x),peak=np.max(abs(x))))
assert len({r['sha256'] for r in records})==127
hashes['NOTICES.txt']=sha((pack/'NOTICES.txt').read_bytes())
save(pack/'sha256.json',(json.dumps(hashes,indent=2)+'\n').encode())
save(work/'bank.json',json.dumps(records,indent=2).encode())
print('Mastered',len(records),'PCM16 mono. MiB:',sum((pack/r['path']).stat().st_size for r in records)/2**20)

