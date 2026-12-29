import {terrainFor,SIZE} from '../castle/terrain.js'
import {tileLayer} from '../castle/tiles.js'

// One world-aligned colour layer per map. Keep the high-frequency pixels
// in the original atlas. Only the broad lighting gradients are filtered.
const step=4
function field(cols,rows,sample){
  const values=new Float32Array(cols*rows)
  for(let i=0;i<values.length;i++)values[i]=sample(i)
  return (x,y)=>{
    x=Math.max(0,Math.min(cols-1.001,x));y=Math.max(0,Math.min(rows-1.001,y))
    const i=Math.floor(x)+Math.floor(y)*cols,u=x%1,v=y%1
    return (values[i]*(1-u)+values[i+1]*u)*(1-v)+(values[i+cols]*(1-u)+values[i+cols+1]*u)*v
  }
}
function terrainLight(map){
  const {codes,stride}=terrainFor(map),rows=codes.length/stride
  const channel=test=>field(stride,rows,i=>Number(test(codes[i])))
  const water=channel(k=>k<=2),road=channel(k=>k===3||k===4)
  const high=channel(k=>k>=7)
  const noise=field(stride,rows,i=>{
    let n=Math.imul(i+187,0x45d9f3b)
    n=Math.imul(n^(n>>>16),0x45d9f3b)
    return ((n^(n>>>16))&65535)/32768-1
  })
  const cv=document.createElement('canvas')
  cv.width=Math.ceil(map.W/step);cv.height=Math.ceil(map.H/step)
  const g=cv.getContext('2d'),image=g.createImageData(cv.width,cv.height),p=image.data
  const sun=[[255,219,114],[217,244,255],[210,207,110],[255,168,88],[255,226,149],[255,175,114]][map.land]
  const foam=map.land===3?[255,192,52]:map.land===5?[255,110,70]:[71,210,212]
  const shade=[17,17,41],soil=[58,27,19]
  for(let j=0,k=0;j<cv.height;j++)for(let i=0;i<cv.width;i++,k+=4){
    const x=(i+.5)*step/SIZE,y=(j+.5)*step/SIZE
    const canopy=high(x,y),wet=water(x,y),path=road(x,y)
    const n=noise(x*.31,y*.31)*.64+noise(x*.87,y*.87)*.26+noise(x,y)*.1
    const shelter=high(x+.55,y-.35)-canopy
    let tint,amount
    if(wet>.62){
      // A thin shelf of shallow water along the bank, fading to deep water.
      tint=foam
      amount=(1-wet)*.43+.03*n
    }else{
      const value=n*.21+Math.min(.09,-shelter*.55)+.02*path
      tint=value>0?sun:path>.6?soil:shade
      amount=Math.abs(value)+.06*path
    }
    p[k]=tint[0];p[k+1]=tint[1];p[k+2]=tint[2];p[k+3]=255*Math.min(.44,amount)
  }
  g.putImageData(image,0,0)
  // Dust is worn into the centre of each actual marching route. Fill the
  // union once per width so shared routes do not brighten at junctions.
  g.scale(1/step,1/step)
  g.lineJoin=g.lineCap='round'
  g.beginPath()
  for(const line of map.roads??map.paths){
    g.moveTo(line[0].x,line[0].y)
    for(const a of line.slice(1))g.lineTo(a.x,a.y)
  }
  g.strokeStyle=map.land===1?'#daeaff09':'#ffd18008'
  for(const width of [64,46,26]){g.lineWidth=width;g.stroke()}
  return cv
}

export function warGround(map){
  const tiles=tileLayer(map,map.land,{vary:true})
  let light
  return {draw(c,x,y,w,h,sites){
    tiles.draw(c,x,y,w,h,sites)
    light??=terrainLight(map)
    c.save()
    c.imageSmoothingEnabled=true
    c.drawImage(light,0,0,map.W,map.H)
    c.restore()
  }}
}
