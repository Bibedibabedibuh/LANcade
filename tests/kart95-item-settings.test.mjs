import {raceTimeline} from '../app/public/kart95/prediction.js'
import {finishAttack} from './kart95-finish-attack.mjs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {collect,equip,itemPool,interact,weapons,hit} from '../app/games/kart95/items.mjs'
import {allItems,items,tracks,FIRE,BACK,explosion,orbit,drive,GAS,LEFT,DRIFT} from '../app/public/kart95/track.js'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
const bit=k=>2**(k-1)
function start(track,mirror,enabled,n=2){
  return makeRace(Array.from({length:n},(_,id)=>({id,driver:id,online:true,profile:id%4,bot:id?1:null})),
    {mode:tracks[track].arena?'arena':n===8?'cup':'race',track,cc:1,laps:5,enabled,mirror})
}
test('Every real panel set honors forced items and disabled draws in both directions',()=>{
  assert.equal(tracks.length,128)
  for(const [track,art] of tracks.entries())for(const mirror of [false,true]){
    const empty=start(track,mirror,0)
    assert.ok(!empty.pickups.some(o=>o.box)&&!empty.objects.length,art.name)
    for(let k=1;k<items.length;k++){
      const r=start(track,mirror,bit(k)),box=r.pickups.find(o=>o.box)
      const label=[art.name,mirror,k].join(' ')
      assert.ok(box,label)
      assert.ok(r.objects.every(o=>o.kind===k),label)
      const p=r.players[k%2]
      r.tick=0
      r.panelPhase=p.n-1
      Object.assign(p,{x:box.x,y:box.y})
      collect(r,p)
      assert.equal(p.item,k>=32?k-28:k,label)
      if(k>=32)assert.equal(p.ammo,2,label)
      assert.ok(box.wait,label)
    }
  }
})
test('Each excluded item stays out of every rank and lap tier including CPU slots',()=>{
  for(const track of [0,20,24,44])for(const n of [2,8,12]){
    const r=start(track,false,allItems,n)
    for(let k=1;k<items.length;k++){
      r.settings.enabled=allItems-bit(k)
      for(const p of r.players)for(const lap of [0,1]){
        p.lap=lap;p.rank=p.n
        const pool=itemPool(r,p)
        assert.ok(pool.length&&!pool.includes(k))
      }
    }
  }
})
test('Custom ghost transfers the pending draw once and preserves remaining triple charges',()=>{
  for(const track of [0,24])for(const pending of [true,false]){
    const r=start(track,false,bit(22)|bit(7)),[p,q]=r.players
    r.tick=0
    equip(p,22)
    if(pending)Object.assign(q,{pending:7,roll:2})
    else {equip(q,7);q.ammo=2}
    interact(r,p,FIRE,false)
    for(let i=0;i<2;i++)for(const kart of [p,q])interact(r,kart,0,false)
    assert.equal(p.item,7)
    assert.equal(p.ammo,pending?3:2)
    assert.ok(!q.item&&!q.pending&&!q.roll&&!q.ammo)
  }
})


function chase(track,mirror){
  const r=start(track,mirror,allItems,4)
  r.tick=0
  for(const [i,p] of r.players.entries()){
    p.s=[10,70,42,30][i]
    p.side=0
    Object.assign(p,r.road.at(p.s))
  }
  equip(r.players[0],12)
  interact(r,r.players[0],FIRE,false)
  return r
}
function advance(r,count){
  for(let i=0;i<count;i++){r.tick++;weapons(r)}
}
test('Spiny shell follows position changes before warning, then targets the warned kart',()=>{
  for(const track of [0,24])for(const mirror of [false,true]){
    const r=chase(track,mirror),[,b,c]=r.players
    advance(r,5)
    c.s=86;Object.assign(c,r.road.at(c.s))
    advance(r,20)
    const shell=r.objects[0]
    assert.equal(shell.lock,c.n)
    b.s=110;Object.assign(b,r.road.at(b.s))
    advance(r,shell.life)
    assert.equal(shell.kind,explosion)
    assert.ok(c.spin&&!b.spin)
  }
})
test('Spiny shell reacquires after finish, rescue or disconnect without teleporting',()=>{
  for(const track of [0,24])for(const mirror of [false,true]){
    for(const state of [{finish:42},{rescue:70},{online:false},{water:10},{dnf:true}]){
      const r=chase(track,mirror),[a,b,c,d]=r.players
      advance(r,20)
      const shell=r.objects[0]
      assert.equal(shell.lock,b.n)
      advance(r,shell.life-1)
      Object.assign(b,state)
      const old=shell.s
      advance(r,1)
      assert.ok(!shell.lock&&shell.kind===12)
      assert.ok(old-shell.s>0&&old-shell.s<=3.201)
      advance(r,12)
      assert.equal(shell.lock,c.n)
      d.x=c.x+7.9;d.y=c.y
      advance(r,shell.life)
      assert.equal(shell.kind,explosion)
      assert.ok(!b.spin&&c.spin&&d.spin)
      assert.equal(a.hits,2)
    }
  }
})

