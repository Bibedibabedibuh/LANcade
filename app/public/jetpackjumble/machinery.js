// The casings are rendered once per fixed palette/direction. Only the
// indicators move. World coordinates and timing come from the race.
const ink='#070f22',white='#fffeee',mint='#75ffec'
const rings=new Map(),pipes=new Map()
let conveyor

function plate(w,h,paint){
  const image=document.createElement('canvas')
  image.width=w*3;image.height=h*3
  const c=image.getContext('2d')
  c.scale(3,3)
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  paint(c,rect)
  return image
}

function ring(color){
  if(rings.has(color))return rings.get(color)
  const image=plate(32,46,(c,r)=>{
    c.translate(16,23)
    const rim=(x,width,stroke)=>{
      c.beginPath();c.ellipse(x,0,9,17,0,0,2*Math.PI)
      c.strokeStyle=stroke;c.lineWidth=width;c.stroke()
    }
    const glass=c.createRadialGradient(2,0,0,0,0,16)
    glass.addColorStop(0,'#0a1a39da');glass.addColorStop(.63,color+'73');glass.addColorStop(1,color)
    rim(-2,6,ink);c.fillStyle=glass;c.fill()
    rim(-2,3,'#446287');rim(1,5,ink);rim(1,2.8,color);rim(1,.8,white)
    for(const y of [-20,16]){
      r(-5,y,10,5,ink);r(-4,y+1,8,2,'#617294');r(-2,y+1,4,2,color)
    }
    for(const y of [-11,8]){
      r(-12,y,5,3,ink);r(-11,y,3,1,white);r(-11,y+1,3,1,color)
    }
  })
  rings.set(color,image)
  return image
}

export function drawPortal(c,fx,x,y,color,time){
  fx.glow(x,y,22,color)
  c.drawImage(ring(color),x-16,y-23,32,46)
  c.save();c.translate(x+1,y);c.scale(9/17,1)
  for(let i=0;i<2;i++){
    const start=i*Math.PI+time*.065
    fx.arc(0,0,14,1.4,white,start,start+.88)
  }
  c.restore()
  for(let i=0;i<2;i++){
    const u=x+6*i
    fx.line(u-3,y-3,u,y,2,white);fx.line(u-3,y+3,u,y,2,white)
  }
}

function pipe(dir){
  if(pipes.has(dir))return pipes.get(dir)
  const image=plate(100,72,(c,r)=>{
    c.translate(2,36)
    // Glass sleeve and internal raceway, with reflections on the upper edge.
    const band=(offset,width,color)=>{
      c.beginPath();c.moveTo(0,offset)
      c.quadraticCurveTo(48,dir*40+offset,96,offset)
      c.lineWidth=width;c.strokeStyle=color;c.stroke()
    }
    band(0,25,ink);band(0,22,'#419cdc');band(1,18,'#0c4269')
    band(0,13,'#0d284c');band(-8,2,'#a9eeff');band(7,1,'#66caff')
    for(let i=1;i<=3;i++){
      const u=i/4
      c.save();c.translate(u*96,dir*80*u*(1-u))
      c.rotate(Math.atan2(dir*80*(1-2*u),96))
      for(const y of [-13,6]){
        r(-3,y,6,7,ink);r(-2,y+1,4,5,'#546d93')
        r(-2,y+1,2,5,'#9bbbd5');r(-1,y+2,2,2,'#062850')
      }
      c.restore()
    }
  })
  pipes.set(dir,image)
  return image
}

export function drawPipe(c,fx,x,y,dir,time){
  c.drawImage(pipe(dir),x-2,y-36,100,72)
  c.save();c.translate(x,y)
  for(let i=0;i<6;i++){
    const u=(i+time%16/16)/6
    c.save();c.translate(u*96,dir*80*u*(1-u))
    c.rotate(Math.atan2(dir*80*(1-2*u),96))
    fx.line(-3,-3,1,0,1.7,mint);fx.line(-3,3,1,0,1.7,mint)
    c.restore()
  }
  c.restore()
  drawPortal(c,fx,x,y,'#3ed0fb',time);drawPortal(c,fx,x+96,y,'#3ed0fb',time)
}

export function drawBelt(c,fx,x,floor,time){
  conveyor??=plate(94,13,(_,r)=>{
    r(0,2,94,9,ink);r(2,0,90,13,ink);r(2,2,90,8,'#26405b')
    r(4,1,86,2,mint);r(4,4,86,6,'#08132c');r(4,10,86,1,'#557095')
    for(const u of [2,86]){
      r(u,4,6,5,'#799db4');r(u+1,5,4,3,ink);r(u+2,6,2,1,mint)
    }
  })
  c.drawImage(conveyor,x-7,floor-3,94,13)
  for(let j=0;j<7;j++){
    const u=j*12+time%12
    if(u<4||u>77)continue
    fx.line(x+u-2,floor+1,x+u+1,floor+3,1.6,'#ffec6e')
    fx.line(x+u-2,floor+5,x+u+1,floor+3,1.6,'#ffb326')
  }
}
