// Replays two independent channels. Only the scoring test consumes ROM placements.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {scoreHeat,nextGrid} from '../app/games/kart95/index.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {driverClass,classicItems,GAS,LEFT,RIGHT} from '../app/public/kart95/track.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
const control=process.argv.includes('--castle-control')
const complete=control||process.argv.includes('--complete')
const measuredClock=process.argv.includes('--measured-clock')
const series=control?'gp-castle-control':complete?'gp-complete':'gp-series'
const romIds=[0,3,2,5,1,7,4,6]
for(const [pack,track] of [['classic',0],['horizons',24]]){
  const {runs}=JSON.parse(readFileSync('out/kart95-snes/'+series+'-'+pack+'.json','utf8'))
  if(!control)test(pack+' scoring, attempts, standings and positions at every restart',()=>{
    let attempts=4,heat=0
    let seats=runs[0].drivers.map((rom,id)=>{
      const driver=romIds.indexOf(rom)
      return {id,driver,profile:driverClass[driver],online:true,bot:id?1:null}
    })
    const cup=seats.map(({id})=>({id,points:0,wins:0})).reverse()
    assert.equal(runs.length,complete||track?5:6)
    for(const ref of runs){
      assert.equal(ref.heat,heat)
      assert.equal(ref.start,attempts)
      assert.deepEqual(cup.map(row=>row.id),ref.board)
      assert.deepEqual(seats.map(p=>cup.find(q=>q.id===p.id).points),ref.total)
      const r=makeRace(seats,{mode:'cup',track:track+heat,cc:0,laps:5,enabled:classicItems})
      const {players}=r
      assert.deepEqual(players.map(p=>romIds[p.driver]),ref.drivers)
      assert.deepEqual(players.map(p=>p.gridRank),ref.grid)
      assert.deepEqual(players.map(p=>[Math.round(p.x/.4+512),Math.round(p.y/.4+512)]),ref.xy)
      players.forEach((p,i)=>{p.rank=ref.result[i]})
      players[0].finish=ref.finish-337
      const result=scoreHeat(players,cup,attempts,pack)
      attempts=result.attempts
      assert.equal(attempts,ref.after??ref.minimum)
      if(complete){
        assert.equal(result.failed,false)
        assert.deepEqual(cup.map(row=>row.id),ref.standing)
        assert.deepEqual(players.map(p=>p.points),ref.points)
      }
      if(!result.failed)heat++
      seats=nextGrid(players)
    }
    if(complete){
      assert.equal(heat,5)
      assert.equal(cup.findIndex(row=>row.id===0)+1,track?3:2)
      return
    }
    assert.equal(attempts,0)
    assert.deepEqual(cup.map(p=>p.points),track?[9,7,5,3,2,1,0,0]:[15,10,9,4,0,0,0,0])
  })
  test(pack+' motion and ranks from each recorded GP grid'+(measuredClock?' with ROM clock':''),()=>{
    const differences=[]
    if(control)assert.deepEqual(runs.map(r=>r.heat),[3])
    for(const [index,ref] of runs.entries()){
      assert.equal(ref.frames.length,ref.finish-336)
      if(complete){
        assert.equal(ref.countdown.length,121)
        assert.equal(ref.pads.length,ref.frames.length)
        // The pad port can retain the previous word for one field.
        const delayed=ref.pads.filter((key,t)=>key!==ref.keys[t]).length
        if(control)console.log(pack,'controller delays',delayed,'display pauses',ref.stalls)
        else assert.equal(delayed,track&&index===4?102:0)
      }else assert.deepEqual(ref.pads,ref.keys)
      // One emulator frame without a new simulation tick on the fourth course.
      if(!control)assert.deepEqual(ref.stalls,complete&&index===3?[track?2869:8022]:[])
      let seats=ref.drivers.map((rom,id)=>{
        const driver=romIds.indexOf(rom)
        return {id,driver,profile:driverClass[driver],online:true,bot:id?1:null,gridRank:ref.grid[id]}
      })
      const r=makeRace(seats,{mode:'cup',track:track+ref.heat,cc:0,laps:5,enabled:classicItems})
      r.itemRandom.seed=ref.seed
      let first=null,cpu=null,rank=null,cpuRank=null,total=0,max=0,exact=0,rivals=0,ranks=0
      const px=x=>Math.round((x/.4+512)*256)
      for(let t=r.tick+1;t<ref.frames.length;t++){
        const k=t<0?(t>=-121?ref.countdown?.[121+t]??'B':''):ref.pads[t]
        // Diagnostic only. Do not copy any pose or placement into the race.
        if(measuredClock&&t>0&&ref.stalls.includes(t))r.queue.delay++
        step(r,new Map([[0,{keys:(k.includes('B')?GAS:0)|(k.includes('L')?LEFT:0)|(k.includes('R')?RIGHT:0)}]]))
        if(t<0)continue
        const p=r.players[0],f=ref.frames[t]
        if(complete&&f[25].some((row,j)=>row[6]!==r.players[j].rank))cpuRank??=t
        if(p.rank!==f[10])rank??=t
        else ranks++
        const error=Math.hypot(px(p.x)/256-f[17],px(p.y)/256-f[18])
        total+=error;max=Math.max(max,error)
        if(error)first??=t
        else exact++
        for(const [j,[x,y]] of f[22].entries()){
          if(px(r.players[j+1].x)!==x||px(r.players[j+1].y)!==y)cpu??=t
          else rivals++
        }
      }
      const actual=[first,cpu,rank].map(t=>t??Infinity)
      console.log(pack,index,'matching player, rank, ticks, matching rivals, samples',exact,ranks,ref.frames.length,rivals,ref.frames.length*7)
      console.log(pack,index,'first differences in XY, CPU, rank',actual,'mean/max XY',total/ref.frames.length,max)
      if(first!=null||cpu!=null||rank!=null||cpuRank!=null)differences.push({index,first,cpu,rank,cpuRank})
      if(first==null)assert.equal(r.players[0].finish,(ref.finish-337)*166/10)
    }
    assert.deepEqual(differences,[])
  })
}
