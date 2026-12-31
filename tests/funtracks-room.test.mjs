import {jump as rampNode,landing,count as alpineNodes} from '../app/public/funtracks/alpine.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {existsSync} from 'node:fs'
import {createGame,settle} from '../app/games/funtracks/index.mjs'
import {launch} from '../app/games/funtracks/engine.mjs'
import {PartySeries} from '../app/series.mjs'

const host={id:'a',name:'Robin'},guest={id:'b',name:'Mika'}
function client(room,user){
  const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,
    send(packet){
      if(typeof packet==='string'){
        const m=JSON.parse(packet)
        if(m.type==='state')this.state=m.state
      }else this.view=packet
    },
    close(){this.readyState=3;this.emit('close')},
    command(type,data={}){this.emit('message',Buffer.from(JSON.stringify({type,...data})))}
  })
  room.connect(ws,user)
  return ws
}
test('Only the host in free play can choose a timed sprint. Old settings survive switching back',t=>{
  for(const session of [false,true]){
    let config
    const room=createGame({host,session,engine:cfg=>{config=cfg;return ()=>{}}})
    t.after(()=>room.close())
    const h=client(room,host),g=client(room,guest)
    const select=(type,value)=>h.command(type,{value})
    g.command('raceMode',{value:'sprint'})
    select('raceMode','pass')
    assert.equal(h.state.raceMode,'solo')
    select('lapCount',5)
    select('track',2)
    select('teamMode','pairs')
    select('raceMode','sprint')
    if(session){
      assert.equal(h.state.raceMode,'solo')
      continue
    }
    assert.equal(g.state.sprintMinutes,5)
    select('sprintMinutes',3)
    select('sprintMinutes',4)
    g.command('sprintMinutes',{value:8})
    select('teamMode','pairs')
    select('lapCount',1)
    assert.deepEqual([g.state.track,g.state.sprintMinutes,g.state.teamMode],[2,3,'solo'])
    select('raceMode','solo')
    assert.deepEqual([g.state.track,g.state.lapCount,g.state.teamMode],[2,5,'pairs'])
    select('raceMode','sprint')
    h.command('start')
    select('sprintMinutes',8)
    assert.equal(config.lapCount,0)
    assert.equal(g.state.end,180000)
  }
})
for(const offset of [0,1])test('Sprint clock accepts a lap at the deadline but not after it, offset '+offset,t=>{
  let frame,result
  const room=createGame({host,onResult:r=>result=r,engine:(config,f)=>{frame=f;return ()=>{}}})
  t.after(()=>room.close())
  const h=client(room,host)
  client(room,guest)
  h.command('raceMode',{value:'sprint'})
  h.command('sprintMinutes',{value:3})
  h.command('start')
  const empty=Buffer.alloc(0)
  const tick=(elapsed,laps)=>frame({start:-1,elapsed,poses:Buffer.alloc(320),palette:empty,pages:empty,
    meshes:empty,cameras:Buffer.alloc(64),cars:laps.map((laps,i)=>({laps,rank:i+1,speed:80,model:0}))})
  tick(100000,[1,0])
  tick(180000+offset,[2,1])
  assert.equal(h.state.phase,'finished')
  assert.equal(h.state.players[0].bestLap,offset?100000:80000)
  assert.deepEqual(result.dnfIds,offset?[guest.id]:[])
})
for(const track of [0,1,2,3,4,5,6,7])test('Sprint timing and scoring on track '+track,{
  skip:process.env.LC_FT_FULL_GRID!=='1',timeout:90000
},async t=>{
  const {promise,resolve,reject}=Promise.withResolvers()
  const room=createGame({host,onResult:resolve,onEnd:msg=>reject(Error(msg)),
    engine:(cfg,frame,fail)=>launch(cfg,s=>frame(s)&&(()=>Buffer.alloc(12,32)),fail,0)})
  t.after(()=>room.close())
  const h=client(room,host),g=client(room,guest)
  h.command('raceMode',{value:'sprint'})
  h.command('sprintMinutes',{value:track===1?8:5})
  h.command('track',{value:track})
  h.command('obstacles',{value:false})
  g.command('car',{model:0})
  h.command('start')
  const result=await promise
  assert.deepEqual(result.dnfIds,[])
  assert.deepEqual(h.state.boards,g.state.boards)
  assert.ok(h.state.elapsed>=h.state.end&&h.state.elapsed<h.state.end+30)
  assert.equal(h.state.end,track===1?480000:300000)
  for(const p of h.state.players){
    assert.ok(p.splits.length>=1)
    if(track===1)assert.ok(p.splits.length>5)
    const laps=p.splits.map((ms,i)=>ms-(p.splits[i-1]??0))
    assert.ok(p.splits.at(-1)<=h.state.end)
    assert.equal(p.bestLap,Math.min(...laps))
    assert.equal(p.bestNumber,laps.indexOf(p.bestLap)+1)
    assert.equal(p.rank,1+h.state.players.filter(q=>q.bestLap<p.bestLap).length)
    assert.ok(result.places[p.rank-1].includes(p.id))
  }
})
test('Only the host can select Expanded, and only before the race',t=>{
  let config
  const room=createGame({host,engine:cfg=>{config=cfg;return ()=>{}}})
  t.after(()=>room.close())
  const h=client(room,host),g=client(room,guest)
  assert.equal(h.state.boostMode,'classic')
  g.command('boostMode',{value:'expanded'})
  assert.equal(h.state.boostMode,'classic')
  h.command('boostMode',{value:'expanded'})
  h.command('boostMode',{value:'invalid'})
  assert.equal(g.state.boostMode,'expanded')
  h.command('start')
  h.command('boostMode',{value:'classic'})
  assert.equal(config.boostMode,'expanded')
  assert.equal(g.state.boostMode,'expanded')
})
test('Turbo Rally reserves twelve series seats and keeps the original limit on other plans',()=>{
  const games=new Set(['funtracks','galopp'])
  const plan=new PartySeries(['funtracks','galopp'],games,host.id)
  for(let i=0;i<11;i++)plan.choose({id:'s'+i,name:'Test '+i},1)
  assert.throws(()=>plan.choose(guest,0))
  plan.choose(host,0)
  assert.equal(plan.free,0)
  assert.equal(new PartySeries(['galopp','galopp'],games,host.id).limit,12)
})
test('Turbo Rally accepts only current controls and the new leader, and keeps bot places and ties',t=>{
  const leader={...host}
  let frame,result,now=0
  const room=createGame({host:leader,clock:()=>now,onResult:r=>{result=r},
    engine:(cfg,fn)=>{frame=fn;return ()=>{}}})
  t.after(()=>room.close())
  const h=client(room,host),g=client(room,guest)
  g.command('start')
  assert.equal(frame,undefined)
  g.command('car',{model:0})
  assert.equal(g.state.players[1].model,0)
  Object.assign(leader,guest)
  room.leaderChanged()
  h.command('track',{value:4})
  g.command('track',{value:5})
  g.command('bot',{action:'add'})
  g.command('start')
  assert.equal(h.state.track,5)
  const tick=(elapsed,finish=false)=>frame({elapsed,start:-1,palette:Buffer.alloc(768),cameras:Buffer.alloc(96),poses:Buffer.alloc(32),meshes:Buffer.alloc(0),pages:Buffer.alloc(0),
    cars:[0,1,2].map(i=>({laps:finish?3:0,place:finish?i+1:0,ms:i===2?11000:12000}))})
  h.command('input',{mask:32,round:1})
  h.command('input',{mask:4,round:0})
  g.command('input',{mask:68,round:1})
  assert.deepEqual([...tick(500)()],[0,68,0,0,0,0,0,0,0,0,0,0])
  assert.deepEqual(h.view,g.view)
  assert.equal(h.view.length,20+96)
  h.command('input',{mask:68,round:1})
  h.command('input',{mask:4,round:1})
  assert.equal(tick(528)()[0],68)
  assert.equal(tick(556)()[0],4)
  now=700
  assert.equal(tick(700)()[1],0)
  tick(12000,true)
  assert.deepEqual(result.places,[[],['a','b']])
  assert.deepEqual(result.dnfIds,[])
  assert.deepEqual(h.state.report.awards,[])
  h.command('skipReport',{round:1})
  h.command('lobby')
  assert.equal(h.state.phase,'finished')
  g.command('skipReport',{round:1})
  g.command('lobby')
  assert.equal(h.state.phase,'lobby')
  assert.deepEqual(settle([{id:'b',slot:0}]).dnfIds,['b'])
})
for(const mixed of [true,false])test('Six automated seats finish with a shared classification, mixed cars '+mixed,{
  skip:process.env.LC_FT_FULL_GRID!=='1',timeout:90000
},async t=>{
  const {promise,resolve,reject}=Promise.withResolvers()
  const room=createGame({host,onResult:resolve,onEnd:msg=>reject(Error(msg)),
    engine:(cfg,frame,fail)=>launch(cfg,s=>frame(s)&&(()=>Buffer.alloc(12,32)),fail,0)})
  t.after(()=>room.close())
  const drivers=[host,...Array.from({length:5},(_,i)=>({id:'sim'+i,name:'Test '+i}))]
  const seats=drivers.map(user=>client(room,user))
  if(!mixed)for(const seat of seats)seat.command('car',{model:0})
  seats[0].command('start')
  const result=await promise
  assert.deepEqual(result.dnfIds,[])
  assert.deepEqual([...result.places.flat(),...result.dnfIds].sort(),drivers.map(u=>u.id).sort())
  for(const seat of seats){
    assert.equal(seat.state.phase,'finished')
    assert.ok(seat.state.players.every(p=>p.dnf?result.dnfIds.includes(p.id)&&!p.finish:p.finish>0&&p.laps===3))
    assert.deepEqual(seat.state.players,seats[0].state.players)
  }
})

