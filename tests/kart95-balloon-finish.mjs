import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {parsePack} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {setExpansions,classicItems,GAS,BRAKE,FIRE,LEFT,RIGHT} from '../app/public/kart95/track.js'

const dir='out/kart95-snes/',rows=[]

for(const pack of ['classic','horizons']){
  setExpansions([parsePack(readFileSync('app/kart95-packs/'+pack+'.kart95','utf8')).pack])
  const data=JSON.parse(readFileSync(dir+'balloon-route-'+pack+'.json'))
  assert.equal(data.pack,pack)
  assert.equal(data.runs.length,pack==='classic'?3:11)
  const inputs=JSON.parse(readFileSync(dir+'balloon-route-input-'+pack+'.json'))
  assert.equal(data.crc,pack==='classic'?'0xcd80db86':'0x590679e5')
  for(const mirror of [false,true])for(const [index,run] of data.runs.entries()){
    assert.deepEqual(run.keys,inputs[index].keys)
    assert.equal(run.frames.length,run.keys.length+180)
    const r=makeRace([0,1].map(id=>({id,driver:id*4,profile:0,online:true})),
      {mode:'arena',track:data.index,cc:1,laps:5,enabled:classicItems,driftTurbo:false,mirror,balloons:true})
    r.tick=0
    ;[r.itemRandom.seed,r.panelPhase,r.coinPhase,r.starPhase]=data.initial
    const pad={B:GAS,Y:BRAKE,A:FIRE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT}
    const issues={},losses=[]
    const end=run.losses.find(([,l])=>l.includes(0))?.[0]
    let max=0
    for(let i=0;i<(end??run.frames.length);i++){
      const prev=r.players.map(p=>p.balloons)
      const frame=run.frames[i]
      step(r,new Map(run.pads[i].map((s,id)=>[id,{keys:[...s].reduce((v,k)=>v|pad[k],0)}])))
      if(r.players.some((p,j)=>prev[j]!==p.balloons))losses.push([i+1,r.players.map(p=>p.balloons)])
      for(const [j,p] of r.players.entries()){
        if(p.balloons!==frame[2][j])issues.lives??=[i+1,j,p.balloons,frame[2][j]]
        const dist=Math.hypot(p.x/.4+512-frame[j][0],p.y*(mirror?-1:1)/.4+512-frame[j][1])
        max=Math.max(max,dist)
        if(!(dist<1e-8))issues.pos??=[i+1,j,dist]
      }
      if(r.done!==(i+1===end))issues.end??=i+1
    }
    assert.deepEqual(run.losses.map(l=>l[1]),end?[[3,2],[3,1],[3,0]]:[[3,2]])
    if(end&&(!r.done||r.players[0].rank!==1||r.players[1].rank!==2||r.players[0].hits!==3))issues.result=true
    rows.push({pack,index,mirror,end,steps:end??run.frames.length,losses,rom:run.losses,issues,max})
    if(!mirror)console.log(pack,index,run.losses.map(r=>r[0]),losses.map(r=>r[0]),issues)
  }
}
writeFileSync(dir+'balloon-finish-comparison.json',JSON.stringify(rows,null,2))
assert.ok(rows.every(r=>!Object.keys(r.issues).length))
