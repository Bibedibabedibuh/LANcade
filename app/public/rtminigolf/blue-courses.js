import {blueprints} from './blueprints.js'
export const S=3.2,rad=Math.PI/180
const X=x=>68+x*S,Y=y=>54.5+y*S
const point=([x,y])=>[X(x),Y(y)]
const angle={6:0,9:46,11:0,15:0,21:125,23:0,27:13,31:0,34:5.5,35:34,41:0,44:0,48:0}
const locations=[
  [2,6,11,30],[8,17,18,24,40],[27,34,45,47],
  [3,4,5,9,13],[19,21,25,33,39],[14,23,41],
  [10,20,22,35,37],[15,26,29,44],[31,48,49,50]
]
const exitAngles={8:[0],21:[0],35:[-30,0],48:[0,0]}
const fromSpec=spec=>{
  const [k,x,y,...p]=spec.split(' '),[a,b,c=0,d,e]=p.map(Number)
  const o={k,x:X(+x),y:Y(+y)}
  if('bwsizfgycqT'.includes(k))Object.assign(o,{w:a*S,h:b*S,a:'cqT'.includes(k)?0:c*rad,period:c})
  if(k==='f')o.r=Math.min(o.w,o.h)/2
  if('udjv'.includes(k))Object.assign(o,{w:(k==='j'?46:k==='v'?37:65)*S,h:(k==='j'?45:50)*S,a:a*rad})
  if('oka'.includes(k))o.r=a*S
  if(k==='l')Object.assign(o,{u:X(a),v:Y(b),period:c,w:48*S,h:44*S})
  if(k==='m')Object.assign(o,{dx:a*S,dy:b*S,w:c*S,h:d*S,period:e})
  if(k==='r')Object.assign(o,{r:a*S,count:b,period:c})
  if(k==='p')Object.assign(o,{r:a*S,arc:b*rad,period:c,a:(d||0)*rad})
  if('eth'.includes(k))Object.assign(o,{label:p[0],r:18*S})
  return o
}
function boundary(o){
  const n=o.r?20:4,points=[]
  for(let i=0;i<n;i++){
    const u=o.r?Math.cos(i*2*Math.PI/n)*o.r:(i===0||i===3?-1:1)*o.w/2
    const v=o.r?Math.sin(i*2*Math.PI/n)*o.r:(i<2?-1:1)*o.h/2
    const a=o.a||0
    points.push(o.x+u*Math.cos(a)-v*Math.sin(a),o.y+v*Math.cos(a)+u*Math.sin(a))
  }
  return points.concat(points.slice(0,2))
}
export const newCourts=blueprints.map(({id,theme,name,par,ends,objects,tip,miss,loops,routes})=>{
  const parts=objects.map(fromSpec),tee=point(ends),cup=point(ends.slice(2))
  const edges=loops.map(l=>l.map((n,i)=>i%2?Y(n):X(n)))
  const court={name,plan:id,theme,par,tee,cup,angle:angle[id]??0,tip,miss,scene:'-map'+locations.findIndex(ids=>ids.includes(id)),
    mat:{x:tee[0]-38,y:tee[1]-48,w:76,h:96},edges,land:edges.length,parts,water:[],zones:[],mills:[],routes:routes.map(point)}
  const channels=[]
  court.posts=parts.filter(o=>o.k==='o'||o.k==='k')
  if(id===21){
    // Join the four corners of the crossing along the upper road.
    // The lower path crosses underground via the B portals.
    court.bridge=[[678,471,838,597],[838,343,998,471]]
    edges.push(...court.bridge)
  }
  for(const o of parts){
    if('bok'.includes(o.k)){o.loop=boundary(o);edges.push(o.loop)}
    if(o.k==='j'){
      o.angle=o.a;o.width=o.h;o.length=o.w
      o.rise=id===13?2:id===34?1:0
      ;(court.ramps??=[]).push(o)
    }
    if(o.k==='t'){
      const entry=parts.find(v=>v.label===o.label)
      if(entry===o)continue
      entry.input=true
      channels.push({x:entry.x,y:entry.y,r:entry.r,out:{x:o.x,y:o.y},angle:exitAngles[id][channels.length],bend:id===8?-80:0})
    }
    if(o.k==='l'){
      o.input=true
      channels.push({x:o.x,y:o.y,out:{x:o.u,y:o.v},r:0,bend:0,platform:o})
    }
  }
  if(channels.length)court.channels=channels
  return court
})

