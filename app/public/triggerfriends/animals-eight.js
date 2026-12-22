import {animal,animalsReady} from '../toyboxtnt/animals.js'

const ne=new Image(),se=new Image()
ne.src=new URL('./animals-ne.webp',import.meta.url)
se.src=new URL('./animals-se.webp',import.meta.url)
export const animals8Ready=Promise.all([animalsReady,ne.decode(),se.decode()])

// Anchor each turn to the feet of the corresponding front view.
// The cuts leave the crocodile's snout and the bat's wing in their own cells.
const edges=[0,356,708,1090,1448]
const ground=[347,344,342,343,316,314,320,317,318,315,311,318]
const rearX=[195,547,908,1255,201,541,923,1270,192,551,894,1257]
const frontX=[181,540,893,1260,188,547,912,1259,189,547,908,1261]
const rearFeet=[356,692,1054],frontFeet=[355,695,1055]

// Clockwise from north: N, NE, E, SE, S, SW, W, NW.
export function animal8(c,i,x,y,size,heading=4){
  if(!(heading&1))return animal(c,i,x,y,size,heading/2)
  const rear=heading===1||heading===7
  const col=i%4,row=Math.floor(i/4),left=edges[col],top=row*362
  const w=edges[col+1]-left,mid=(rear?rearX:frontX)[i]
  const foot=(rear?rearFeet:frontFeet)[row]
  const scale=size/362*.94
  c.save()
  c.translate(x,y+size*(ground[i]/362-.5))
  if(heading>4)c.scale(-1,1)
  c.drawImage(rear?ne:se,left,top,w,362,(left-mid)*scale,(top-foot)*scale,w*scale,362*scale)
  c.restore()
}