test('Bob-omb fuse, proximity, blast boundary, protection and horn interception',()=>{
  for(const track of [0,24])for(const mirror of [false,true]){
    for(const trigger of ['timer','contact','horn']){
      const r=start(track,mirror,allItems,5),[a,b,c,d,e]=r.players
      r.tick=0
      equip(a,10)
      interact(r,a,BACK,false)
      const bomb=r.objects[0]
      for(const p of r.players){p.x=bomb.x+50;p.y=bomb.y}
      advance(r,164)
      assert.equal(bomb.kind,10)
      assert.equal(bomb.life,1)
      for(const [p,dx] of [[b,3],[c,9.99],[d,10],[e,6]]){
        p.x=bomb.x+dx;p.y=bomb.y
      }
      e.star=50
      if(trigger==='horn'){
        equip(b,15)
        interact(r,b,FIRE,false)
        assert.ok(!r.objects.includes(bomb))
        assert.ok(!b.spin)
        continue
      }
      if(trigger==='contact'){
        bomb.life=60
        b.x=bomb.x+1
      }
      advance(r,1)
      assert.equal(bomb.kind,explosion)
      assert.ok(b.spin&&c.spin&&!d.spin&&!e.spin)
      assert.equal(a.hits,2)
      advance(r,24)
      assert.ok(!r.objects.includes(bomb))
      assert.equal(a.hits,2)
    }
  }
})
test('Arena pursuit uses hits, excludes the thrower and expires when no opponent remains',()=>{
  for(const track of [20,44])for(const mirror of [false,true]){
    const r=start(track,mirror,bit(12),3),[a,b,c]=r.players
    r.tick=0
    for(const [p,x,hits] of [[a,0,9],[b,35,3],[c,15,2]])Object.assign(p,{x,y:0,dir:0,hits})
    equip(a,12)
    interact(r,a,FIRE,false)
    const shell=r.objects[0]
    advance(r,12)
    assert.equal(shell.lock,b.n)
    b.online=false
    advance(r,8)
    assert.equal(shell.lock,c.n)
    c.online=false
    advance(r,1)
    assert.ok(!r.objects.includes(shell))
    assert.ok(!a.spin)
  }
})

test('Two simultaneous finishers keep splits and ranks when the spiny shell would strike',()=>{
  for(const track of [0,24])for(const mirror of [false,true])for(const delay of [1,2,49]){
    const [before,line,next,end]=finishAttack(track,mirror,delay).map(m=>m.state)
    assert.equal(before.objects[0].life,delay)
    assert.equal(before.objects[0].lock,2)
    assert.equal(line.objects[0].lock,0)
    assert.equal(next.objects[0].lock,3)
    assert.equal(end.objects[0].kind,explosion)
    assert.ok(end.players[2].spin)
    assert.equal(end.players[0].hits,1)
    assert.equal(line.players[1].finish,line.players[3].finish)
    for(const n of [1,3]){
      assert.equal(before.players[n].finish,null)
      const p=line.players[n]
      assert.equal(p.finishTick,line.tick)
      assert.ok(p.finish>0)
      for(const s of [line,next,end]){
        const q=s.players[n]
        assert.equal(q.spin,0)
        assert.equal(q.rank,p.rank)
        assert.equal(q.finish,p.finish)
        assert.deepEqual(q.splits,[Math.floor(p.finish/10)*10])
      }
    }
  }
})

