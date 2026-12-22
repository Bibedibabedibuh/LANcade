import {range} from '../../public/castle/rules.js'

// Shared sight lasts only as long as a source covers the area.
export class Vision{
 constructor(map){
  this.map=map
  this.circles=[]
 }
 refresh(t){
  const circles=[]
  const add=({x,y},r)=>circles.push([Math.round(x),Math.round(y),Math.ceil(r)])
  add(this.map.end,360)
  for(const h of t.heroes)if(!h.dead)add(h,Math.max(360,h.range+48))
  for(const p of t.pets)if(p.life||p.hp>0)add(p,190)
  for(const b of t.buildings)if(!b.time)add(b,b.k===8?range(b,t):Math.max(200,range(b,t)+48))
  this.circles=circles
 }
 sees(p){
  return this.circles.some(([x,y,r])=>(p.x-x)**2+(p.y-y)**2<=r*r)
 }
 snapshot(t){
  this.refresh(t)
  return {width:this.map.W,height:this.map.H,circles:this.circles}
 }
}
