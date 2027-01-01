"""Master the approved Turbo Rally takes from the ignored local production directory.
Run from the repository root with NumPy and FFMPEG set to a build with libopus.
Input takes are contiguous signed Sound extensions, PCM16 stereo at 48 kHz.
No CD material is read. Files under resources/ are never modified here.
"""
from pathlib import Path
import os, sys, json, wave, re, subprocess, hashlib
import numpy as np

ROOT = Path("out/funtracks/music-remaster")
FF = os.environ.get("FFMPEG", "ffmpeg")
SR = 48000
# source takes, project tempo, bars, target loudness, stereo width, presence
TRACKS = {
    2: ([20,21,22,23],113,140,-17.2,1.3,1.0),
    3: ([30,31,32,33,34],117,200,-16.8,.66,-1.2),
    4: ([40,41,42,43],114,140,-17,1.1,.2),
    5: ([54,55,56,50],129,143,-17,.94,-.6),
    6: ([64,65,66,24],154,180,-17.4,.95,.1),
    7: ([70,71,72,73],119,160,-17.1,1.15,.5)
}
TITLES = {2:"Timberline Torque",3:"Prospector Shuffle",4:"Mango Slalom",
          5:"Switchback Current",6:"Basalt Clutch",7:"Midnight Relay"}

def ff(*args, raw=None):
    return subprocess.run([FF,"-nostdin","-hide_banner","-nostats","-y",*map(str,args)],
        input=raw,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True,
        creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))

def read(part):
    with wave.open(str(ROOT/"production"/f"{part}.wav"),"rb") as w:
        assert (w.getframerate(), w.getnchannels(), w.getsampwidth()) == (SR,2,2)
        return np.frombuffer(w.readframes(w.getnframes()),dtype="<i2").reshape(-1,2).astype("f")/32768

def level(path):
    r=ff("-i",path,"-af","ebur128=peak=true:framelog=verbose","-f","null","-")
    s=r.stderr.decode(errors="replace").split("Summary:")[-1]
    return [float(re.search(r"\b"+k+r":\s+(-?[0-9.]+)",s)[1]) for k in ("I","LRA","Peak")]

def dynamics(x):
    # Slow gain riding, ignoring short rests. Smooth the envelope on both sides.
    block=SR//10
    rms=(x.reshape(-1,block*2)**2).mean(1)
    def smooth(signal, k):
        window=np.hanning(2*k+1)
        return np.convolve(np.pad(signal,k,mode="reflect"),window/window.sum(),mode="valid")
    db=10*np.log10(1e-10+smooth(rms,28))
    correction=smooth(np.clip((-22-db)*.76,-9,16),21)
    for start in range(0,len(x),SR*10):
        seg=x[start:start+SR*10]
        g=np.interp((start+np.arange(len(seg)))/block-.5,np.arange(len(db)),correction)
        seg*=np.power(10,g[:,None]/20).astype("f")

