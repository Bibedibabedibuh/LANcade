import {createHash} from 'node:crypto'
import {inflateRawSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {scale} from '../../app/public/kart95/physics.js'

// V1 stores only two four-bit button masks per tick. No kart state is
// injected during playback. Driver 1 is in the low nibble.
export function decode(...parts){
  return parts.flatMap(part=>Array.from(inflateRawSync(Buffer.from(part,'base64')),b=>[b&15,b>>4]))
}
export function cases(){
  const data=JSON.parse(readFileSync(new URL('v2.json',import.meta.url)))
  if(data.version!==2||data.groups.length!==4)throw Error('Expected replay set v2')
  return data.groups.flatMap(group=>['photo','contact'].map(kind=>{
    const ref=group[kind]
    return {...group,...ref,kind,title:group.pack+(group.mirror?' Mirror':'')+' '+kind,
      original:decode(group.archive,ref.branch),live:decode(group.approach,ref.arrival)}
  }))
}

export function pad(pair){
  return new Map(pair.map((keys,id)=>[id,{keys}]))
}

// Map coordinates in the original orientation, native engine and clock
// units. Quantize only floating point noise, never whole scene pixels.
export function sample(p){
  const flip=p.mirror?-1:1
  const fixed=n=>Math.round(n*65536)
  return [fixed(512+p.x/.4),fixed(512+flip*p.y/.4),fixed(p.v/scale),p.coins,
    fixed(p.dx||0),fixed(flip*(p.dy||0)),fixed(p.force||0),p.rank,p.linePass,
    p.finish==null?null:Math.round(p.finish*10)]
}
export function trace(){
  const digest=createHash('sha256')
  return {add:frame=>digest.update(JSON.stringify(frame)+'\n'),end:()=>digest.digest('hex')}
}

