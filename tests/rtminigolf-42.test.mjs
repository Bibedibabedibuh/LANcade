import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {courses,tours,HZ} from '../app/public/rtminigolf/courses.js'
import {selection} from '../app/public/rtminigolf/workshop.js'
import {wakeOnSurface} from '../app/public/rtminigolf/blue-motion.js'
import {launch,fly,cup} from '../app/public/rtminigolf/flight.js'
import {remaining} from '../app/games/rtminigolf/routes.mjs'
import {match,step} from '../app/games/rtminigolf/match.mjs'
const hole=id=>courses.findIndex(c=>c.plan===id)
const xy=(x,y)=>({x:68+x*3.2,y:54.5+y*3.2})
const marathon=tours.findIndex(t=>t.name==='Mayhem Marathon')
test('all selected workshop IDs, exact tees, cups, obstacle parameters and order',()=>{
  const svg=readFileSync(new URL('../docs/Minigolf-Mayhem-Werkstatt.html',import.meta.url),'utf8')
  const rows=svg.split('const catalog=`')[1].split('`.split')[0].trim().split(/\r?\n/)
  const all=[]
  for(const [theme,{name,plans}] of selection.entries()){
    const tour=tours.find(t=>t.name===name)
    assert.equal(tour.holes.length,14)
    all.push(...tour.holes)
    assert.deepEqual(tour.holes.map(h=>courses[h].plan),plans)
    for(const h of tour.holes){
      const c=courses[h],row=rows[c.plan-1].split('|')
      const [x,y,a,b]=row[3].split(' ').map(Number)
      assert.equal(c.theme,theme)
      assert.equal(c.name,row[0]);assert.equal(c.par,+row[2])
      assert.deepEqual(c.tee,Object.values(xy(x,y)))
      assert.deepEqual(c.cup,Object.values(xy(a,b)))
      assert(Number.isFinite(remaining(h,xy(x,y))))
      if(c.parts){
        assert.deepEqual(c.parts.map(o=>o.k),row[5].split(';').map(o=>o[0]))
        assert.equal(c.tip,row[9]);assert.equal(c.miss,row[10])
      }
      assert.equal(readFileSync(new URL('../app/public/rtminigolf/site'+c.scene+'.webp',import.meta.url)).toString('ascii',8,12),'WEBP')
    }
  }
  assert.equal(new Set(all).size,42)
  assert.deepEqual(tours[marathon].holes,all)
})
function fire(id,power,t=0,angle=0,pos={}){
  const h=hole(id),c=courses[h],p={x:c.tee[0],y:c.tee[1],...pos},events=[]
  launch(p,angle,power)
  for(let n=1;n<10*HZ&&p.rolling;n++){
    const e=fly(p,h,false,t+n)
    if(e)events.push(e)
    if(e==='water')break
    if(cup(p,h)==='cup'){events.push('cup');break}
  }
  return {events,p}
}
test('double jump chains, low shots bounce and the angled window limits height',()=>{
  assert.deepEqual(fire(44,70).events,['jump','land','ring','jump','land','cup'])
  assert.deepEqual(fire(44,60).events,['jump','water'])
  assert.deepEqual(fire(30,95).events,['jump','land','cup'])
  assert(fire(30,80).p.x<xy(230,0).x)
  for(const [power,expected] of [[75,'water'],[85,'land'],[100,'water']]){
    assert.equal(fire(34,power,0,-33,xy(127,205)).events.at(-1),expected)
  }
})
test('paired tunnels, timed bridge, ferry, elevator and trapdoor',()=>{
  assert.deepEqual(fire(8,85).events,['tunnel','exit'])
  assert.deepEqual(fire(25,85).events,['cup'])
  assert.deepEqual(fire(25,85,130).events,['water'])
  assert.deepEqual(fire(39,75).events,['load','exit'])
  assert.deepEqual(fire(39,75,280).events,['water'])
  assert.deepEqual(fire(24,57,370).events,['load','exit'])
  assert(wakeOnSurface(courses[hole(24)],{...xy(224,204),shots:1},0))
  assert.deepEqual(fire(20,85).events,['cup'])
  assert.deepEqual(fire(20,85,130).events,['load','unload'])
  assert.equal(fire(20,85,130).p.y,xy(244,209).y)
})
test('both switches unlock only the player touching one',()=>{
  for(const y of [51,210])assert(fire(47,10,0,0,xy(195,y)).p.lit)
  const pos=xy(282,135)
  assert(fire(47,50,0,0,pos).events.includes('blocked'))
  assert(!fire(47,50,0,0,{...pos,lit:true}).events.includes('blocked'))
  assert(fire(47,50,0,0,pos).events.includes('blocked'))
})
test('42-hole marathon with all bot levels, finite rankings and every cup reachable',()=>{
  let seed=9
  const m=match([0,1,2].map(level=>({id:'b'+level,level})),1,80,
    ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),{tour:marathon,contacts:false})
  for(let n=0;n<500000&&m.phase!=='finished';n++)step(m)
  assert.equal(m.phase,'finished')
  for(const p of m.players){
    assert.equal(p.cards.length,42)
    assert(p.cards.every(c=>Number.isFinite(c.rest)&&Number.isFinite(c.ticks)))
  }
  assert.deepEqual(m.players[2].cards.flatMap((c,i)=>c.holed?[]:[courses[tours[marathon].holes[i]].name]),[])
})