// The twelfth saved input used to overwrite the track lookup on ARM64.
// Cape Thor with obstacles triggers an early recovery that reads it back.
test('One host and eleven bots complete Cape Thor with recovery and Expanded NOS',{
  skip:process.env.LC_FT_FULL_GRID!=='1',timeout:90000
},async t=>{
  const {promise,resolve,reject}=Promise.withResolvers()
  let ticks=0,recovery=false
  const stop=launch({models:[0],total:12,track:5,obstacles:true,boostMode:'expanded'},s=>{
    recovery ||= s.cars.some((_,i)=>s.poses[i*160+28]&(128|32))
    if(s.cars.every(c=>c.place>0)||++ticks>=16000){
      stop()
      resolve(s.cars)
      return
    }
    return ()=>Buffer.alloc(12,32)
  },reject,0)
  t.after(stop)
  const cars=await promise
  assert.ok(recovery,'at least one vehicle must use the recovery path')
  assert.deepEqual(cars.map(c=>c.place).sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i+1))
  assert.ok(cars.every(c=>c.laps===3&&c.ms>0))
})

for(let track=0;track<8;track++)test('Twelve drivers complete track '+(track+1),{
  skip:process.env.LC_FT_FULL_GRID!=='1',timeout:90000
},async t=>{
  const models=Array.from({length:12},(_,i)=>i%11)
  const {promise,resolve,reject}=Promise.withResolvers()
  let ticks=0,views
  const stop=launch({models,total:12,track,difficulty:1,obstacles:true},s=>{
    if(++ticks===250)views=new Set(models.map((_,i)=>s.cameras.toString('hex',i*32,i*32+32)))
    if(s.cars.every(c=>c.place>0)||ticks>=14000){
      stop()
      resolve(s.cars)
      return
    }
    return ()=>Buffer.alloc(12,32)
  },reject,0)
  t.after(stop)
  const cars=await promise
  assert.equal(views.size,12)
  assert.deepEqual(cars.map(c=>c.model),models)
  assert.deepEqual(cars.map(c=>c.place).sort((a,b)=>a-b),models.map((_,i)=>i+1))
  assert.ok(cars.every(c=>c.laps===3&&c.ms>0))
})

