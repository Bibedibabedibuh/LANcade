import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {partyClients} from './party-clients.mjs'
import ready from './ready-players.cjs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {createGame} from '../app/games/kart95/index.mjs'
import {botKeys} from '../app/games/kart95/race.mjs'
import {GAS,DRIFT,FIRE,BACK,course} from '../app/public/kart95/track.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())

function room(t,track,mirror=false,laps=1){
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  const users=Array.from({length:12},(_,i)=>({id:'p'+i,name:'Player '+i}))
  const sockets=[],reports=[]
  let now=0,state,raw,seq=0
  const game=createGame({host:users[0],clock:()=>now,onResult:r=>reports.push(r),broadcastView:data=>{
    const incoming=JSON.parse(data).state
    if(state)assert.ok(incoming.revision>state.revision)
    raw=data
    state=incoming
  }})
  t.after(()=>game.close())
  function join(i){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,
      send(data){this.latest=data},close(){this.readyState=3;this.emit('close')}})
    sockets[i]=ws
    game.connect(ws,users[i])
  }
  users.forEach((_,i)=>join(i))
  const send=(i,msg)=>sockets[i].emit('message',JSON.stringify(msg))
  send(0,{type:'option',key:'track',value:track})
  for(const [key,value] of Object.entries({laps,mirror,enabled:1<<18}))send(0,{type:'option',key,value})
  send(0,{type:'start'})
  assert.equal(state.players.length,12)
  assert.equal(state.settings.track,track)
  assert.equal(state.settings.enabled,1<<18)
  const start=state.tick
  function input(i,keys,n=++seq,round=1){send(i,{type:'input',round,seq:n,keys})}
  function advance(ticks,keys=GAS){
    for(let i=0;i<ticks;i++){
      if(typeof keys==='function')keys(state,input)
      else if(sockets[0].readyState===1)input(0,keys)
      now+=1000/60
      t.mock.timers.tick(17)
    }
  }
  function same(){
    for(const ws of sockets)if(ws.readyState===1&&!ws.bufferedAmount)assert.ok(ws.latest===raw)
    return state.players[0]
  }
  return {advance,same,join,sockets,input,reports,start,get state(){return state}}
}

for(const track of [0,24])test('Countdown releases never become fresh jumps at green '+track,t=>{
  const r=room(t,track)
  r.advance(12,(_,send)=>send(0,DRIFT))
  r.advance(-r.start-16,(_,send)=>send(0,0))
  // Keep the connection alive through the last four countdown ticks.
  r.advance(8,(_,send)=>send(0,GAS))
  assert.ok(r.state.tick>=0)
  assert.ok(!r.same().hopping,'released during countdown')
  assert.equal(r.same().air,0)
  r.input(0,GAS|DRIFT)
  r.input(0,GAS)
  r.advance(4,()=>{})
  assert.ok(r.same().hopping,'new tap after green')
})

for(const track of [0,24])test('Countdown boundary preserves a tap for the first playable step '+track,t=>{
  const r=room(t,track)
  r.advance(-r.start-3,0)
  // A rejoin forces a snapshot even between the regular 20 Hz updates.
  for(let n=0;n<5;n++){
    r.join(11)
    if(r.state.tick>=-1)break
    r.advance(1,0)
  }
  assert.equal(r.state.tick,-1)
  r.input(0,DRIFT)
  r.input(0,0)
  r.input(1,DRIFT)
  r.advance(4,()=>{})
  assert.ok(r.same().hopping,'brief tap')
  assert.ok(r.state.players[1].hopping,'held button')
  assert.ok(!r.state.players[2].hopping,'no input')
})

