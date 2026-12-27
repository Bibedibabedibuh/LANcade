import {test} from 'node:test'
import assert from 'node:assert/strict'
import {courses,tours,HZ} from '../app/public/rtminigolf/courses.js'
import {selection,islandAt,insideLoop} from '../app/public/rtminigolf/workshop.js'
import {fly,launch,cup,preview} from '../app/public/rtminigolf/flight.js'
import {match,step,nextHole} from '../app/games/rtminigolf/match.mjs'
const [bank,mill,jumps]=[tours[0].holes[0],tours[1].holes[4],tours[2].holes[2]]
const atTee=hole=>({x:courses[hole].tee[0],y:courses[hole].tee[1]})
function shot(hole,angle,power,tick=0,p=atTee(hole)){
  launch(p,angle,power)
  const events=[]
  for(let n=1;n<9*HZ&&p.rolling;n++){
    const e=fly(p,hole,false,tick+n)
    if(e)events.push(e)
    if(e==='water')break
    if(cup(p,hole)==='cup'){events.push('cup');break}
  }
  return {p,events}
}
test('42 five-star plans, including 15 beyond the shortlist limit',()=>{
  assert.deepEqual(selection.map(t=>t.plans.length),[14,14,14])
  assert.deepEqual(selection.flatMap(t=>t.plans).sort((a,b)=>a-b),
    Array.from({length:50},(_,i)=>i+1).filter(id=>![7,28,32,36,38,42,43,46].includes(id)))
  assert.deepEqual(tours.map(t=>t.name),['Dust & Docks','Road to Empire','Runes of Dusk','Mayhem Marathon'])
  assert.deepEqual(tours.map(t=>t.holes.length),[14,14,14,42])
  assert.equal(courses.length,42)
  assert.deepEqual([bank,mill,jumps].map(h=>courses[h].plan),[1,12,16])
})
test('bank shot follows the bottom angled bumper straight into the cup',()=>{
  assert.deepEqual(shot(bank,.5,92).events,['bank','cup'])
})
test('a five second mill has a clear opening and cannot push a ball through the wall',()=>{
  const c=courses[mill]
  assert(shot(mill,0,96).events.includes('blade'))
  assert(!shot(mill,0,96,130).events.includes('blade'))
  assert.deepEqual(shot(mill,0,96,130),shot(mill,0,96,130+5*HZ))
  for(let tick=0;tick<150;tick+=5)for(let angle=-10;angle<=10;angle+=2){
    const p=atTee(mill)
    launch(p,angle,96)
    for(let n=1;n<=HZ*6&&p.rolling;n++){
      fly(p,mill,false,tick+n)
      assert(insideLoop(c.edges[0],p.x,p.y)&&!insideLoop(c.edges[1],p.x,p.y),'phase '+tick+' angle '+angle+' step '+n)
    }
  }
})
test('jump preview, landing on the raised island, second jump, water recovery',()=>{
  const c=courses[jumps],start=atTee(jumps)
  assert.equal(preview(start,jumps,-15,65,0).at(-1)[2],'water')
  assert.equal(preview(start,jumps,-15,80,0).at(-1)[2],'land')
  const {p,events}=shot(jumps,-15,80)
  assert.deepEqual(events,['jump','land'])
  assert.equal(islandAt(c,p.x,p.y),1)
  assert.deepEqual(shot(jumps,-19,70,0,{...p}).events,['jump','land','cup'])
  const m=match([{id:'solo',name:'Solo'}],1,80,()=>.5,{tour:2})
  m.index=2;m.hole=jumps;m.phase='playing';m.tick=0
  const player=Object.assign(m.players[0],p,{shots:2})
  launch(player,-19,48)
  for(let i=0;i<5*HZ&&!player.reset;i++)step(m)
  assert(player.reset>0)
  while(player.reset)step(m)
  assert.deepEqual([player.x,player.y],c.checkpoints[1])
})
test('all three bot levels finish the first theme course',()=>{
  let seed=9
  const m=match([0,1,2].map(level=>({id:'b'+level,level})),1,80,
    ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),{tour:0,contacts:false})
  for(let n=0;n<14*90*HZ&&m.phase!=='finished';n++){
    if(m.phase==='break')nextHole(m)
    step(m)
  }
  assert.deepEqual(m.players.map(p=>p.cards.length),[14,14,14])
})
