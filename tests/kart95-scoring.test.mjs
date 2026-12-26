import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {scoreHeat,nextGrid} from '../app/games/kart95/index.mjs'
import {makeRace,results,step,order} from '../app/games/kart95/race.mjs'
import {allItems,driverClass,lanCupOrder,tracks} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
const seats=n=>Array.from({length:n},(_,id)=>({id,driver:id,profile:driverClass[id],online:true}))
const arenas=tracks.flatMap((t,i)=>t.arena?[i]:[])
assert.equal(arenas.length,18)
for(const mode of ['race','cup'])test('Unique LAN places on a staggered grid and at a dead heat: '+mode,()=>{
  const roster=seats(12)
  if(mode==='cup')for(const p of roster)p.gridRank=12-p.id
  const r=makeRace(roster,{track:0,mode,preset:'custom',cc:1,laps:8,enabled:allItems})
  r.tick=-1
  const grid=r.players.map(p=>p.gridRank)
  for(let i=0;i<30;i++){
    step(r,new Map())
    assert.deepEqual(r.players.map(p=>p.rank),grid)
  }
  const [a,b]=r.players.slice().sort((a,b)=>a.rank-b.rank)
  assert.ok(a.s>b.s)
  b.s=a.s
  assert.ok(order(a,b)<0)
  b.s+=.01
  assert.ok(order(a,b)>0)
  b.s=a.s
  a.rank=2;b.rank=1
  assert.ok(order(a,b)>0)
  for(const p of r.players)Object.assign(p,{finish:11000,finishTick:660,s:r.road.length*8})
  step(r,new Map())
  const expected=roster.slice().sort((a,b)=>(a.gridRank??a.id+1)-(b.gridRank??b.id+1)).map(p=>[p.id])
  ;[expected[0],expected[1]]=[expected[1],expected[0]]
  assert.deepEqual(results(r.players).places,expected)
})
function battle(track,mirror,n=3){
  const r=makeRace(seats(n),{track,mirror,mode:'arena',cc:1,laps:3,enabled:allItems})
  const inputs=new Map()
  while(r.tick<0)step(r,inputs)
  return r
}
function weapon(p,owner,kind){
  const {x,y,mirror}=p
  const px=Math.round((x/.4+512)*256),py=Math.round((y*(mirror?-1:1)/.4+512)*256)
  return {x,y,px,py,owner,kind,placed:kind===2,life:100,age:40,dir:0,speed:0}
}
for(const track of arenas)for(const mirror of [false,true]){
  const tag=track+' '+(mirror?'Mirror':'Normal')
  test('Arena full clock '+tag,()=>{
    const r=battle(track,mirror,2),inputs=new Map()
    for(let i=1;i<=5400;i++){
      assert.equal(r.done,false)
      step(r,inputs)
      assert.equal(r.tick,i)
    }
    assert.ok(r.done)
    assert.deepEqual(results(r.players).places,[[0,1],[]])
  })
  test('Arena LAN grid '+tag,()=>{
    for(let n=3;n<=12;n++){
      const {players}=battle(track,mirror,n)
      for(const p of players){
        assert.ok(!p.air&&!p.rescue&&!p.water&&!p.boost&&!p.bump,'unexpected launch '+n+'/'+p.id)
        assert.ok(players.every(q=>p===q||Math.hypot(p.x-q.x,p.y-q.y)>=4),'grid overlap '+n+'/'+p.id)
      }
    }
  })
  test('Arena simultaneous items '+tag,()=>{
    for(const order of [[2,9],[9,2],[2,16],[16,2],[2,2],[9,9]]){
      const r=battle(track,mirror),[a,b,p]=r.players
      r.objects=order.map((kind,i)=>weapon(p,i+1,kind))
      step(r,new Map())
      assert.deepEqual([a.hits,b.hits,p.hits],[1,0,0],order.join('/'))
      assert.deepEqual([a.rank,b.rank,p.rank],[1,2,2])
    }
  })
  test('Arena protected targets '+tag,()=>{
    for(const flag of ['shield','star','ghost','air']){
      const r=battle(track,mirror),[a,b,p]=r.players
      p[flag]=30
      r.objects=[weapon(p,a.n,2),weapon(p,b.n,9)]
      step(r,new Map())
      assert.deepEqual([a.hits,b.hits,p.hits],[0,0,0],flag)
    }
  })
  test('Arena last step, self-hit and ties '+tag,()=>{
    const r=battle(track,mirror,12)
    const [a,b,c,d,e]=r.players
    r.tick=r.end-2
    r.objects=[weapon(a,a.n,9),weapon(c,b.n,9)]
    step(r,new Map())
    assert.equal(r.done,false)
    assert.ok(a.shield&&c.shield)
    assert.equal(a.hits,0)
    assert.equal(b.hits,1)
    r.objects=[weapon(c,d.n,9),weapon(e,d.n,9)]
    step(r,new Map())
    assert.equal(r.tick,5400)
    assert.equal(r.done,true)
    assert.deepEqual(r.players.map(p=>p.rank),[3,1,3,1,3,3,3,3,3,3,3,3])
    const table=results(r.players)
    assert.deepEqual(table.places[0],[1,3])
    assert.deepEqual(table.places[1],[])
    assert.equal(table.places[2].length,10)
    r.objects=[weapon(b,a.n,9)]
    step(r,new Map())
    assert.equal(a.hits,0)
    assert.deepEqual(results(r.players),table)
  })
}

