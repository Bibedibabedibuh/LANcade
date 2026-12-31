import test from 'node:test'
import assert from 'node:assert/strict'
import {match} from '../app/games/kronenkrawall/engine.mjs'
import {opening,discoveries,practicePlan,breachLesson} from '../app/public/kronenkrawall/tutorial.js'
import {foundation,firstSquad,milestones} from '../app/public/kronenkrawall/rules.js'
import {recommend} from '../app/public/kronenkrawall/expedition.js'

function setup(mode='crown'){
 const g=match([{id:'a'},{id:'b'}],{mode,minutes:10},1)
 g.settings=g.r
 const [p,target]=g.players
 p.progress=foundation.length+1
 p.reserve[0]=firstSquad
 p.base.push({k:4,x:2,y:3,l:1,hp:100})
 return {g,p,target}
}
test('Opening lessons explain selection, placement and completion in both languages',()=>{
 assert.equal(opening.length,foundation.length+1)
 for(const [j,row] of opening.entries()){
  assert.equal(row.length,3)
  for(const [i,text] of row.entries()){
   if(i===1&&j===foundation.length)continue
   assert.equal(text.split('|').filter(Boolean).length,2)
  }
 }
})
test('Practice preview respects available forces, reserves and special roles without dispatching',()=>{
 const {p,target}=setup()
 assert.deepEqual(practicePlan(p,null,'crown').army,p.reserve)
 p.reserve[0]=10
 assert.equal(practicePlan(p,null,'crown').army[0],5)
 assert.equal(practicePlan(p,null,'crown',true).army[0],10)
 p.reserve[0]=16
 const before=structuredClone(p)
 assert.equal(practicePlan(p,target,'gold').army[0],12)
 assert.equal(practicePlan(p,target,'gold',false,null,true).army[0],8)
 assert.equal(practicePlan(p,target,'gold').order,1)
 assert.deepEqual(p,before)
 p.reserve[0]=0;p.reserve[9]=5;p.reserve[5]=3
 assert.equal(practicePlan(p,target,'crown'),null)
 p.reserve[2]=1
 assert.equal(practicePlan(p,target,'crown').army[2],1)
})
test('Flank hints account for active towers, ground barriers and flying troops',()=>{
 const {p,target}=setup()
 target.base.push({k:16,x:7,y:13,l:1,hp:50},{k:9,x:13,y:1,l:1,hp:120})
 const ground=practicePlan(p,target,'crown')
 assert.equal(ground.order,2)
 assert.equal(ground.lane.edge,2)
 p.reserve[0]=0;p.reserve[11]=2
 assert.equal(practicePlan(p,target,'crown').lane.edge,0)
 target.base.at(-1).until=55
 assert.equal(practicePlan(p,target,'crown').order,4)
})
test('Practice 91 and 93 teach a guarded breach only with a wall and the required roster',()=>{
 const {p}=setup()
 p.reserve[1]=2;p.reserve[5]=4
 assert.equal(breachLesson(p.reserve,null),undefined)
 assert.deepEqual(breachLesson(p.reserve,true),{guards:1,sappers:2})
 p.reserve[8]=1
 assert.deepEqual(breachLesson(p.reserve,true),{guards:1,sappers:3})
 p.reserve[5]=1
 assert.equal(breachLesson(p.reserve,true).sappers,1)
 p.reserve[1]=0
 assert.equal(breachLesson(p.reserve,true),undefined)
})
test('Discoveries follow milestones and working facilities, including late construction and optional settings',()=>{
 const {p,g}=setup()
 const ids=()=>discoveries(p,g.r).map(e=>e.id)
 assert.deepEqual(ids(),[])
 p.stage=1
 assert.deepEqual(ids(),[])
 const range={k:5,hp:80,l:1,until:20}
 p.base.push(range)
 p.stage=2
 assert.deepEqual(ids(),[])
 delete range.until
 assert.deepEqual(ids(),['unit-2'])
 p.stage=3;p.age=2;p.hero=0
 assert.deepEqual(ids(),['spell-1','hero-0','unit-2'])
 p.hero=-1;g.r.magic=false
 p.base.push({k:12,hp:80,l:1})
 assert.deepEqual(ids(),['research-0','unit-2'])
 p.tech[0]=1
 assert.deepEqual(ids(),['unit-2'])
 p.stage=milestones.length-1;p.age=5
 assert.ok(!ids().some(id=>id.startsWith('spell-')||id.startsWith('hero-')))
 p.base.push({k:10,hp:80,l:1})
 assert.equal(ids()[0],'unit-11')
})
test('Guidance keeps defenders at home and avoids sending healers alone',()=>{
 for(const mode of ['horde','siege']){
  const {g,p}=setup(mode)
  assert.equal(recommend(g,p).reason,'defend')
 }
 const {g,p}=setup()
 p.reserve[0]=0;p.reserve[9]=5
 assert.equal(recommend(g,p).action,'army')
})
