import {localRecomp} from './recomp.mjs'
import {deflateSync} from 'node:zlib'

export function localWorld(){
  return localRecomp()
}

// Each frame decodes independently. A congested socket can skip any
// presentation without changing the SNES clock or missing a controller edge.
export function packet(frame,round,t,compressed=true){
  const prefix=Buffer.alloc(16)
  prefix.writeUInt32LE(round,0);prefix.writeUInt32LE(t,4)
  prefix.writeUInt16LE(frame.rate,8);prefix.writeUInt16LE(frame.pcm.length,10)
  prefix[12]=+compressed
  const image=compressed?deflateSync(frame.video,{level:1}):frame.video
  return Buffer.concat([prefix,frame.pcm,image])
}
