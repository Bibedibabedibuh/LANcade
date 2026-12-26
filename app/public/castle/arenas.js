import {cols,rows,point} from './pass.js'

// The two approaches mirror each other about the centre of the field.
// Shared waypoints keep their identity on both routes, including at the join.
const gorge={
 approach:[[21,4],[21,16],[17,20],[9,20],[5,24],[5,41],[9,45],[17,45],
  [21,49],[21,66],[17,70],[14,73],[14,102],[11,105],[5,105]],
 trunk:[[26,100],[26,92]],
 crossings:[5,47],river:57,shrine:[26,36],
 plateau:[83,97],ramp:98,
 guide:'Verteidigt die beiden Brücken getrennt. Am Schrein im Norden liegen die Wege dicht beieinander. Erst an der letzten Rampe vor dem Südtor treffen sich beide Kolonnen.'
}
const grove={
 approach:[[20,5],[20,17],[16,21],[5,21]],
 trunk:[[26,26],[26,40],[31,45],[35,45],[40,50],[40,52],[35,57],
  [17,57],[12,62],[12,64],[17,69],[21,69],[26,74],[26,84],[26,91],[26,101]],
 crossings:[26],river:33,shrine:[21,25],
 plateau:[92,110],ramp:92,
 guide:'Beide Kolonnen treffen sich beim Schrein vor der Brücke. In den Innenkurven können Wachtürme zwei Wegstücke erreichen. Die letzte Rampe führt von Norden zur Burg.'
}

// Mark the road shoulders before placing trees and crags. Keep both inner
// bends open for building, even where an outer bank approaches the road.
function shoulders(roads){
 const cells=new Set()
 for(const path of roads)for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],dx=b.x-a.x,dy=b.y-a.y
  const steps=Math.max(Math.abs(dx),Math.abs(dy))/32
  for(let n=0;n<=steps;n++){
   const x=(a.x+n*dx/steps)/32,y=(a.y+n*dy/steps)/32
   for(let j=-4;j<=4;j++)for(let k=-4;k<=4;k++){
    if(k*k+j*j<=16&&x+k>=0&&x+k<=cols)cells.add((y+j)*(cols+1)+x+k)
   }
  }
 }
 return cells
}

function arena(plan,land){
 const twin=plan===gorge
 const shared=plan.trunk.map(([x,y])=>point(x,y)),end=shared.at(-1)
 const lanes=[-1,1].map(side=>plan.approach.map(([u,y])=>point(cols/2+side*u,y)))
 const roads=[...lanes.map(p=>p.concat(shared[0])),shared]
 const verge=shoulders(roads)
 const bridges=plan.crossings.map(x=>({...point(x,plan.river),halfWidth:96,halfLength:128}))
 const shrine={...point(...plan.shrine),radius:146,rate:.02}
 const stride=cols+1,relief=new Uint8Array(stride*(rows+1)),canopy=new Set()
 for(let y=0;y<=rows;y++)for(let x=0;x<=cols;x++){
  const u=Math.abs(x-cols/2),i=y*stride+x,rim=Math.min(x,cols-x,y,rows-y)
  const n=Math.sin(.57*u+.32*y)+.72*Math.cos(.67*y-.29*u)+.37*Math.sin(u*1.17+y*.8)
  const q=Math.cos(.24*u+.46*y)+Math.sin(.36*u-.18*y)+Math.sin(u*.73+y*.59)*.37
  const oval=(cx,cy,w,h)=>((u-cx)/w)**2+((y-cy)/h)**2<(1+.105*n)**2
  const flat=u<=10&&y>=plan.plateau[0]&&y<=plan.plateau[1]
  const ramp=u<=3&&Math.abs(y-plan.ramp)<=1
  const nearDeck=Math.abs(u-(twin?21:0))<=4
  const bank=plan.river+(nearDeck?0:n*1.1)
  const stream=Math.abs(y-bank)<(nearDeck?2.5:3.3+.5*q)
  const lake=twin?oval(0,10,6,8)||oval(21,88,3.8,11):
   oval(0,4,6,6)||oval(21,54,3.6,10)||oval(18,88,6,7)
  const ridge=twin?oval(16,32,7,9)||oval(0,67,9,5):
   oval(0,12,9,5)||oval(18,72,5,5)||oval(10,82,4,5)
  const water=stream||lake&&!verge.has(i)
  const landing=Math.abs(y-plan.river)<=7&&Math.abs(u-(twin?21:0))<=5
  const open=flat||ramp||landing||verge.has(i)||Math.abs(x-plan.shrine[0])<=4&&Math.abs(y-plan.shrine[1])<=4||
   (twin?u<6&&y>25&&y<46:u<11&&y>44&&y<70)
  const high=ridge&&!water&&!open&&Math.abs(y-bank)>6
  if(!water&&!open&&(rim<3+n||high&&q>-.95||q+n*.55>.78||rim<6&&q>-.45))canopy.add(i)
  relief[i]=(flat?3:high?4:2)|(ramp?8:0)|(water?16:0)|((n+.7*q<-1?6:4)<<5)
 }
 // Navigation samples half-tiles. Only a bridge may override water, never
 // the shrine, the perimeter or an elevation change away from a ramp.
 function blocked(x,y){
  if(x<=0||x>=cols*2||y<=0||y>=rows*2)return true
  const px=x*16,py=y*16
  if(Math.abs(px-shrine.x)<=32&&Math.abs(py-shrine.y)<=32)return true
  const k=Math.floor(y/2)*stride+Math.floor(x/2)
  let wet=false
  for(const i of [k,k+x%2,k+(y%2)*stride,k+(y%2)*stride+x%2]){
   if(canopy.has(i))return true
   if((relief[i]&7)!==(relief[k]&7)&&!(relief[k]&8))return true
   if(relief[i]&16)wet=true
  }
  return wet&&!bridges.some(b=>Math.abs(px-b.x)<b.halfWidth&&Math.abs(py-b.y)<b.halfLength)
 }
 return {land,W:cols*32,H:rows*32,relief,canopy,blocked,shrine,bridges,end,roads,
  paths:lanes.map(p=>p.concat(shared)),directions:['Nordwest','Nordost'],perAlly:twin?.48:.58,
  siegeRelief:twin?0:.10,guide:plan.guide}
}
export const twinMap=land=>arena(gorge,land)
export const groveMap=land=>arena(grove,land)
