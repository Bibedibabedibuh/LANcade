"""Measure the local paired recordings and prepare the report inventory."""
import base64, json, wave
import numpy as np
from pathlib import Path
from PIL import Image
root=Path('out/funtracks/pairs')
items=[]
def levels(a):
    return np.array([round(10*np.log10(1e-10+(a[round((36+n)*617.4):round((36+e)*617.4)].astype(float)**2).mean()/32768**2),1) for n,e in [(1,13),(13,42),(42,77),(79,96),(100,130)]])
def pixels(path):
    return np.array(Image.open(path).convert('RGB').resize((64,40)),float)[2:36,9:51]
for p in sorted(root.glob('[0-6]-*-???')):
    if not p.is_dir(): continue
    spec=p.name
    track,id,kind=map(int,spec.split('-'))
    data=json.load(open(p/'data.json'))
    wait=data['wait']
    marks=[list(map(int,l.split())) for l in open(p/'ticks.txt')][-13:]
    offset=round((marks[0][1]-(marks[0][0]-wait+36)*28)*22.05)
    r=np.fromfile(p/'ref.raw','<i2')[offset:];w=np.fromfile(p/'web.raw','<i2')
    for name,a in [('ref',r),('mix',w)]:
        with wave.open(str(p/(name+'.wav')),'wb') as wav:
            wav.setparams((1,2,22050,0,'NONE',''))
            wav.writeframes(a[:round(617.4*175)].tobytes())
    assert len(r)>617*169 and len(w)>617*169
    levels1=levels(r);levels2=levels(w)
    ids={f[2][k+2] for f in data['frames'][36:] for k in range(0,len(f[2]),8)}
    poses=np.array([f[1] for f in data['frames'][37:]])
    stars=max([np.count_nonzero(np.frombuffer(base64.b64decode(b),'<i4')[14::9]==-302) for _,_,b in data['shots']])
    ok=kind<200 or {300:36 in ids and stars>0,301:82 in ids,302:104 in ids,303:38 in ids and 39 in ids,304:67 in ids and stars>0,305:np.max(poses[:88,2])-poses[0,2]>120}[kind]
    assert ok,(spec,ids,stars)
    shots=[t for t,_ in marks if (kind>=300 or t-wait in [2,14,43]) and (p/('web%d.png'%t)).exists()]
    vis=[]
    for t in shots:
        a=pixels(p/('frame_%06d.bmp'%t));b=pixels(p/('web%d.png'%t))
        vis.append(abs(a-b).mean())
    items.append(dict(key=spec,kind=kind,t=shots,wait=wait,ref=levels1.tolist(),web=levels2.tolist(),delta=round(np.mean(abs(levels1-levels2)),1),rgb=round(np.mean(vis),1),stars=stars,sfx=sorted(ids),ok=bool(ok)))
print('shots',sum(len(i['t']) for i in items),'audio',len(items))
for kind in sorted(set(i['kind'] for i in items)):
    group=[i for i in items if i['kind']==kind]
    print(kind,len(group),round(np.median([i['delta'] for i in group]),1),round(np.median([i['rgb'] for i in group]),1))
for k in ['rgb','delta']:print(k,[(i['key'],i[k]) for i in sorted(items,key=lambda i:-i[k])[:8]])
json.dump(items,open(root/'inventory.json','w'),default=int)
