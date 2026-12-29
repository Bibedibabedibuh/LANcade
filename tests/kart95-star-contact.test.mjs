import test from 'node:test'
import assert from 'node:assert/strict'
import {installPacks} from '../app/games/kart95/packs.mjs'
import {makeRace} from '../app/games/kart95/race.mjs'
import {roomRules} from '../app/games/kart95/room-rules.mjs'
import {equip,fire,weapons} from '../app/games/kart95/items.mjs'
import {allItems,packs,tracks,GAS,drive} from '../app/public/kart95/track.js'
import {scale} from '../app/public/kart95/physics.js'
import {mixer} from './kart95-audio-mixer.mjs'

installPacks(process.env.LANCADE_KART95_PACKS||'app/kart95-packs',new Map())
function race(track=0,mirror=false){
  const grid=[0,1,2].map(id=>({id,driver:id,profile:0,online:true}))
  const r=makeRace(grid,{...roomRules(false).settings,enabled:allItems,track,mirror,mode:tracks[track].arena?'arena':'race'})
  r.tick=100
  return r
}

for(const mirror of [false,true])test('Star contact disarms a shot without hurting either kart, mirror '+mirror,()=>{
  for(const kind of [17,3,2,4,5,6,9,14,16,24,30,31]){
    const r=race(0,mirror),[p,q,bystander]=r.players
    equip(p,19);fire(r,p,false)
    const {x,y}=p
    const o={kind,x,y,s:p.s,age:20,back:true,owner:q.n,dir:0,speed:0,life:100,target:p.n}
    if(kind===6||kind===14){o.x-=2.4;o.back=false}
    if(kind===16||kind===24)o.age=40
    if([17,3,2].includes(kind))Object.assign(o,{projectile:true,back:kind===2,
      px:Math.round((x/.4+512)*256),py:Math.round((y*(mirror?-1:1)/.4+512)*256),vx:0,vy:0,z:0})
    r.objects=[o]
    const before=[p.coins,p.v,p.star,q.hits]
    weapons(r)
    assert.equal(p.blockHit,100,'blocked '+kind)
    assert.ok(o.flight!=null&&!o.target,'inactive '+kind)
    assert.deepEqual([p.coins,p.v,p.star,q.hits],before)
    assert.ok(!p.spin&&!p.itemHit&&!p.mini)
    p.star=0
    Object.assign(bystander,{x:o.x,y:o.y})
    for(let i=0;i<80;i++){r.tick++;weapons(r)}
    assert.ok(!p.itemHit&&!bystander.itemHit&&!r.objects.includes(o),'removed '+kind)
  }
})

test('Allies, ghost and airborne karts do not eat a passing red shell',()=>{
  for(const flag of ['ghost','air','team']){
    const r=race(),[p,q]=r.players
    Object.assign(p,{star:30,[flag]:1})
    if(flag==='team')q.team=1
    const o={kind:6,x:p.x,y:p.y,dir:0,age:20,owner:q.n,life:100}
    r.objects=[o];weapons(r)
    assert.ok(!p.blockHit&&o.flight==null&&o.life>0)
  }
})

test('A remote star only plays the positional effect, even when two stars overlap',async()=>{
  for(const track of [0,67]){
    const bank=packs.find(pack=>tracks[track].key.startsWith(pack.id+'/')).audio
    const {events,send}=mixer(bank)
    const frame=async(tick,own,other,starMusic)=>{
      const p={id:1,n:1,driver:0,lap:0,v:0,x:0,y:0,...own}
      const q={id:2,n:2,driver:1,lap:0,v:0,x:4,y:3,...other}
      await send({players:[p,q],phase:'running',round:1,tick,starMusic,settings:{track,laps:3,mode:'race',preset:'custom'}},p)
    }
    const remote={star:300,starAt:103},own={star:200,starAt:109}
    const shared={tick:103,active:true,delay:5}
    await frame(100)
    await frame(103,{},remote,shared)
    await frame(106,{},remote,shared)
    assert.equal(events.filter(e=>e.key==='rivalStar').length,1)
    assert.equal(events.filter(e=>e.key==='star').length,0)
    await frame(109,own,remote,{...shared,tick:109})
    await frame(112,own,{...remote,starAt:112},{...shared,tick:112})
    assert.deepEqual(events.filter(e=>e.key==='star').map(e=>e.start),[114])
    await frame(250,{...own,star:0,starEnd:249},remote,shared)
    assert.ok(events.some(e=>e.tick===250&&e.key.startsWith(tracks[track].music)))
  }
})

test('Battle glancing collision preserves the tangential roll on arena walls, normal and mirror',()=>{
  let checked=0
  for(const [track,cfg] of tracks.entries())if(cfg.arena)for(const mirror of [false,true]){
    const {road,players:[p]}=race(track,mirror)
    let pos
    const size=Math.sqrt(road.arenaLayout.length)
    for(let j=2;j<size-10&&!pos;j++)for(let i=2;i<size-1&&!pos;i++){
      const x=(i-size/2)*3.2-.1,y=(j-size/2+.5)*3.2*(mirror?-1:1)
      if(road.surface(x+.25,y)<128)continue
      const clear=Array.from({length:10},(_,k)=>road.surface(x-k*.25,y+k*(mirror?-1:1)))
      if(clear.every(t=>t>=64&&t<128))pos={x,y:y+(mirror?-.4:.4)}
    }
    assert.ok(pos,'wall '+track)
    const dir=(mirror?-1:1)*Math.PI/3
    Object.assign(p,pos,{v:20,dx:Math.round(20/scale*Math.cos(dir)),dy:Math.round(20/scale*Math.sin(dir)),force:0,heading:dir,dir,held:GAS})
    for(let i=0;i<10;i++)drive(p,GAS,road,1,()=>{})
    assert.ok(p.wallHit&&!p.wallSpin&&!p.impact&&!p.skidSpin&&!p.spin&&p.v>14&&p.x<pos.x,'track '+track+' mirror '+mirror+' '+[p.wallHit,p.wallSpin,p.impact,p.v])
    checked++
  }
  assert.ok(checked>=36)
})