test('Turbo Rally runs an entire native race, then releases the party after the ceremony',{
  skip:!existsSync(new URL('../out/funtracks/data.json',import.meta.url)),timeout:90000
},async t=>{
  const plan=new PartySeries(['funtracks','galopp'],new Set(['funtracks','galopp']),host.id)
  for(const u of [host,guest])plan.choose(u,0)
  plan.start()
  const {promise,resolve,reject}=Promise.withResolvers()
  const room=createGame({host,session:true,onResult:resolve,onEnd:msg=>reject(Error(msg)),
    engine:(cfg,frame,fail)=>launch(cfg,s=>{
      const reply=frame(s)
      // Only this test driver can hand both cars to the native AI.
      if(reply)return ()=>Buffer.alloc(12,32)
    },fail,0)})
  t.after(()=>room.close())
  const h=client(room,host)
  client(room,guest)
  h.command('start')
  const result=await promise
  assert.equal(result.participants.length,2)
  assert.equal(result.dnfIds.length,0)
  assert.ok(h.state.players.every(p=>p.finish>0&&p.laps===3))
  assert.equal(plan.finish(result),true)
  h.command('skipReport',{round:1})
  let deadline
  const timeout=new Promise((_,fail)=>{deadline=setTimeout(()=>fail(Error('ceremony timeout')),20000)})
  try{await Promise.race([result.presentationDone,timeout])}finally{clearTimeout(deadline)}
  plan.settle()
  plan.start()
  assert.equal(plan.game,'galopp')
  assert.deepEqual([...plan.players.values()].map(p=>p.points).sort((a,b)=>a-b),[6,10])
})

test('Track conditions are host-only, independent per circuit, and mirror only the steering bits',t=>{
  let frame
  const room=createGame({host,engine:(config,fn)=>{frame=fn;return ()=>{}}})
  t.after(()=>room.close())
  const h=client(room,host),g=client(room,guest)
  g.command('mirror',{value:true})
  h.command('daylight',{value:'invalid'})
  assert.equal(h.state.mirror,false)
  assert.equal(h.state.daylight,'original')
  for(const key of ['mirror','weather'])h.command(key,{value:true})
  h.command('daylight',{value:'night'})
  h.command('track',{value:6})
  assert.equal(g.state.mirror,false)
  assert.equal(g.state.weather,false)
  h.command('daylight',{value:'day'})
  h.command('track',{value:0})
  assert.ok(g.state.mirror&&g.state.weather)
  assert.equal(g.state.daylight,'night')
  h.command('start')
  h.command('mirror',{value:false})
  h.command('input',{mask:69,round:1})
  g.command('input',{mask:134,round:1})
  const keys=frame({elapsed:100,start:-1,palette:Buffer.alloc(768),cameras:Buffer.alloc(64),
    poses:Buffer.alloc(32),meshes:Buffer.alloc(0),pages:Buffer.alloc(0),cars:[{},{}]})()
  assert.deepEqual([...keys.slice(0,2)],[70,133])
})

