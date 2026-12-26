import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {readFileSync,writeFileSync} from 'node:fs'
import {partyClients} from './party-clients.mjs'
import ready from './ready-players.cjs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {createGame} from '../app/games/kart95/index.mjs'
import {botKeys} from '../app/games/kart95/race.mjs'
import {GAS,BRAKE,DRIFT,FIRE,BACK,LEFT,RIGHT,course,tracks} from '../app/public/kart95/track.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())

function room(t,track,mirror=false,laps=1,cc=1,trial=false){
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  const users=Array.from({length:trial?1:12},(_,i)=>({id:'p'+i,name:'Player '+i}))
  const sockets=[],reports=[]
  let now=0,state,raw,seq=0
  const game=createGame({host:users[0],clock:()=>now,onResult:r=>reports.push(r),broadcastView:data=>{
    const incoming=JSON.parse(data).state
    if(state)assert.ok(incoming.revision>state.revision)
    raw=data
    state=incoming
  }})
  t.after(()=>game.close())
  function join(i,welcomeBacklog=0){
    const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,
      send(data){
        if(data.startsWith('{"type":"welcome"'))this.bufferedAmount=welcomeBacklog
        this.latest=data
      },close(){this.readyState=3;this.emit('close')}})
    sockets[i]=ws
    game.connect(ws,users[i])
    if(welcomeBacklog){
      assert.equal(ws.bufferedAmount,welcomeBacklog)
      assert.ok(ws.latest===raw,'reconnect must queue the current spectator snapshot behind welcome')
      ws.bufferedAmount=0
    }
  }
  users.forEach((_,i)=>join(i))
  const send=(i,msg)=>sockets[i].emit('message',JSON.stringify(msg))
  assert.ok(!Object.hasOwn(state.settings,'model'))
  if(trial)send(0,{type:'option',key:'mode',value:'trial'})
  send(0,{type:'option',key:'track',value:track})
  // These replays pin frame-exact crossing and pickup times on the original racing line.
  for(const [key,value] of Object.entries({laps,mirror,cc,enabled:1<<18,slipstream:false}))send(0,{type:'option',key,value})
  send(0,{type:'start'})
  assert.equal(state.players.length,users.length)
  assert.equal(state.settings.track,track)
  assert.equal(state.settings.cc,cc)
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
  function idleSeconds(seconds){
    now+=0.125 // Keep the mock clock inside the tick despite floating point drift.
    for(let i=0;i<seconds;i++){
      now+=1000
      t.mock.timers.tick(17)
    }
  }
  function recordStandings(){
    for(const p of state.players){
      let total=0
      const full=p.splits.filter(ms=>(total+=ms)<599990)
      assert.equal(p.timedLaps??p.lap,full.length)
      assert.equal(p.best,full.length?Math.min(...full):0)
    }
    const {round,awards}=state.report
    send(0,{type:'skipReport',round})
    if(awards.length)send(0,{type:'finishReport',round,step:0})
    same()
    assert.equal(state.report.step,awards.length?awards.length+1:0)
    writeFileSync('out/kart95-snes/standings-'+track+'-'+Number(mirror)+'.json',raw)
  }
  return {advance,idleSeconds,same,join,sockets,input,reports,start,recordStandings,get state(){return state}}
}

if(process.env.KART_CLOCK_LIMIT==='1')for(const track of [0,24])for(const mirror of [false,true])test('Late trial result, course '+track+' mirror '+mirror,t=>{
  const pack=track?'horizons':'classic'
  const ref=JSON.parse(readFileSync('out/kart95-snes/clock-limit-'+pack+'.json'))
  const r=room(t,track,mirror,5,1,true)
  const buttons={B:GAS,Y:BRAKE,L:mirror?RIGHT:LEFT,R:mirror?LEFT:RIGHT,r:DRIFT}
  assert.equal(r.state.settings.mode,'trial')
  assert.equal(r.state.end,null)
  const seconds=Math.floor((ref.wait-r.start-1)/60)
  r.idleSeconds(seconds)
  r.advance(ref.wait-r.start-1-seconds*60,0)
  r.join(0,70000)
  assert.equal(r.state.tick,ref.wait-1)
  for(const keys of ref.keys)r.advance(1,[...keys].reduce((n,k)=>n|buttons[k],0))
  r.advance(390,0)
  const p=r.same()
  assert.equal(r.state.phase,'finished')
  assert.equal(p.finishTick,ref.laps.at(-1)[0])
  assert.equal(p.finish*10,ref.finish)
  assert.equal(p.rank,1)
  assert.deepEqual(p.splits,[599990,0,0,0,0])
  assert.deepEqual(r.reports,[])
  r.recordStandings()
})

