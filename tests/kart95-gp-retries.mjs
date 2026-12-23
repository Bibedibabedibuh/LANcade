// Input-only ROM replay through the game server, including all restarts.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {readFileSync} from 'node:fs'
import * as simulation from '../app/games/kart95/race.mjs'
import {createGame} from '../app/games/kart95/index.mjs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {GAS,LEFT,RIGHT} from '../app/public/kart95/track.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
const read=name=>JSON.parse(readFileSync('out/kart95-snes/'+name+'.json','utf8'))
if(process.argv.includes('--special'))test('Server GP Donut Plains 3 consecutive attempts',t=>{
  const runs=Array.from({length:4},(_,i)=>read('gp-road-cup3-classic-'+i))
  replay(t,15,runs,1,1)
})
function replay(t,track,runs,driver=0,cc=2,gas=-121,factory=createGame,leave=false){
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  const host={id:'p1',name:'P1'},reports=[]
  let now=0,state,seed=runs[0].seed
  t.mock.method(Math,'random',()=>seed/65536)
  const game=factory({host,clock:()=>now,onResult:r=>reports.push(r),broadcastView:data=>{state=JSON.parse(data).state}})
  t.after(()=>game.close())
  const socket=()=>Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send(){},close(){}})
  let ws=socket()
  game.connect(ws,host)
  const send=msg=>ws.emit('message',JSON.stringify(msg))
  send({type:'driver',value:driver})
  for(const [key,value] of Object.entries({mode:'cup',track,laps:5,cc}))send({type:'option',key,value})
  for(let i=0;i<7;i++)send({type:'bot',action:'add',level:1})
  send({type:'start'})
  for(const [i,ref] of runs.entries()){
    const last=state.players.map(q=>state.cup.find(row=>row.id===q.id)?.last)
    if(ref.result){
      assert.deepEqual(state.cup.map(row=>state.players.findIndex(p=>p.id===row.id)),ref.board)
      assert.deepEqual(state.players.map(p=>state.cup.find(q=>q.id===p.id).points),ref.total)
    }
    assert.equal(state.attempts,ref.start)
    assert.equal(state.round,i+1)
    const heat=ref.heat??0
    assert.equal(state.settings.track,track+heat)
    assert.equal(state.heat,heat)
    assert.equal(state.retry,false)
    assert.deepEqual(state.players.map(p=>[0,3,2,5,1,7,4,6][p.driver]),ref.drivers??ref.grid)
    assert.deepEqual(state.players.map(p=>p.gridRank),ref.drivers?ref.grid:[8,7,6,5,4,3,2,1])
    const start=now,first=state.tick+1
    for(let tick=first;tick<ref.keys.length+1600&&!state.next&&state.phase==='running';tick++){
      now=start+(tick-first+1.01)/.06
      const pad=tick<0?(tick>=gas?ref.countdown?.[tick-gas]??'B':''):(ref.pads??ref.keys)[tick]||''
      const keys=(pad.includes('L')?LEFT:0)|(pad.includes('R')?RIGHT:0)|(pad.includes('B')?GAS:0)
      send({type:'input',round:i+1,seq:tick-first,keys})
      const age=tick-(ref.finish-337)
      if(age===450)send({type:'confirmRankOut',round:i+1})
      if(age===850)send({type:'confirmRankOut',round:i})
      if(age===875&&state.players[0].gpDecision?.ready){
        if(leave){
          send({type:'leave'})
          t.mock.timers.tick(1000)
          assert.equal(state.next,false)
          assert.equal(state.phase,'finished')
          assert.equal(reports.length,1)
          return
        }
        const old=ws,remaining=state.attempts
        ws=socket()
        game.connect(ws,host)
        old.emit('message',JSON.stringify({type:'confirmRankOut',round:i+1}))
        assert.equal(state.players[0].gpDecision.ready,true)
        assert.equal(state.attempts,remaining)
      }
      if(age===961&&state.players[0].gpOut){
        assert.equal(state.players[0].gpDecision.ready,true)
        assert.equal(state.attempts,ref.start===1?0:ref.start)
        send({type:'confirmRankOut',round:i+1})
        send({type:'confirmRankOut',round:i+1})
      }
      t.mock.timers.tick(17)
    }
    const p=state.players[0]
    if(p.gpOut){
      assert.equal(p.gpAge,961+(ref.start===1?41:71))
      assert.equal(p.gpDecision.ready,false)
    }
    assert.equal(p.finish,(ref.finish-337)*166/10,'finish time')
    if(ref.result){
      if(ref.after!=null){
        assert.deepEqual(state.cup.map(row=>state.players.findIndex(p=>p.id===row.id)),ref.standing)
        assert.deepEqual(state.players.map(q=>q.points),ref.points)
        assert.deepEqual(state.players.map(q=>state.cup.find(row=>row.id===q.id).last),
          ref.minimum<ref.start?last:ref.result)
      }
      const final=ref.after!=null&&i===runs.length-1
      assert.deepEqual(state.players.map(q=>q.rank),final?ref.result.map((_,j)=>ref.standing.indexOf(j)+1):ref.result)
      assert.equal(state.attempts,ref.after??ref.minimum)
      assert.equal(state.retry,ref.minimum>0&&ref.minimum<ref.start)
      if(final||!ref.minimum){
        assert.equal(state.phase,'finished')
        assert.equal(reports.length,1)
      }else{
        assert.equal(reports.length,0)
        assert.equal(state.next,true)
        if(track!==15)seed=runs[i+1].seed
        now+=6500
        t.mock.timers.tick(6500)
      }
      continue
    }
    assert.equal(p.rank,ref.place)
    if(runs.length===1){
      assert.equal(state.next,true)
      assert.equal(p.gpOut,ref.out)
      assert.equal(state.retry,ref.out)
      assert.equal(state.attempts,ref.out?3:4)
      assert.equal(p.points,ref.points)
      assert.equal(state.cup.some(q=>q.wins),!ref.out)
      if(!ref.out){
        const board=state.cup.map(row=>state.players.findIndex(p=>p.id===row.id))
        assert.deepEqual(board,track?[7,6,5,4,3,2,0,1]:[7,6,5,0,4,3,2,1])
      }
      now+=6500
      t.mock.timers.tick(6500)
      assert.equal(state.heat,ref.out?0:1)
      assert.equal(state.settings.track,track+state.heat)
      assert.equal(state.players[0].gridRank,ref.place)
      return
    }
    assert.equal(p.gpOut,true)
    assert.equal(state.attempts,ref.minimum)
    assert.ok(state.cup.every(q=>!q.points&&!q.wins&&q.last==null))
    assert.equal(state.next,i<3)
    assert.equal(state.retry,i<3)
    if(i<3){
      assert.equal(reports.length,0)
      seed=runs[i+1].seed
      now+=6500
      t.mock.timers.tick(6500)
    }
  }
  assert.equal(state.phase,'finished')
  assert.equal(reports.length,1)
  const last=runs.at(-1)
  assert.deepEqual(reports[0].places[last.after!=null&&last.standing?last.standing.indexOf(0):7],['p1'])
  send({type:'lobby'})
  assert.equal(state.attempts,null)
}
for(const [pack,track] of [['classic',0],['horizons',24]]){
  test(pack+' leaving the rank-out prompt ends solo play',t=>{
    replay(t,track,read('gp-retries-'+pack),0,2,-121,createGame,true)
  })
  if(process.argv.includes('--retry-control'))test(pack+' unseen solo rank-out Start pulses',()=>{
    const runs=read('gp-retry-control-'+pack)
    assert.deepEqual(runs.map(({probes,edges,...run})=>run),read('gp-retries-'+pack))
    for(const {start,edges} of runs){
      assert.deepEqual(edges.map(e=>e[0]),start===1?[612,837]:[473,512,701])
      for(const [edge,changes,freeze] of edges){
        const d={start,remaining:start,ready:false},observed=[]
        for(let t=1;t<=900;t++){
          const previous=d.remaining
          simulation.advanceRankOut(d,t,t===edge&&d.ready)
          if(previous!==d.remaining)observed.push([t,d.remaining])
        }
        assert.deepEqual([observed,d.freezeAt??null],[changes,freeze],pack+' '+start+' '+edge)
      }
    }
  })
  if(process.argv.includes('--retry-clock'))test(pack+' rank-out confirmation edges and field freeze',()=>{
    const runs=read('gp-retry-clock-'+pack)
    assert.deepEqual(runs.map(({probes,edges,...run})=>run),read('gp-retries-'+pack))
    for(const {start,edges,probes} of runs){
      const replayDecision=(press,until)=>{
        const d={start,remaining:start,ready:false}
        let spent=null
        for(let t=1;t<=until;t++){
          const ready=d.ready
          simulation.advanceRankOut(d,t,press(t))
          if(d.freezeAt!=null&&!d.ready&&d.freezeAt===t+(start===1?42:72))assert.ok(ready)
          if(d.remaining<start)spent??=t
        }
        return [spent,d.freezeAt??null]
      }
      assert.equal(edges.length,start===4?18:start===1?16:0)
      for(const [tick,spent,freeze] of edges){
        assert.deepEqual(replayDecision(t=>t===tick,799),[start===1?264:spent,freeze])
      }
      assert.deepEqual(probes.map(p=>p.button),['','S','B','held'])
      for(const {button,events,elapsed} of probes){
        const spent=events.find(e=>e[1]<start)?.[0]??null
        const freeze=events.find(e=>e[2]<0)?.[0]??null
        assert.deepEqual(replayDecision(t=>button==='held'?t===1:!!button&&t%12===1,elapsed),[spent,freeze])
        if(!freeze)assert.equal(elapsed,2400)
        else if(start>1)assert.equal(elapsed-freeze,track?42:32)
      }
    }
  })
  const measured=process.argv.includes('--measured-clock')
  if(process.argv.includes('--complete'))test('Server GP complete '+pack+(measured?' with clock verification':''),async t=>{
    const data=read('gp-complete-'+pack)
    assert.equal(data.runs.length,5)
    if(!measured)return replay(t,track,data.runs,data.driver,0)
    // Compare the free simulation to the console clock after each step.
    let pauses=0
    t.mock.module('../app/games/kart95/race.mjs',{exports:{...simulation,
      step(r,inputs){
        const ref=data.runs[r.settings.track-track]
        const before=r.queue?.delay??0
        simulation.step(r,inputs)
        if(r.tick>=0&&r.tick<ref.frames.length){
          const change=(r.queue?.delay??0)-before
          assert.equal(change,Number(ref.stalls.includes(r.tick)),pack+' '+ref.heat+' '+r.tick)
          pauses+=change
        }
      }
    }})
    const timed=await import('../app/games/kart95/index.mjs?clock='+pack)
    replay(t,track,data.runs,data.driver,0,-121,timed.createGame)
    assert.equal(pauses,1)
  })
  test('Server GP progression '+pack,t=>{
    const data=read('gp-series-'+pack)
    replay(t,track,data.runs,data.driver,0)
  })
  test('GP rank out and restart '+pack,t=>{
    const runs=read('gp-retries-'+pack)
    assert.equal(runs.length,4)
    replay(t,track,runs)
  })
  const cases=track?[[1,7,false,0],[4,8,true,0]]:[[3,4,false,1],[5,5,true,0]]
  for(const [driver,place,out,points] of cases)test(pack+' qualification at place '+place,t=>{
    const data=read('gp-coast-'+pack)
    const {initial,frames,grid,cc,keys}=data.runs[driver]
    const tick=frames.findIndex(f=>f[20]===133)
    assert.equal(frames[tick][10],place)
    replay(t,track,[{start:4,seed:initial[5],finish:tick+337,grid,keys,place,out,points}],driver,cc,data.first)
  })
}
