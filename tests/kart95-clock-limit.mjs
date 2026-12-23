// Capture both packs with build/kart95-snes.py --clock --clock-limit.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step,results,advanceLap} from '../app/games/kart95/race.mjs'
import {finishTiles} from '../app/public/kart95/guide.js'
import {clockText,displayTime,raceTime,driverClass,tracks,GAS,BRAKE,LEFT,RIGHT,DRIFT} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const seats=count=>Array.from({length:count},(_,id)=>({id,driver:id,profile:driverClass[id],online:true}))
test('Last measurable lap and first capped lap have identical displayed totals',()=>{
  for(const tick of [36144,36145]){
    const r={tick,road:{length:100,art:{}},settings:{laps:5,mode:'race'}}
    const p={gate:20,s:501,lap:4,last:580000,splits:[145000,145000,145000,145000],best:145000}
    advanceLap(r,p,499,499)
    assert.equal(clockText(p.finish),'9:59.99')
    assert.equal(p.best,tick===36144?19990:145000)
    assert.equal(p.timedLaps,tick===36144?undefined:4)
  }
})
for(const [pack,track,crc] of [['classic',0,'0xcd80db86'],['horizons',24,'0x590679e5']]){
  for(const mirror of [false,true]){
    test('Trial after clock saturation '+pack+' mirror '+mirror,()=>{
      const ref=JSON.parse(readFileSync('out/kart95-snes/clock-limit-'+pack+'.json'))
      assert.equal(ref.crc,crc)
      assert.equal(ref.finish,5999999)
      assert.equal(ref.laps.length,6)
      const pad={B:GAS,Y:BRAKE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT,r:DRIFT}
      const r=makeRace(seats(1),{track,mirror,mode:'trial',cc:1,laps:5,enabled:0,driftTurbo:false})
      const p=r.players[0],laps=[]
      const samples=new Map(ref.samples.map(([t,n,time])=>[t,[n,time]]))
      for(let t=r.tick+1;t<=ref.laps.at(-1)[0];t++){
        const keys=[...ref.keys[t-ref.wait]||''].reduce((v,k)=>v|pad[k],0)
        const prev=p.linePass
        step(r,new Map([[0,{keys}]]))
        assert.equal(r.tick,t,'trial stopped before the finish at '+t)
        if(samples.has(t))assert.deepEqual([337+t,Math.round(raceTime(t+1)*10)],samples.get(t))
        if(prev!==p.linePass)laps.push([t,p.linePass,p.lap?Math.round(p.last*10):null])
      }
      assert.deepEqual(laps,ref.laps)
      assert.equal(p.finish*10,ref.finish)
      assert.equal(clockText(displayTime(r.tick,p.finish)),'9:59.99')
      assert.deepEqual(p.splits,[599990,0,0,0,0])
      assert.equal(p.best,0)
      assert.equal(p.timedLaps,0)
      const pulses=[]
      finishTiles({...p,finishAge:370},(x,y,tile,phase)=>{if(phase)pulses.push(y)})
      assert.deepEqual(pulses,Array(7).fill(89))
      for(let i=0;i<390;i++){
        assert.ok(!r.done)
        step(r,new Map())
      }
      assert.ok(r.done)
    })
    for(const [mode,count] of [['race',12],['cup',12],['cup',8]])test('Late LAN finishes '+pack+' mirror '+mirror+' '+mode+' '+count,()=>{
      // Five-lap courses with a deadline beyond the display limit.
      const index=track+(track?7:3),flip=mirror?-1:1
      const r=makeRace(seats(count),{track:index,mirror,mode,cc:1,laps:5,enabled:0})
      const [x,y,width]=tracks[index].finish
      r.tick=36150
      assert.ok(r.end>r.tick+1200)
      for(let i=0;i<3;i++){
        const id=2-i
        Object.assign(r.players[id],{gate:20,linePass:4,lap:4,s:r.road.length*5-0.4,
          last:400000,splits:[100000,100000,100000,100000],best:100000,
          x:(x+width*(i+1)/4-512)*.4,y:(y+1-512)*.4*flip,
          dx:0,dy:-(384+i*224)*flip,dir:-Math.PI/2*flip,heading:-Math.PI/2*flip,
          v:(384+i*224)*26/912,force:0,rack:0,slide:0,lean:0})
        step(r,new Map())
        assert.equal(r.players[id].finish,599999.9)
        assert.equal(r.players[id].finishTick,36151+i)
        assert.equal(r.players[id].timedLaps,4)
        assert.equal(r.players[id].best,100000)
        assert.equal(r.end,36151+1200)
        assert.equal(r.players[2].rank,1)
      }
      while(!r.done&&r.tick<=36151+1200)step(r,new Map())
      assert.equal(r.tick,36151+1200)
      assert.deepEqual(results(r.players).places.slice(0,3),[[2],[1],[0]])
    })
  }
}
