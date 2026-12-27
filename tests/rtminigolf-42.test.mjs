import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {courses,tours,HZ} from '../app/public/rtminigolf/courses.js'
import {selection} from '../app/public/rtminigolf/workshop.js'
import {slopeSigns} from '../app/public/rtminigolf/blue-art.js'
import {wakeOnSurface,ground,pose,hatch,onTrack,cover} from '../app/public/rtminigolf/blue-motion.js'
import {launch,fly,cup} from '../app/public/rtminigolf/flight.js'
import {remaining} from '../app/games/rtminigolf/routes.mjs'
import {match,step,nextHole} from '../app/games/rtminigolf/match.mjs'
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
    if(e==='water'||e==='fall')break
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
  const ride=fire(39,46,480)
  assert.deepEqual(ride.events,['load','exit'])
  assert(Math.abs(ride.p.x-1092.15)<.01)
  assert.equal(ride.p.vx,0)
  assert.deepEqual(fire(39,75).events,['water'])
  assert.deepEqual(fire(39,75,280).events,['water'])
  assert.deepEqual(fire(24,57,370).events,['load','exit'])
  assert(wakeOnSurface(courses[hole(24)],{...xy(224,204),shots:1},0))
  assert.deepEqual(fire(20,85).events,['cup'])
  assert.deepEqual(fire(20,85,130).events,['fall'])
})
test('hatch hinges, releases a resting ball, and uses the water delay but always resets to the tee',()=>{
  const m=match([{id:'test'}],1,80,Math.random,{tour:marathon})
  const c=courses[m.hole=hole(20)],door=c.parts.find(o=>o.k==='c'),p=m.players[0]
  m.tick=239
  Object.assign(p,{x:door.x,y:door.y,shots:2,safe:xy(160,132)})
  step(m)
  assert.equal(p.reset,0)
  assert(hatch(door,264)>0&&hatch(door,264)<1)
  step(m)
  assert.equal(p.reset,m.tick+144)
  assert.equal(m.events.at(-1).type,'fall')
  for(let n=0;n<144;n++)step(m)
  assert.deepEqual([p.x,p.y],c.tee)
  assert.deepEqual([p.shots,p.splashes,p.reset,m.waters],[2,0,0,0])
})
test('valley accelerates on entry and brakes on exit only on the middle route',()=>{
  const force=(x,y)=>{
    const p={...xy(x,y),vx:0,vy:0}
    ground(courses[hole(4)],p)
    return p.vx
  }
  assert(force(177,132)>0&&force(312,132)<0)
  for(const y of [58,202])assert.equal(force(177,y),0)
})
test('all roadside indicators clear the fairway and the outer rail',()=>{
  for(const c of courses.filter(c=>c.parts))for(const s of slopeSigns(c)){
    assert(!onTrack(c,s),c.name)
    const w=s.size*(s.k==='h'?46:50),h=s.size*(s.k==='h'?21:27)
    for(const l of c.edges.slice(0,c.land))for(let i=2;i<l.length;i+=2){
      const dx=l[i]-l[i-2],dy=l[i+1]-l[i-1],steps=Math.ceil(Math.hypot(dx,dy))||1
      for(let j=0;j<=steps;j++){
        const x=Math.abs(s.x-l[i-2]-dx*j/steps),y=Math.abs(s.y-l[i-1]-dy*j/steps)
        assert(Math.hypot(Math.max(0,x-w),Math.max(0,y-h))>14,c.name)
      }
    }
  }
})
test('ice, grass and sand have their full effect at the core with a softer outer edge',()=>{
  for(const c of courses)for(const o of c.parts??[]){
    if(!'izs'.includes(o.k))continue
    const drag=x=>ground(c,{x:o.x+x*Math.cos(o.a),y:o.y+x*Math.sin(o.a),vx:0,vy:0})
    assert.equal(drag(0),{i:96,z:740,s:960}[o.k])
    const x=Array.from({length:75},(_,n)=>o.w*n/100).find(x=>cover(o,x,0)>.2&&cover(o,x,0)<.8)
    assert(Math.abs(drag(x)-240)<Math.abs(drag(0)-240)&&drag(x)!==240)
    if(o.k==='s')assert.equal(cover(o,o.w*.8,0),0)
  }
})
test('circular hollows brake equally on both axes and leave their former corners clear',()=>{
  for(const id of [18,45,22,26]){
    const c=courses[hole(id)],f=c.parts.find(o=>o.k==='f')
    const drag=(x,y)=>ground(c,{x:f.x+x*f.r,y:f.y+y*f.r,vx:0,vy:0})
    assert.equal(drag(.95,0),1200)
    assert.equal(drag(0,.95),1200)
    assert.equal(drag(.8,.8),240)
  }
})
test('platforms rise in the middle of the original path and land flush at the docks',()=>{
  for(const id of [24,39])for(const {platform:o} of courses[hole(id)].channels){
    const mid=pose(o,45*o.period)
    assert(mid.z>0&&mid.scale>1)
    assert(Math.abs(mid.x-(o.x+o.u)/2)<.01&&Math.abs(mid.y-(o.y+o.v)/2)<.01)
    for(const n of [0,60,120])assert.equal(pose(o,n*o.period).scale,1)
  }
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
  for(let n=0;n<500000&&m.phase!=='finished';n++){
    if(m.phase==='break')nextHole(m)
    step(m)
  }
  assert.equal(m.phase,'finished')
  for(const p of m.players){
    assert.equal(p.cards.length,42)
    assert(p.cards.every(c=>Number.isFinite(c.rest)&&Number.isFinite(c.ticks)))
  }
  assert.deepEqual(m.players[2].cards.flatMap((c,i)=>c.holed?[]:[courses[tours[marathon].holes[i]].name]),[])
})
