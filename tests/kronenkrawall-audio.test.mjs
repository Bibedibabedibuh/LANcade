import test from 'node:test'
import assert from 'node:assert/strict'
import {match,tick} from '../app/games/kronenkrawall/engine.mjs'
import {flightTime,units,buildings} from '../app/public/kronenkrawall/rules.js'
import {material,musicScene,soundEvents} from '../app/public/kronenkrawall/sound-events.js'
import {samples} from '../app/public/kronenkrawall/audio-data.js'

const view={focus:0,me:0,world:false}
function game(){
 return {...match([{id:'defender'},{id:'attacker'}],{minutes:10,protect:0}),phase:'running',round:1}
}
const keys=list=>list.map(v=>v.key)
test('Every building and troop has a local audio mapping',()=>{
 for(const k of buildings.keys())for(const place of [true,false])
  assert.ok(samples[material(k,place).key])
 for(const k of units.keys())for(const event of ['deploy','attack','die'])
  assert.ok(samples[event+k])
})
test('One wall row yields one confirmation, cancellations do not announce completion',()=>{
 const old=game(),s=structuredClone(old),events=soundEvents()
 for(let x=1;x<6;x++)s.players[0].base.push({k:16,x,y:5,l:1,until:3,batch:1})
 assert.deepEqual(keys(events(old,s,view)),['build'])
 const complete=structuredClone(s)
 complete.t=3
 for(const b of complete.players[0].base)b.until=0
 assert.deepEqual(keys(events(s,complete,view)),['ready'])
 Object.assign(s.players[0].base[0],{until:9,job:15})
 assert.deepEqual(keys(events(s,old,view)),['pick'])
})
test('Focused camera hears launch and delayed impact once, regardless of repeated frames',()=>{
 const old=game(),s=structuredClone(old),events=soundEvents()
 s.fx=[[0,1,2,4,5,2,1,8,2],[1,1,2,3,4,2,2,9,8]]
 const cues=events(old,s,view)
 assert.deepEqual(keys(cues),['attack2','hit2'])
 assert.equal(cues[1].delay,flightTime(1,2,4,5))
 assert.deepEqual(events(s,s,{...view,focus:1}),[])
 s.fx=[[0,1,2,4,5,2,3,8,2]]
 assert.deepEqual(events(old,s,{...view,world:true}),[])
 assert.deepEqual(events(s,s,view),[])
 assert.deepEqual(events(null,s,view),[])
})
test('Two catapult shots in one snapshot retain their launch and impact spacing',()=>{
 const old=game(),s=structuredClone(old),events=soundEvents()
 old.t=4.5;s.t=4.75
 s.fx=[4.608,4.736].map((t,j)=>[0,4,5,6,6,2,10+j,6,7,null,null,null,t])
 const cues=events(old,s,view)
 const flight=flightTime(4,5,6,6)
 assert.deepEqual(cues.map(v=>v.delay),[108,108+flight,236,236+flight])
 assert.deepEqual(events(s,s,view),[])
})
test('Mortar launch follows the host shell and impact waits for the real detonation',()=>{
 const g=game(),events=soundEvents()
 g.players[0].base[0].hit=99
 g.players[0].base.push({k:23,x:5,y:3,l:1,hp:350})
 g.groups.push({id:++g.uid,i:1,to:0,k:0,n:10,hp:400,eta:0,ice:50,x:1,y:3})
 const heard=[]
 for(let i=0;i<6;i++){
  const old=structuredClone(g)
  g.fx.length=0;tick(g)
  for(const cue of events(old,g,view))heard.push([g.t,cue.key])
 }
 assert.deepEqual(heard,[[.25,'fire23'],[1,'impact23']])
})
test('All spells are distinct and splash does not double the projectile impact',()=>{
 const old=game(),s=structuredClone(old),events=soundEvents()
 s.fx=Array.from({length:6},(_,i)=>[0,4,4,4,4,10+i,i+1,0,null])
 const spellKeys=keys(events(old,s,view))
 for(let i=0;i<6;i++)assert.ok(spellKeys.includes('spell'+i))
 s.fx=[[0,4,5,6,6,2,10,6,7],[0,4,5,6,6,4,11,6,7]]
 assert.deepEqual(keys(events(old,s,view)),['attack7','hit7'])
})
test('Peaceful bases and friendly islands use the village mix, recalls stay silent',()=>{
 const s=game(),events=soundEvents()
 assert.equal(musicScene(s,view),'home')
 const u={to:0,id:2,k:2,i:1,eta:1,x:4,y:8}
 s.groups=[u];s.t=1
 assert.equal(musicScene(s,view),'combat')
 assert.equal(musicScene(s,{...view,world:true}),'map')
 const old=structuredClone(s)
 u.back=true
 assert.deepEqual(events(old,s,view),[])
 assert.equal(musicScene(s,view),'home')
 u.back=false;u.to=2;s.sites[0].owner=1
 assert.equal(musicScene(s,{...view,focus:2}),'home')
 assert.equal(musicScene({...s,phase:'finished'},view),null)
})
