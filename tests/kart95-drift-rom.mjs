import {readFileSync,writeFileSync} from 'node:fs'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {setExpansions,GAS,DRIFT,LEFT,RIGHT} from '../app/public/kart95/track.js'
import {alignTrialStart} from './kart95-trial-start.mjs'
import assert from 'node:assert/strict'

const signed=v=>v>=32768?v-65536:v
const root='out/kart95-snes/',rows=[]
for(const pack of ['classic','horizons']){
  const data=JSON.parse(readFileSync(root+'camera-'+pack+'.json'))
  const source=parsePack(readFileSync((process.env.LANCADE_KART95_PACKS||'app/kart95-packs')+'/'+pack+'.kart95','utf8')).pack
  assert.equal(data.crc,'0x'+source.version)
  setExpansions([source])
  for(const mirror of [false,true])for(const run of data.runs){
    const settings={mode:'trial',track:run.index,cc:1,laps:5,enabled:0,mirror}
    const seats=[{id:0,driver:0,profile:0,online:true}]
    const races=[false,true].map(driftTurbo=>makeRace(seats,{...settings,driftTurbo}))
    for(const r of races){r.tick=0;alignTrialStart(r)}
    const [base,extra]=races.map(r=>r.players[0])
    assert.ok(extra.driftTurbo&&!base.driftTurbo)
    const buttons={B:GAS,r:DRIFT,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
    const row={pack,mirror,index:run.index,name:run.name,ticks:0,maxCharge:0,firstTurbo:null,firstError:null,max:0,mean:0}
    const flip=mirror?-1:1
    for(const [ticks,buttonsHeld] of run.inputs)for(let i=0;i<ticks;i++){
      const keys=[...buttonsHeld].reduce((n,k)=>n|buttons[k],0)
      for(const r of races)step(r,new Map([[0,{keys}]]))
      const tick=races[0].tick,ref=run.frames[tick-1]
      row.maxCharge=Math.max(row.maxCharge,extra.charge)
      if(extra.turbo)row.firstTurbo??=tick
      if(row.firstTurbo)continue
      const position=Math.hypot(extra.x/.4+512-signed(ref[9]),extra.y*flip/.4+512-signed(ref[10]))
      const fields=['v','rack','dir','heading','air','slide','lean','hopZ','snesBoost'].filter(k=>base[k]!==extra[k])
      if(/^(charge-|wall-|circle)/.test(run.name)){
        if(Math.abs(extra.v*912/26-ref[11])>1e-8)fields.push('ROM speed')
        if(extra.rack*flip!==ref[19])fields.push('ROM steering')
        if((extra.snesCharge||0)!==ref[14])fields.push('ROM charge')
        if((extra.snesBoost||0)!==(ref[17]===18?ref[15]:0))fields.push('ROM boost')
      }
      if(position>1e-8||fields.length)row.firstError??={tick,position,fields}
      row.max=Math.max(row.max,position)
      row.mean+=position
      row.ticks++
    }
    assert.equal(races[0].tick,run.frames.length)
    assert.equal(row.firstTurbo,null,'Unexpected extension release in reference run')
    row.mean/=row.ticks
    rows.push(row)
  }
}
writeFileSync(root+'drift-extension.json',JSON.stringify(rows,null,2))
for(const pack of ['classic','horizons']){
  const cases=rows.filter(r=>r.pack===pack)
  console.log(pack,cases.length,'runs',cases.reduce((n,r)=>n+r.ticks,0),'steps',cases.filter(r=>r.firstTurbo).length,'releases',cases.filter(r=>r.firstError).length,'mismatch')
  for(const r of cases.filter(r=>r.firstError&&!r.mirror))console.log(r.name,r.index,r.firstError)
}
assert.equal(rows.length,136)
assert.ok(rows.every(r=>!r.firstError))