import {scoreRace} from '../app/games/funtracks/results.mjs'
import {direct} from '../app/games/funtracks/director.mjs'
import {createBotSkills} from '../app/bot-skills.mjs'
import {grid} from '../app/games/funtracks/grid.mjs'

test('Pairs fill odd fields, allow a host swap and keep vehicle slots from 1 to 12 drivers',t=>{
  for(let n=1;n<=12;n++){
    const humans=Array.from({length:n},(_,i)=>({id:'s'+i}))
    const field=grid(humans,0,createBotSkills(),true,new Map())
    assert.equal(field.length,Math.max(4,n+n%2))
    for(const p of field)assert.equal(field.filter(q=>q.team===p.team).length,2)
  }
  const room=createGame({host,engine:()=>()=>{}})
  t.after(()=>room.close())
  const h=client(room,host),g=client(room,guest)
  g.command('teamMode',{value:'pairs'})
  assert.equal(g.state.raceMode,'solo')
  h.command('teamMode',{value:'pairs'})
  const swap={id:host.id,partner:guest.id}
  g.command('partner',swap)
  assert.deepEqual(h.state.players.map(p=>p.team),[1,2,1,2])
  h.command('partner',swap)
  assert.deepEqual(g.state.players.map(p=>p.team),[1,1,2,2])
  h.command('start')
  assert.deepEqual(g.state.players.map(p=>p.team),[1,1,2,2])
  assert.deepEqual(g.state.players.map(p=>p.slot),[0,1,2,3])
})

test('Race points are revealed once, ties have no title, neither bots nor DNF can take bonuses',()=>{
  const players=[
    {id:'a',slot:0,finish:60000,splits:[20000,40000,60000],firstRank:1,peak:115},
    {id:'b',slot:1,finish:61000,splits:[24000,42000,61000],firstRank:4,peak:148},
    {id:'c',slot:2,bot:1,finish:62000,splits:[10000,30000,62000],peak:200},
    {id:'d',slot:3,dnf:true,peak:220}
  ]
  const {awards,boards,result}=scoreRace(players)
  assert.deepEqual(awards.map(a=>[a.id,a.points]),[['b',2],['b',2],['b',1],['a',1]])
  assert.deepEqual(boards[0].map(p=>p.rank),[1,2,3,null])
  assert.deepEqual(boards.at(-1).map(p=>p.rank),[2,1,3,null])
  assert.deepEqual(result.places,[['b'],['a']])
  assert.deepEqual(result.dnfIds,['d'])
  assert.deepEqual(scoreRace(players).boards,boards)
  const tie=scoreRace(players.slice(0,2).map(p=>({...p,peak:115,firstRank:1,splits:[20000,40000,60000],finish:60000})))
  assert.deepEqual(tie.awards,[])
  assert.deepEqual(tie.result.places,[['a','b']])
})

test('Team ties use the last finisher, solo finishers come after complete pairs and DNF gets no rank',()=>{
  const drivers=[1,2,2,1,3,3].map((team,slot)=>({id:'p'+slot,slot,team,finish:1000+slot}))
  drivers[5].finish=null
  assert.deepEqual(settle(drivers),{participants:drivers.map(p=>p.id),places:[['p1','p2'],['p0','p3'],['p4']],dnfIds:['p5']})
})

test('Camera follows a close battle, holds a shot, cuts on retirement and ignores lapped cars',()=>{
  const race={players:Array.from({length:4},(_,slot)=>({slot,rank:slot+1,laps:0})),elapsed:0}
  const poses=Buffer.alloc(640)
  const put=coords=>coords.forEach((v,i)=>poses.writeInt32LE(v,160*i+4))
  put([50,450,970,1080])
  direct(race,poses)
  assert.equal(race.camera,3)
  put([50,150,970,1370])
  race.elapsed=3000
  direct(race,poses)
  assert.equal(race.camera,3)
  race.elapsed=4300
  direct(race,poses)
  assert.equal(race.camera,1)
  race.players[1].dnf=true
  direct(race,poses)
  assert.equal(race.camera,3)
  race.players[3].laps=1
  race.elapsed=9000
  direct(race,poses)
  assert.equal(race.camera,0)
})

