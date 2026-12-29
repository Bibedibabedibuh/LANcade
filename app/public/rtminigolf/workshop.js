// Werkstatt 01. Stable plan numbers are independent of lobby/scene indices.
export const selection=[
  {name:'Dust & Docks',plans:[1,2,6,8,11,17,18,24,27,30,34,40,45,47]},
  {name:'Road to Empire',plans:[3,4,5,9,12,13,14,19,21,23,25,33,39,41]},
  {name:'Runes of Dusk',plans:[10,15,16,20,22,26,29,31,35,37,44,48,49,50]}
]
const scale=3.2,rad=Math.PI/180
const X=x=>68+scale*x,Y=y=>54.5+scale*y
const point=(x,y)=>[X(x),Y(y)]
function arc(x,y,r,start,end){
  const n=Math.ceil(Math.abs(end-start)/8)
  return Array.from({length:n+1},(_,i)=>{
    const a=rad*(start+(end-start)*i/n)
    return point(x+r*Math.cos(a),y+r*Math.sin(a))
  }).flat()
}
const closed=line=>line.concat(line.slice(0,2))
function beam(x,y,w,h,angle){
  const a=angle*rad,dx=Math.cos(a),dy=Math.sin(a)
  return closed([[-1,-1],[1,-1],[1,1],[-1,1]].flatMap(([s,t])=>
    point(x+(s*w*dx-t*h*dy)/2,y+(s*w*dy+t*h*dx)/2)))
}
function plan(id,name,x,y,u,v,tip,edges,routes){
  const theme=selection.findIndex(s=>s.plans.includes(id))
  return {plan:id,name,theme,scene:'-'+id,tee:point(x,y),cup:point(u,v),angle:0,tip,edges,
    par:2,water:[],zones:[],mills:[],land:1,routes:routes.map(p=>point(...p)),
    mat:{x:X(x-15),y:Y(y-21),w:30*scale,h:42*scale}}
}
// Outlines follow the union of the round-capped strokes on the 480 × 260 plans.
const bank=plan(1,'Bankgeschäft',58,199,415,62,
  'Spiele die lange Schräge unten an. Sie lenkt den Ball nach rechts oben zur Fahne.',[
  closed([...arc(58,199,44,90,270),...point(177,155),...arc(335,62,35,228.5,270),
    ...arc(415,62,44,-127.3,43.5),...arc(285,199,44,43.5,90)]),
  beam(222,134,16,53,45),beam(310,210,88,13,-25)
],[[300,196],[260,174],[335,140]])
const mill=plan(12,'Windmühle',55,170,424,91,
  'Spiele knapp unterhalb der Nabe durch, kurz nachdem ein Flügel den Durchlass freigibt.',[
  closed([...arc(55,170,38,90,270),...arc(198,148,58,196,270),...arc(264,148,58,-90,-63.7),
    ...arc(350,91,38,225.4,270),...arc(424,91,38,-90,90),
    ...point(365.6,129),...arc(270,170,38,45.4,90)]),
  beam(238,120,18,51,0)
],[[178,170],[273,170],[349,100]])
mill.sails={x:X(239),y:Y(122),r:73*scale,half:5.5*scale,period:-5,phase:0}
// The water strips trim the two facing caps of each island. There are no
// invisible rails. A landing is safe only within the painted stone.
const islands=plan(16,'Inselhüpfer',52,187,427,74,
  'Ziele über die goldenen Pfeile. Lande auf der höheren Mittelinsel und richte dich dort für den zweiten Sprung neu aus.',[
  closed([...arc(52,187,37.5,90,270),...point(144.5,149.5),...point(144.5,224.5)]),
  closed([...arc(231,142,56,215.67,270),...arc(254,142,56,-90,-31.98),
    ...arc(254,142,56,31.98,90),...arc(231,142,56,90,144.33)]),
  closed([...arc(360,74,42,245.38,270),...arc(427,74,42,-90,90),...arc(360,74,42,90,114.62)])
],[[120,183],[231,142],[271,127],[377,74]])
islands.land=3
islands.angle=-15
islands.power=80
islands.par=3
islands.ramps=[[120,183,-21,1],[271,127,-26,-1]].map(([x,y,a,rise])=>({
  x:X(x),y:Y(y),angle:a*rad,rise,width:45*scale,length:46*scale
}))
islands.shores=islands.edges
islands.edges=[]
islands.checkpoints=[islands.tee,point(231,142),point(375,74)]
export function insideLoop(loop,x,y){
  let inside=false
  for(let i=2;i<loop.length;i+=2){
    const a=loop[i-2],b=loop[i-1],u=loop[i],v=loop[i+1]
    if((b>y)!==(v>y)&&x<a+(u-a)*(y-b)/(v-b))inside=!inside
  }
  return inside
}
export function islandAt(c,x,y){
  return c.shores.findIndex(loop=>insideLoop(loop,x,y))
}
export const examples=[bank,mill,islands]

