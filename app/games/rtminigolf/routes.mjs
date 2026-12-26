import {courses,distance,R} from '../../public/rtminigolf/courses.js'

// Visibility graph of the painted shorelines, including the island and the
// freestanding bumper. Paths can graze corners, but never cut across a cove.
function visible(c,a,b){
  const u=b.x-a.x,v=b.y-a.y
  for(const w of c.walls){
    const den=u*w.dy-v*w.dx
    if(!den)continue
    const x=w.x-a.x,y=w.y-a.y,s=(x*v-y*u)/den
    if(s<0||s>1)continue
    const t=(x*w.dy-y*w.dx)/den
    if(t>0&&t<1)return false
  }
  return true
}
function inside(c,x,y){
  let on=false
  for(const w of c.walls)if((w.y>y)!==(w.v>y)&&x<w.x+(y-w.y)*w.dx/w.dy)on=!on
  return on
}
function graph(c){
  const [x,y]=c.cup,nodes=[{x,y,d:0}]
  const corners=new Map()
  for(const w of c.walls){
    const l=Math.sqrt(w.len)
    for(const [x,y,sign] of [[w.x,w.y,1],[w.u,w.v,-1]]){
      const key=x+':'+y
      if(!corners.has(key))corners.set(key,{x,y,u:0,v:0})
      const a=corners.get(key)
      a.u+=sign*w.dx/l;a.v+=sign*w.dy/l
    }
  }
  for(const {x,y,u,v} of corners.values()){
    const n=Math.hypot(u,v)
    if(n<.001||inside(c,x+u/n,y+v/n))continue
    nodes.push({x:x-.01*u/n,y:y-.01*v/n,d:Infinity})
  }
  if(c.scene!=null){
    for(const [x,y] of c.routes)nodes.push({x,y,d:Infinity})
  }
  // Dijkstra runs backwards from the cup. Never link the two docks by line of sight.
  for(const ch of c.channels??[]){
    const entry={x:ch.x,y:ch.y,d:Infinity}
    nodes.push(entry,{...ch.out,d:Infinity,entry})
  }
  const unseen=new Set(nodes)
  while(unseen.size){
    const p=[...unseen].reduce((a,b)=>a.d<b.d?a:b)
    unseen.delete(p)
    if(p.entry)p.entry.d=Math.min(p.entry.d,p.d+distance(p,p.entry))
    for(const q of unseen)if(p.d+distance(p,q)<q.d&&visible(c,p,q))q.d=p.d+distance(p,q)
  }
  return nodes.sort((a,b)=>a.d-b.d)
}
const paths=courses.map(graph)
export function remaining(hole,p){
  if(p.convey)return Math.round(distance(p,p.convey)+remaining(hole,{x:p.convey.x,y:p.convey.y}))
  if(p.ride){
    const [,,x,y]=courses[hole].feature.curve
    return Math.round(distance(p,{x,y})+remaining(hole,{x,y}))
  }
  if(p.transit){
    const out=courses[hole].channels[p.transit.index].out
    return Math.round(distance(p,out)+remaining(hole,out))
  }
  let best=Infinity
  for(const q of paths[hole]){
    if(q.d>best)break
    const length=q.d+distance(p,q)
    if(length<best&&visible(courses[hole],p,q))best=length
  }
  return Math.round(best)
}
export function targets(hole,p){
  const c=courses[hole],goals=[c.cup,...c.routes].map(([x,y])=>({x,y}))
  const useful=goals.filter(q=>distance(p,q)>R&&visible(c,p,q))
  return useful.sort((a,b)=>remaining(hole,a)-remaining(hole,b))
}
