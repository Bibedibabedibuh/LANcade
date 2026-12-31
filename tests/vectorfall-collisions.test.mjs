import test from 'node:test'
import assert from 'node:assert/strict'
import {match,tick,input} from '../app/games/vectorfall/engine.mjs'
import {recordContact,response,materials,intensity} from '../app/public/vectorfall/contact.js'
import {collisionFX,altitude} from '../app/public/vectorfall/collision.js'
import {synthesize,crashLevels} from '../app/public/vectorfall/sfx.js'
import {fall,lateral} from '../app/public/vectorfall/rules.js'

const pairs=[['traffic',0],['convoy',1],['drone',4],['cargo',3],['rotor',6],['rotor',14],['wave',8],['girder',10],['collapse',2]]
for(let k=0;k<=17;k++)if(!fall(k))pairs.push([undefined,k])
function contact(hazard,k,level='fatal',x=0,v=590){
  const guard=level==='shield'
  const p={slot:4,x,to:x,exit:level==='fatal'?9.8:null}
  const h={hazard,k,tick:10,v,closed:lateral(k)?[0]:[],i:2,j:1,d:9}
  recordContact(p,h,x,0,10,2,guard,level==='protected',level==='near')
  return p
}
test('Material and reaction use mass, relative speed, contact height and side without changing the race',()=>{
  const front=contact('traffic',0),light=contact('drone',4),slow=contact('traffic',0,'fatal',0,180)
  assert.ok(front.contact.strength>light.contact.strength)
  assert.ok(front.contact.strength>slow.contact.strength)
  const pose=(p,motion=true)=>response()(p,12,motion)
  assert.ok(pose(contact('rotor',6)).y>0)
  assert.ok(pose(contact('rotor',14)).y<0)
  const left=contact('traffic',0,'shield',-.55),right=contact('traffic',0,'shield',.55)
  assert.equal(pose(left).roll,-pose(right).roll)
  assert.equal(pose(left).x,-pose(right).x)
  assert.equal(left.contact.level,'graze')
  assert.equal(left.scar.side,1)
  assert.equal(right.scar.side,-1)
  assert.ok(intensity(left.contact)<intensity(front.contact))
  for(const key of ['pitch','roll','yaw','x','y','jolt','tilt','fov','drift','travel','back'])assert.ok(!pose(front,false)[key])
  assert.equal(response()(front,9,true),null)
  assert.equal(response()(front,80,true),null)
})
test('The pilot can keep a scar through another pass, repair and clear it without stale hit state',()=>{
  const g=match([{id:'one'}],{tempo:100,sector:0,mode:'solo',protect:0,events:true},21)
  const p=g.players[0],h=g.track(0).gates[0]
  g.t=h.tick-1;p.x=p.to=h.closed[0]
  tick(g)
  assert.ok(p.contact.guard&&p.scar)
  const original=structuredClone(p.scar)
  recordContact(p,h,p.x,0,g.t,0,false,false,true)
  assert.deepEqual(p.scar,original)
  p.energy=80;p.ability=0
  input(g,p,{cmd:'use',tick:g.t,seq:1})
  assert.equal(p.shield,1)
  assert.equal(p.repairAt,g.t)
  for(let i=0;i<56;i++)tick(g)
  assert.equal(p.scar,undefined)
  assert.equal(p.repairAt,undefined)
  assert.equal(p.contact,undefined)
  for(const level of ['protected','near','fatal'])assert.equal(contact('traffic',0,level).scar,undefined)
})
test('All obstacle reactions are deterministic across clients and fit the effect budgets',()=>{
  const zones=new Set()
  let max=0,compact=0
  function frame(p,t,lite,motion){
    const events=[]
    const f=response()(p,t,motion)
    if(!f)return events
    const store=name=>(...args)=>events.push([name,...args])
    const lights=Object.fromEntries(['spark','flash','spread','mist','deck','shell','sprite','beam'].map(k=>[k,store(k)]))
    collisionFX(f,100,0,1,store('part'),lights,lite,motion)
    assert.ok(Math.abs(f.tilt)<=.043&&f.fov<=5)
    assert.ok(events.every(e=>e.every(x=>typeof x!=='number'||Number.isFinite(x))))
    return events
  }
  for(const [type,k] of pairs)for(const level of ['fatal','shield','near','protected']){
    const p=contact(type,k,level)
    zones.add(p.contact.zone)
    const snapshot=JSON.parse(JSON.stringify(p))
    for(const t of [10,13,16,19,24,27,34,41,52,68]){
      const full=frame(p,t,false,true),small=frame(p,t,true,true)
      max=Math.max(max,full.length);compact=Math.max(compact,small.length)
      assert.deepEqual(full,frame(snapshot,t,false,true))
      assert.ok(small.length<=full.length)
      if(level==='near')assert.ok(full.length<=1)
      if(p.contact.guard&&t===13)assert.equal(full.filter(e=>e[0]==='shell').length,1)
      assert.ok(!frame(p,t,true,false).some(e=>e[0]==='part'))
    }
    assert.equal(JSON.stringify(p),JSON.stringify(snapshot))
  }
  assert.ok(max<300&&compact<160)
  assert.deepEqual([...zones].sort(),['engine','keel','nose','tail','visor'])
})
test('Deck impact follows the fall, bounced chips never tunnel through the road',()=>{
  const p=contact('collapse',2),sample=response()
  assert.ok(sample(p,20,true).pit.age<0)
  assert.ok(sample(p,31,true).pit.age>0)
  for(let i=0;i<300;i++)assert.ok(altitude(1,2,24,i/100,.34)>=0)
  assert.equal(altitude(1,2,24,2,.34),0)
})
test('Eight material transients are distinct, finite, mono-compatible and decay to silence',()=>{
  const fingerprints=new Set()
  for(const name of materials){
    const key='strike'+name
    assert.ok(crashLevels[key]>0)
    const [l,r]=synthesize(key)
    let energy=0
    for(let i=0;i<l.length;i++){
      assert.ok(Math.abs(l[i])<=1&&Math.abs(r[i])<=1)
      energy+=(l[i]+r[i])**2
    }
    assert.ok(energy>1&&Math.abs(l.at(-1))<.001)
    fingerprints.add(energy)
  }
  assert.equal(fingerprints.size,8)
})
