import test from 'node:test'
import assert from 'node:assert/strict'
import {GraphicsQuality} from '../app/public/castle/quality.js'
import {openWater} from '../app/public/castle/water-detail.js'
import {mapFor,mapLand,settings} from '../app/public/castle/rules.js'
import {terrainFor} from '../app/public/castle/terrain.js'

test('Grafikautomatik reagiert gedämpft und ignoriert Pausen und einzelne Aussetzer',()=>{
 const g=new GraphicsQuality()
 const frames=(n,ms)=>{for(let i=0;i<n;i++)g.sample(ms)}
 g.set('auto')
 frames(600,180);frames(1,70);frames(89,16)
 assert.equal(g.level,2)
 frames(90,33);assert.equal(g.level,1)
 frames(90,33);assert.equal(g.level,0)
 frames(449,16);assert.equal(g.level,0)
 frames(1,16);assert.equal(g.level,1)
 frames(450,16);assert.equal(g.level,2)
 for(const [i,mode] of ['low','medium','high'].entries()){
  g.set(mode);frames(600,16);frames(600,35)
  assert.equal(g.level,i)
 }
 g.set('unknown')
 assert.equal(g.mode,'auto')
})

for(const id of settings.layout[1])test('Wasserreflexe liegen auf freien Wasserzellen · '+id,()=>{
 const map=mapFor(id,mapLand(id)),{codes,stride}=terrainFor(map),water=openWater(map)
 let count=0
 for(let y=16;y<map.H;y+=32)for(let x=16;x<map.W;x+=32){
  if(!water.contains(x,y))continue
  const k=Math.floor(y/32)*stride+Math.floor(x/32)
  assert.ok([k,k+1,k+stride,k+stride+1].every(i=>codes[i]<=2))
  for(const b of map.bridges)assert.ok(Math.abs(x-b.x)>=b.halfWidth+32||Math.abs(y-b.y)>=b.halfLength+16)
  count++
 }
 assert.ok(!water.contains(-1,0)&&!water.contains(map.W,map.H))
 if(id===8)assert.ok(count>0)
})
