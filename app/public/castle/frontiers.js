import {cols,rows} from './pass.js'
import {makeField} from './labyrinth.js'

// Coordinates are centres of 64-unit building plots, including half-plot
// junctions where the two lanes cross. Only the approaches are mirrored.
const plans=[
 {
  name:'Drachenauge',land:0,perAlly:0.555,
  left:[[4,2],[4,9],[7,12],[12,14],[12,17],[7,18],[3,22],[3,30],[7,34],[12,35],[12,38],[6,40],[4,43],[4,49],[7,52],[12,52],[12,45]],
  lakes:[[12.5,26,7.1,7]],shrine:[12.5,11],
  guide:'Die beiden Kolonnen treffen sich am Nordufer, teilen sich um den See und ziehen am Südufer wieder zusammen. Nach der letzten Schleife greifen sie die Burg von hinten an.'
 },
 {
  // Three plots after the final junction leave very little time for a
  // small defence to focus fire on both columns during the siege.
  name:'Frostgeflecht',land:1,perAlly:0.49,siegeRelief:.28,
  left:[[3,2],[3,6],[12.5,12],[22,18],[22,21],[12.5,26.5],[3,32],[3,35],[12.5,41],[22,47],[22,50],[12,50],[12,53]],
  lakes:[[12.5,5,4,3],[12.5,34,4,2.4],[2.5,26,2,3],[22.5,26,2,3]],shrine:[12.5,19],
  guide:'Zwei Routen wechseln dreimal die Seite. An jeder Kreuzung läuft die Horde geradeaus weiter. Die Helden können auf dem kurzen Weg entlang der Mitte die Front wechseln.'
 },
 {
  name:'Schilftor',land:2,perAlly:0.5,
  left:[[3,2],[3,8],[9,9],[9,13],[4,16],[4,20],[8,22],[8,24]],
  lakes:[[12.5,4.5,4.8,2.8],[12.5,17,4.3,2.3],[2,32,1,6],[23,32,1,6],[11.5,47,5.2,2]],shrine:[12,21],
  field:[4,24,21,40],tail:[[12,40],[12,43],[19,43],[20,48],[17,51],[12,52]],
  guide:'Lenkt beide Kolonnen im offenen Burghof mit Türmen um. Nach dem Ausgang führt eine feste Schleife zur Burg.'
 },
 {
  name:'Freimark',land:0,perAlly:0.5,
  left:[[4,2],[4,6],[7,8],[7,10]],
  lakes:[[12.5,4,4,2.5],[3.5,49,3,2],[21.5,49,3,2]],shrine:[16,49],
  field:[3,10,22,45],tail:[[12,45],[12,48],[12,52]],
  guide:'Baut auf der Lichtung eine eigene Strecke. Beim Wellenwechsel könnt ihr die Wege durch Verkauf wieder öffnen.'
 }
]
export const frontiers=plans.map((plan,i)=>[11+i,{name:plan.name,land:plan.land,create:land=>create(plan,land)}])

function create(plan,land){
 const junctions=new Map()
 function tile([x,y]){
  const key=x+','+y
  if(!junctions.has(key))junctions.set(key,{x:x*64+32,y:y*64+32})
  return junctions.get(key)
 }
 const left=plan.left.map(tile)
 const right=plan.left.map(([x,y])=>tile([x===12&&!plan.field?12:25-x,y]))
 const exits=plan.tail?.map(tile)??[]
 const paths=[left.concat(exits),right.concat(exits)]
 const roads=plan.tail?[left,right,exits]:[left,right]
 // Keep the columns on their own shoulder through the two narrow joins.
 if(plan===plans[0])for(const [i,lane] of paths.entries()){
  for(const j of [3,4,9,10])lane[j]={...lane[j],x:lane[j].x+(i?22:-22)}
 }
 const end=paths[0].at(-1)
 const field=plan.field?makeField(plan.field,left.length,[left.at(-1),right.at(-1)],exits[0]):null
 const shrine={...tile(plan.shrine),radius:146,rate:.02}
 const stride=cols+1,relief=new Uint8Array(stride*(rows+1)),canopy=new Set()
 const segments=roads.flatMap(line=>line.slice(1).map((b,j)=>{
  const a=line[j],dx=b.x-a.x,dy=b.y-a.y
  return (x,y)=>{
   const u=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy)))
   return Math.hypot(x-a.x-u*dx,y-a.y-u*dy)/64
  }
 }))
 for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
  const x=(k-1)/2,y=(j-1)/2,index=j*stride+k
  const noise=Math.sin(k*.652+j*.41)+Math.sin(k*.3-j*.555)*.72+Math.cos(j*.85-k*.71)*.4
  const clear=field&&x>=field.left-1&&x<=field.right+1&&y>=field.top-1&&y<=field.bottom+1
  const edge=Math.min(x,y,25-x,55-y)
  const dist=Math.min(...segments.map(f=>f(k*32,j*32)))
  const open=clear||dist<=1.4||Math.hypot(x-plan.shrine[0],y-plan.shrine[1])<=1.8||
   Math.hypot(k*32-end.x,j*32-end.y)<=365
  const lake=plan.lakes.some(([cx,cy,w,h])=>Math.hypot((x-cx)/w,(y-cy)/h)<1+noise*.055)
  let cell=130
  if(!open){
   if(lake)cell|=16
   else if(edge<.6+noise*.55||dist>2.2&&noise>.38)canopy.add(index)
   else if(dist>2.8&&noise<-.6)cell=131
   else if(noise<-.65)cell=194
  }else if(noise<-1.1)cell=194
  relief[index]=cell
 }
 function blocked(x,y){
  if(x<=0||x>=cols*2||y<=0||y>=rows*2)return true
  if(Math.abs(x*16-shrine.x)<=32&&Math.abs(y*16-shrine.y)<=32)return true
  const k=Math.floor(y/2)*stride+Math.floor(x/2)
  for(const i of [k,k+x%2,k+(y%2)*stride,k+(y%2)*stride+x%2]){
   if(canopy.has(i)||relief[i]&16||(relief[i]&7)!==(relief[k]&7))return true
  }
  return false
 }
 const guide=plan.guide+(field?' Die goldene Linie zeigt den kürzesten Weg. Beide Zugänge freihalten. Ab Welle 7 erhalten Bodengegner mehr Leben und bis zu 10 % mehr Tempo. Von Welle 50 bis 89 steigt der Tempobonus auf 24 %. Bonusläufer und Flieger sind ausgenommen. Flieger nehmen den direkten Weg.':'')
 return {land,W:cols*32,H:rows*32,roads,paths,end,shrine,field,shoulder:44,relief,canopy,blocked,bridges:[],
  directions:['Nordwest','Nordost'],guide,perAlly:plan.perAlly,siegeRelief:plan.siegeRelief??0}
}