if(process.env.KART_CLOCK_LIMIT==='1')for(const track of [3,29,31])for(const mirror of [false,true])test('Late 12-player results, course '+track+' mirror '+mirror,t=>{
  t.mock.method(Math,'random',()=>0.375)
  const r=room(t,track,mirror,5),road=course(track,mirror,'race')
  r.idleSeconds(475)
  const ids=r.state.players.map(p=>p.id),arrivals=new Map()
  const steer=(s,command)=>{
    const race={tick:s.tick,settings:s.settings,road}
    for(const [i,p] of s.players.entries()){
      if(p.finish==null){
        const distance=p.s%road.length
        let keys=botKeys({...p,bot:1},race)
        // Straighten before the turbo panels and take the long jump at full throttle.
        if(track===31&&distance>1150&&distance<1290&&p.v>9)keys=(keys&~GAS)|BRAKE
        if(track===31&&distance>1290&&distance<1500)keys=(keys&~BRAKE)|GAS
        command(i,keys)
      }
    }
  }
  while(r.state.phase==='running'&&r.state.tick<54000){
    const previous=r.state.tick
    r.advance(3,steer)
    r.same()
    for(const p of r.state.players){
      if(p.finish==null)continue
      assert.equal(p.finish,599999.9)
      assert.equal(p.lap,5)
      if(!arrivals.has(p.id)){
        assert.ok(p.finishTick>previous&&p.finishTick<=r.state.tick)
        arrivals.set(p.id,p.finishTick)
        if(arrivals.size===1)r.join(ids.indexOf(p.id),70000)
      }
      assert.equal(p.finishTick,arrivals.get(p.id))
      assert.equal(p.rank,1+r.state.players.filter(q=>q.finishTick<p.finishTick||
        q.finishTick===p.finishTick&&q.s>p.s).length)
    }
  }
  assert.equal(r.state.phase,'finished')
  t.diagnostic(JSON.stringify([...arrivals]))
  assert.ok(new Set(arrivals.values()).size>=2)
  assert.equal(r.state.end,Math.min(...arrivals.values())+1200)
  assert.equal(r.state.tick,arrivals.size===12?Math.max(...arrivals.values()):r.state.end)
  const order=r.state.players.slice().sort((a,b)=>(a.finishTick??Infinity)-(b.finishTick??Infinity)||b.s-a.s)
  assert.deepEqual(order.map(p=>p.rank),Array.from({length:12},(_,i)=>i+1))
  assert.deepEqual(r.reports,[{participants:ids,dnfIds:[],places:order.map(p=>[p.id])}])
  r.recordStandings()
})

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
    r.join(0,70000)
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

// SNES controls on both packs. Record the normal drive once, then replay
// the same button edges with reversed steering, without consulting the AI.
for(const base of [0,24])for(let track=base;track<base+(process.env.KART_GRID_SWEEP==='1'?20:1);track++){
  test('12-seat mirror replay '+tracks[track].key+' '+tracks[track].name,async t=>{
    const tape=[],runs=[]
    for(const mirror of [false,true])await t.test(mirror?'mirror':'normal',ctx=>{
      ctx.mock.method(Math,'random',()=>0.375)
      const r=room(ctx,track,mirror),road=course(track,mirror,'race')
      r.advance(-r.start,0)
      const locked=new Map()
      let n=0
      while(r.state.phase==='running'&&n<6000){
        const s=r.state,race={tick:s.tick,settings:s.settings,road}
        if(!mirror)tape.push(s.players.map(p=>p.finish==null?botKeys({...p,bot:1},race)|(p.item?FIRE:0):0))
        assert.ok(tape[n],'mirror race ran beyond the recorded inputs')
        const keys=tape[n++].map(k=>mirror?(k&~(LEFT|RIGHT))|(k&LEFT?RIGHT:0)|(k&RIGHT?LEFT:0):k)
        r.advance(3,(_,command)=>keys.forEach((k,i)=>command(i,k)))
        r.same()
        assert.deepEqual(r.state.players.map(p=>p.rank).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,9,10,11,12])
        for(const p of r.state.players){
          assert.ok([p.x,p.y,p.v,p.dir,p.heading].every(Number.isFinite),p.id+' at '+s.tick)
          const result=[p.finish,p.rank,p.splits,p.best]
          if(locked.has(p.id))assert.deepEqual(result,locked.get(p.id))
          if(p.finish==null)continue
          assert.equal(p.lap,1)
          assert.deepEqual(p.splits,[Math.floor(p.finish/10)*10])
          assert.equal(p.best,p.splits[0])
          locked.set(p.id,result)
        }
      }
      assert.equal(r.state.phase,'finished')
      assert.ok(locked.size>0)
      const crossings=Array.from(locked.values(),row=>Math.round(row[0]/16.6))
      const deadline=Math.min(...crossings)+1200
      assert.equal(r.state.end,deadline)
      assert.equal(r.state.tick,locked.size===12?Math.max(...crossings):deadline)
      const places=Array.from({length:12},()=>[])
      for(const p of r.state.players){
        const ahead=r.state.players.filter(q=>(q.finish??Infinity)<(p.finish??Infinity)||
          (q.finish===p.finish&&(q.s>p.s||q.s===p.s&&q.rank<p.rank)))
        assert.equal(p.rank,1+ahead.length)
        places[ahead.length].push(p.id)
      }
      assert.deepEqual(r.reports,[{participants:r.state.players.map(p=>p.id),places,dnfIds:[]}])
      runs.push({tick:r.state.tick,results:r.state.players.map(p=>[p.id,p.rank,p.finish])})
    })
    assert.equal(runs.length,2)
    assert.deepEqual(runs[1],runs[0])
    t.diagnostic('finishers '+runs[0].results.filter(row=>row[2]!=null).length)
  })
}