test('Rematch keeps host settings, requires a new ready check and rejects old rounds',t=>{
  let frame,allow=true,checks=0,results=0
  const room=createGame({host,beforeStart:(ws,start)=>{checks++;if(allow)start()},
    onResult:()=>results++,engine:(cfg,fn)=>{frame=fn;return ()=>{}}})
  t.after(()=>room.close())
  const h=client(room,host),g=client(room,guest)
  h.command('track',{value:4})
  h.command('start')
  for(const s of [h,g])s.command('retire',{round:1})
  frame({start:-1,cars:[{},{}],elapsed:500})
  assert.deepEqual(room.status().playerIds,['a','b'])
  // With every driver retired there is no bonus reveal to skip.
  assert.equal(h.state.report.awards.length,0)
  g.command('rematch',{round:1})
  h.command('rematch',{round:0})
  assert.equal(checks,1)
  allow=false
  h.command('rematch',{round:1})
  assert.equal(h.state.phase,'finished')
  allow=true
  h.command('rematch',{round:1})
  assert.equal(checks,3)
  assert.equal(h.state.round,2)
  assert.equal(h.state.track,4)
  assert.equal(h.state.phase,'countdown')
  assert.equal(results,1)
  assert(h.state.players.every(p=>!p.dnf&&!p.finish))
})


for(const [mixed,track,late] of [[true,0,2],[true,2,2],[false,0,0]])test('Twelve automated team seats share a synchronized final ranking before and after the reveal, track '+track+', mixed cars '+mixed,{
  skip:process.env.LC_FT_FULL_GRID!=='1',timeout:90000
},async t=>{
  const {promise,resolve,reject}=Promise.withResolvers()
  let calls=0
  const room=createGame({host,onResult:r=>{calls++;resolve(r)},onEnd:msg=>reject(Error(msg)),
    engine:(cfg,frame,fail)=>launch(cfg,s=>frame(s)&&(()=>Buffer.alloc(12,32)),fail,0)})
  t.after(()=>room.close())
  const drivers=[host,...Array.from({length:11},(_,i)=>({id:'s'+i,name:'Test '+i}))]
  const seats=drivers.map(user=>client(room,user))
  const h=seats[0]
  if(mixed)h.command('track',{value:track})
  else for(const seat of seats)seat.command('car',{model:0})
  h.command('teamMode',{value:'pairs'})
  h.command('start')
  const result=await promise
  const {players,boards,report}=h.state
  assert.equal(boards.length,report.awards.length+1)
  assert.ok(report.awards.length>=2)
  // Two late arrivals on the mixed grid with the harvester enabled
  // on Moosebit Falls, and two on Snakebyte Island.
  assert.equal(result.dnfIds.length,late)
  assert.equal(result.places.flat().length,12-result.dnfIds.length)
  for(const p of players){
    assert.equal(p.rank,boards.at(-1)[p.slot].rank)
    if(p.dnf){
      assert.ok(result.dnfIds.includes(p.id))
      assert.equal(p.rank,null)
      assert.equal(boards.at(-1)[p.slot].points,0)
      assert.ok(report.awards.every(a=>a.id!==p.id))
      continue
    }
    assert.equal(p.splits.length,3)
    assert.ok(p.finish>0)
    assert.ok(result.places[p.rank-1].includes(p.id))
    const partner=players.find(q=>q!==p&&q.team===p.team)
    if(!partner.dnf)assert.equal(partner.rank,p.rank)
  }
  h.command('skipReport',{round:1})
  const guestIndex=drivers.findIndex((p,i)=>i>0&&!result.dnfIds.includes(p.id))
  for(const id of result.dnfIds){
    seats[drivers.findIndex(p=>p.id===id)].command('nextAward',{round:1,step:0})
    assert.equal(h.state.report.step,0)
  }
  // The shared ceremony reveals all bonuses in one synchronized step.
  h.command('skipReport',{round:1,step:0})
  seats[guestIndex].command('nextAward',{round:1,step:0})
  assert.equal(h.state.report.step,report.awards.length)
  const reconnect=client(room,drivers[guestIndex])
  assert.equal(reconnect.state.report.step,report.awards.length)
  h.command('finishReport',{round:1,step:report.awards.length})
  assert.equal(reconnect.state.report.step,report.awards.length+1)
  assert.deepEqual(reconnect.state.boards,boards)
  assert.equal(calls,1)
})


