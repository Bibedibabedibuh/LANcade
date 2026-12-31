import {test} from 'node:test'
import assert from 'node:assert/strict'
import {race,tick,collide,collect,result} from '../app/games/jetpackjumble/race.mjs'
import {course,runner,ranked,level,END,TOP,fly,speed,HZ,BONUS_LIMIT} from '../app/public/jetpackjumble/rules.js'
import {PartySeries} from '../app/series.mjs'
import {Dashboard} from '../app/dashboard.mjs'

const seats=n=>Array.from({length:n},(_,avatar)=>({id:'s'+avatar,avatar,name:'Kurier '+avatar}))
const forward=(g,count)=>{for(let i=0;i<count;i++)tick(g)}
test('seeded courses cover all vehicles, gifts and hazards with clear separation',()=>{
  for(let seed=0;seed<100;seed++){
    const c=course(seed)
    assert.deepEqual(c,course(seed))
    assert.equal(new Set(c.events.map(e=>e.kind)).size,4)
    assert.equal(new Set(c.hazards.map(a=>a.kind)).size,9)
    assert.equal(new Set(c.items.map(a=>a.ride??0)).size,8)
    assert.equal(new Set(c.items.map(a=>a.kind)).size,11)
    assert.equal(new Set(c.items.filter(a=>a.kind==='power').map(a=>a.power)).size,5)
    assert.ok(c.items.every(a=>a.y>=0&&a.y<=TOP))
    assert.ok(c.items.every((a,i)=>!i||c.items[i-1].x<=a.x))
    assert.ok(c.hazards.every((a,i,l)=>!i||a.x-l[i-1].x>=52||
      l[i-1].kind==='salvo'&&a.high===l[i-1].high&&a.x-l[i-1].x===12))
  }
  assert.deepEqual([0,1799,1800,3600,5400,7200].map(level),[0,0,1,2,3,3])
})
test('2–12 seats, seeded bots steer by input only and all finish at exactly 120 seconds',()=>{
  for(let n=2;n<=12;n++){
    const roster=seats(n).map((u,i)=>i?{...u,bot:i%3}:u)
    const run=()=>{
      const g=race(roster,310+n)
      forward(g,180)
      assert.equal(g.players[0].x,0)
      const last=g.players.map(p=>p.x)
      for(let t=1;t<END;t++){
        tick(g)
        const limit=(speed(t)+BONUS_LIMIT)/HZ
        for(const p of g.players){
          const dx=p.x-last[p.slot],jump=p.warpAt===t?9:0
          assert.ok(dx>=0&&dx<=limit+jump+1e-8)
          last[p.slot]=p.x
        }
      }
      assert.equal(g.done,false)
      tick(g);tick(g)
      assert.equal(g.tick,END)
      assert.equal(g.done,true)
      assert.ok(g.players.every(p=>p.x>1500&&p.x+52<g.hazards.at(-1).x&&p.y>=0&&p.y<=TOP))
      assert.deepEqual(result(g.players).participants,['s0'])
      return g.players
    }
    assert.deepEqual(run(),run())
  }
})
test('shared wake, collision and simultaneous finish in the full field',()=>{
  const g=race(seats(12),72)
  g.tick=0
  g.items=[]
  g.hazards=[{kind:'bar',x:10,y:15,slope:0,phase:0}]
  const [lead,a,b,c,hit,...rest]=g.players
  lead.x=2
  hit.y=17
  for(const p of rest)p.x=-2
  forward(g,30)
  assert.equal(hit.hits,1)
  for(const p of [a,b,c])assert.equal(p.drafts,1)
  forward(g,65)
  assert.ok(a.x>lead.x)
  assert.equal(hit.hits,1)
  const before=hit.x
  tick(g)
  assert.ok(Math.abs(hit.x-before-speed(g.tick)/60)<1e-6)
  g.tick=END-1
  g.players.forEach(p=>{p.x=2000;p.wind=0})
  a.x=2100;b.x=2100.001
  tick(g)
  assert.deepEqual(result(g.players).places[0],[a.id,b.id])
  assert.equal(ranked(g.players)[2].rank,3)
})
test('personal coins, boost queue, protection, controls and expiry',()=>{
  const g=race(seats(2),54)
  g.tick=0;g.hazards=[]
  g.items=Array.from({length:20},(_,i)=>({x:i/5,y:0,kind:'coin'}))
  forward(g,20)
  for(const p of g.players){
    assert.equal(p.coins,20)
    assert.equal(p.boosts,1)
    assert.equal(p.queued,1)
  }
  forward(g,110)
  const [p]=g.players
  assert.equal(p.boosts,2)
  collect(p,{kind:'shield'},130)
  collide(p,131);collide(p,132)
  assert.equal(p.hits,0)
  assert.equal(p.shield,false)
  collect(p,{kind:'car',ride:2},133)
  collide(p,240)
  assert.equal(p.broken,1)
  assert.equal(p.hits,0)
  collide(p,340)
  assert.equal(p.hits,1)
  for(let ride=1;ride<=4;ride++){
    const q=runner({},0)
    collect(q,{kind:'car',ride},1)
    q.tap=true
    fly(q,2);fly(q,3)
    assert.ok(q.y>0)
    if(ride===4)assert.ok(q.invert)
  }
  collect(p,{kind:'car',ride:1},g.tick)
  forward(g,900)
  assert.equal(p.ride,0)
})
test('party uses stable human IDs, skips bots for payment and settles once',()=>{
  const g=race(seats(4),14)
  const [a,b,c,d]=g.players
  b.bot=1;b.x=300;a.x=c.x=200;d.dnf=true
  const s=new PartySeries(['jetpackjumble','jetpackjumble'],new Set(['jetpackjumble']),a.id)
  for(const p of [a,c,d])s.choose(p,0)
  s.start([a.id,c.id,d.id])
  const r=result(g.players)
  assert.deepEqual(r.places,[[b.id],[a.id,c.id]])
  assert.deepEqual(r.dnfIds,[d.id])
  assert.equal(s.finish(r),true)
  assert.equal(s.finish(r),false)
  assert.equal(s.players.has(b.id),false)
  assert.equal(s.players.get(a.id).points,6)
  assert.equal(s.players.get(c.id).points,6)
  assert.equal(s.players.get(d.id).points,0)
})
for(const mode of ['classic','party'])test('LANdash receives human results without countdown · '+mode,()=>{
  let time=0,saved
  const api=new Dashboard({store:{load:()=>null,save:data=>{saved=structuredClone(data)}},clock:()=>time})
  clearTimeout(api.timer)
  api.schedule=()=>{}
  api.data.event={connectionId:'test'}
  const [a,b,c]=seats(3)
  const g=race([a,b,{...c,bot:2}],4423,mode)
  const r=api.begin(['jetpackjumble'],[a,b],null)
  r.start(0,3000,[a.id,b.id])
  forward(g,END+180)
  time=123000
  r.finish(result(g.players))
  const {snapshot}=saved.outbox[r.body.sessionId]
  const [round]=snapshot.rounds
  assert.equal(snapshot.status,'completed')
  assert.equal(round.gameId,'jetpackjumble')
  assert.equal(round.durationSeconds,120)
  assert.deepEqual(round.participantIds,[a.id,b.id])
  assert.deepEqual(round.awards.map(p=>[p.playerId,p.place]),[[a.id,2],[b.id,2]])
})
