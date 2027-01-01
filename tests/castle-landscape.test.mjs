import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {scatter,simplex,surfaceMap,trackSamples} from '../app/public/castle/wilds.js'
import {terrainFor} from '../app/public/castle/terrain.js'
import {mapFor,settings,waveTicks} from '../app/public/castle/rules.js'
import {surfaceWeather} from '../app/public/castle/weather.js'
import {motifs} from '../app/public/castle/wild-art.js'

test('Deterministische Vegetationsinseln, Abstand und kontinuierliche Übergänge',()=>{
 const points=seed=>{
  const list=[]
  scatter(580,380,21,seed,(x,y)=>list.push([x,y]))
  return list
 }
 const list=points(18)
 assert.ok(list.length>100)
 assert.deepEqual(list,points(18))
 assert.notDeepEqual(list,points(22))
 for(const [i,[x,y]] of list.entries()){
  assert.ok(Math.abs(simplex(x,y)-simplex(x+.00001,y+.00001))<.001)
  for(const [a,b] of list.slice(i+1))assert.ok(Math.hypot(x-a,y-b)>19.5)
 }
 assert.equal(motifs.length*6,78)
})
test('Fahrspuren folgen den Kurven und werden auf gemeinsamen Wegen nur einmal gezeichnet',()=>{
 const route=[{x:0,y:0},{x:0,y:80},{x:80,y:80}]
 const samples=[]
 trackSamples([route,route],(x,y,a)=>samples.push({x,y,a}))
 assert.equal(samples.length,40)
 assert.equal(samples[0].a,Math.PI/2)
 assert.equal(samples[20].a,Math.PI/4)
 assert.equal(samples.at(-1).a,0)
})
test('Felsenpass · Normalen und Materialwerte sind reproduzierbar und ändern keine Geländegrenze',()=>{
 const map=mapFor(8),before=terrainFor(map).codes.slice()
 const paint=()=>surfaceMap(map,new Uint8ClampedArray(map.W*map.H/4))
 const atlas=paint()
 assert.deepEqual(atlas,paint())
 assert.deepEqual(terrainFor(map).codes,before)
 const gloss=new Set(),normals=new Set()
 for(let i=0;i<atlas.length;i+=4){
  gloss.add(atlas[i+2])
  normals.add(atlas[i]*256+atlas[i+1])
  assert.ok((atlas[i]-128)**2+(atlas[i+1]-128)**2<130**2)
 }
 for(const v of [18,32,47,97,126,221,242])assert.ok(gloss.has(v),'Material '+v)
 assert.ok(normals.size>100)
})
test('Schnee bleibt im Frostpass, Gewitter und reduzierte Bewegung beachten die Wetterfront',()=>{
 for(let land=0;land<settings.land[1].length;land++){
  const image=readFileSync(new URL('../app/public/castle/art/canopy-'+land+'.png',import.meta.url))
  assert.equal(image.readUInt32BE(16),768)
  assert.equal(image.readUInt32BE(20),816)
  const v={config:{land,wait:10},state:{tick:765,wave:2},reduced:{matches:false}}
  const status=surfaceWeather(v)
  assert.equal(status.snow,land===1?1:0)
  assert.equal(status.rain,land===0?1:0)
  assert.equal(status.flash>0,land===0)
  v.reduced.matches=true
  assert.equal(surfaceWeather(v).flash,0)
  v.state.wave=3
  v.state.tick=100+waveTicks*2+25
  const mid=surfaceWeather(v)
  assert.equal(mid.snow,status.snow*.5)
  assert.equal(mid.rain,status.rain*.5)
  v.state.tick+=25
  assert.equal(surfaceWeather(v).rain+surfaceWeather(v).snow,0)
 }
})