function orbitRace(track,mirror,k,tick=0){
  const r=start(track,mirror,allItems,4)
  r.tick=tick
  const [p]=r.players
  r.players.forEach((q,i)=>Object.assign(q,{x:40*i,y:0,s:40*i,dir:0}))
  equip(p,k)
  return r
}
function positions(p,tick){
  return Array.from({length:p.ammo},(_,i)=>orbit(p,tick,i))
}
for(const k of [4,5,6]){
  test(items[k]+' cannot intercept a second object in an empty gap',()=>{
    for(const track of [0,24])for(const mirror of [false,true]){
      const r=orbitRace(track,mirror,k),[p,q]=r.players
      const mine=pos=>({...pos,owner:q.n,kind:16,life:100,age:40})
      const before=positions(p,r.tick)
      const gap=mine({x:-2.1,y:0})
      r.objects.push(mine(before[2]),gap)
      weapons(r)
      assert.equal(p.ammo,2)
      assert.deepEqual(r.objects,[gap])
      assert.deepEqual(positions(p,r.tick),before.slice(0,2))
    }
  })
  test(items[k]+' keeps the two surviving positions after any single contact',()=>{
    for(const track of [0,24])for(const mirror of [false,true])for(const tick of [3,20,74,130])for(const slot of [0,1,2]){
      const r=orbitRace(track,mirror,k,tick),[p,q]=r.players
      const after=positions(p,tick+1).filter((_,i)=>i!==slot)
      Object.assign(q,orbit(p,tick,slot))
      weapons(r)
      assert.ok(q.spin)
      assert.equal(p.hits,1)
      assert.equal(p.ammo,2)
      assert.deepEqual(positions(p,tick+1),after)
      assert.ok(hit(p,q))
      assert.equal(p.ammo,2)
      p.spin=0
      interact(r,p,BACK,false)
      assert.equal(p.ammo,1)
      assert.deepEqual(positions(p,tick+1),after.slice(0,1))
      interact(r,p,FIRE,false)
      assert.equal(p.item,0)
      assert.equal(p.ammo,0)
      assert.deepEqual(r.objects.map(o=>[o.kind,o.back]),[[k,true],[k,false]])
    }
  })
}
test('A stolen triple keeps the gap and two simultaneous projectiles consume the last two shields',()=>{
  for(const k of [4,5,6])for(const track of [0,24])for(const mirror of [false,true]){
    const r=orbitRace(track,mirror,k,40),[p,q,thief]=r.players
    Object.assign(q,orbit(p,r.tick,1))
    weapons(r)
    const remaining=positions(p,r.tick)
    equip(thief,22)
    interact(r,thief,FIRE,false)
    assert.equal(p.item,0)
    assert.equal(p.orbitSlots,undefined)
    assert.equal(thief.item,k)
    assert.equal(thief.ammo,2)
    const client=JSON.parse(JSON.stringify(thief))
    for(const [i,pos] of positions(client,r.tick).entries()){
      assert.ok(Math.hypot(pos.x-thief.x-remaining[i].x,pos.y-thief.y-remaining[i].y)<1e-10)
      r.objects.push({...pos,owner:q.n,kind:5,life:100,age:10})
    }
    weapons(r)
    assert.equal(r.objects.length,0)
    assert.equal(thief.item,0)
    assert.equal(thief.ammo,0)
    assert.equal(thief.orbitSlots,undefined)
  }
})
test('Triple boosts cannot block a shell and the golden window does not restart after a hit',()=>{
  for(const track of [0,24])for(const mirror of [false,true]){
    const r=orbitRace(track,mirror,7,10),[p,q]=r.players
    r.objects.push({...orbit(p,r.tick,2),owner:q.n,kind:5,life:100,age:10})
    weapons(r)
    assert.equal(r.objects.length,1)
    assert.equal(p.ammo,3)
    const after=positions(p,r.tick).slice(0,2)
    interact(r,p,FIRE,false)
    assert.deepEqual(positions(p,r.tick),after)
    assert.equal(p.boost,32)
    assert.ok(hit(p,q))
    assert.equal(p.boost,0)
    interact(r,p,FIRE,false)
    assert.equal(p.ammo,2)
    p.spin=0
    for(const count of [1,0]){
      interact(r,p,FIRE,false)
      assert.equal(p.ammo,count)
      assert.equal(p.boost,32)
    }
    equip(p,11)
    r.tick=100
    interact(r,p,FIRE,false)
    assert.equal(p.expiry,460)
    p.shield=0
    assert.ok(hit(p,q))
    assert.equal(p.boost,0)
    p.spin=0
    for(const tick of [150,300,459]){
      r.tick=tick;p.boost=0
      interact(r,p,FIRE,false)
      assert.equal(p.boost,32)
      assert.equal(p.expiry,460)
    }
    r.tick=460;p.boost=0
    interact(r,p,FIRE,false)
    assert.equal(p.item,0)
    assert.equal(p.boost,0)
  }
})
test('The orbit advances between packets on the local, remote and spectator timelines',()=>{
  for(const k of [4,5,6,7])for(const track of [0,24])for(const mirror of [false,true]){
    const r=orbitRace(track,mirror,k,90),p=r.players[0]
    const timeline=raceTimeline()
    const packet=tick=>structuredClone({players:r.players,round:1,tick,settings:r.settings,phase:'running'})
    const first=packet(90),second=packet(93)
    timeline.accept(first,0)
    timeline.accept(second,50)
    timeline.accept(second,55)
    for(const id of [p.id,1,null])for(const t of [0,.5,1,1.5,2,2.5,3]){
      const q=timeline.sample(50+t*1000/60,r.road,id,0).players[0]
      const expected=(id===p.id?93:90)+t
      assert.equal(q.orbitTick,expected)
      assert.deepEqual(positions(q,q.orbitTick),positions(q,expected))
    }
    assert.ok(!('orbitTick' in first.players[0])&&!('orbitTick' in second.players[0]))
  }
})

