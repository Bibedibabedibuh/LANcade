// Extract only the seven selected racing sprite sets. Keep these local to the host.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {crc32} from 'node:zlib'
import assert from 'node:assert/strict'
import {driver,decode,png} from './kart95-import.mjs'

const sources=[
  ['Super Mario Kart - Character Chaos (Japan).sfc',0x61bbdd6d,0x70d31,[7]],
  ['Mario-Kart-R1.1(SMK-Hack).smc',0x4eb087af,0x70b29,[7]],
  ['Hyper Street Kart (USA).sfc',0xc18caa11,0x70b29,[1,2,3,4,7]]
]
export function guestSprites(folder){
  const rows=sources.flatMap(([filename,crc,offset,slots])=>{
    const rom=readFileSync(join(folder,filename))
    assert.equal(crc32(rom),crc,'Falsche ROM-Version: '+filename)
    const menu=decode(rom,offset)
    assert.equal(menu.length,16384)
    const colors=Array.from({length:256},(_,i)=>{
      const word=menu.readUInt16LE(0x2800+i*2)
      const component=shift=>Math.round((word>>shift&31)*255/31)
      return component(0)*65536+component(5)*256+component(10)
    })
    return slots.map(slot=>({rom,colors,slot}))
  })
  // 11 stored views plus the reflected angles, using the character-select palette.
  return png(640,32*rows.length,(x,y)=>{
    const {rom,colors,slot}=rows[y>>5]
    return driver(rom,colors,x,32*slot+y%32,true)
  })
}
if(import.meta.main){
  const [folder,dest='runtime/kart95-packs']=process.argv.slice(2)
  assert(folder,'node build/kart95-guests.mjs <ROM-Ordner> [Paketordner]')
  const data=guestSprites(folder)
  mkdirSync(dest,{recursive:true})
  const file=join(dest,'guest-drivers.png')
  writeFileSync(file,data)
  console.log(file,data.length,'Bytes')
}