for(const [pack,points,limit] of [['classic',[9,6,3,1,0,0,0,0],4],['horizons',[9,7,5,3,2,1,0,0],7]]){
  for(let place=1;place<=limit;place++)test(pack+' solo tie and retry place '+place,()=>{
    const drivers=seats(8).map((p,id)=>({...p,bot:id?1:null,rank:(id+place-1)%8+1,finish:60000}))
    // All eight end level. ROM promotes the solo player by a swap,
    // preserving the other six positions, even at zero points.
    const cup=drivers.map(p=>({id:p.id,points:9-points[p.rank-1],wins:0})).reverse()
    const initial=structuredClone(cup)
    const out=scoreHeat(drivers.map(p=>({...p,rank:p.id===0?8:p.id})),cup,3,pack)
    assert.ok(out.failed)
    assert.equal(out.attempts,2)
    assert.deepEqual(cup,initial)
    const pass=scoreHeat(drivers,cup,2,pack)
    assert.ok(!pass.failed)
    assert.equal(pass.attempts,2)
    assert.ok(cup.every(r=>r.points===9))
    assert.deepEqual(cup.map(r=>r.id),[0,6,5,4,3,2,1,7])
    const grid=nextGrid(drivers,cup)
    assert.deepEqual(grid.map(p=>p.gridRank),drivers.map(p=>p.rank))
    assert.deepEqual(grid.slice(1).map(p=>p.cpuPriority),[0,0,1,2,3,4,0])
  })
  for(let n=2;n<=12;n++)test(pack+' LAN tie '+n,()=>{
    const drivers=seats(n),cup=drivers.map(p=>({id:p.id,points:0,wins:0}))
    const awards=n===8?points:[15,12,10,9,8,7,6,5,4,3,2,1]
    // Rotate the order to give each driver every place exactly once.
    for(let heat=0;heat<n;heat++){
      for(const p of drivers)p.rank=1+(p.id+heat)%n
      scoreHeat(drivers,cup,null,pack)
    }
    const sum=awards.slice(0,n).reduce((a,b)=>a+b,0)
    assert.ok(cup.every(p=>p.points===sum&&p.wins===1))
    const compare=lanCupOrder(cup)
    assert.deepEqual(drivers.slice().sort(compare).map(p=>p.rank),Array.from({length:n},(_,i)=>i+1))
    cup[0].last=cup[1].last
    assert.equal(compare(drivers[0],drivers[1]),0)
    cup[1].wins++
    assert.ok(compare(drivers[0],drivers[1])>0)
    drivers[1].dnf=true
    assert.ok(compare(drivers[0],drivers[1])<0)
  })
}