for(const [track,mirror,cc,late,photo] of [
  [0,false,1],[0,true,1],[24,false,1],[24,true,1],
  [11,false,1],
  ...[false,true].flatMap(flip=>[
    [26,flip,0],[24,flip,2],[26,flip,3],[40,flip,2],
    [6,flip,3,null,[11,10,8,21580,21596.6]],
    [0,flip,0,null,[5,3,3,19621.2]],
    [3,flip,0,[0,2,6],[11,5,2,32436.4,32453]],
    [41,flip,2,[0,7]],
  ])
])test('12 drivers racing on network inputs, course '+track+' mirror '+mirror+' class '+cc,t=>{
  // Deterministic photo finishes for the staggered two-lane grid.
  const laps=mirror&&cc===1&&!photo?3:1,r=room(t,track,mirror,laps,cc),road=course(track,mirror,'race')
  const finished=new Map()
  assert.equal(r.state.settings.mirror,mirror)
  assert.equal(r.state.settings.laps,laps)
  const steer=(s,command)=>{
    const race={tick:s.tick,settings:s.settings,road}
    s.players.forEach((p,i)=>{
      if(p.finish==null){
        // With the coins from star impacts in play, a short brake on
        // the final straight keeps the one-frame photo on both layouts.
        // Moving castle blocks change arrival times. Recreate the close
        // finish and the three timeouts with explicit braking inputs.
        const brake=track===3&&([0,2,6].includes(i)&&s.tick>1860||i===11&&s.tick>=1900&&s.tick<1933)||track===6&&i===11&&s.tick>=1270&&s.tick<1284
        const keys=brake?BRAKE:botKeys({...p,bot:1},race)|(p.item?FIRE:0)
        command(i,keys)
        command(i,0,0)
        command(i,0,999999,0)
      }
    })
  }
  r.advance(-r.start,0)
  let rejoined=false,star=false,photoChecked=false,peakLoose=0
  const plantHits=new Set()
  for(let n=0;n<5500&&r.state.phase==='running';n++){
    r.advance(3,steer)
    r.same()
    peakLoose=Math.max(peakLoose,r.state.looseCoins.length)
    if(track===3&&r.state.tick>=488&&r.state.tick<491){
      assert.equal(r.state.players[1].poleTick,488)
      assert.equal(r.state.actorEvents[2].driver,r.state.players[1].n)
    }
    if(track===11)for(const p of r.state.players)if(p.fishSpin)plantHits.add(p.id)
    const holder=r.state.players.findIndex(p=>p.star>30&&p.finish==null)
    if(holder>=0&&!star){
      r.sockets[holder].close()
      const before=r.state.players[holder]
      r.join(holder,65536)
      assert.deepEqual(r.state.players[holder],{...before,online:true})
      star=true
    }
    for(const p of r.state.players){
      assert.ok(Number.isFinite(p.dir)&&Number.isFinite(p.heading),p.id+' at '+r.state.tick)
      assert.equal(p.lap,p.splits.length)
      if(finished.has(p.id))assert.deepEqual([p.finish,p.rank,p.splits],finished.get(p.id))
      if(p.finish!=null){
        assert.equal(p.lap,laps)
        assert.equal(p.splits.reduce((a,b)=>a+b,0),Math.floor(p.finish/10)*10)
        assert.equal(p.best,Math.min(...p.splits))
        finished.set(p.id,[p.finish,p.rank,p.splits])
      }
    }
    if(photo&&!photoChecked){
      const [first,second,rank,stamp,nextStamp=stamp]=photo
      const a=r.state.players[first],b=r.state.players[second]
      if(a.finish!=null&&b.finish!=null){
        assert.equal(r.state.phase,'running')
        assert.deepEqual([a.finish,b.finish],[stamp,nextStamp])
        assert.deepEqual([a.rank,b.rank],[rank,rank+1])
        if(stamp===nextStamp)assert.ok(a.s>b.s)
        else assert.equal(Math.round((b.finish-a.finish)*10),166)
        for(const i of [first,second]){
          r.sockets[i].close()
          const before=r.state.players[i]
          r.join(i,70000)
          r.same()
          assert.deepEqual(r.state.players[i],{...before,online:true})
        }
        photoChecked=true
      }
    }
    const i=r.state.players.findIndex(p=>p.finish!=null)
    if(i>=0&&!rejoined){
      r.sockets[i].close()
      const before=r.state.players[i]
      r.join(i,70000)
      assert.deepEqual(r.state.players[i],{...before,online:true})
      rejoined=true
    }
  }

  if(photo)assert.ok(photoChecked)
  assert.ok(star,'star pickup and activation')
  assert.ok(rejoined)
  assert.equal(r.state.phase,'finished')
  assert.equal(r.reports.length,1)
  assert.equal(finished.size,12-(late?.length||0))
  if(track===11){
    assert.equal(peakLoose,4)
    // Choco Island 2 now uses the same deflection as GP plants.
    assert.deepEqual([...plantHits],['p9','p10','p5'])
    assert.deepEqual(finished.get('p8').slice(0,2),[31390.6,10])
  }
  if(track===6){
    assert.equal(peakLoose,3)
    assert.deepEqual(finished.get('p9').slice(0,2),[20567.4,6])
  }
  if(late!=null){
    assert.equal(r.state.tick,r.state.end)
    for(const seat of late){
      assert.equal(r.state.players[seat].finish,null)
      assert.ok(r.state.players[seat].rank>finished.size)
    }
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

for(const track of [0,24])for(const mirror of [false,true])test('12 seats across the disconnect deadline, course '+track+' mirror '+mirror,t=>{
  const r=room(t,track,mirror),road=course(track,mirror,'race')
  const steer=(s,command)=>{
    const race={tick:s.tick,settings:s.settings,road}
    s.players.forEach((p,i)=>{
      if(p.online&&!p.dnf&&p.finish==null)command(i,botKeys({...p,bot:1},race)|(p.item?FIRE:0))
    })
  }
  r.advance(-r.start,0)
  r.advance(170,steer)
  const field=r.state.players.slice().sort((a,b)=>a.rank-b.rank)
  const lost=field[0].id,returning=field[1].id
  const seat=id=>r.state.players.findIndex(p=>p.id===id)
  const kart=id=>r.state.players[seat(id)]
  const ids=r.state.players.map(p=>p.id)
  r.sockets[seat(lost)].close()
  r.sockets[seat(returning)].close()
  const frozen=kart(lost)
  r.advance(882,steer) // mock timer advances 17 ms per tick, 14,994 ms elapsed
  r.same()
  assert.equal(kart(lost).online,false)
  assert.ok(!kart(lost).dnf)
  assert.deepEqual([kart(lost).x,kart(lost).y],[frozen.x,frozen.y])
  // Request a full snapshot between periodic updates without advancing time.
  r.join(seat(field[2].id))
  const before=kart(returning)
  r.join(seat(returning))
  assert.deepEqual(kart(returning),{...before,online:true})
  const revision=r.state.revision
  t.mock.timers.tick(6)
  assert.ok(r.state.revision>revision)
  r.same()
  assert.equal(kart(lost).dnf,true)
  assert.equal(kart(lost).rank,null,'expired kart still holds a place on the first DNF snapshot')
  const live=r.state.players.filter(p=>!p.dnf).sort((a,b)=>b.s-a.s)
  for(const [i,p] of live.entries())assert.equal(p.rank,live.findIndex(q=>q.s===live[i].s)+1)
  assert.ok(!kart(returning).dnf)
  const retired=kart(lost)
  r.join(seat(lost))
  assert.deepEqual(kart(lost),retired)
  r.input(seat(lost),GAS|DRIFT|FIRE)
  for(let n=0;n<5500&&r.state.phase==='running';n++){
    r.advance(3,steer)
    r.same()
    assert.ok(kart(lost).dnf&&!kart(lost).online)
    assert.equal(kart(lost).rank,null)
    assert.deepEqual([kart(lost).x,kart(lost).y],[frozen.x,frozen.y])
  }
  assert.equal(r.state.phase,'finished')
  assert.ok(r.state.players.some(p=>p.finish!=null))
  const order=r.state.players.filter(p=>p.id!==lost).sort((a,b)=>(a.finish??Infinity)-(b.finish??Infinity)||b.s-a.s)
  assert.deepEqual(order.map(p=>p.rank),Array.from({length:11},(_,i)=>i+1))
  assert.deepEqual(r.reports,[{participants:ids,dnfIds:[lost],places:[...order.map(p=>[p.id]),[]]}])
})