for(const track of [0,24])test('Countdown over twelve party sockets and spectator '+track,async t=>{
  const {join,until}=await partyClients(t)
  const all=await Promise.all(Array.from({length:13},(_,i)=>join('Start'+i,i)))
  const host=all[0].party
  host.send({type:'open',game:'kart95'})
  await until(()=>host.state.active.kart95)
  const seats=all.slice(0,12),rooms=seats.map(c=>c.connect('kart95'))
  await ready('kart95',seats,until)
  const spectator=all[12].connect('kart95?watch=1')
  const state=()=>spectator.state?.state
  await until(()=>state()?.players.length===12)
  rooms[0].send({type:'option',key:'track',value:track})
  await until(()=>state().settings.track===track)
  await ready('kart95',seats,until)
  rooms[0].send({type:'start'})
  await until(()=>state().phase==='running')
  const {round}=state()
  rooms[1].ws.close()
  await until(()=>state().players.some(p=>!p.online))
  rooms[1]=all[1].connect('kart95')
  await until(()=>rooms[1].state?.state.players.every(p=>p.online))
  const samples=[...rooms,spectator].map(room=>{
    const rows=new Map()
    room.ws.on('message',raw=>{
      const {state:s,type}=JSON.parse(raw)
      if(type==='state'&&s.tick>=0)rows.set(s.revision,s)
    })
    return rows
  })
  assert.ok(state().tick < -15)
  let seq=0
  function send(keys){rooms[1].send({type:'input',round,seq:++seq,keys})}
  send(DRIFT)
  send(0)
  const keepAlive=setInterval(()=>send(0),100)
  t.after(()=>clearInterval(keepAlive))
  await until(()=>samples.every(rows=>rows.size>=3))
  const frames=[...samples[0].values()].slice(0,3)
  assert.ok(frames[0].tick<10)
  for(const frame of frames){
    const p=frame.players.find(p=>p.id===rooms[1].welcome.id)
    assert.ok(p.seq>=2)
    assert.ok(!p.hopping)
    assert.equal(p.air,0)
    for(const rows of samples)assert.deepEqual(rows.get(frame.revision),frame)
  }
  clearInterval(keepAlive)
  const first=state().revision
  const startTick=state().tick
  const ids=rooms.map(room=>room.welcome.id)
  assert.equal(new Set(ids).size,12)
  const base=seq+100
  let serial=base
  function accelerate(){
    serial+=2
    for(const room of rooms){
      room.send({type:'input',round,seq:serial,keys:GAS})
      // An older tap must never trigger a hop after the newer throttle input.
      room.send({type:'input',round,seq:serial-1,keys:DRIFT})
    }
  }
  accelerate()
  const driving=setInterval(accelerate,100)
  t.after(()=>clearInterval(driving))
  await until(()=>state().tick>=startTick+90)
  const last=state().revision
  await until(()=>samples.every(rows=>rows.has(last)))
  const revisions=rows=>[...rows.keys()].filter(n=>n>first&&n<=last)
  const expected=revisions(samples[0])
  assert.ok(expected.length>=15)
  for(const rows of samples)assert.deepEqual(revisions(rows),expected)
  const acknowledged=new Set()
  for(const revision of expected){
    const snapshot=samples[0].get(revision)
    for(const rows of samples.slice(1))assert.deepEqual(rows.get(revision),snapshot)
    for(const p of snapshot.players){
      if(p.seq<=base)continue
      assert.equal((p.seq-base)%2,0)
      assert.equal(p.held&DRIFT,0)
      if(p.held&GAS)acknowledged.add(p.id)
    }
  }
  assert.deepEqual(acknowledged,new Set(ids))
})

for(const track of [2,26])test('12 seats, reconnect during jump and rescue, course '+track,t=>{
  const r=room(t,track)
  function reconnect(key){
    const old=r.sockets[0]
    old.close()
    const before=r.same()
    assert.ok(before[key])
    assert.equal(before.online,false)
    r.advance(6)
    const offline=r.same()
    assert.ok(offline[key])
    r.join(0)
    const back=r.same()
    assert.equal(back.online,true)
    assert.deepEqual(back,{...offline,online:true})
    old.emit('message',JSON.stringify({type:'input',round:1,seq:999999,keys:0}))
  }
  r.advance(10)
  reconnect('id')
  r.advance(-r.start+90)
  r.advance(3,GAS|DRIFT)
  reconnect('hopping')
  for(let n=0;n<1000&&!r.same().rescue;n++)r.advance(3)
  assert.ok(r.same().rescue,'course must reach a fall')
  reconnect('rescue')
  r.advance(3,0)
  assert.ok(r.same().rescue)
  assert.notEqual(r.same().seq,999999)
  assert.equal(r.reports.length,0)
})

