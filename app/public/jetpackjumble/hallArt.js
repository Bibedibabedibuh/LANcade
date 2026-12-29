// Intermediate parallax layer. All tiles are local to the game frame.
// The slow layer uses the same floor and clock as the painted halls.
const lamps=['#65dcff','#ff963c','#57ffe2','#fa70ff']
const lights=['#b5f6ff','#ffe284','#bdffed','#87c9ff']
const steel=['#365375','#764137','#21605e','#542781']
const ink='#070f22'
const tiles=[]

function tile(w,h,paint){
  const image=document.createElement('canvas')
  image.width=w*2;image.height=h*2
  const ctx=image.getContext('2d')
  ctx.scale(2,2)
  const rect=(x,y,w,h,fill)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}
  paint(ctx,rect)
  return image
}

function build(i){
  const light=lamps[i],hot=lights[i],metal=steel[i]
  const lamp=tile(164,156,(ctx,r)=>{
    // A broad soft cone with narrower shafts, cast from the housing.
    const beam=ctx.createLinearGradient(0,12,0,156)
    beam.addColorStop(0,light+'47');beam.addColorStop(.26,light+'1a')
    beam.addColorStop(1,light+'00')
    const shaft=(a,b,u,v)=>{
      ctx.fillStyle=beam;ctx.beginPath()
      ctx.moveTo(a,12);ctx.lineTo(b,12);ctx.lineTo(v,156);ctx.lineTo(u,156);ctx.fill()
    }
    shaft(61,103,0,155)
    ctx.globalAlpha=.38
    shaft(66,72,16,30);shaft(75,77,39,43);shaft(88,97,96,132)
    ctx.globalAlpha=1
    const glow=ctx.createRadialGradient(82,13,2,82,13,46)
    glow.addColorStop(0,hot+'94');glow.addColorStop(.47,light+'28');glow.addColorStop(1,light+'00')
    r(36,0,92,60,glow)
    for(const x of [57,101]){
      r(x,0,6,9,ink);r(x+1,0,2,7,metal)
    }
    r(51,5,62,7,ink);r(54,4,56,10,ink)
    r(54,6,56,2,metal);r(58,9,48,5,light+'80')
    r(61,12,42,3,light);r(62,12,40,1,'#ffffff')
    for(const x of [54,108])r(x,9,2,2,hot)
    if(i===1)for(let x=64;x<=102;x+=8)r(x,9,2,7,ink)
    if(i===2)for(let x=58;x<=106;x+=12)r(x,6,2,2,hot)
    if(i===3)for(let x=62;x<103;x+=8)r(x,12,4,3,hot)
  })
  const pool=tile(162,24,(ctx,r)=>{
    const g=ctx.createRadialGradient(81,12,0,81,12,81)
    g.addColorStop(0,hot+'52');g.addColorStop(.5,light+'26');g.addColorStop(1,light+'00')
    ctx.translate(0,10);ctx.scale(1,.14);r(0,-70,162,165,g)
  })
  // One seamless, repeating section of the moving lip of the runway.
  const rail=tile(120,12,(_,r)=>{
    r(0,0,120,12,ink);r(0,1,120,1,hot);r(0,2,120,1,light)
    r(0,3,120,2,metal);r(0,6,120,4,metal)
    for(const x of [0,60]){
      r(x,1,2,10,ink);r(x+2,1,1,9,'#ffffff33')
      for(const bolt of [6,55]){r(x+bolt,6,2,3,ink);r(x+bolt,6,1,1,'#99a8c1')}
    }
    for(let k=0;k<8;k++)r(25+k*4,6,2,4,ink)
    r(73,5,28,5,ink);r(75,6,24,2,light)
    if(i===1)for(let x=75;x<99;x+=4)r(x,6,2,2,ink)
    if(i===3)for(let x=75;x<99;x+=8)r(x,6,4,2,hot)
    r(0,10,120,1,'#00000066')
  })
  const mist=tile(96,40,(ctx,r)=>{
    const g=ctx.createLinearGradient(0,0,0,40)
    g.addColorStop(0,light+'00');g.addColorStop(1,light+'2b')
    r(0,0,96,40,g)
  })
  return {lamp,pool,rail,mist}
}

function layer(c,i,opacity,distance,floor,reduced,muted,alarm){
  if(opacity<=0)return
  const {lamp,pool,rail,mist}=tiles[i]??=build(i)
  if(!alarm&&!muted){
    c.globalAlpha=opacity
    c.drawImage(mist,0,floor-40,480,40)
    const offset=distance*(reduced ? .25:2.35)%240
    for(let x=100-offset;x<570;x+=240){
      if(x< -82)continue
      c.drawImage(lamp,x-82,24,164,156)
      c.drawImage(pool,x-81,floor-12,162,24)
    }
  }
  c.globalAlpha=opacity*(alarm ? .36 : muted ? .66:1)
  const offset=Math.round(distance*7.5)%120
  for(let x=-offset;x<480;x+=120)c.drawImage(rail,x,floor,120,12)
}

export function hallArt(c,distance,floor,{from,to,progress},reduced,contrast,alarm){
  c.save()
  c.imageSmoothingEnabled=true
  layer(c,from,1-progress,distance,floor,reduced,contrast,alarm)
  if(progress)layer(c,to,progress,distance,floor,reduced,contrast,alarm)
  c.restore()
}
