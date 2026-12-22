// Bake short mono cues from the same WAV export as castle-audio.mjs.
// Only a single audio source is needed for each death during a battle.
import fs from 'node:fs'
import path from 'node:path'

const hz=22050
function readMono(file){
 const bytes=fs.readFileSync(file)
 const fmt=bytes.indexOf('fmt ')+8,rate=bytes.readUInt32LE(fmt+4)
 const bits=bytes.readUInt16LE(fmt+14),start=bytes.indexOf('data')+8
 if(start<8||fmt<8||bytes.readUInt16LE(fmt)!==1||bytes.readUInt16LE(fmt+2)!==1||![8,16].includes(bits))throw Error(file)
 const data=new Float32Array(bytes.readUInt32LE(start-4)*8/bits)
 for(let i=0;i<data.length;i++)data[i]=bits===8?(bytes[start+i]-128)/128:bytes.readInt16LE(start+2*i)/32768
 return {rate,data}
}

function wav(mix){
 const b=Buffer.alloc(44+mix.length*2)
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8)
 b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22)
 b.writeUInt32LE(hz,24);b.writeUInt32LE(2*hz,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34)
 b.write('data',36);b.writeUInt32LE(b.length-44,40)
 const rms=Math.sqrt(mix.reduce((s,v)=>s+v*v,0)/mix.length)
 const gain=Math.min(3.2,.205/rms)
 for(let i=0;i<mix.length;i++)b.writeInt16LE(Math.round(31200*Math.tanh(gain*mix[i])),44+i*2)
 return b
}

export function bakeDeaths(files,dest){
 const cache=new Map()
 // Source, volume, initial pitch, final pitch, crop start, length, delay (seconds).
 function layer(name,gain,first,last=first,offset=0,length=1,delay=0){
  if(!cache.has(name))cache.set(name,readMono(files.get(name)))
  const {rate,data}=cache.get(name)
  const out=[],n=Math.round(hz*length)
  let pos=offset*rate
  for(let i=0;i<n&&pos<data.length-1;i++){
   const k=Math.floor(pos),f=pos-k
   out.push(gain*(data[k]*(1-f)+data[k+1]*f))
   pos+=(first+(last-first)*i/n)*rate/hz
  }
  if(!out.length)throw Error('Empty layer '+name)
  return {start:Math.round(delay*hz),out}
 }
 function cue(name,...layers){
  const mix=new Float32Array(Math.max(...layers.map(l=>l.start+l.out.length)))
  for(const {start,out} of layers)for(let i=0;i<out.length;i++){
   const env=Math.min(1,i/(.004*hz),(out.length-1-i)/Math.min(out.length*.28,.14*hz))
   mix[start+i]+=out[i]*env
  }
  fs.writeFileSync(path.join(dest,'fall-'+name+'.wav'),wav(mix))
 }
 cue('orc1',layer('odead',1,1.14,.91,.17,.76),layer('punch',.52,.83))
 cue('orc2',layer('hdead',.71,.93,.71,.23,.74),layer('warthog',1.22,1.12,.87,0,.68))
 cue('guard1',layer('sword1',1.24,.8),layer('hdead',.7,.98,.79,0,.79,.06),layer('sword3',1.1,.65,.6,0,.54,.56))
 cue('guard2',layer('sword2',1.38,.79),layer('odead',.62,1.11,.8,.42,.68,.05),layer('thunk',.93,.72,.69,0,.45,.48))
 cue('wisp1',layer('raise-dead',1,1.46,.82,.16,1.14),layer('touchdrk',.55,.73))
 cue('wisp2',layer('exorcism',.83,1.41,.84,.14,1.09),layer('griffon2',.45,.64,.41,.13,.86))
 cue('wing1',layer('griffon1',.82,.93,.63,.03,1.05),layer('grwhat',.65,1.2,1.04,0,.58))
 cue('wing2',layer('drwhat',.94,1.18,.74,.03,.91),layer('grwhat',.77,.87,.82,0,.61))
 cue('ogre1',layer('odead',.92,.81,.62,.08,1.19),layer('warthog',.68,.78,.62,0,.95),layer('firehit',.57,.72,.72,0,.55,.44))
 cue('ogre2',layer('hdead',.86,.74,.54,.11,1.22),layer('odead',.64,.86,.64,.36,1.03,.12),layer('punch',.78,.74))
 cue('lich1',layer('skeleton-death',.94,.83),layer('raise-dead',.78,1.1,.81,.36,1,.12))
 cue('lich2',layer('dethcoil',.82,1.19,.82,.01,1.13),layer('skeleton-death',.93,1.12,1.01,0,.62,.14))
 cue('troll1',layer('hdead',1,1.36,1.03,.1,.79),layer('axe',.46,1.14,1,0,.37))
 cue('troll2',layer('odead',.91,1.42,1.1,.41,.76),layer('bowhit',1,1.12))
 cue('rot1',layer('decay',1.8,1.3,1,.34,.86),layer('odead',.57,.74,.56,.52,.9))
 cue('rot2',layer('decay',2,1.13,.91,.62,1.02),layer('hdead',.65,.71,.58,.21,.94))
 cue('fang1',layer('warthog',.83,1.08,.7,0,.74),layer('sealpisd',.54,.79,.64,.04,.53,.13))
 cue('fang2',layer('drwhat',.53,.67,.51,.27,.68),layer('warthog',.87,.93,.63,.07,.87))
 cue('claw1',layer('skeleton-death',.78,1.48),layer('wartpisd',.61,1.25,1.06,.08,.51))
 cue('claw2',layer('touchdrk',.63,1.32),layer('decay',1.86,1.62,1.32,.68,.59),layer('sealpisd',.47,1.38))
 cue('mage1',layer('firehit',.59,1.13),layer('hdead',.95,1.14,.86,.03,.88),layer('dethcoil',.56,1.3,1,.27,.75,.19))
 cue('mage2',layer('touchdrk',.7,1.05),layer('hdead',.84,1.04,.81,.31,.93),layer('exorcism',.53,1.45,1.05,.26,.88,.15))
 cue('imp1',layer('hdead',.92,1.66,1.3,0,.73),layer('punch',.58,1.31))
 cue('imp2',layer('odead',.88,1.82,1.38,.29,.64),layer('sealpisd',.46,1.24))
 cue('fiend1',layer('dragon',.82,.76,.5,.3,1.21),layer('firehit',.67,.82))
 cue('fiend2',layer('dryessr2',.76,.82,.55,.23,1.18),layer('warthog',.58,.72,.54,.01,.93))
 cue('siege1',layer('explode',.84,1.25,.98,0,1.12),layer('skeleton-death',.98,.63,.54,0,1.06,.04))
 cue('siege2',layer('catapult',.83,.91,.78,0,.83),layer('bldexpl1',.75,1.45,1.2,.13,1.11,.06))
 cue('bones',layer('skeleton-death',.93,1.22,.96),layer('thunk',.59,.85,.77,0,.3,.28))
}