for(const track of [0,24])for(const mirror of [false,true])test('12 drivers racing on network inputs, course '+track+' mirror '+mirror,t=>{
  const laps=mirror?3:1,r=room(t,track,mirror,laps),road=course(track,mirror,'race')
  const finished=new Map()
  assert.equal(r.state.settings.mirror,mirror)
  assert.equal(r.state.settings.laps,laps)
  const steer=(s,command)=>{
    const race={tick:s.tick,settings:s.settings,road}
    s.players.forEach((p,i)=>{
      if(p.finish==null){
        const keys=botKeys({...p,bot:1},race)|(p.item?FIRE:0)
        command(i,keys)
        command(i,0,0)
        command(i,0,999999,0)
      }
    })
  }
  r.advance(-r.start,0)
  let rejoined=false,star=false
  for(let n=0;n<5500&&r.state.phase==='running';n++){
    r.advance(3,steer)
    r.same()
    const holder=r.state.players.findIndex(p=>p.star>30&&p.finish==null)
    if(holder>=0&&!star){
      r.sockets[holder].close()
      const before=r.state.players[holder]
      r.join(holder)
      assert.deepEqual(r.state.players[holder],{...before,online:true})
      star=true
    }
    for(const p of r.state.players){
      assert.equal(p.lap,p.splits.length)
      if(finished.has(p.id))assert.deepEqual([p.finish,p.rank,p.splits],finished.get(p.id))
      if(p.finish!=null){
        assert.equal(p.lap,laps)
        assert.equal(p.splits.reduce((a,b)=>a+b,0),Math.floor(p.finish/10)*10)
        assert.equal(p.best,Math.min(...p.splits))
        finished.set(p.id,[p.finish,p.rank,p.splits])
      }
    }
    const i=r.state.players.findIndex(p=>p.finish!=null)
    if(i>=0&&!rejoined){
      r.sockets[i].close()
      const before=r.state.players[i]
      r.join(i)
      assert.deepEqual(r.state.players[i],{...before,online:true})
      rejoined=true
    }
  }

  assert.ok(star,'star pickup and activation')
  assert.ok(rejoined)
  assert.equal(r.state.phase,'finished')
  assert.equal(r.reports.length,1)
  // One driver misses the 20 second grace period in the Alpine Pass sprint.
  const timeout=track===24&&!mirror
  assert.equal(finished.size,timeout?11:12)
  if(timeout){
    assert.equal(r.state.tick,r.state.end)
    assert.equal(r.state.players[2].finish,null)
    assert.equal(r.state.players[2].rank,12)
    assert.equal(r.state.end,Math.round(Math.min(...Array.from(finished.values(),row=>row[0]))/16.6)+1200)
  }
  const sorted=r.state.players.slice().sort((a,b)=>(a.finish??Infinity)-(b.finish??Infinity)||b.s-a.s)
  assert.deepEqual(r.reports[0].places,sorted.map(p=>[p.id]))
  assert.deepEqual(r.reports[0].dnfIds,[])
})
for(const track of [0,24])test('single active star during lost connection, course '+track,t=>{
  const r=room(t,track),road=course(track,false,'race')
  r.advance(-r.start,0)
  for(let n=0;n<1500&&!r.state.starMusic?.active;n++){
    r.advance(3,(s,command)=>{
      const race={tick:s.tick,settings:s.settings,road}
      s.players.forEach((p,i)=>command(i,botKeys({...p,bot:1,item:0},race)|(i===0&&p.item?FIRE:0)))
    })
  }
  const cue=r.state.starMusic
  assert.ok(cue?.active)
  r.sockets[0].close()
  const ticks=r.same().star,start=r.state.tick
  assert.ok(ticks>10)
  r.advance(6)
  r.join(0)
  assert.deepEqual(r.state.starMusic,cue)
  assert.equal(r.same().star,ticks-(r.state.tick-start))
  r.sockets[0].close()
  r.advance(ticks)
  assert.equal(r.same().star,0)
  assert.equal(r.state.starMusic.active,false)
  assert.equal(r.state.starMusic.tick,start+ticks)
})

for(const track of [0,24])for(const offline of [false,true])test('Holding drift across socket replacement produces only one jump '+track+' offline '+offline,t=>{
  const r=room(t,track)
  const held=GAS|DRIFT
  r.advance(-r.start+25)
  r.advance(3,held)
  assert.ok(r.same().hopping)
  r.advance(20,held)
  assert.equal(r.same().air,0)
  assert.equal(r.same().held&DRIFT,DRIFT)
  const old=r.sockets[0]
  if(offline){old.close();r.advance(3)}
  r.join(0)
  old.emit('message',JSON.stringify({type:'input',round:1,seq:999999,keys:0}))
  let n=0
  r.advance(4,(_,send)=>send(0,held,++n))
  assert.equal(r.same().air,0,'held input was replayed as a new press')
  assert.ok(r.same().seq>0&&r.same().seq<=n)
  r.input(0,GAS,++n)
  r.input(0,held,++n)
  r.input(0,GAS,++n)
  r.advance(4,()=>{})
  assert.ok(r.same().hopping,'a fresh tap still has to work between server ticks')
})

for(const track of [0,24])for(const button of [FIRE,BACK])test('Holding an item button while the replacement socket awaits its first input '+track+' '+button,t=>{
  const r=room(t,track),road=course(track,false,'race')
  r.advance(-r.start,0)
  for(let n=0;n<1500&&!r.same().item;n++){
    r.advance(3,(s,send)=>{
      const race={tick:s.tick,settings:s.settings,road}
      s.players.forEach((p,i)=>send(i,botKeys({...p,bot:1,item:0},race)|(i?0:button)))
    })
  }
  assert.equal(r.same().item,19)
  assert.equal(r.same().held&button,button)
  r.sockets[0].close()
  r.advance(6)
  r.join(0)
  r.advance(5,()=>{})
  r.input(0,button,0)
  r.advance(4,()=>{})
  assert.equal(r.same().item,19,'reconnect used the star')
  assert.equal(r.same().seq,0)
  r.input(0,0,1)
  r.input(0,button,2)
  r.input(0,0,3)
  r.advance(4,()=>{})
  assert.equal(r.same().item,0)
  assert.ok(r.same().star>0)
})
for(const track of [2,26])test('Reconnect drops pending taps and throttle and expires held buttons, course '+track,t=>{
  const r=room(t,track,true)
  r.advance(-r.start+12,GAS|FIRE)
  assert.equal(r.same().held,GAS|FIRE)
  r.input(0,DRIFT|GAS|FIRE)
  r.input(0,GAS|FIRE)
  r.join(0)
  r.advance(6,()=>{})
  assert.equal(r.same().held,FIRE)
  assert.equal(r.same().air,0)
  r.advance(30,()=>{})
  assert.equal(r.same().held,0)
  r.input(0,DRIFT,0)
  r.advance(4,()=>{})
  assert.ok(r.same().hopping)
})
