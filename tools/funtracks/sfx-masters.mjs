// Offline comparison only. Rebuild historical masters from the local CD extraction.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {decodeEffect,decodeVoice,engineCycle} from '../../app/public/funtracks/audio.js'
import {family} from '../../app/public/funtracks/sfx.js'
const out='out/funtracks/sfx-remaster/',root='out/funtracks/',dest='docs/audio-remaster/funtracks/'
const reference=JSON.parse(fs.readFileSync(dest+'manifest.json'))
const hashes=new Map(reference.assets.map(a=>[a.path,a.original_sha256]))
fs.mkdirSync(out+'masters',{recursive:true})
fs.mkdirSync(dest,{recursive:true})
const ctx={createBuffer(numberOfChannels,length,sampleRate){
  const x=new Float32Array(length)
  return {length,sampleRate,numberOfChannels,duration:length/sampleRate,getChannelData:()=>x}
}}
function wav(x,hz){
  const data=Buffer.alloc(44+x.byteLength)
  data.write('RIFF');data.writeUInt32LE(data.length-8,4);data.write('WAVEfmt ',8)
  data.writeUInt32LE(16,16);data.writeUInt16LE(3,20);data.writeUInt16LE(1,22)
  data.writeUInt32LE(hz,24);data.writeUInt32LE(hz*4,28);data.writeUInt16LE(4,32)
  data.writeUInt16LE(32,34);data.write('data',36);data.writeUInt32LE(x.byteLength,40)
  Buffer.from(x.buffer,x.byteOffset,x.byteLength).copy(data,44)
  return data
}
const sha=b=>createHash('sha256').update(b).digest('hex')
const events=fs.existsSync(out+'events.json')?JSON.parse(fs.readFileSync(out+'events.json')):{}
const assets=[],cues=[],clips=new Map()
const fxFiles=new Map()
for(const path of JSON.parse(fs.readFileSync(root+'data.json'))){
  if(!path.includes('/SOUND/'))continue
  const raw=fs.readFileSync(root+'data/'+path)
  const [scope,group,,file]=path.split('/'),name=path.split('/').pop()
  // Preserve historical identifiers, including the original paths in A/B reports.
  const asset={path:'resources/turbo-rally/data/'+path,bytes:raw.length,original_sha256:sha(raw),format:name.split('.')[1],rights:'LANcade-AGENTS-Turbo-Rally',cue_ids:[]}
  assert.equal(asset.original_sha256,hashes.get(asset.path),path)
  assets.push(asset)
  const engine=scope==='CARS',info=name==='ENGINE.INF'
  const model=engine?['COOPER','PORSCHE','JEEP','COP','MUSTANG','SCHOOL','VAN','VW','TRUCK','DODGE','NASCAR'].indexOf(group):-1
  const part=parseInt(name,10)
  const bank=scope==='GENERAL'?['ROLL','SKID','COLL','BOOST','DIV'].indexOf(path.split('/')[2]):5+['CANADA','USA','CARIB','BRAZIL','AUSTRIA','ICELAND','JAPAN'].indexOf(group)
  const id=engine?-1-part:bank*16+part
  const key=asset.id=engine?'motor-'+model+'-'+(info?'curve':part):'fx-'+id
  const emit=(trigger,bus,params,priority=1)=>{
    const cue_id=key+'-'+asset.cue_ids.length
    cues.push({cue_id,asset:key,trigger,bus,params,priority})
    asset.cue_ids.push(cue_id)
  }
  asset.endpoint=engine?'engine/'+model:'fx/'+id
  if(info){
    assert.equal(raw.length,800)
    asset.status='Originale Drehzahl- und Lautstärkekurve'
    emit('rpm','engine','voiceCurve, 2 × 400 signed bytes',3)
    continue
  }
  if(!engine){
    fxFiles.set(id,path)
  }
  const input=()=>raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)
  const decoded=await decodeEffect(ctx,input())
  let before=decoded.clip
  const hz=asset.hz=decoded.rate
  const after=engine?(await decodeVoice(ctx,input(),part,model)).cycle:(await decodeEffect(ctx,input(),id)).clip
  if(engine){
    if(decoded.to)before=ctx.createBuffer(1,Math.floor(decoded.to*hz+.5),hz),
      before.getChannelData(0).set(decoded.clip.getChannelData(0).subarray(0,before.length))
    before=engineCycle(ctx,before)
  }
  assert.equal(after.length,before.length)
  const x=after.getChannelData(0),y=before.getChannelData(0)
  const master=wav(x,hz)
  let peak=0,power=0,dc=0,dry=0
  for(let i=0;i<x.length;i++){
    peak=Math.max(peak,Math.abs(x[i]))
    power+=x[i]**2;dc+=x[i];dry+=y[i]**2
  }
  assert(peak>0&&peak<.97&&power>0&&dry>0,key)
  Object.assign(asset,{bits:asset.format==='WAV'?raw[34]:asset.format==='XI'&&raw[312]&16||asset.format==='PAT'&&raw[294]&1?16:8,channels:1,
    original_s:decoded.clip.duration,runtime_s:after.duration,loop_s:engine?[0,after.duration]:decoded.to?[decoded.from,decoded.to]:null,
    family:family(id),master:out+'masters/'+key+'.wav',master_sha256:sha(master),pcm_sha256:sha(Buffer.from(x.buffer)),
    peak,rms:Math.sqrt(power/x.length),dc:dc/x.length,delta_db:10*Math.log10(power/dry)})
  fs.writeFileSync(asset.master,master)
  if(engine){
    emit('Eigener Motor '+group,'engine','RPM × ENGINE.INF, 35/25 ms, Schleife',3)
    if(!part)emit('Gegner','rivals','2 nächste, d < 1500, quadratisch')
    if(model===5&&!part)emit('Gegenverkehr','rivals','Alpine, d < 1050, 77 ± 14')
  }else{
    clips.set(id,{x,y,hz})
    const tracks=kind=>Object.keys(events).filter(t=>events[t][kind].includes(id)).map(Number)
    const shots=tracks('shots'),loops=tracks('loops')
    if(shots.length||[34,49,66,68].includes(id)||id>=52&&id<=62)
      emit('Native -802, beobachtet auf '+JSON.stringify(shots),'hits','serial, d < 1875, level × Distanz, Hz laut Ereignis. 48 und direkt davor gepaarter Modellruf via Turboflanke',id===40?0:[36,37,38,39,67].includes(id)?2:1)
    if(loops.length&&id!==183)emit('Umgebung -801 '+loops,'scene','4 nächste, d < 1500, 11000 Hz, laufende Phase')
    if([0,1,3].includes(id))emit('Rollen '+id,'road','v > 3, 16384/24576 + 100v Hz, Schleife')
    if(id>=16&&id<=20)emit('Rutschen '+(id-16),'road','flag 2, v > 3, Rate 0.86–1.2, Schleife')
    if(id===48||id>=52&&id<=62)emit('Turbo an','feedback',id===48?'eigener + 2 nächste < 1875, 120 ms Sperre':'Modell '+(id-52)+' auf Kurs 0–6',3)
    if(id===50){
      emit('Eigene Flasche','feedback','0.38, 29000 Hz',3)
      emit('Reserve in Tank übernommen','feedback','0.20, 21800 Hz, einmalig ohne gleichzeitigen Pickup',3)
    }
    if(id===64||id===65)emit('Countdown','feedback',id===64?'100 und 150, 0.27':'Grün, 0.32',3)
    if(id===80||id===98)emit('Wetter','scene',id===80?'Regen 50 Ticks':'Wind 12 Ticks')
    if(id===144)emit('Lawine Yodel','scene','357, erstes Segment < 1500, 11000 Hz',2)
    const alpine={2:'Schlamm 12500+110v',18:'Schlammkontakt 13800',35:'Bande und Stamm',36:'Explosion',38:'platt',39:'entfaltet',40:'Trümmer',41:'Landung',67:'Wiedereinstieg',69:'Schneetreffer 13000',84:'Kaskade <1430 und Düsen <840',87:'Bahn <1230',144:'Schnee <1260 und Lawine <1520',151:'Baumstämme <1010',165:'Holz 8600/14800 ab Sample 4160'}
    if(alpine[id])emit('Alpine '+alpine[id],[2,84,87,144,151].includes(id)?id===2?'road':'scene':'hits','audio.js environment/telemetry, Alpine-Ereignisse -802',2)
  }
  asset.status=asset.cue_ids.length?'DSP geprüft, Zuordnung siehe Cues':'Bankreserve, kein bestätigter aktiver Trigger'
}
assert.equal(fxFiles.size,105)
assert.equal(assets.length,138)
fs.writeFileSync(dest+'manifest.json',JSON.stringify({dsp_sha256:sha(fs.readFileSync('app/public/funtracks/sfx.js')),assets,cues},null,2)+'\n')
console.log(assets.length,cues.length,assets.filter(a=>!a.cue_ids.length).map(a=>a.id))
console.log(assets.filter(a=>a.peak).sort((a,b)=>Math.abs(b.dc)-Math.abs(a.dc)).slice(0,4).map(a=>[a.id,a.dc,a.delta_db]))
// A then B for each source at its native pitch, SFX only.
let pairs=[]
for(const id of [35,41,50,48,36,38,39,165,144]){
  const {x,y,hz}=clips.get(id)
  for(const a of [y,x]){
    const seconds=Math.min(id===165?1.18:1.55,a.length/hz)
    const out=new Float32Array(Math.ceil((seconds+.23)*48000))
    for(let i=0;i<seconds*48000;i++){
      const p=i*hz/48000,k=Math.floor(p)
      out[i]=((1-p+k)*a[k]+(p-k)*(a[k+1]??0))*.74*Math.min(1,(seconds*48000-i)/960)
    }
    pairs.push(out)
  }
}
fs.writeFileSync(out+'Material-AB.wav',wav(Float32Array.from(pairs.flatMap(a=>Array.from(a))),48000))