for(const mode of ['cup','last'])test('Native twelve-seat '+mode+' settles once with synchronized standings',{
  skip:process.env.LC_FT_FULL_GRID!=='1',timeout:120000
},async t=>{
  const {promise,resolve,reject}=Promise.withResolvers()
  const tracks=[],pauses=[],progress=[],starts=[]
  let settled=0,ghosts=0
  const keepAlive=setTimeout(()=>reject(Error('Racing timeout')),119000)
  const room=createGame({host,intermissionTick:1,onPause:x=>pauses.push(x),onStart:ids=>starts.push(ids),
    onResult:r=>{settled++;resolve(r)},onEnd:msg=>reject(Error(msg)),
    engine:(cfg,frame,fail)=>{
      tracks.push(cfg.track)
      return launch(cfg,s=>{
        const reply=frame(s)
        if(!reply)return
        const input=reply()
        ghosts=Math.max(ghosts,input.filter(v=>v===16).length)
        const leg=tracks.length-1
        if(seats[0].state.phase==='running'&&s.elapsed<4000)assert.ok(seats[0].state.progress<.15)
        progress[leg]=Math.max(progress[leg]??0,seats[0].state.progress)
        return ()=>input.map(v=>v===16?16:32)
      },fail,0)
    }})
  t.after(()=>{clearTimeout(keepAlive);room.close()})
  const drivers=[host,...Array.from({length:11},(_,i)=>({id:'s'+i,name:'Test '+i}))]
  const seats=drivers.map(user=>client(room,user))
  const h=seats[0]
  h.command('track',{value:2})
  h.command('daylight',{value:'cycle'})
  h.command('raceMode',{value:mode})
  h.command('start')
  const result=await promise
  assert.equal(settled,1)
  assert.equal(starts.length,1)
  assert.equal(h.state.phase,'finished')
  assert.equal(h.state.daylight,'cycle')
  for(const seat of seats)assert.deepEqual(seat.state.boards,h.state.boards)
  assert.equal(result.places.flat().length,12)
  assert.deepEqual(result.dnfIds,[])
  assert.ok(h.state.players.some(p=>p.dirt>0))
  if(mode==='cup'){
    assert.deepEqual(tracks,[2,3,4,5,6,7,0,1])
    assert.deepEqual(pauses,Array(7).fill([true,false]).flat())
    assert.ok(progress.every(x=>x>.95),JSON.stringify(progress))
    for(const p of h.state.players){
      assert.equal(p.history.length,8)
      assert.equal(p.history.reduce((sum,h)=>sum+h.points,0),p.cupPoints)
      assert.equal(h.state.boards.at(-1)[p.slot].total,p.cupPoints)
    }
  }else{
    assert.equal(ghosts,10)
    assert.equal(h.state.players.filter(p=>p.outAt).length,11)
    assert.equal(result.places[0][0],h.state.players.find(p=>!p.outAt).id)
    assert.equal(h.state.report.awards.length,0)
  }
})


test('Last Car Driving reserves an opponent, drops the tail and rejects eliminated controls',t=>{
  let frame,result
  const room=createGame({host,onResult:r=>result=r,engine:(config,fn)=>{frame=fn;return ()=>{}}})
  t.after(()=>room.close())
  const h=client(room,host)
  h.command('raceMode',{value:'last'})
  assert.equal(h.state.players[1].bot,1)
  const g=client(room,guest)
  g.command('raceMode',{value:'cup'})
  assert.equal(h.state.raceMode,'last')
  const k=client(room,{id:'c',name:'Chris'})
  h.command('start')
  const tick=elapsed=>frame({elapsed,start:-1,palette:Buffer.alloc(768),cameras:Buffer.alloc(96),
    poses:Buffer.alloc(480),meshes:Buffer.alloc(0),pages:Buffer.alloc(0),
    cars:[1,3,2].map(rank=>({rank,laps:0,speed:30}))})
  h.command('input',{mask:16,round:1})
  assert.equal(tick(19999)()[0],0)
  const input=tick(20000)
  g.command('input',{mask:69,round:1})
  assert.equal(input()[1],16)
  g.command('retire',{round:1})
  tick(27999)
  assert.equal(result,undefined)
  tick(28000)
  assert.deepEqual(result.places,[['a'],['c'],['b']])
  assert.deepEqual(result.dnfIds,[])
  assert.deepEqual(k.state.boards,h.state.boards)
})

test('Closing a Cup during the break cancels the next stage, including duplicate stale frames',async t=>{
  let frame,starts=0
  const room=createGame({host,intermissionTick:1,engine:(config,fn)=>{starts++;frame=fn;return ()=>{}}})
  t.after(()=>room.close())
  const h=client(room,host),g=client(room,guest)
  h.command('raceMode',{value:'cup'})
  h.command('start')
  const tick=()=>frame({elapsed:100,start:-1,cars:[1,2].map(rank=>({laps:3,rank,place:rank,ms:100+rank}))})
  tick()
  tick()
  const back=client(room,guest)
  assert.equal(back.state.phase,'interval')
  assert.equal(back.state.players[0].history.length,1)
  h.command('rematch',{round:1})
  h.command('start')
  room.close()
  await new Promise(resolve=>setTimeout(resolve,30))
  assert.equal(starts,1)
})


