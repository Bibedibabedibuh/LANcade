// The crystal rises from the vortex. All measurements are in the same 128px
// coordinate system as the basin, including the colour-keyed enamel inlay.
export const crystal={x:69,y:36}
const glass=['#18141c','#241434','#38204c','#502c68','#643884','#80489c','#a464c0','#bc88d4','#d4ace0','#98bcd8','#c0d8e4','#ece8f0']
const brass=['#241400','#3c2404','#603810','#886428','#b49054','#cca874','#e8c498']
const slate=['#1c1c1c','#342828','#544440','#786460','#8c7870','#b09c90','#d4c8bc']
const heraldry=['#440400','#5c0400','#7c0000','#a40000']

export function mountCrystal(c,x,y,theme){
 c.save();c.translate(x,y)
 // Integer scanlines avoid blurred edges and seams between adjacent cuts.
 function face(color,...points){
  c.fillStyle=color
  const ys=points.map(p=>p[1])
  for(let j=Math.min(...ys);j<Math.max(...ys);j++){
   const edges=[]
   let [u,v]=points.at(-1)
   for(const [a,b] of points){
    if((b>j)!==(v>j))edges.push(Math.round(u+(a-u)*(j+.5-v)/(b-v)))
    u=a;v=b
   }
   edges.sort((a,b)=>a-b)
   for(let i=0;i<edges.length;i+=2)c.fillRect(edges[i],j,edges[i+1]-edges[i],1)
  }
 }
 function oval(cx,cy,w,h,ink){
  c.fillStyle=ink
  for(let j=-h;j<=h;j++){
   const r=Math.round(w*Math.sqrt(1-(j/(h+.35))**2))
   c.fillRect(cx-r,cy+j,r*2+1,1)
  }
 }
 // Submerged base, rippling reflection and reflected light along the lip.
 oval(71,66,23,9,'#17183d88')
 for(const [a,b,w,ink] of [[56,73,25,'#776be4'],[62,74,19,'#b3b9ff'],[57,76,15,'#9490f8'],[68,77,11,'#8175c5'],[61,79,12,'#aba8ff'],[65,81,5,'#dcf6ff']]){
  c.fillStyle=ink;c.fillRect(a,b,w,1)
 }
 oval(69,63,21,9,slate[0]);oval(69,61,20,9,slate[2])
 oval(69,59,21,9,slate[0]);oval(69,59,19,8,slate[4])
 oval(69,59,16,6,brass[1]);oval(69,59,14,5,glass[1])
 for(const [i,j] of [[50,61],[55,65],[62,67],[74,68],[82,65],[87,62]]){
  c.fillStyle=slate[1];c.fillRect(i,j,2,4)
  c.fillStyle=slate[4];c.fillRect(i+2,j,2,3)
 }
 // Cut hexagonal prism, lit from the north-west. Internal refraction
 // reverses the value steps at the bottom of the stone.
 const tip=[69,17],left=[54,33],right=[84,33],bottom=[69,66]
 face(glass[0],[69,13],[86,32],[84,53],[70,68],[53,55],[52,32])
 face(glass[3],tip,left,[55,53],bottom,[82,52],right)
 face(glass[5],tip,left,[59,29])
 face(glass[9],tip,[59,29],[69,33])
 face(glass[7],tip,[69,33],[78,29])
 face(glass[4],tip,[78,29],right)
 face(glass[3],left,[59,29],[61,49],[55,53])
 face(glass[6],[59,29],[69,33],[69,56],[61,49])
 face(glass[4],[69,33],[78,29],[77,49],[69,56])
 face(glass[2],[78,29],right,[82,52],[77,49])
 face(glass[8],[59,29],[69,33],[60,41])
 face(glass[5],[69,33],[78,29],[69,46])
 face(glass[7],[69,56],[77,49],[77,40])
 face(glass[2],[55,53],[61,49],bottom)
 face(glass[4],[61,49],[69,56],bottom)
 face(glass[6],bottom,[69,56],[77,49])
 face(glass[5],bottom,[77,49],[82,52])
 face(glass[10],[69,17],[69,22],[59,29])
 face(glass[11],[59,29],[63,26],[69,33],[62,31],[60,37])
 face(glass[9],[68,33],[70,33],[69,52])
 face(glass[7],[78,29],[80,30],[77,46])
 face(glass[6],[54,33],[56,31],[55,48])
 face(glass[8],[77,49],[82,47],[76,54])
 // Two stone corbels set into the inner ring, with bronze retaining claws.
 for(const side of [-1,1]){
  c.save();c.translate(69,0);c.scale(side,1)
  face(slate[0],[8,60],[15,49],[19,41],[23,46],[21,64],[16,68])
  face(slate[3],[11,61],[20,45],[21,51],[18,64],[16,65])
  face(slate[side===1?2:4],[16,57],[21,50],[20,62],[16,65])
  face(theme===1?'#c5dded':slate[5],[16,51],[20,44],[22,48],[18,54])
  face(brass[0],[5,62],[13,50],[17,39],[19,46],[16,57],[9,65])
  face(brass[3],[7,62],[15,50],[17,43],[17,50],[14,57])
  face(brass[5],[8,61],[16,48],[14,54])
  face(brass[6],[15,49],[17,43],[17,47])
  c.restore()
 }
 // Team-coloured front clasp.
 face(brass[0],[58,57],[69,60],[80,57],[79,66],[69,72],[59,66])
 face(brass[3],[59,59],[69,62],[79,59],[78,65],[69,70],[60,65])
 face(brass[5],[59,59],[69,62],[79,59],[77,62],[69,65],[60,62])
 face(heraldry[1],[63,62],[69,63],[76,62],[74,66],[69,69],[64,66])
 face(heraldry[3],[64,62],[69,63],[69,68],[65,66])
 oval(69,63,3,3,brass[1]);oval(69,62,2,2,brass[5])
 c.fillStyle=brass[6];c.fillRect(68,60,2,2)
 // Enamel on the visible front of the plinth retains the owner's colours.
 face(brass[0],[60,66],[69,69],[78,66],[77,71],[69,74],[61,71])
 face(heraldry[2],[61,67],[69,70],[77,67],[76,70],[69,73],[62,70])
 face(heraldry[3],[61,67],[69,70],[69,73],[62,70])
 c.restore()
}