test('Blooper targets by progress in races and by opponent in arenas',()=>{
  for(const track of [0,20,24,44])for(const mirror of [false,true]){
    const r=start(track,mirror,allItems,12)
    r.tick=500
    const [a,b,c,d,e,f,g,h,i,j,k,l]=r.players
    for(const [index,p] of r.players.entries())p.s=index
    d.star=20;e.ghost=20;f.rocket=20;g.finish=300;h.dnf=true;i.water=1;j.rescue=20;k.online=false
    equip(c,8);interact(r,c,FIRE,false)
    for(const p of r.players)assert.equal(p.ink||0,p===l||r.road.arena&&(p===a||p===b)?275:0)
  }
})
test('Ink is cleared on actual boost and water entry and by successful immunity items',()=>{
  for(const track of [0,24])for(const mirror of [false,true]){
    for(const kind of [1,7,11,13,18,19,22]){
      const r=orbitRace(track,mirror,kind),p=r.players[0]
      p.ink=200
      interact(r,p,FIRE,false)
      assert.equal(p.ink,0,'item '+kind)
    }
    for(const tile of [22,34,64]){
      const r=start(track,mirror,allItems),p=r.players[0]
      p.ink=200
      drive(p,GAS,{...r.road,surface:()=>tile},1)
      assert.equal(p.ink,tile===64?199:0,'tile '+tile)
    }
  }
})
test('Ink increases sideslip for each profile in a powered turn and a drift',()=>{
  for(const track of [0,24])for(const mirror of [false,true])for(const profile of [0,1,2,3])for(const drift of [false,true]){
    const r=start(track,mirror,allItems),road={...r.road,surface:()=>64}
    const run=ink=>{
      const p={...r.players[0],ink,profile,v:33,coins:10,rack:-900,slide:0,skid:1,lean:0,slideTime:0,held:DRIFT}
      for(let i=0;i<6;i++)drive(p,GAS|LEFT|(drift?DRIFT:0),road,1)
      return Math.abs(p.slide)
    }
    const clean=run(0)
    assert.equal(run(1),clean)
    assert.ok(run(100)>clean,JSON.stringify({track,mirror,profile,drift,clean,ink:run(100)}))
  }
})
test('Fire flower has ten throws, a single ten second window and independent bouncing shots',()=>{
  for(const track of [0,24])for(const mirror of [false,true]){
    const r=orbitRace(track,mirror,9,10),[p,q]=r.players
    r.road.surface=(x,y)=>x>3?128:64
    interact(r,p,FIRE,false)
    assert.equal(p.expiry,610)
    weapons(r)
    const ball=r.objects[0]
    assert.ok(Math.cos(ball.dir)<0)
    Object.assign(q,{x:ball.x-2,y:ball.y})
    weapons(r)
    assert.ok(q.spin&&p.hits===1&&!r.objects.length)
    for(let i=1;i<10;i++){
      r.tick+=4
      interact(r,p,i%2?BACK:FIRE,false)
      assert.equal(p.ammo,9-i)
      if(p.ammo)assert.equal(p.expiry,610)
    }
    assert.equal(p.item,0)
    assert.equal(r.objects.length,9)
    equip(p,9)
    interact(r,p,FIRE,false)
    r.tick=p.expiry
    interact(r,p,FIRE,false)
    assert.equal(p.item,0)
    assert.equal(r.objects.length,10)
  }
})
test('Ink removal on mapped dash panels and water in all packs',()=>{
  const counts=[0,0,0,0,0,0]
  for(const [track,art] of tracks.entries())if(!art.arena)for(const mirror of [false,true]){
    const r=start(track,mirror,allItems),road=r.road
    const seen=new Set()
    const width=128*art.resolution
    for(let i=0;i<width*width&&seen.size<2;i++){
      const point=road.world((i%width+.5)/art.resolution,(Math.floor(i/width)+.5)/art.resolution)
      const tile=road.surface(point.x,point.y)
      if(![22,34].includes(tile)||seen.has(tile))continue
      const p={...r.players[0],...point,ink:240,dx:0,dy:0,v:10}
      drive(p,GAS,road,1)
      assert.equal(p.ink,0,art.name)
      if(tile===22)assert.ok(p.boost)
      else assert.ok(p.water||p.rescue,art.name)
      seen.add(tile)
      counts[(track>=48?4:track>=24?2:0)+Number(tile===34)]++
    }
  }
  console.log('Dash and deep water map cases by pack',counts)
  assert.ok(counts.every(n=>n>0))
})
test('Boomerang frees the slot in flight and restores only the remaining throws on catch',()=>{
  for(const track of [0,20,24,44])for(const mirror of [false,true])for(const key of [FIRE,BACK]){
    const r=orbitRace(track,mirror,14),[p,q,u,v]=r.players
    q.x=key===FIRE?12:-12
    u.x=key===FIRE?42:-42
    v.y=50
    for(const remaining of [2,1,0]){
      interact(r,p,key,false)
      assert.equal(p.item,0)
      assert.equal(p.ammo,0)
      interact(r,p,key,false)
      assert.equal(r.objects.length,1)
      advance(r,34)
      assert.ok(key===FIRE?r.objects[0].x>80:r.objects[0].x< -80)
      assert.equal(p.item,0)
      if(remaining===2){
        assert.ok(q.spin&&u.spin)
        v.x=key===FIRE?20:-20;v.y=0
        p.y=1
      }
      advance(r,40)
      assert.equal(r.objects.length,0)
      assert.equal(p.item,remaining?14:0)
      assert.equal(p.ammo,remaining)
      assert.equal(p.hits,3)
      assert.ok(!p.spin)
    }
  }
})
test('Boomerang catch respects occupied and rolling slots, theft and horn interception',()=>{
  for(const track of [0,24])for(const mirror of [false,true])for(const action of ['panel','rolling','ghost','steal','horn','finish']){
    const r=orbitRace(track,mirror,14),[p,q]=r.players
    q.y=20
    if(action==='panel'||action==='rolling'){
      const box=r.pickups.find(o=>o.box)
      Object.assign(p,{x:box.x,y:box.y})
      r.panelPhase=0
      r.settings.enabled=action==='panel'?bit(7):allItems
    }
    interact(r,p,FIRE,false)
    advance(r,2)
    if(action==='panel'||action==='rolling')collect(r,p)
    if(action==='ghost'){
      equip(q,22);interact(r,q,FIRE,false)
      assert.equal(q.item,0)
    }
    if(action==='horn'){
      Object.assign(q,{x:13,y:0})
      equip(q,15);interact(r,q,FIRE,false)
      assert.equal(r.objects.length,0)
    }
    if(action==='finish')p.finish=1000
    advance(r,80)
    if(action==='panel')assert.equal(p.item,7)
    else if(action==='rolling')assert.ok(!p.item&&p.pending&&p.roll)
    else if(action==='ghost')assert.equal(p.ammo,2)
    else if(action==='steal'){
      equip(q,22);interact(r,q,FIRE,false)
      assert.equal(q.item,14)
      assert.equal(q.ammo,2)
      assert.equal(p.item,0)
    }else assert.equal(p.item,0)
  }
})
test('Horn clears nearby shots and individual orbiting shields, with separate kart radius',()=>{
  for(const track of [0,24])for(const mirror of [false,true]){
    const r=orbitRace(track,mirror,15),[p,q,u,v]=r.players
    q.x=10.99;u.x=11;v.x=12
    equip(v,5)
    r.objects=[11.99,12,12.01].map(x=>({kind:12,x,y:0,owner:q.n,life:100}))
    interact(r,p,FIRE,false)
    assert.ok(q.spin&&!u.spin&&!v.spin)
    assert.equal(p.hits,1)
    assert.deepEqual(r.objects.map(o=>o.x),[12.01])
    assert.equal(v.ammo,1)
    assert.equal(orbit(v,0,0).x,14.1)
    assert.equal(p.item,0)
  }
})

