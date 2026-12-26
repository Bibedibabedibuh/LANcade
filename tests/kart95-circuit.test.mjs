import test from 'node:test'
import {raceFrame} from '../app/games/kart95/frame.mjs'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace,step} from '../app/games/kart95/race.mjs'
import {equip,interact,weapons,hit,collect} from '../app/games/kart95/items.mjs'
import {tracks,allItems,items,cupFor,courseInCup,FIRE} from '../app/public/kart95/track.js'

installPacks('app/kart95-packs',new Map())
function start(track=48,n=3,settings={},bot=null){
  const grid=Array.from({length:n},(_,id)=>({id,driver:id,online:true,bot,profile:id%4}))
  const r=makeRace(grid,{track,preset:'custom',mode:tracks[track].arena?'arena':'race',
    cc:1,laps:1,enabled:allItems,...settings})
  r.tick=0
  return r
}
function use(r,p,k){
  equip(p,k)
  interact(r,p,FIRE,false)
  assert.equal(p.item,0,items[k])
}

test('European Super Circuit has 10 separate GP rotations and four battle arenas',()=>{
  for(let i=48;i<92;i++){
    const cup=cupFor(i)
    assert.equal(cup.pack,'super-circuit')
    assert.equal(cup.tracks.length,4)
    assert.equal(cup.arena,i>=88)
    assert.equal(courseInCup(i,4),i)
    if(i<88)assert.equal(tracks[i].drops.filter(d=>!d[2]).length,50)
    assert.equal(tracks[i].resolution,i<68?2:1)
    if(i<68){
      assert.ok(tracks[i].propArt)
      const normal=start(i).road.propsAt(50),mirror=start(i,3,{mirror:true}).road.propsAt(50)
      assert.ok(normal.length>0)
      for(const [j,obj] of normal.entries()){
        assert.equal(obj.x,mirror[j].x)
        assert.equal(obj.y,-mirror[j].y)
      }
    }
  }
  assert.equal(tracks[48].name,'Peach Circuit')
  assert.equal(tracks[67].name,'Rainbow Road')
  assert.equal(tracks[87].name,'SNES Rainbow Road')
})
test('GBA courses keep the native spacing of the grid and 8px terrain tiles',()=>{
  const classic=start(0,8),extra=start(68,8),peach=start(48,8)
  const positions=r=>r.players.map(p=>[p.x,p.y])
  assert.deepEqual(positions(extra),positions(classic))
  assert.ok(peach.road.length>1950&&peach.road.length<1960)
  for(let track=48;track<88;track++){
    const {road,players}=start(track,8)
    assert.ok(Math.abs(players[1].y-players[0].y-9.6)<1e-8)
    assert.equal(road.tileIndex(.1,0)-road.tileIndex(-3.1,0),1)
    assert.equal(road.tileIndex(3.1,0),road.tileIndex(.1,0))
  }
})
test('GBA floor panels use a 2x2 footprint and expire independently of coins',()=>{
  for(let track=48;track<92;track++)for(const mirror of [false,true]){
    const r=start(track,1,{mirror}),p=r.players[0],item=r.pickups.find(q=>q.box)
    assert.ok(r.road.art.panelArt&&item&&Number.isInteger(item.cell))
    Object.assign(p,{x:item.x-2.9,y:item.y,air:3})
    collect(r,p)
    assert.equal(item.wait,0)
    p.air=0
    collect(r,p)
    assert.equal(item.wait,240,tracks[track].name)
    assert.ok(p.item||p.pending)
    assert.ok(r.pickups.filter(q=>!q.box).every(q=>q.cell===null))
  }
})
test('Super Circuit solo CPU completes all courses on normal and mirror across four classes',()=>{
  const input=new Map()
  for(let track=48;track<88;track++)for(const mirror of [true,false])for(const cc of [0,1,2,3]){
    const r=start(track,1,{mirror,cc,enabled:0},2),p=r.players[0]
    r.tick=-1
    while(r.tick<6200&&!r.done&&p.finish==null)step(r,input)
    assert.ok(p.finish>0,tracks[track].name+' cc='+cc+' mirror='+mirror)
  }
})
test('Mega-Pilz shields against weapons, flattens an opponent and expires',()=>{
  const r=start(),[a,b,c]=r.players
  use(r,a,23)
  assert.equal(hit(a,b,r),false)
  Object.assign(b,{x:a.x+2.7,y:a.y})
  a.team=c.team=1
  Object.assign(c,{x:a.x-2.7,y:a.y})
  step(r,new Map())
  assert.ok(b.crush)
  assert.ok(!c.crush)
  assert.equal(a.hits,1)
  for(let i=1;i<420;i++)weapons(r)
  assert.equal(a.mega,0)
})
test('False tile leaves the real panel state untouched, spares teammates and trips one kart',()=>{
  for(const track of [0,24,48,88]){
    const r=start(track),[a,b,c]=r.players
    const before=r.pickups.map(q=>q.wait)
    use(r,a,24)
    const tile=r.objects[0]
    assert.equal(tile.kind,24)
    a.team=b.team=1
    for(const p of [b,c])Object.assign(p,{x:tile.x,y:tile.y})
    weapons(r)
    assert.equal(r.objects.length,0)
    assert.equal(b.spin,0)
    assert.ok(c.spin)
    assert.deepEqual(r.pickups.map(q=>q.wait),before)
  }
})
test('POW warns for 90 ticks, targets only opponents ahead, hop evades impact',()=>{
  const r=start(48,5),[a,b,c,d,e]=r.players
  a.team=d.team=1
  for(const p of [b,c,d])p.s=a.s+10
  use(r,a,25)
  for(let i=0;i<89;i++)weapons(r)
  assert.equal(b.pow,1)
  assert.equal(b.spin,0)
  c.air=8
  weapons(r)
  assert.ok(b.spin)
  for(const p of [a,c,d,e])assert.equal(p.spin,0)
})
test('Cloud passes by physical contact, retaining its fuse and blocking instant return',()=>{
  const r=start(),[a,b]=r.players
  use(r,a,26)
  Object.assign(b,{x:a.x+1.1,y:a.y})
  step(r,new Map())
  assert.equal(a.cloud,0)
  assert.equal(b.cloud,479)
  r.policy.items.passCloud(r,a,b)
  assert.equal(b.cloud,479)
  for(let i=0;i<479;i++)weapons(r)
  assert.equal(b.cloud,0)
  assert.ok(b.mini&&b.lightning)
  assert.equal(a.hits,1)
})
test('GBA motion stays deterministic across mirrored views and snapshot jumps',()=>{
  let count=0
  for(let track=48;track<68;track++){
    const a=start(track,1).road,b=start(track,1,{mirror:true}).road
    count+=a.art.props.length
    for(const t of [0,47,181,268,432,1245,771,1785,47]){
      const normal=a.propsAt(t),mirrored=b.propsAt(t)
      assert.equal(normal.length,mirrored.length)
      for(const [j,obj] of normal.entries()){
        assert.equal(obj.x,mirrored[j].x)
        assert.equal(obj.y,-mirrored[j].y)
        assert.ok(Number.isFinite(obj.lift)&&obj.lift>=0)
        assert.equal(obj.frame,mirrored[j].frame)
        assert.equal(obj.solid,mirrored[j].solid)
        assert.ok(Number.isInteger(obj.frame)&&obj.frame>=0&&obj.frame<80)
      }
    }
  }
  assert.equal(count,389)
})

