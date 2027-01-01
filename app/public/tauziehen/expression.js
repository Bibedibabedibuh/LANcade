import {clamp} from './stage.js'

// Centres of the original pink wool patches and the forehead (% of tile).
// The far cheek is foreshortened. Keep the muzzle between the two patches clear.
const blush=[
  [38,61,91,57,62,28], [39,63,88,60,63,35], // marmot, ibex
  [39,63,91,60,62,33], [36,64,89,61,59,32], // fox, badger
  [48,63,94,61,64,34], [41,67,88,63,62,40], // lynx, hare
  [42,58,92,55,61,30], [41,61,91,58,64,34], // bear, wolf
  [45,63,90,59,62,36], [44,63,87,60,63,34], // cow, sheep
  [45,62,89,59,60,31], [44,65,90,61,63,39]  // owl, deer
]
// Inner edges of the cheek tufts, just outside the teeth and nose.
const muzzle=[[50,85],[49,82],[50,86],[46,83],[57,90],[50,83],
  [51,87],[53,87],[54,85],[51,84],[56,82],[55,85]]
const tinted=new WeakMap()
function patch(x,y,rx,ry){
  const u=x/rx,v=y/ry
  const t=Math.max(0,1-u*u-v*v)
  return t*t
}

export function hotFace(image,id,sx,sy,d,heat){
  let frames=tinted.get(image)
  if(!frames)tinted.set(image,frames=new Map())
  const key=(id??-1)*4+heat
  if(frames.has(key))return frames.get(key)
  const canvas=document.createElement('canvas')
  const size=256
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d',{willReadFrequently:true})
  c.drawImage(image,sx,sy,d,d,0,0,size,size)
  const pixels=c.getImageData(0,0,size,size)
  const rgba=pixels.data
  const profile=id==null
  const [lx,ly,rx,ry,fx,fy]=profile?[26,61,74,61,50,31]:blush[id]
  const [left,right]=profile?[44,56]:muzzle[id]
  const level=heat/4
  const reach=.68+.32*level
  const nearRadius=(profile||id===9||id===10 ? 19 : 26)*reach
  const farRadius=(profile ? 19 : 14)*reach
  const strength=level*(profile ? .38 : 1)
  // Apply pigment in the midtones only. Dark stitches, specular highlights
  // and the alpha of wispy wool or custom portraits retain their detail.
  for(let i=0;i<rgba.length;i+=4){
    if(!rgba[i+3])continue
    const x=(i/4%size+.5)*100/size,y=(Math.floor(i/4/size)+.5)*100/size
    const dx=x-lx,dy=y-ly
    const cheek=patch(dx,dy+dx*.27,nearRadius,19*reach)
    const far=patch(x-rx,y-ry-(x-rx)*.31,farRadius,17*reach)
    // At full tilt the bulging eyes take up most of the forehead.
    const brow=!profile&&heat===4 ? 0 : patch(x-fx,y-fy,26*reach,15*reach)*.38*level
    const weight=Math.max(cheek*clamp((left-x)/6),far*clamp((x-right)/4),brow)
    if(!weight)continue
    const r=rgba[i],g=rgba[i+1],b=rgba[i+2]
    const light=.30*r+.59*g+.11*b
    const detail=clamp((light-46)/82)*clamp((253-light)/54)
    const amount=weight*detail*strength
    rgba[i]=r+(255-r)*amount*.36
    rgba[i+1]=g-amount*Math.min(87,g*.66)
    rgba[i+2]=b-amount*Math.min(73,b*.62)
  }
  c.putImageData(pixels,0,0)
  frames.set(key,canvas)
  return canvas
}

// Eye centres in percent of each tile. The heads are all looking to the right.
const eyes=[
  [54,45,87,41],[54,51,82,49],[55,49,86,46],[55,51,84,47],
  [55,47,85,44],[53,52,83,49],[55,45,86,42],[54,49,83,45],
  [53,43,84,40],[52,48,81,44],[54,46,83,42],[54,51,85,48]
]
// The four cutouts share a 2x2 sheet. Keep their wool edges and highlights
// intact at every size, including a mirrored actor on the other team.
function felt(c,sheet,tile,x,y,size,angle=0,flip=1){
  const d=sheet.naturalWidth/2
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(flip,1)
  c.drawImage(sheet,tile%2*d,Math.floor(tile/2)*d,d,d,-size/2,-size/2,size,size)
  c.restore()
}

export function focus(c,id,top,sheet){
  if(!sheet?.naturalWidth)return
  const [x,y,u,v]=eyes[id]
  c.save()
  c.translate(-43,top)
  c.scale(.87,.87)
  felt(c,sheet,1,x,y-9,18,.44)
  felt(c,sheet,1,u-6,v-8,13,-.46,-1)
  c.restore()
}

function temple(c,sheet,t,still){
  const beat=still ? .6 : Math.max(0,1-Math.abs(t%1-.16)*7,.65-Math.abs(t%1-.45)*5)
  felt(c,sheet,2,-15,-46,16+beat*4,-.27)
}

function puff(c,sheet,dir,f,room,power){
  const drift=1-(1-f)**2
  c.save()
  c.globalAlpha*=clamp((1-f)*3)
  const size=(9+21*drift)*Math.min(1,room/24)*power
  const y=dir>0 ? -52 : -44
  felt(c,sheet,3,dir*(35+drift*room),y-13*drift-28*f*f*power,size,dir*(f-.5),dir)
  c.restore()
}

export function exertion(c,a,sheet){
  if(!sheet?.naturalWidth)return
  const {pace,clock,still,i,side,crowded}=a
  const t=clock*1.6+i*.37+side*.17
  if(pace>=8){
    const power=pace>=9?1.18:.86
    for(const dir of [-1,1]){
      const f=still ? .42 : (t+(dir+1)*.08)%1
      const room=crowded?15:31
      puff(c,sheet,dir,f,room,power)
      if(!still)puff(c,sheet,dir,(f+.5)%1,room,power)
      felt(c,sheet,3,dir*36,dir>0 ? -52 : -45,12*power,-dir*.48,dir)
    }
  }
  if(pace>=7){
    temple(c,sheet,t,still)
    const f=still ? .52 : (t+.62)%1
    c.save()
    c.globalAlpha*=clamp((1-f)*4)
    felt(c,sheet,0,-27-f*15,-49-25*f+9*f*f,7+5*f,-.72)
    c.restore()
  }
  const f=still ? .34 : (t+.3)%1
  felt(c,sheet,0,-31-f*7,-46+22*f,16,.09)
  if(pace>=5&&!still)felt(c,sheet,0,-42-f*9,-34-14*f+11*f*f,12*(1-f*.65),1.05)
}
