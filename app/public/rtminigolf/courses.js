import {examples,selection} from './workshop.js'
import {newCourts} from './blue-courses.js'

// Coordinates follow the inner rail on each 1672 × 941 paper landscape. 100 units = 1 m.
export const R=14, HZ=120, W=1672, H=941
const byPlan=new Map([...examples,...newCourts].map(c=>[c.plan,c]))
export const courses=selection.flatMap(({plans})=>plans.map(id=>byPlan.get(id)))
export const tours=[]
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const onMat=(c,p)=>!!c.mat&&Number.isFinite(p?.x)&&Number.isFinite(p.y)&&
  p.x>=c.mat.x&&p.x<=c.mat.x+c.mat.w&&p.y>=c.mat.y&&p.y<=c.mat.y+c.mat.h
function segment(x,y,u,v,water){
  const dx=u-x,dy=v-y
  return {x,y,u,v,dx,dy,len:dx*dx+dy*dy,water}
}
const intros=['Spiele vom Basar durch den Frachthafen bis zum Tresor. Triff dort zuerst einen der Schalter.',
  'Vom Mühlendorf zur Burg. Nutze das Gefälle und finde den richtigen Moment für die Fähre.',
  'Überquere den Mondsee, nutze die Runentore und springe über die Schluchten der Zitadelle.']
for(const [theme,{name,plans}] of selection.entries()){
  tours.push({name,intro:intros[theme],solo:true,cover:theme,holes:plans.map(id=>courses.findIndex(c=>c.plan===id))})
}
tours.push({name:'Mayhem Marathon',intro:'Alle 42 Bahnen in drei Welten.',cover:0,solo:true,holes:tours.flatMap(t=>t.holes)})
function openRail(c,line){
  const [x,y,u,v]=line
  const contains=(w,a,b)=>(a-w.x)*w.dy===(b-w.y)*w.dx&&
    (a-w.x)*(a-w.u)+(b-w.y)*(b-w.v)<=0
  const i=c.walls.findIndex(w=>!w.water&&contains(w,x,y)&&contains(w,u,v))
  if(i<0)throw new Error('Unbekannte Kante '+c.name)
  const w=c.walls[i],forward=w.dx*(u-x)+w.dy*(v-y)>0
  const [a,b,d,e]=forward?line:[u,v,x,y]
  const edge=segment(a,b,d,e,true)
  edge.pool=inPool(c,a,b)&&inPool(c,d,e)
  c.walls.splice(i,1,...[segment(w.x,w.y,a,b,false),edge,segment(d,e,w.u,w.v,false)].filter(s=>s.len))
  c.water.push(line)
}
export function inPool(c,x,y){
  if(!c.pool)return false
  const [left,top,right,,,bottom]=c.pool
  return x>=left&&x<=right&&y>=top&&y<=bottom
}
for(const c of courses){
  c.walls=c.water.map(line=>segment(...line,true))
  for(const line of c.edges){
    const obj=c.parts?.find(o=>o.loop===line)
    for(let k=0;k<line.length-2;k+=2){
      const w=segment(...line.slice(k,k+4),false)
      if(obj)w.obj=obj
      if(c.plan===33&&Math.abs(w.y-377.7)<5&&Math.abs(w.v-377.7)<5)w.cliff=true
      if(w.len)c.walls.push(w)
    }
  }
  for(const line of c.open??[])openRail(c,line)
  c.bins=new Map()
  for(const w of c.walls){
    for(let i=(Math.min(w.x,w.u)-R)>>6;i<=(Math.max(w.x,w.u)+R)>>6;i++){
      for(let j=(Math.min(w.y,w.v)-R)>>6;j<=(Math.max(w.y,w.v)+R)>>6;j++){
        const key=i+32*j
        if(!c.bins.has(key))c.bins.set(key,[])
        c.bins.get(key).push(w)
      }
    }
  }
}
export function near(c,p){return c.bins.get((p.x>>6)+32*(p.y>>6))||[]}
export function fraction(w,p){
  return clamp(((p.x-w.x)*w.dx+(p.y-w.y)*w.dy)/w.len,0,1)
}
export function zoneAt(hole,x,y){
  return courses[hole].zones?.find(z=>x>=z.x&&x<z.x+z.w&&y>=z.y&&y<z.y+z.h)
}
export function slope(hole,x,y,zone=zoneAt(hole,x,y)){
  if(zone?.ax!=null)return [zone.ax,zone.ay]
  return [0,0]
}
export function narrow(hole,p){
  if(courses[hole].mills?.some(m=>Math.abs(p.x-m.x)<82&&Math.abs(p.y-m.y)<44))return true
  const c=courses[hole],u=c.feature
  if(u&&Math.abs(u.x-p.x)<85&&Math.abs(u.y-p.y)<(u.span??u.r??0)+25)return true
  if(c.channels?.some(q=>distance(q.out,p)<65))return true
  if(courses[hole].open)return courses[hole].walls.some(w=>w.water&&
    Math.hypot(w.x+w.dx*fraction(w,p)-p.x,w.y+w.dy*fraction(w,p)-p.y)<90)
  return false
}
