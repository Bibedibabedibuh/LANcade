import {shortLabel} from '../bot-label.js'
import {plots} from './plots.js'
import {blueprint,populate} from './districts.js'
export const names=['Kranfüchse','Glutgießer']
export const neutral=12
export const landscapes=['desert','forest','snow']
// All seats, spectators and late joiners derive the same light and fronts
// from the match clock. A complete day takes four minutes at 20 Hz.
export function conditions(tick,cycle,weather,weatherSeed=0,landscape){
 const t=Math.max(0,tick)/20
 const angle=t*Math.PI/120
 const altitude=cycle?Math.cos(angle):1
 const blend=v=>{const x=clamp(v,0,1);return x*x*(3-2*x)}
 // One front per 80 seconds. Keep both five-second fades inside the
 // 24–34 second window so there are at least 37 fully clear seconds between fronts.
 let storm=0,flash=0,thunder=null
 if(weather){
  const block=Math.floor(t/80)
  const start=15+(weatherSeed+block*block)%10
  const duration=24+(Math.floor(weatherSeed/10)+7*block)%11
  const age=t%80-start
  storm=blend(Math.min(age,duration-age)/5)
  // One distant strike on two of every three rain fronts. Leave time
  // for the roll to finish before the rain recedes, even on short fronts.
  if(landscape==='forest'&&storm===1&&(weatherSeed+block)%3!==2){
   const strike=6+(weatherSeed*13+block*7)%(duration-16)
   const delay=.9+.1*((weatherSeed+block*5)%14)
   const since=age-strike
   if(since>=0){
    flash=1-blend((since-.07)/.38)
    if(since>=delay&&since<delay+.7)thunder=block
   }
  }
 }
 return {
  night:blend((.3-altitude)/.8),
  twilight:1-blend(Math.abs(altitude)/.6),
  sun:cycle?Math.sin(angle):0,
  storm,flash,thunder
 }
}
export const colors=['#15e1da','#ff842d','#cc85ff','#a5ef35','#ff4862','#519dff','#ffe052','#ff86cd','#50eb92','#bc9c74','#92b4cf','#fdf8ee','#b7af97']
export const teamName=i=>names[i]??'Team '+(i+1)
export function startingOrder(players,mode,rotation){
 const list=players.slice()
 if(mode==='teams'&&list.length>=3)list.sort((a,b)=>a.team-b.team)
 if(list.length)list.push(...list.splice(0,rotation%list.length))
 return list
}
export const badge=(p,seat=p.seat)=>(seat+1)+' '+shortLabel(p.name,p.bot!=null,3).toUpperCase()
// World coordinates in metres. Shared by simulation, mesh, picking and minimap.
export const types=[
 // Name, Bauzeit, Leben, Tempo, Reichweite, Schaden, Nachladezeit in Schritten
 ['Schützentrupp',12,105,4.6,7,10,14,'Infanterie · besetzt freie MG-Buggys'],
 ['Flammenwerfer',20,130,4,5,25,15,'Infanterie · hoher Schaden auf kurze Distanz'],
 ['MG-Buggy',18,175,7,9,13,13,'Schnelles Fahrzeug mit Maschinengewehr'],
 ['Reparaturwagen',22,160,5,6,-13,12,'Repariert Fahrzeuge und Gebäude automatisch'],
 ['Kampfpanzer',30,370,3.8,13,65,41,'Schwere Kanone · feuert über Hindernisse']
].map(([name,time,hp,speed,range,damage,reload,role],k)=>({name,time,hp,speed,range,damage,reload,role,k}))
export const builds={hq:[0],press:[0,1],garage:[2,3],mill:[4],crane:[]}
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
export function targetPoint(v){
 return v.kind?{x:v.x+(v.dx||0),y:v.y+v.offset}:v
}

export const capacity=12,endingMs=4200
const fields=new Map()
export function fieldFor(count=2){
 // Empty lobbies and a single waiting player preview the duel.
 count=Math.max(2,count)
 if(!fields.has(count))fields.set(count,harbor(plots[count]))
 return fields.get(count)
}
export const {map,rx,ry,lanes,yards,sites,road,land,clear,isClear}=fieldFor()

function harbor(coords){
 const plan=blueprint(coords)
 populate(plan)
 const {lanes,yards,sites,ground}=plan
 // Bucket the road segments and obstacles for the path grids and movement.
 const cell=(x,y)=>Math.floor(x/16)+128*Math.floor(y/16)
 function buckets(items,bounds){
  const grid=new Map()
  for(const item of items){
   const [x0,y0,x1,y1]=bounds(item)
   for(let x=Math.floor(x0/16);x<=Math.floor(x1/16);x++)for(let y=Math.floor(y0/16);y<=Math.floor(y1/16);y++){
    const key=x+128*y
    if(!grid.has(key))grid.set(key,[])
    grid.get(key).push(item)
   }
  }
  return grid
 }
 const asphalt=buckets(lanes,([a,b,c,d])=>[Math.min(a,c)-4,Math.min(b,d)-4,Math.max(a,c)+4,Math.max(b,d)+4])
 const road=(x,y,foot=true)=>!!asphalt.get(cell(x,y))?.some(([a,b,c,d,w,walk])=>{
  if(walk&&!foot)return false
  const dx=c-a,dy=d-b,p=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy),0,1)
  return (x-a-p*dx)**2+(y-b-p*dy)**2<=w*w/4
 })
 const land=(x,y,foot=true)=>ground(x,y)||road(x,y,foot)
 const blocks=[...yards,...sites.filter(s=>s.kind!=='crane').map(s=>({...targetPoint(s),w:s.kind==='mill'?4:3,h:3}))]
 const cover=buckets(blocks,o=>[o.x-o.w,o.y-o.h,o.x+o.w,o.y+o.h])
 const clear=(x,y,foot=false)=>land(x,y,foot)&&!cover.get(cell(x,y))?.some(o=>Math.abs(x-o.x)<=o.w&&Math.abs(y-o.y)<=o.h)
 const isClear=(x,y,foot)=>clear(x,y,foot)&&(foot||clear(x-1,y-1)&&clear(x+1,y-1)&&clear(x-1,y+1)&&clear(x+1,y+1))
 return {...plan,extra:0,land,road,clear,isClear,limit:12,sectors:plan.city*2+1}
}
