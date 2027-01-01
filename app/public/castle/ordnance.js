// The physical projectiles share the gunmetal, brass and oak of the turret.
// Draw each sprite once, then rotate the bolt continuously in screen space.
let ball,quarrel
function sprite(w,h,paint){
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 paint(canvas.getContext('2d'))
 return canvas
}
function iron(c){
 const tones=['#170f14','#25202b','#373545','#494c5b','#6c7584','#a7b5c3','#f9efce','#a55529','#f69d43']
 const rows=[
  '.....000000.....',
  '...0055654300...',
  '..055433332210..',
  '.05456643222210.',
  '.04566432212210.',
  '0545543222112110',
  '0444432221112110',
  '0433322121111110',
  '0332221111101170',
  '0222111111000170',
  '0222111100011780',
  '.01211100011770.',
  '.01110000127710.',
  '..001111177710..',
  '....00111100....',
  '......0000......'
 ]
 for(const [y,row] of rows.entries())for(let x=0;x<row.length;x++){
  if(row[x]==='.')continue
  c.fillStyle=tones[row[x]];c.fillRect(x,y,1,1)
 }
}
function bolt(c){
 const rect=(col,...box)=>{c.fillStyle=col;c.fillRect(...box)}
 const facet=(col,...points)=>{
  c.fillStyle=col;c.beginPath()
  for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.fill()
 }
 const edge='#1d1215'
 rect(edge,0,7,51,6)
 rect('#894321',1,8,47,3);rect('#fbc477',2,8,45,1)
 rect('#512517',15,11,30,1)
 // Dyed flights, with an ivory leading vane.
 for(const side of [-1,1]){
  c.save();c.translate(0,10);c.scale(1,side)
  facet(edge,0,1,3,7,14,7,22,1)
  facet(side===1?'#8f261b':'#d74822',3,2,4,6,13,6,19,2)
  facet('#ffdb95',8,2,5,6,8,6,12,2)
  rect('#672219',10,3,5,1)
  c.restore()
 }
 // Forged, ridged broadhead and two brass ferrules.
 facet(edge,44,10,49,1,70,10,49,19)
 facet('#93a4b8',46,10,50,3,67,10)
 facet('#fff5d4',49,5,50,3,67,10,59,8)
 facet('#455064',46,10,50,17,67,10)
 facet('#283046',50,10,50,15,66,10)
 facet('#d9e7e7',48,10,52,8,67,10)
 for(const x of [19,40,44]){
  rect(edge,x,6,4,8);rect('#ad6126',x+1,7,2,5)
  rect('#ffedac',x+1,7,2,2)
 }
}
export function ordnance(c,kind,angle){
 c.imageSmoothingEnabled=true
 if(kind==='shell'){
  ball??=sprite(16,16,iron)
  c.drawImage(ball,-4.5,-4.5,9,9)
 }else{
  quarrel??=sprite(70,20,bolt)
  c.rotate(angle)
  // Keep the brighter bevel up when the shaft points to the left.
  if(Math.cos(angle)<0)c.scale(1,-1)
  c.drawImage(quarrel,-17.5,-5,35,10)
 }
}