for(const lapCount of [1,5])test('Native finish and racing clock at '+lapCount+' lap(s)',{
  skip:!existsSync(new URL('../out/funtracks/data.json',import.meta.url)),timeout:90000
},async t=>{
  const {promise,resolve,reject}=Promise.withResolvers()
  let ticks=0,route,third=0
  const stop=launch({models:[0],total:6,track:2,difficulty:1,obstacles:true,lapCount},s=>{
    if(s.route)route=s.route
    const car=s.cars[0]
    if(car.laps===3&&!third)third=car.ms
    if(car.place||++ticks>20000){
      stop()
      resolve(car)
      return
    }
    return ()=>Buffer.alloc(12,32)
  },reject,0)
  t.after(stop)
  const car=await promise
  assert.ok(route.length>0&&route.length%16===0)
  assert.equal(car.laps,lapCount)
  assert.ok(car.place>0&&car.ms>third)
  if(lapCount===5)assert.ok(third>0)
})

for(const mode of ['solo','cup','last'])test('Independent team and lap options in '+mode,async t=>{
  let result
  const legs=[]
  const room=createGame({host,intermissionTick:1,onResult:r=>result=r,
    engine:(config,tick)=>{legs.push({config,tick});return ()=>{}}})
  t.after(()=>room.close())
  const h=client(room,host),g=client(room,guest)
  client(room,{id:'c',name:'Chris'})
  client(room,{id:'d',name:'Kim'})
  h.command('teamMode',{value:'pairs'})
  h.command('raceMode',{value:mode})
  h.command('lapCount',{value:5})
  h.command('lapCount',{value:2})
  g.command('lapCount',{value:1})
  g.command('teamMode',{value:'solo'})
  assert.equal(g.state.lapCount,5)
  assert.equal(g.state.teamMode,'pairs')
  assert.equal(g.state.raceMode,mode)
  h.command('start')
  for(let i=0;i<(mode==='cup'?8:1);i++){
    for(let n=0;n<100&&!legs[i];n++)await new Promise(r=>setTimeout(r,10))
    assert.ok(legs[i],'Cup stage '+(i+1)+' started')
    assert.equal(legs[i].config.lapCount,5)
    assert.deepEqual(g.state.players.map(p=>p.team),[1,2,1,2])
    const tick=(elapsed,laps)=>legs[i].tick({elapsed,start:-1,palette:Buffer.alloc(768),pages:Buffer.alloc(0),
      meshes:Buffer.alloc(0),poses:Buffer.alloc(640),cameras:Buffer.alloc(128),
      cars:[1,3,2,4].map(rank=>({rank,laps,place:laps===5?rank:0,ms:elapsed+rank,speed:30}))})
    if(mode==='last'){
      tick(20000,0)
      assert.equal(result,undefined)
      tick(28000,0)
    }else{
      for(let lap=1;lap<5;lap++)tick(10000*lap,lap)
      assert.equal(result,undefined)
      tick(48000,5)
    }
  }
  assert.deepEqual(result.places.map(ids=>ids.sort()),[['a','c'],['b','d']])
  assert.deepEqual(result.dnfIds,[])
  assert.equal(h.state.boards.at(-1)[0].total,h.state.boards.at(-1)[2].total)
  if(mode==='cup')assert.equal(h.state.boards.at(-1)[0].total,h.state.players[0].cupPoints+h.state.players[2].cupPoints)
  if(mode!=='last')assert.equal(h.state.players[0].bestLap,8001)
})

for(const brake of [false,true])test('Alpine Overdrive ramp '+(brake?'resets a short jump':'clears the gorge at race speed'),{
  skip:!existsSync(new URL('../out/funtracks/data.json',import.meta.url)),timeout:30000
},async t=>{
  const {promise,resolve,reject}=Promise.withResolvers()
  let airborne=0,crashes=0,progress=0,split=false
  const stop=launch({models:[0],total:1,track:7,lapCount:1,difficulty:1,obstacles:false},s=>{
    if(s.route){
      for(let j=0;j<s.route.length;j+=16)if(s.route.readInt32LE(j+4)!==s.route.readInt32LE(j+12))split=true
    }
    const flags=s.poses.readUInt32LE(28)
    progress=s.poses.readInt32LE(92)
    crashes=s.poses.readUInt32LE(60)>>>8
    if(flags&1)airborne++
    if(crashes||progress>149||s.elapsed>18000){
      stop()
      resolve()
      return
    }
    const keys=Buffer.alloc(12)
    keys[0]=(brake&&progress>=Math.floor((rampNode-2)*1000/alpineNodes)&&progress<rampNode*1000/alpineNodes-1?8:4)|(s.elapsed>=1400&&s.elapsed<1540?1:0)
    return ()=>keys
  },reject,0)
  t.after(stop)
  await promise
  assert.ok(split&&airborne>0)
  assert.equal(crashes,Number(brake))
  if(brake)assert.ok(progress>=Math.floor(rampNode*1000/alpineNodes)&&progress<=Math.floor(landing*1000/alpineNodes))
  else assert.ok(progress>149)
})