function atActor(track,type,tick,flags={},variant){
  const r=start(track,1),p=r.players[0]
  r.tick=tick-1
  const o=r.road.propsAt(tick).find(q=>q.type===type&&r.road.surface(q.x,q.y)!==32&&(variant==null||q.variant===variant))
  assert.ok(o)
  Object.assign(p,{x:o.x,y:o.y},flags)
  step(r,new Map())
  return {r,p,o}
}

test('Castle blocks allow passage overhead, crush on landing and patrol in castle 4',()=>{
  const high=atActor(51,129,114,{},0),low=atActor(51,129,177,{},0)
  assert.ok(high.o.lift>12&&!high.p.crush&&!high.p.contactLock)
  assert.ok(low.p.crush)
  const side=atActor(51,129,178,{},0)
  assert.ok(side.p.bump&&!side.p.crush)
  const palace=start(66,1).road
  const block=t=>palace.propsAt(t).find(o=>o.type===129&&o.variant===6)
  assert.ok(Math.abs(block(220).x-block(0).x)>35)
})
test('Approaching clouds warn before lightning, the star protects and the strike ends',()=>{
  const warned=atActor(67,143,267),strike=atActor(67,143,268),safe=atActor(67,143,268,{star:30})
  assert.ok(!warned.p.mini&&!safe.p.mini)
  assert.equal(strike.p.mini,240)
  assert.ok(strike.o.frame>warned.o.frame)
  assert.ok(!strike.r.road.propsAt(276).find(o=>o.type===143).solid)
})
test('A sand pit captures the driver, then ejects without Lakitu',()=>{
  const {p,r}=atActor(62,138,2)
  assert.equal(p.grabTicks,92)
  for(let j=0;j<92;j++)step(r,new Map())
  assert.equal(p.grabTicks,0)
  assert.ok(p.air>0&&p.v>0&&!p.rescue)
  assert.ok(!atActor(62,138,2,{star:45}).p.grabTicks)
})
test('Interactive course events survive a LAN frame and stay out of subsequent races',()=>{
  const {r,p,o}=atActor(49,128,4,{star:30})
  const snapshot=JSON.parse(JSON.stringify(raceFrame(r)))
  assert.equal(snapshot.actorEvents[o.index].kind,'knock')
  const road=start(49,1).road
  assert.ok(!road.propsAt(50,snapshot.actorEvents,snapshot.players).some(q=>q.index===o.index))
  assert.ok(road.propsAt(50).some(q=>q.index===o.index))
  assert.ok(!p.spin)
  assert.ok(atActor(49,128,4).p.spin)
  assert.ok(atActor(59,3,2).p.shyTicks)
  assert.ok(atActor(65,163,2).p.hauntTicks)
  assert.ok(!atActor(53,141,2).p.hauntTicks)
})
