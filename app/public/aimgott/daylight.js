import {rect,ramp,glow,oval} from './paint.js'

// Zenith, horizon, cloud light and cloud shade. Draw a distant, world-fixed
// panorama behind the longest range. The indoor range has its own ceiling.
const skies={
  yard:['#20578b','#c4e6f4','#fff4dc','#90aeca'],
  reactor:['#174975','#d9f4f4','#fffff3','#86aecb'],
  kasbah:['#1877af','#ffe3ad','#fff6d8','#dfbd98'],
  mercato:['#1674af','#c7f5ff','#fffbee','#8cbbd6'],
  campanile:['#414981','#ffbf75','#ffe2ad','#ba8290'],
  freight:['#151937','#fc9065','#ffae79','#663e67']
}

function cloud(c,x,y,width,light,shade,random){
  c.save()
  c.translate(x,y)
  c.scale(width/320,width/320*(.37+random()*.54))
  // Trace the upper edge first so all lobes share one graded underside.
  c.beginPath()
  c.moveTo(-168,0)
  const peak=random()*100-50
  for(let u=-166;u<150;){
    const span=9+random()*37
    const rise=4+random()*13+(42+random()*30)*Math.exp(-((u-peak)**2)/2200)
    c.bezierCurveTo(u+2,-rise,u+span*.85,-rise*1.1,u+span,-rise*.38)
    u+=span
  }
  c.lineTo(170,0)
  c.quadraticCurveTo(95,5,5,3)
  c.lineTo(-162,0)
  c.fillStyle=ramp(c,0,-55,0,4,light,light,shade)
  c.fill()
  c.clip()
  for(let i=0;i<24;i++){
    oval(c,random()*280-140,-random()*19,14+random()*58,3+random()*14,shade+'60')
  }
  c.restore()
}

export function skyFor(map){
  if(!skies[map])return
  const [blue,haze,light,shade]=skies[map]
  const panel=document.createElement('canvas')
  panel.className='sky'
  const w=panel.width=2048,h=panel.height=576
  const c=panel.getContext('2d')
  let seed=map.charCodeAt(0)*173+map.length
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  rect(c,0,0,w,h,ramp(c,0,90,0,500,blue,blue,haze))
  const sunX=map==='campanile'?1150:map==='freight'?770:1260
  glow(c,sunX,348,307,light+'bb')
  glow(c,sunX,348,88,light+'db')
  oval(c,sunX,348,17,17,light)
  for(let i=0;i<24;i++){
    c.globalAlpha=(map==='kasbah'?.12:.29)+random()*.19
    const y=206+random()*244
    cloud(c,random()*w,y,(540-y)*(.58+random()),light,shade,random)
  }
  c.globalAlpha=.25
  for(let i=0;i<95;i++){
    const y=240+random()*214
    oval(c,random()*w,y,random()*60,random()*1.8,light)
  }
  c.globalAlpha=1
  // Hide the joins with the fallback sky at extreme angles.
  c.globalCompositeOperation='destination-in'
  for(const g of [c.createLinearGradient(0,0,w,0),c.createLinearGradient(0,0,0,h)]){
    for(const [t,color] of [[0,'transparent'],[.16,'black'],[.81,'black'],[1,'transparent']])g.addColorStop(t,color)
    rect(c,0,0,w,h,g)
  }
  return panel
}

// Tint only opaque pixels of the painted scenery. Never veil a plate,
// a lane marker, the weapon or a player's crosshair.
export function airlight(c,depth,map){
  if(!skies[map]||depth<20)return
  const distance=Math.min(.24,.035+Math.sqrt(depth-20)*.016)
  c.globalAlpha=distance
  rect(c,0,0,c.canvas.width,c.canvas.height,skies[map][1])
}

// Project a box onto a square floor texture, in metres. The foreground
// paving is shared by all three distances, so only fixed props are baked.
export function castBlock(floor,span,centre,x,z,w,d,height){
  const c=floor.getContext('2d')
  const s=floor.width/span
  c.save()
  c.translate(floor.width/2+x*s,floor.height/2+(centre-z)*s)
  c.scale(s,s)
  const a=w/2,b=d/2,u=-height*.73,v=height*.36
  c.fillStyle='#19203950'
  c.beginPath()
  for(const [i,j] of [[-a,-b],[a,-b],[a,b],[a+u,b+v],[-a+u,b+v],[-a+u,-b+v]])c.lineTo(i,j)
  c.fill()
  for(let i=1;i<=6;i++){
    const r=i*.055
    rect(c,-a-r,-b-r,w+2*r,d+2*r,'#0c102419')
  }
  c.restore()
}

// Project the actual equipment and pose onto the paving. A small alpha
// mask is sufficient here and only needs rebuilding when the lane changes.
export function castGunner(sprite,dir,angle){
  const mask=document.createElement('canvas')
  mask.width=320
  mask.height=200
  const c=mask.getContext('2d')
  c.setTransform(-dir*Math.cos(angle)*200,-Math.sin(angle)*200,146,-72,240,64)
  const width=sprite.width/sprite.height
  c.drawImage(sprite,-width/2,-1,width,1)
  c.resetTransform()
  c.globalCompositeOperation='source-in'
  rect(c,0,0,320,200,ramp(c,0,46,-46,166,'#0b142997','#19203929'))
  return mask
}
