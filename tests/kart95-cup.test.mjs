import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame} from '../app/games/kart95/index.mjs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {GAS,cupFor,tracks} from '../app/public/kart95/track.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
for(const [track,mirror] of [[0,false],[24,true]])test('12 seats, five heats, disconnect and cup standings '+track,t=>{
  t.mock.timers.enable({apis:['setInterval','setTimeout']})
  const users=Array.from({length:12},(_,i)=>({id:'p'+i,name:'Kart '+i}))
  const reports=[],clients=[],points=new Map(),wins=new Map()
  let now=0,view,order=users.map(p=>p.id)
  const game=createGame({host:users[0],clock:()=>now,onResult:r=>reports.push(r),broadcastView:data=>{view=data}})
  t.after(()=>game.close())
  function join(i){
    const ws=Object.assign(new EventEmitter(),{
      readyState:1,bufferedAmount:0,close(){this.readyState=3;this.emit('close')},
      send(raw){if(raw.startsWith('{"type":"state"'))this.raw=raw},
      command(data){this.emit('message',JSON.stringify(data))}
    })
    clients[i]=ws
    game.connect(ws,users[i])
    return ws
  }
  function state(){
    for(const ws of clients)if(ws.readyState===1&&!ws.bufferedAmount)assert.ok(ws.raw===view,'divergent spectator and player snapshots')
    return JSON.parse(view).state
  }
  function advance(ms){now+=ms;t.mock.timers.tick(ms)}
  users.forEach((_,i)=>join(i))
  const host=clients[0]
  assert.equal(state().players.length,12)
  for(const [key,value] of Object.entries({mode:'cup',track,mirror,laps:1,cc:3,enabled:0}))host.command({type:'option',key,value})
  host.command({type:'start'})
  const courses=cupFor(track).tracks
  assert.equal(courses.length,5)
  for(let heat=0;heat<5;heat++){
    let s=state()
    assert.equal(s.round,heat+1)
    assert.equal(s.heat,heat)
    assert.equal(s.settings.track,tracks.indexOf(courses[heat]))
    assert.equal(s.settings.mirror,mirror)
    assert.equal(s.phase,'running')
    assert.equal(reports.length,0)
    for(const p of s.players){
      const slot=order.indexOf(p.id)
      assert.equal(p.gridRank,slot+1,p.id+' grid heat '+heat)
      assert.equal(p.side,(slot%3-1)*4.5*(mirror?-1:1)||0)
      assert.equal(p.coins,Math.min(5,2+Math.floor(slot/2)))
      assert.equal(p.s,s.players.find(q=>q.gridRank===1).s-5*Math.floor(slot/3))
      assert.equal(s.cup.find(q=>q.id===p.id).points,points.get(p.id)||0)
    }
    while(state().tick<0)advance(1000)
    const input={type:'input',round:s.round,seq:4,keys:GAS}
    const seat=heat<2?8:7
    if(heat>=2)assert.equal(state().players[8].dnf,true)
    clients[seat].command(input)
    clients[seat].command({...input,seq:3,keys:0})
    clients[seat].command({...input,round:s.round-1,seq:9,keys:0})
    advance(300)
    assert.equal(state().players[seat].seq,4)
    if(!heat){
      clients[6].bufferedAmount=70000
      const old=clients[9]
      old.close()
      advance(1200)
      assert.equal(state().players[9].online,false)
      join(9)
      old.command(input)
      clients[6].bufferedAmount=0
      advance(200)
      assert.equal(state().players[9].online,true)
      assert.equal(state().players[9].seq,0)
      clients[2].close()
      for(let i=0;i<16;i++)advance(1000)
      assert.equal(state().players[2].dnf,true)
    }
    // Only the final standings are sent while the server waits for the next grid.
    clients[6].bufferedAmount=70000
    for(let i=0;i<300&&!state().next&&state().phase==='running';i++)advance(1000)
    clients[6].bufferedAmount=0
    assert.equal(JSON.parse(clients[6].raw).state.revision,JSON.parse(view).state.revision,'lost cup transition')
    s=state()
    assert.equal(s.next,heat<4)
    assert.equal(s.players[2].dnf,true)
    const last=p=>s.cup.find(q=>q.id===p.id).last
    for(const p of s.players){
      const place=last(p)
      if(heat<4)assert.equal(place,p.rank)
      if(p.dnf)assert.equal(place,null)
      else assert.ok(place>=1&&place<=(heat>=2?10:11))
      points.set(p.id,(points.get(p.id)||0)+(p.dnf?0:[15,12,10,9,8,7,6,5,4,3,2,1][place-1]))
      wins.set(p.id,(wins.get(p.id)||0)+Number(place===1))
      assert.equal(p.points,points.get(p.id))
      assert.equal(s.cup.find(q=>q.id===p.id).wins,wins.get(p.id))
    }
    if(heat===1){
      // A voluntary departure between races must not take the pole
      // away from an active driver or erase points already awarded.
      const prior=points.get('p8')
      clients[8].command({type:'leave'})
      assert.equal(state().cup.find(q=>q.id==='p8').points,prior)
      join(8)
    }
    const gridKey=p=>p.dnf||heat===1&&p.id==='p8'?99:last(p)
    order=s.players.slice().sort((a,b)=>gridKey(a)-gridKey(b)).map(p=>p.id)
    if(heat<4)advance(6500)
    else{
      assert.equal(s.phase,'finished')
      assert.equal(reports.length,1)
      const places=users.map(()=>[])
      const eligible=s.players.filter(p=>!p.dnf)
      for(const p of eligible){
        const ahead=eligible.filter(q=>q.points>p.points||q.points===p.points&&
          (wins.get(q.id)>wins.get(p.id)||wins.get(q.id)===wins.get(p.id)&&last(q)<last(p)))
        assert.equal(p.rank,1+ahead.length)
        places[ahead.length].push(p.id)
      }
      assert.deepEqual(reports[0],{participants:users.map(p=>p.id),places,dnfIds:['p2','p8']})
      advance(10000)
      assert.equal(reports.length,1)
    }
  }
})
for(const [track,awards] of [[0,[9,6,3,1,0,0,0,0]],[24,[9,7,5,3,2,1,0,0]]]){
  test('Eight-kart GP scoring across all five heats '+track,t=>{
    t.mock.timers.enable({apis:['setInterval','setTimeout']})
    const host={id:0,name:'P1'},total=Array(8).fill(0)
    let now=0,state
    const game=createGame({host,clock:()=>now,broadcastView:data=>{state=JSON.parse(data).state}})
    t.after(()=>game.close())
    let boss
    for(let id=0;id<8;id++){
      const ws=Object.assign(new EventEmitter(),{readyState:1,bufferedAmount:0,send(){},close(){}})
      game.connect(ws,{id,name:'P'+(id+1)})
      if(!id)boss=ws
    }
    const send=msg=>boss.emit('message',JSON.stringify(msg))
    for(const [key,value] of Object.entries({mode:'cup',track,laps:1,cc:2,enabled:0}))send({type:'option',key,value})
    send({type:'start'})
    for(let heat=0;heat<5;heat++){
      assert.equal(state.heat,heat)
      const grid=state.players.map(p=>p.gridRank)
      for(let i=0;i<300&&!state.next&&state.phase==='running';i++){
        now+=1000
        t.mock.timers.tick(1000)
      }
      assert.equal(state.next,heat<4)
      assert.deepEqual(state.cup.map(row=>row.last).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8])
      for(const row of state.cup){
        assert.equal(row.last,grid[row.id])
        total[row.id]+=awards[row.last-1]
        assert.equal(row.points,total[row.id])
      }
      if(heat<4){now+=6500;t.mock.timers.tick(6500)}
    }
    assert.equal(state.phase,'finished')
    for(const p of state.players)assert.equal(p.points,total[p.id])
  })
}