test('Mini mushroom drops behind, waits for an exposed kart and wears off after 300 steps',()=>{
  for(const track of [0,20,24,44])for(const mirror of [false,true])for(const key of [FIRE,BACK]){
    const r=orbitRace(track,mirror,16),[p,q]=r.players
    p.dir=(mirror?-1:1)*Math.PI/2
    interact(r,p,key,false)
    const trap=r.objects[0]
    assert.ok(Math.abs(trap.x)<1e-10)
    assert.equal(trap.y,mirror?2.4:-2.4)
    Object.assign(q,{x:trap.x,y:trap.y,star:10})
    advance(r,2)
    assert.ok(!q.mini&&trap.flight>0)
    r.objects=[]
    equip(p,16)
    interact(r,p,key,false)
    q.star=0;q.air=4
    advance(r,1)
    assert.ok(!q.mini)
    q.air=0
    advance(r,1)
    assert.equal(q.mini,300)
    assert.equal(q.shield,45)
    assert.equal(p.hits,1)
    assert.equal(r.objects.length,0)
    const road={...r.road,surface:()=>64}
    for(let i=1;i<=300;i++)drive(q,0,road,1)
    assert.equal(q.mini,0)
    assert.ok(!q.shield&&!q.lightning&&!q.growthPose)
  }
})
test('Mini mushroom cannot cancel the longer lightning effect or its recovery',()=>{
  for(const track of [0,24])for(const mirror of [false,true]){
    const r=orbitRace(track,mirror,16),[p,q]=r.players
    interact(r,p,BACK,false)
    Object.assign(q,{x:r.objects[0].x,y:r.objects[0].y,lightning:true,mini:500})
    weapons(r)
    assert.equal(q.mini,500)
    assert.equal(q.lightning,true)
    assert.equal(r.objects.length,0)
    const road={...r.road,surface:()=>64}
    for(let i=0;i<500;i++)drive(q,0,road,1)
    assert.equal(q.mini,0)
    assert.ok(q.growthPose)
  }
})

