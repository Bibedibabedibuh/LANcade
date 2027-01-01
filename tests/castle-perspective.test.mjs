import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mapFor,settings,buildSite,CELL} from '../app/public/castle/rules.js'
import {pick,boxHitsHero,portalPosition} from '../app/public/castle/selection.js'
import {dangerEdges} from '../app/public/castle/feedback.js'
import {Perspective,maxPitch} from '../app/public/castle/perspective.js'
import {cameraX,landscape,margin} from '../app/public/castle/landscape.js'
import {terrainFor} from '../app/public/castle/terrain.js'

for(const layout of settings.layout[1]){
 const map=mapFor(layout),{W,H}=map
 test('Bewaldete Berghänge und freie Portale am Kartenrand · '+layout,()=>{
  const {codes,stride}=terrainFor(landscape(map))
  const cam=new Perspective(map)
  for(const side of [-1,1]){
   const terrain=codes.filter((_,k)=>side<0?k%stride<margin/32:k%stride>=stride-margin/32)
   assert.ok(terrain.includes(7)&&terrain.includes(8))
   const portal=map.paths[side<0?0:1][0]
   const view={x:side*W*2,y:0,scale:.78,canvas:{width:1250,height:750}}
   const flat=(portal.x-cameraX(view.x,W,1250/view.scale))*view.scale+625
   cam.configure(view,maxPitch)
   const p=cam.project(portal.x,portal.y)
   for(const x of [flat,p.x])assert.ok(x>60&&x<1250-380-60,'Portal hinter dem HUD bei '+x)
  }
 })
 test('Auswahl und Burgwarnung bei maximaler Neigung auf Karte '+layout,()=>{
  const depth=new Perspective(map)
  const view={x:map.end.x,y:map.end.y,scale:1,canvas:{width:950,height:600},depth}
  const team={heroes:[],pets:[],mobs:[],buildings:[]}
  const select=(point,y)=>{
   view.x=point.x;view.y=point.y
   depth.configure(view,maxPitch)
   const pos=depth.project(point.x,point.y)
   return pick(team,map,depth.unproject(pos.x,pos.y+y*pos.k),new Map(),depth)
  }
  assert.equal(select(map.end,-110)?.kind,'castle')
  assert.deepEqual(dangerEdges(view,map.end),[])
  const portal=portalPosition(map,map.paths[0][0])
  assert.equal(select(portal,55)?.kind,'portal')
  assert.ok(dangerEdges(view,map.end).length)
  const hero={id:123,x:W/2,y:H/2}
  team.heroes.push(hero)
  assert.equal(select(hero,-6)?.kind,'heroes')
  const {x,y}=depth.project(hero.x,hero.y)
  assert.ok(boxHitsHero(hero,new Map(),{origin:depth.unproject(x-4,y-8),end:depth.unproject(x+4,y)},depth))
 })
 test('Kameraneigung und Mausklicks auf Karte '+layout,()=>{
  const cam=new Perspective(map)
  const cols=(W+2*margin)/16,rows=H/16
  const refined=cam.mesh.vertices.length/3-(cols+1)*(rows+1)
  assert.ok(refined>0&&refined<cols*rows)
  assert.equal(cam.mesh.indices.length,6*(cols*rows+refined))
  for(let n=(cols+1)*(rows+1)*3;n<cam.mesh.vertices.length;n+=3){
   const [x,y,z]=cam.mesh.vertices.subarray(n,n+3)
   assert.equal(cam.mesh.height(x,y),z)
  }
  for(const bridge of map.bridges)assert.equal(cam.mesh.height(bridge.x,bridge.y),6)
  for(const [width,height] of [[1100,720],[3440,1440],[780,2030]]){
   for(const pitch of [0,1,10,28,maxPitch])for(const scale of [.78,1.54]){
    for(const [x,y] of [[0,0],[W,H],[W/2,H/2],[W/2,H*.25],[W/2,H*.75]]){
     cam.configure({x,y,scale,canvas:{width,height}},pitch)
     assert.ok(cam.left>=-margin-1e-6&&cam.top>=-1e-6&&cam.left+cam.width<=W+margin+1e-6&&cam.top+cam.height<=H+1e-6)
     const back=cam.project(cam.x,cam.y-200,0),front=cam.project(cam.x,cam.y+200,0)
     if(pitch)assert.ok(front.k>back.k)
     else assert.equal(front.k,back.k)
     if(pitch===maxPitch){
      for(let x=CELL/2;x<W;x+=CELL)for(let y=CELL/2;y<H;y+=CELL){
       const pixel=cam.project(x,y)
       if(pixel.x<0||pixel.x>=width||pixel.y<0||pixel.y>=height)continue
       const site=buildSite(cam.unproject(Math.round(pixel.x),Math.round(pixel.y)))
       assert.deepEqual(site,{x,y})
      }
     }
     for(let i=0;i<=24;i++)for(let j=0;j<=32;j++){
      const u=i*width/24,v=j*height/32
      const p=cam.unproject(u,v)
      const q=cam.project(p.x,p.y)
      const error=Math.hypot(u-q.x,v-q.y)
      assert.ok(error<.5,'Trefferabweichung '+error+' px bei '+pitch+'°')
     }
    }
   }
  }
 })
}

