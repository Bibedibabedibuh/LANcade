// Exercise the real room with a virtual clock. Only control packets enter
// the race, including across all four heat transitions of each cup.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createGame,nextGrid,scoreHeat} from '../app/games/kart95/index.mjs'
import {botKeys,makeRace,step,results as places} from '../app/games/kart95/race.mjs'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {tracks,course,cupFor,driverClass,lanCupOrder} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const awards=[15,12,10,9,8,7,6,5,4,3,2,1]
const starts=[0,5,10,15,24,29,34,39]
const normal=new Map()
test('LAN standings resolve equal points by wins, then last place, and exclude withdrawals from the lead',()=>{
  const players=['retired','fourth','second','winner','tied','leader'].map(id=>({id,dnf:id==='retired'}))
  const table=[
    {id:'leader',points:40,wins:0,last:2},
    {id:'tied',points:30,wins:0,last:4},
    {id:'retired',points:45,wins:3,last:1},
    {id:'winner',points:30,wins:1,last:7},
    {id:'second',points:30,wins:0,last:3},
    {id:'fourth',points:30,wins:0,last:4}
  ]
  const compare=lanCupOrder(table)
  assert.deepEqual(players.slice().sort(compare).map(p=>p.id),['leader','winner','second','fourth','tied','retired'])
  assert.equal(compare(players[1],players[4]),0)
})
test('Four-way ties award shared places and distinct starting slots in every LAN cup',()=>{
  for(const first of starts)for(const mirror of [false,true]){
    let seats=awards.map((_,id)=>({id,driver:id,profile:driverClass[id],online:true}))
    const table=seats.map(({id})=>({id,points:0,wins:0}))
    const totals=seats.map(()=>0),wins=seats.map(()=>0)
    for(let heat=0;heat<5;heat++){
      const track=first+heat,flip=mirror?-1:1
      const r=makeRace(seats,{mode:'cup',track,cc:1,laps:1,enabled:0,mirror})
      const [x,y,width]=tracks[track].finish
      const groups=[0,1,2].map(n=>seats.filter(p=>(p.id+heat)%3===n).map(p=>p.id))
      // Controlled approach. The actual race logic must fix each rank
      // through coasting, then award 1st, 5th and 9th to the three ties.
      r.tick=1000
      for(let tick=0;tick<265;tick++){
        if(tick%12===0&&tick<=24)for(const [j,id] of groups[tick/12].entries()){
          Object.assign(r.players[id],{gate:4,linePass:0,s:r.road.length-.4,
            x:(x+width*(j+1)/5-512)*.4,y:(y+1-512)*.4*flip,
            dx:0,dy:-640*flip,dir:-Math.PI/2*flip,heading:-Math.PI/2*flip,
            v:640*26/912,force:0,rack:0,slide:0,lean:0})
        }
        step(r,new Map())
      }
      assert.equal(r.done,true)
      const expected=seats.map(()=>[])
      for(const [i,group] of groups.entries())expected[4*i]=group
      assert.deepEqual(places(r.players).places,expected)
      scoreHeat(r.players,table,null,cupFor(track).pack)
      seats=nextGrid(r.players)
      for(const [i,group] of groups.entries())for(const [j,id] of group.entries()){
        totals[id]+=[15,8,4][i]
        wins[id]+=Number(i===0)
        assert.equal(r.players[id].finishTick,1001+i*12)
        assert.equal(r.players[id].points,totals[id])
        assert.equal(table[id].wins,wins[id])
        assert.equal(seats[id].gridRank,4*i+j+1)
      }
    }
  }
})
for(const track of starts)for(const mirror of [false,true]){
  test('LAN cup '+track+' mirror '+mirror,t=>{
    t.mock.timers.enable({apis:['setInterval','setTimeout']})
    // Both orientations must start with the same obstacle generator.
    let seed=12345+track
    t.mock.method(Math,'random',()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
    const users=awards.map((_,id)=>({id:'s'+id,name:'Seat '+id}))
    const results=[],totals=users.map(()=>0),wins=users.map(()=>0)
    let now=0,raw,revision=0,checks=0,seq=0
    const game=createGame({host:users[0],clock:()=>now,onResult:r=>results.push(r),broadcastView:v=>{raw=v}})
    t.after(()=>game.close())
    const clients=users.map(user=>{
      const ws=Object.assign(new EventEmitter(),{
        readyState:1,bufferedAmount:0,close(){this.readyState=3;this.emit('close')},
        send(v){if(v.startsWith('{"type":"state"'))this.raw=v},
        command(obj){this.emit('message',JSON.stringify(obj))}
      })
      game.connect(ws,user)
      return ws
    })
    function state(){
      const {state:s}=JSON.parse(raw)
      assert.ok(s.revision>revision)
      revision=s.revision
      for(const client of clients){
        assert.ok(client.raw===raw,'different room snapshot')
        checks++
      }
      assert.deepEqual(s.players.map(p=>p.id),users.map(u=>u.id))
      return s
    }
    function advance(ms){now+=ms;t.mock.timers.tick(ms);return state()}
    for(const [key,value] of Object.entries({mode:'cup',track,mirror,laps:1,cc:1,enabled:0}))
      clients[0].command({type:'option',key,value})
    clients[0].command({type:'start'})
    let s=state(),grid=users.map(u=>u.id)
    const finishers=[],standings=[]
    let joint=0,ties=0
    for(let heat=0;heat<5;heat++){
      const index=track+heat
      assert.equal(cupFor(track).tracks[heat],tracks[index])
      assert.equal(s.settings.track,index)
      assert.equal(s.settings.mirror,mirror)
      assert.equal(s.heat,heat)
      assert.equal(s.round,heat+1)
      assert.equal(s.phase,'running')
      assert.equal(results.length,0)
      const road=course(index,mirror,'cup'),clock=new Map(),fixedRanks=new Map()
      for(const [i,p] of s.players.entries()){
        assert.equal(p.gridRank,grid.indexOf(p.id)+1)
        assert.equal(p.seq,0)
        assert.equal(p.lap,0)
        assert.equal(p.finish,null)
        assert.equal(p.linePass,-1)
        assert.equal(s.cup.find(q=>q.id===p.id).points,totals[i])
        clients[i].command({type:'input',round:heat,seq:999999,keys:127})
      }
      while(s.tick< -60)s=advance(1000)
      assert.ok(s.players.every(p=>!p.seq&&!p.held))
      while(s.phase==='running'&&!s.next){
        const prev=s.tick
        seq++
        for(const [i,p] of s.players.entries())if(p.finish==null){
          const keys=botKeys({...p,bot:1},{tick:s.tick,settings:s.settings,road})
          clients[i].command({type:'input',round:s.round,seq,keys})
        }
        s=advance(50)
        assert.ok(s.tick>prev)
        for(const p of s.players){
          assert.ok(!p.dnf)
          if(clock.has(p.id)){
            assert.equal(p.finish,clock.get(p.id))
            if(s.phase==='running')assert.equal(p.rank,fixedRanks.get(p.id))
          }
          if(p.finish==null)continue
          assert.equal(p.lap,1)
          assert.deepEqual(p.splits,[Math.floor(p.finish/10)*10])
          assert.equal(p.best,p.splits[0])
          if(!clock.has(p.id)){
            const tick=Math.round(p.finish/16.6)
            assert.ok(prev<tick&&tick<=s.tick)
            clock.set(p.id,p.finish)
            fixedRanks.set(p.id,p.rank)
          }
        }
      }
      finishers.push(clock.size)
      assert.equal(s.next,heat<4)
      const last=s.players.map(p=>s.cup.find(q=>q.id===p.id).last)
      joint+=clock.size-new Set(clock.values()).size
      ties+=last.length-new Set(last).size
      for(const [i,p] of s.players.entries()){
        const ahead=s.players.filter(q=>q.finish!=null&&(p.finish==null||q.finish<p.finish)||
          q.finish===p.finish&&q.s>p.s)
        assert.equal(last[i],ahead.length+1,'heat rank '+index+' '+p.id)
        if(fixedRanks.has(p.id))assert.equal(last[i],fixedRanks.get(p.id))
        totals[i]+=awards[last[i]-1]
        wins[i]+=Number(last[i]===1)
        const row=s.cup.find(q=>q.id===p.id)
        assert.deepEqual([p.points,row.points,row.wins],[totals[i],totals[i],wins[i]])
      }
      grid=users.map((u,i)=>[u.id,last[i]]).sort((a,b)=>a[1]-b[1]).map(a=>a[0])
      const expectedOrder=users.map((u,i)=>i).sort((i,j)=>
        totals[j]-totals[i]||wins[j]-wins[i]||last[i]-last[j])
      assert.deepEqual(s.players.slice().sort(lanCupOrder(s.cup)).map(p=>p.id),expectedOrder.map(i=>users[i].id))
      standings.push({last,grid,times:s.players.map(p=>p.finish),points:totals.slice()})
      if(heat<4){s=advance(6500);continue}
      const places=users.map(()=>[])
      for(const [i,p] of s.players.entries()){
        const ahead=totals.filter((n,j)=>n>totals[i]||n===totals[i]&&
          (wins[j]>wins[i]||wins[j]===wins[i]&&last[j]<last[i]))
        assert.equal(p.rank,ahead.length+1)
        places[ahead.length].push(p.id)
      }
      assert.deepEqual(results,[{participants:users.map(u=>u.id),places,dnfIds:[]}])
    }
    if(!mirror)normal.set(track,standings)
    else if(normal.has(track))assert.deepEqual(standings,normal.get(track))
    t.diagnostic(JSON.stringify({track,mirror,checks,finishers,joint,ties}))
  })
}