def envelope(x):
    # Broadband onset strength at 2 ms resolution.
    a=x[:len(x)//96*96].mean(1).reshape(-1,96)
    p=np.stack([np.abs(a).mean(1), np.abs(np.diff(a,axis=1)).mean(1)])
    lp=np.log(p+.0001)
    rise=np.maximum(lp[:,3:]-lp[:,:-3],0).sum(0)
    return np.convolve(rise,np.hanning(11),"same")

def close_loop(x,bpm,bars):
    # Align tail and first two bars by matching attacks near the intended measure.
    period=240/bpm
    size=round(SR*period*bars)
    w=round(SR*period*2)
    span=min(round(SR*period*.46),len(x)-size-w-192)
    assert span>0
    a=envelope(x[:w]); b=envelope(x[size-span:size+w+span])
    a-=a.mean()
    score=np.correlate(b,a,"valid")/(np.sqrt(np.convolve(b*b,np.ones(len(a)),"valid"))+.01)
    offset=int(score.argmax())*96-span
    size+=offset
    angle=np.linspace(0,np.pi/2,w,dtype="f")[:,None]
    x[:w]=x[size:size+w]*np.cos(angle)+x[:w]*np.sin(angle)
    # Put the file boundary at a low-amplitude zero crossing outside the blend.
    z=x[w:w+2400]
    cut=w+np.argmin(np.max(np.abs(z),axis=1))
    return np.concatenate([x[cut:size],x[:cut]]),offset

def master(n):
    parts,bpm,bars,target,width,treble=TRACKS[n]
    if n==6:
        # The alternate guitar take has two studio stops. Splice across them
        # while the filtered drums and bass are still audible on both sides.
        a,b,c,d=map(read,parts)
        def splice(left,right,before,after,overlap):
            l=left[:-round(before*SR)]
            r=right[round(after*SR):]
            w=round(overlap*SR)
            theta=np.linspace(0,np.pi/2,w,dtype='f')[:,None]
            return np.concatenate([l[:-w],l[-w:]*np.cos(theta)+r[:w]*np.sin(theta),r[w:]])
        raw=splice(splice(a,b,1.8,4.6,1.6),c,.9,2,1.1)
        raw=np.concatenate([raw,d])
    else:
        raw=np.concatenate([read(p) for p in (parts[:3] if n==5 else parts)])
    dynamics(raw)
    if n==5:
        # Introduce both courses with percussion from take one. Open the bass
        # gradually. Same 129 BPM grid, match the phase of the first attacks.
        intro=read(50)
        dynamics(intro)
        w=round(240/bpm*12*SR)
        a=envelope(raw[:w])
        b=envelope(intro[:w+SR])
        shift=int(np.argmax(np.correlate(b,a-a.mean(),'valid')))*96
        u=np.linspace(0,1,w,dtype='f')[:,None]
        theta=np.clip((u-.24)*1.36,0,1)*np.pi/2
        raw[:w]=raw[:w]*(.18+.82*np.sin(theta)**2)+intro[shift:shift+w]*.66*np.cos(theta)
        raw[round(85*SR):round(125*SR)]*=1.0-.27*np.hanning(40*SR).astype("f")[:,None]
    x,delta=close_loop(raw,bpm,bars)
    del raw
    # Roll audio across the edges so filters and lookahead start with real history.
    pad=SR
    tmp=ROOT/"master"/f"{n}-mix.wav"
    wav=ROOT/"master"/f"{n}.wav"
    ogg=ROOT/"runtime"/f"{n}.ogg"
    filters=(f"highpass=f=29,equalizer=f=310:t=q:w=1:g=-1,"
             f"treble=f=5400:g={treble},extrastereo=m={width}:c=0")
    ff("-v","error","-f","f32le","-ar",SR,"-ac",2,"-i","pipe:0","-af",filters,
       "-c:a","pcm_f32le",tmp,raw=np.pad(x,((pad,pad),(0,0)),mode="wrap").tobytes())
    gain=target-level(tmp)[0]
    limit=.75
    for attempt in range(4):
        # A two-millisecond edge taper also keeps the decoded Opus boundary quiet.
        chain=(f"volume={gain}dB,alimiter=limit={limit}:attack=5:release=90:level=0:latency=1,"
               f"atrim=start_sample={pad}:end_sample={len(x)+pad},asetpts=PTS-STARTPTS,"
               f"afade=t=in:ns=96,afade=t=out:ss={len(x)-96}:ns=96")
        ff("-v","error","-i",tmp,"-af",chain,"-ar",SR,"-c:a","pcm_s24le",wav)
        ff("-v","error","-i",wav,"-c:a","libopus","-b:a","112k","-vbr","constrained",
           "-metadata","title="+TITLES[n],"-metadata","album=Turbo Rally","-metadata","artist=LANcade / OpenAI Sound",ogg)
        loud,lra,tp=level(ogg)
        if abs(loud-target)<.45 and tp<=-1.5: break
        if tp>-1.5: limit*=10**((-1.85-tp)/20)
        gain+=target-loud
    ff("-v","error","-i",wav,"-c:a","libmp3lame","-q:a","2",wav.with_suffix(".mp3"))
    tmp.unlink()
    report=dict(id=n,title=TITLES[n],parts=parts,tempoGrid=bpm,bars=bars,offsetSamples=delta,
        duration=len(x)/SR,frames=len(x),projectBPM=bars*240*SR/len(x),gainDB=gain,limit=limit,
        LUFS=loud,LRA=lra,dBTP=tp,bytes=ogg.stat().st_size,sha256=hashlib.sha256(ogg.read_bytes()).hexdigest())
    print(report,flush=True)
    (ROOT/"master"/f"{n}.json").write_text(json.dumps(report,indent=2))
    assert abs(loud-target)<.7 and tp<=-1.5

if __name__=="__main__":
    for track in sys.argv[1:] or TRACKS:
        master(int(track))
