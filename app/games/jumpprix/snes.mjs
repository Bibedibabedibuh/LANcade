import {localRecomp} from './recomp.mjs'
import {existsSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {dirname,join} from 'node:path'
import {deflateSync} from 'node:zlib'

const digest=buf=>createHash('sha256').update(buf).digest('hex')
export function localWorld(){
  const rom=[process.env.LANCADE_SMW_ROM,join(dirname(process.execPath),'Super Mario World (USA).sfc'),
    'C:/Temp/Super Mario World (USA).sfc'].find(p=>p&&existsSync(p))
  if(!rom)return
  try{
    const data=readFileSync(rom)
    if(digest(data)!=='0838e531fe22c077528febe14cb3ff7c492f1f5fa8de354192bdff7137c27f5b')return
    return localRecomp(data)
  }catch{return}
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
