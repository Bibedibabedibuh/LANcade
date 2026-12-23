import {test} from 'node:test'
import assert from 'node:assert/strict'
import {heightMesh} from '../app/public/castle/perspective.js'
import {mapFor,settings} from '../app/public/castle/rules.js'
import {terrainFor} from '../app/public/castle/terrain.js'
import {glide,cameraMotion,shakeOffset} from '../app/public/castle/camera-motion.js'
import {flightPosition} from '../app/public/castle/projectiles.js'
import {airborne,bounce,heavy} from '../app/public/castle/air.js'
import {dusk} from '../app/public/castle/lighting.js'

for(const layout of settings.layout[1]){
 test('Relief und Brückenflanken · '+layout,()=>{
  const map=mapFor(layout),{height}=heightMesh(map),{stride,codes}=terrainFor(map)
  for(const b of map.bridges){
   const deck=height(b.x,b.y)
   for(const sign of [-1,1]){
    assert.equal(height(b.x+b.halfWidth*sign,b.y),deck)
    assert.ok(height(b.x+(b.halfWidth+16)*sign,b.y)<deck-8)
   }
  }
  const byType=Array.from({length:9},()=>[])
  codes.forEach((v,k)=>{
   const x=(k%stride)*32,y=Math.floor(k/stride)*32
   if((map.relief[k]&7)===2&&!map.bridges.some(b=>Math.abs(b.y-y)<=b.halfLength))byType[v].push(height(x,y))
  })
  assert.ok(Math.max(...byType[3])<Math.min(...byType[6]))
  assert.ok(Math.max(...byType[6])-Math.min(...byType[6])>3)
  assert.ok(Math.max(...byType[7])>12)
 })
}
test('Pfeil und Kugel beschreiben einen Bogen mit unverändertem Start- und Treffzeitpunkt',()=>{
 for(const projectile of ['shell','arrow']){
  const p={projectile,windup:1,age:0,steps:4,x:0,y:0,to:{x:240,y:0},height:12,endHeight:12}
  const at=t=>flightPosition({...p,age:t},0)
  assert.equal(at(0),null)
  assert.equal(at(1).height,12)
  assert.equal(at(5).height,12)
  assert.ok(at(3).height>24)
  assert.ok(at(1).angle<0&&at(5).angle>0)
  assert.equal(at(5).x,p.to.x)
 }
})
test('Abpraller auf einer Böschung verlieren Höhe und erreichen ihr Ziel',()=>{
 const mesh={height:(x,y)=>x*.25+y*.125}
 const point=t=>bounce(mesh,0,0,100,30,40,t)
 assert.ok(point(.35).lift>35)
 assert.equal(point(.73).lift,0)
 assert.ok(point(.84).lift>0&&point(.84).lift<8)
 assert.deepEqual(point(1),{x:100,y:30,lift:0,f:1})
 assert.equal(airborne({left:0,top:0,scale:1},0,75,35).y,40)
})
test('Doppeltes Scrolltempo per Maus und Pfeiltasten, auch diagonal und bei Zoom',()=>{
 const view={x:0,y:0,vx:0,vy:0,keys:new Set(),scale:1.5,reduced:{matches:true}}
 for(const speed of [360,680,1080]){
  cameraMotion(view,.05,{x:speed,y:0})
  assert.equal(view.vx*view.scale,2*speed)
 }
 view.keys.add('ArrowUp')
 view.keys.add('ArrowRight')
 cameraMotion(view,.05,null)
 assert.equal(view.vx,-view.vy)
 assert.ok(Math.abs(Math.hypot(view.vx,view.vy)-1260)<1e-6)
})
test('Kamerafahrt, manuelle Übernahme, Ausrollen und weicher Übergang zur Draufsicht',()=>{
 const view={x:150,y:600,keys:new Set(),scale:1,pitch:28,targetPitch:0,reduced:{matches:false}}
 glide(view,{x:180,y:1000},true)
 cameraMotion(view,.05,null)
 assert.ok(view.y>580&&view.y<582&&view.pitch<28&&view.pitch>0)
 cameraMotion(view,.05,{x:500,y:0})
 assert.equal(view.travel,null)
 const speed=view.vx
 assert.ok(Math.abs(speed-1000*(1-Math.exp(-.05*14)))<1e-6)
 cameraMotion(view,.05,{x:500,y:0})
 assert.ok(view.vx>speed)
 cameraMotion(view,.05,null)
 assert.ok(view.vx>0&&view.vx<speed)
 for(let i=0;i<20;i++)cameraMotion(view,.05,null)
 assert.equal(view.vx,0)
 assert.equal(view.pitch,0)
 glide(view,{x:600,y:3000})
 for(let i=0;i<40;i++)cameraMotion(view,.05,null)
 assert.equal(view.y,3000)
 assert.equal(view.x,600)
})
test('Kurzes Beben nur bei starken Explosionen und ohne Bewegungsreduktion',()=>{
 assert.ok(heavy({projectile:'shell'}))
 assert.ok(!heavy({projectile:'arrow'}))
 const v={shake:{start:10,size:3},reduced:{matches:false}}
 assert.ok(Math.abs(shakeOffset(v,50).x)<3)
 assert.equal(shakeOffset(v,320),undefined)
 v.reduced.matches=true
 assert.equal(shakeOffset(v,50),undefined)
 assert.equal(dusk(0),0)
 assert.equal(dusk(1240),1)
})