test('A held throw does not relaunch the returning boomerang on any grid',()=>{
  assert.equal(tracks.length,128)
  for(const [track,art] of tracks.entries())for(const mirror of [false,true]){
    const r=start(track,mirror,bit(14),1),p=r.players[0]
    r.tick=-1
    equip(p,14)
    const keys=mirror?BACK:FIRE
    const input=new Map([[0,{keys}]])
    for(let i=0;i<90;i++){
      step(r,input)
      if(i===0)assert.equal(p.item,0,art.name)
      assert.ok(r.objects.filter(o=>o.kind===14).length<=1)
    }
    if(p.deluxeItems){
      assert.equal(p.item,0,art.name)
      assert.equal(r.objects.filter(o=>o.kind===14).length,1)
      for(let i=90;i<244;i++)step(r,input)
      assert.ok(!r.objects.some(o=>o.kind===14))
      continue
    }
    assert.equal(p.item,14,art.name)
    // A Battle Arena 2 grid point overlaps a live panel. The newly
    // collected full flower takes precedence over the returning one.
    const refill=r.pickups.some(o=>o.box&&o.wait&&Math.hypot(o.x-p.x,o.y-p.y)<5)
    assert.equal(p.ammo,refill?3:2,art.name)
    assert.ok(!r.objects.some(o=>o.kind===14))
    step(r,new Map())
    step(r,input)
    assert.equal(p.item,0)
    assert.equal(r.objects.find(o=>o.kind===14).remaining,refill?2:1)
  }
})


