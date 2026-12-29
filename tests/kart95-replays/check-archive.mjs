// Optional independent provenance check against the local, unmodified
// recorder exports. No fixture generation or rewriting on a normal run.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {GAS,BRAKE,LEFT,RIGHT} from '../../app/public/kart95/track.js'
import {cases,trace} from './format.mjs'

const dir=process.argv[2]??'out/kart95-snes'
for(const c of cases()){
  const source=(c.kind==='photo'?'photo-':'stripe-')+c.pack+'.json'
  const data=JSON.parse(readFileSync(join(dir,source),'utf8'))
  assert.equal(data.pack,c.pack)
  assert.equal(data.crc,c.crc)
  const group=data.groups[Number(c.mirror)]
  assert.deepEqual(group.profiles,c.profiles)
  assert.equal(group.initial[0],c.seed)
  const branch=group.cases.find(b=>b.name===c.name)
  const buttons={B:GAS,Y:BRAKE,L:c.mirror?RIGHT:LEFT,R:c.mirror?LEFT:RIGHT}
  const keys=group.keys.concat(branch.input).map(pair=>pair.map(sequence=>
    [...sequence].reduce((mask,button)=>{
      assert.ok(Object.hasOwn(buttons,button),button)
      return mask|buttons[button]
    },0)))
  assert.deepEqual(keys,c.original)
  const digest=trace(),fixed=n=>Math.round(n*65536)
  const frames=group.frames.concat(branch.frames)
  assert.equal(frames.length,keys.length+336)
  for(const frame of frames){
    digest.add(frame.slice(0,2).map(k=>[fixed(k[0]),fixed(k[1]),fixed(k[2]),k[8],
      fixed(k[10]),fixed(k[11]),fixed(k[12]),k[13],k[14],k[15]]))
  }
  assert.equal(digest.end(),c.snes)
  console.log('PASS',c.title,keys.length,'inputs,',frames.length,'frames')
}
