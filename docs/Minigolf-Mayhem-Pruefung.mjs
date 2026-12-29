// Aus dem Projektstamm mit node docs/Minigolf-Mayhem-Pruefung.mjs starten.
// Ergänzt die Testbahnen nur im Speicher des separaten Node-Prozesses.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {courses, HZ, R, onMat} from '../app/public/rtminigolf/courses.js'
import {step} from './Minigolf-Mayhem-Labor.mjs'
import {launch, fly, cup} from '../app/public/rtminigolf/flight.js'
const html=readFileSync(new URL('./Minigolf-Mayhem-Atlas.html',import.meta.url),'utf8')
const plans=JSON.parse(html.split('<script id="data" type="application/json">')[1].split('</script>')[0])
assert.equal(plans.length,27)
assert.equal(HZ,120)
function compile(c){
  const walls=[]
  for(const e of c.edges)for(let i=0;i<e.length-2;i+=2){
    const [x,y,u,v]=e.slice(i,i+4),dx=u-x,dy=v-y
    const water=c.open.some(([a,b,d,f])=>x===a&&y===b&&u===d&&v===f||u===a&&v===b&&x===d&&y===f)
    walls.push({x,y,u,v,dx,dy,len:dx*dx+dy*dy,water,pool:water&&!!c.pool})
  }
  assert.equal(walls.filter(w=>w.water).length,c.open.length)
  // Derselbe Satz kurzer Kanten in jeder Zelle genügt für den Offline-Test.
  return courses.push({...c,walls,bins:{get:()=>walls}})-1
}
function inside(x,y,e){
  let odd=false
  for(let i=0;i<e.length-2;i+=2){
    const [a,b,u,v]=e.slice(i,i+4)
    if((b>y)!==(v>y)&&x<a+(u-a)*(y-b)/(v-b))odd=!odd
  }
  return odd
}
function replay(o,hole,index,da=0,dp=0,start=0,check=false){
  const {c}=o
  let [x,y]=o.starts[index],tick=start
  const p={x,y,z:0},line=o.lines[index]
  assert(onMat(c,p))
  for(const [j,r] of line.entries()){
    if(r.power+dp>100||r.power+dp<3)return false
    launch(p,r.a+da,r.power+dp)
    const effects=[]
    let k=0,hit=false
    for(;k<1400&&p.rolling;k++){
      const e=step(fly,c,p,hole,tick++)
      if(e)effects.push(e)
      if(e==='blocked'||e==='water'||e==='blade')return false
      if(check&&!p.transit){
        assert(c.edges.slice(0,o.land).some(e=>inside(p.x,p.y,e)),o.id+' außerhalb der Bahn')
      }
      if(cup(p,hole)==='cup'){hit=true;break}
    }
    if(check){
      assert.deepEqual(effects,r.effects,'Ereignisse auf Bahn '+o.id)
      assert(Math.hypot(p.x-r.x,p.y-r.y)<.2,'Endpunkt auf Bahn '+o.id)
      assert.equal(hit,j===line.length-1)
    }
    if(hit)return j===line.length-1
    tick+=64
  }
  return false
}
let n=0,shots=0,aces=0
for(const [i,o] of plans.entries()){
  assert.equal(o.id,i+1)
  const hole=compile(o.c)
  const {x,y,w,h}=o.c.mat
  for(const a of [x,x+w])for(const b of [y,y+h]){
    assert(inside(a,b,o.c.edges[0]),o.id+' Matte außerhalb')
    for(const s of courses[hole].walls){
      const t=Math.max(0,Math.min(1,((a-s.x)*s.dx+(b-s.y)*s.dy)/s.len))
      assert(Math.hypot(a-s.x-t*s.dx,b-s.y-t*s.dy)>=R,o.id+' Matte an Bande')
    }
  }
  for(const [j,line] of o.lines.entries()){
    assert(replay(o,hole,j,0,0,0,true),o.id+' / '+j)
    n++;shots+=line.length
    if(line.length===1)aces++
  }
  if(o.lines[1].length===1){
    const r=o.lines[1][0],wins=[]
    for(let power=3;power<=100;power++)if(replay(o,hole,1,0,power-r.power))wins.push(power)
    console.log(o.id,o.c.name,'Ass bei fester Richtung und Startphase',wins.join(','))
  }
  if(o.c.mills.length||['tide','jaw','shutter'].includes(o.c.lab?.kind)){
    let wins=0
    for(let tick=0;tick<40*HZ;tick+=12)if(replay(o,hole,1,0,0,tick))wins++
    console.log(o.id,'Kurzroute bei wechselnder Startphase',wins+'/400')
  }
}
console.log(n+' Wege, '+shots+' Schläge, '+aces+' Asse. Keine voraktivierte Weiche.')

