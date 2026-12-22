// End-to-end GP runs. Only initial conditions and latched pad samples
// enter step(). The independent component tests use their own operands.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {makeRace,cupLineup,step} from '../app/games/kart95/race.mjs'
import {setExpansions,driverClass,GAS,BRAKE,LEFT,RIGHT,classicItems} from '../app/public/kart95/track.js'
const out='out/kart95-snes/'
const results=[]
for(const pack of ['classic','horizons']){
 const file=(process.env.LANCADE_KART95_PACKS||'runtime/kart95-packs')+'/'+pack+'.kart95'
 const source=parsePack(fs.readFileSync(file,'utf8')).pack
 setExpansions([source])
 for(const check of [false,true]){
 const data=JSON.parse(fs.readFileSync(out+(check?'gp-rivals-check-':'gp-rivals-')+pack+'.json'))
 assert.equal(data.pack,pack)
 assert.equal(data.crc,'0x'+source.version)
 assert.equal(data.runs.length,8)
 for(const {cc,driver,grid,pads,frames,initial} of data.runs)for(const mirror of [false,true]){
   const ids=[driver,...[0,1,2,3,4,5,6,7].filter(i=>i!==driver)]
   const seats=ids.map((d,id)=>({id,driver:d,profile:driverClass[d],online:true,bot:id?1:null}))
   const r=makeRace(cupLineup(seats,'cup'),{mode:'cup',track:0,cc,mirror,laps:5,enabled:classicItems,driftTurbo:false})
   assert.deepEqual(r.players.map(p=>[0,3,2,5,1,7,4,6][p.driver]),grid)
   assert.equal(pads.length,frames.length)
   r.itemRandom.seed=initial[5]
   const flip=mirror?-1:1,buttons={B:GAS,Y:BRAKE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
   const observed=[],expected=[]
   let first=null,firstCPU=null,max=0,total=0
   for(let t=r.tick+1;t<frames.length;t++){
     const keys=t<0?(t>=data.first?GAS:0):[...pads[t]].reduce((s,k)=>s|buttons[k],0)
     step(r,new Map([[0,{keys}]]))
     if(t<0)continue
     const f=frames[t],p=r.players[0]
     const e=Math.hypot(p.x/.4+512-f[17],p.y*flip/.4+512-f[18])
     assert.ok(Number.isFinite(e))
     if(e>1e-8)first??=t
     if(firstCPU==null)for(const [i,[x,y]] of f[22].entries()){
       const bot=r.players[i+1]
       if(Math.hypot(bot.x/.4+512-x/256,bot.y*flip/.4+512-y/256)>1e-8)firstCPU=t
     }
     total+=e;max=Math.max(e,max)
     if(f[3]===180)expected.push([t,f[4],frames[t-1][2]])
     if(r.rivals?.tick===t)observed.push([t,r.rivals.id,r.rivals.fired])
   }
   const matches=expected.filter(e=>observed.some(v=>v.every((n,i)=>e[i]===n))).length
   results.push({pack,driver,cc,mirror,count:frames.length,first,firstCPU,mean:total/frames.length,max,observed,expected,matches})
 }
 }
}
fs.writeFileSync(out+'gp-rivals-comparison.json',JSON.stringify(results))
for(const mirror of [false,true]){
 const list=results.filter(q=>q.mirror===mirror)
 const sum=fn=>list.reduce((s,q)=>s+fn(q),0)
 assert.equal(sum(q=>q.expected.length),109)
 assert.equal(sum(q=>q.count),168259)
 assert.ok(sum(q=>q.matches)>=32)
 console.log({mirror,expected:sum(q=>q.expected.length),observed:sum(q=>q.observed.length),matches:sum(q=>q.matches),exact:sum(q=>+(q.first===null)),earliest:Math.min(...list.map(q=>q.first??Infinity))})
}
const history=out+'gp-rivals-before.json'
const before=fs.existsSync(history)?JSON.parse(fs.readFileSync(history)):[]
const lines=['# GP mit KI-Angriffen', '',
  'Der erste Fehler bezieht sich auf die Spielerposition ab Grün (Schritt 0). Ein Strich kennzeichnet eine fehlende historische Messung. Mittel und Maximum in Kartenpixeln. Treffer zählen übereinstimmende Befehle nach Schritt, Fahrerkennung und Aktion. Die KI-Spalte zeigt die erste abweichende Position eines der sieben Gegner.','',
  '| Paket | cc | Fahrer | Mirror | Schritte | Erster Fehler vorher → jetzt | Mittel vorher → jetzt | Maximum vorher → jetzt | KI | Befehle vorher → jetzt / ROM | Treffer |',
  '|---|---:|---:|---|---:|---|---|---|---|---|---|---:|']
for(const row of results){
  const {pack,driver,cc,mirror,count,first,firstCPU,mean,max,observed,expected,matches}=row
  const old=before.find(a=>a.pack===pack&&a.cc===cc&&a.driver===driver&&a.mirror===mirror)
  const value=n=>n==null?'–':n.toFixed(5).replace('.',',')
  const fields=[pack,cc?100:50,driver,mirror?'ja':'nein',count,
    (old?(old.first??'gleich'):'–')+' → '+(first??'gleich'),
    value(old?.mean)+' → '+value(mean),value(old?.max)+' → '+value(max),firstCPU??'gleich',
    (old?.observed.length??'–')+' → '+observed.length+' / '+expected.length,matches]
  lines.push('| '+fields.join(' | ')+' |')
  if(mirror){
    const base=results.find(a=>a.pack===pack&&a.cc===cc&&a.driver===driver&&!a.mirror)
    assert.deepEqual(observed,base.observed)
    assert.equal(first,base.first)
    assert.ok(Math.abs(mean-base.mean)<1e-8)
  }
}
fs.writeFileSync(out+'gp-rivals-report.md',lines.join('\n')+'\n')