for(const track of [0,3])test(track?'Rolling stone flattens and restores the car with both audio cues':'Moosebit farm contact sends a blast, fragments and recovery',{
  skip:!existsSync(new URL('../out/funtracks/data.json',import.meta.url)),timeout:60000
},async t=>{
  const {promise,resolve,reject}=Promise.withResolvers()
  let ticks=0,hit=false,recovered=false,fragments=false,fire=false
  const samples=new Set(),phases=new Set()
  const stop=launch({models:[0],total:1,track,difficulty:1,obstacles:true,lapCount:1},s=>{
    const p=new Int32Array(s.poses.buffer,s.poses.byteOffset,s.poses.length/4)
    if(track?p[31]&2:(p[31]&1)&&(p[15]>>>8)&&p[23]>860&&p[23]<900)hit=true
    if(hit&&!(p[31]&3))recovered=true
    for(let i=40;i<p.length-8;i+=8){
      if(p[i]===-802)samples.add(p[i+2])
      if(p[i]>=0&&(p[i+7]&1023)===250)phases.add(p[i+7]>>>10)
      if(!hit)continue
      if(p[i]===-300)fragments=true
      if(p[i]<-1&&p[i]>-258)fire=true
    }
    if(++ticks>2150||recovered&&(!track||samples.has(39))){stop();resolve();return}
    return ()=>Buffer.alloc(12,s.start<0&&s.elapsed>=(track?0:560)?32:0)
  },reject,0)
  t.after(stop)
  await promise
  assert.ok(phases.size>20)
  assert.ok(hit&&recovered,'recovery after obstacle')
  for(const id of track?[38,39]:[36])assert.ok(samples.has(id),'sound '+id)
  if(!track)assert.ok(fragments&&fire,'native fire and fragments')
})

test('Turbo Rally carries each bot skill through all eight Cup grids',async t=>{
  const legs=[]
  const room=createGame({host,intermissionTick:1,
    engine:(config,tick)=>{legs.push({config,tick});return ()=>{}}})
  t.after(()=>room.close())
  const h=client(room,host),g=client(room,guest)
  h.command('raceMode',{value:'cup'})
  h.command('teamMode',{value:'pairs'})
  h.command('lapCount',{value:1})
  const bots=g.state.players.filter(p=>p.bot!=null)
  bots.forEach((p,i)=>h.command('bot',{action:'level',id:p.id,level:2*i}))
  h.command('start')
  for(let stage=0;stage<8;stage++){
    for(let n=0;n<100&&!legs[stage];n++)await new Promise(r=>setTimeout(r,10))
    const {config,tick}=legs[stage]
    assert.equal(config.track,stage)
    assert.deepEqual(config.botLevels,[0,2])
    assert.deepEqual(g.state.players.slice(2).map(p=>p.id),bots.map(p=>p.id))
    tick({elapsed:60000,start:-1,palette:Buffer.alloc(768),pages:Buffer.alloc(0),
      meshes:Buffer.alloc(0),poses:Buffer.alloc(640),cameras:Buffer.alloc(128),
      cars:[2,3,4,1].map(rank=>({rank,laps:1,place:rank,ms:60000+rank,speed:30}))})
  }
  assert.equal(g.state.phase,'finished')
})

test('Turbo Rally rejects incomplete or invalid per-car skill lists before launch',()=>{
  for(const botLevels of [[0],[1,1,1],[1,-1],[1,3],[1,'2'],[0,null]])
    assert.throws(()=>launch({models:[0],total:3,track:0,botLevels}),RangeError)
})

test('Turbo Rally mixed grid, rotating skill across the same three cars on every track',{
  skip:process.env.LC_FT_MIXED_GRID!=='1',timeout:180000
},async()=>{
  for (const track of [0,1,2,3,4,5,6,7]) {
    const totals=[0,0,0]
    for(const botLevels of [[0,1,2],[2,0,1],[1,2,0]]){
      const {promise,resolve,reject}=Promise.withResolvers()
      let ticks=0
      const stop=launch({track,models:[0],total:4,obstacles:true,botLevels,lapCount:1},s=>{
        const bots=s.cars.slice(1)
        if(bots.every(p=>p.place>0)||++ticks>8000){
          stop()
          resolve(bots)
          return
        }
        return ()=>Buffer.alloc(12)
      },reject,0)
      const bots=await promise
      bots.forEach((bot,i)=>{
        assert.ok(bot.place>0&&bot.ms>0,'Track '+track+' slot '+i)
        totals[botLevels[i]]+=bot.ms
      })
    }
    assert.ok(totals[0]>totals[1]&&totals[1]>totals[2],'Track '+track+' totals '+totals)
  }
})
