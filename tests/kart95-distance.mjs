// The cartridge written by build/kart95_distance.py asks the emulator
// directly. The second sample instead uses actual GP contact registers.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {recoilSpeed} from '../app/public/kart95/physics.js'

const read=name=>JSON.parse(readFileSync('out/kart95-snes/'+name+'.json','utf8'))
const {core,crc,command,results}=read('dsp-distance')
assert.equal(command,0x28)
assert.equal(crc,'0x53f83751')
assert.equal(results.length,32768)
const oldRoots=Array.from({length:65},(_,i)=>Math.floor(Math.sqrt(i/64)*32767))
function previous(x,y){
  let square=x*x+y*y,shift=0
  if(!square)return 0
  while(square<0x10000000){square*=4;shift++}
  const c=Math.floor(square/32768),i=c>>9
  return (oldRoots[i]+((oldRoots[i+1]-oldRoots[i])*(c&511)>>9))>>shift
}
function compare(name,rows){
  let errors=0,peak=0,total=0
  for(const [x,y,length] of rows){
    const value=recoilSpeed(x,y)
    assert.equal(value,length,name+' '+x+','+y)
    assert.equal(recoilSpeed(-y,x),length)
    const error=Math.abs(previous(x,y)-length)
    errors+=Number(error!==0)
    peak=Math.max(peak,error)
    total+=error
  }
  console.log(name,rows.length,{errors,peak,mean:total/rows.length,now:0})
  return errors
}
for(let i=0;i<24576;i++){
  const [x,y]=results[i]
  assert.equal((x*x+y*y)>>15,i+8192)
}
assert.equal(compare(core,results),527)
assert.ok(results.some(([x,y,d])=>x===-5&&y===-507&&d===507))

for(const pack of ['classic','horizons']){
  const rows=[],newRows=[]
  for(const suffix of ['','-check','-control','-holdout','-audit','-margin']){
    const data=read('gp-rivals'+suffix+'-'+pack)
    assert.equal(data.pack,pack)
    assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
    for(const run of data.runs)for(const f of run.frames){
      const [x,y]=f[23]
      // $105E = 7 on the contact step. $10EA contains the integral
      // part of the resulting speed, before the next engine update.
      if(f[23][12]===7)(suffix==='-margin'?newRows:rows).push([x,y,f[9]])
    }
  }
  assert.equal(rows.length,pack==='classic'?317:472)
  assert.equal(compare(pack,rows),pack==='classic'?1:0)
  assert.ok(newRows.length>0)
  compare(pack+' margin',newRows)
}
