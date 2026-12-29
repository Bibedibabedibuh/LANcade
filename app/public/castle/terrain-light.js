import {terrainFor} from './terrain.js'

// A low-resolution field of light, never a copy of the ground tiles.
// Corner heights also work in the flat renderer and on either side of the
// playable area. Sample at texel centres to avoid a seam at tile borders.
const step=4
function sample(values,stride,x,y){
 const i=Math.floor(x),j=Math.floor(y),p=j*stride+i,u=x-i,v=y-j
 return (values[p]*(1-u)+values[p+1]*u)*(1-v)+(values[p+stride]*(1-u)+values[p+stride+1]*u)*v
}
export function terrainLight(map){
 const {stride,codes}=terrainFor(map),z=new Float32Array(codes.length)
 for(let i=0;i<z.length;i++){
  const k=codes[i],base=((map.relief[i]&7)-2)*12
  z[i]=k<=2?-12:base+(k===7?30:k===8?14:k===3?-5:k===4?-2:0)
 }
 const width=map.W/step,height=map.H/step
 const shade=new ImageData(width,height),d=shade.data
 const row=(height-1)*step/32,col=(width-1)*step/32
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=(x+.5)/8,v=(y+.5)/8,p=(x+y*width)*4
  const level=sample(z,stride,u,v)
  // Light from the lower right, matching the cast silhouettes.
  const key=sample(z,stride,Math.min(col,u+.55),Math.min(row,v+.72))
  const back=sample(z,stride,Math.max(0,u-.4),Math.max(0,v-.55))
  const shoulder=sample(z,stride,Math.min(col,u+.82),Math.max(0,v-.48))
  const side=sample(z,stride,Math.max(0,u-.75),Math.min(row,v+.62))
  const contact=Math.max(0,(key+back+side+shoulder)*.25-level)
  const patch=Math.sin(u*.87+v*.45)*Math.cos(v*.78-u*.15)+.42*Math.sin(u*2.35-v*.66)
  const sun=(level-key)*.010+(level-back)*.002-contact*.012+patch*.056
  if(sun<0){
   d[p]=10;d[p+1]=12;d[p+2]=30
   d[p+3]=Math.min(124,-sun*255)
  }else{
   d[p]=255;d[p+1]=222;d[p+2]=139
   d[p+3]=Math.min(32,sun*92)
  }
 }
 return shade
}

export function litTiles(map,tiles){
 let light
 return {draw(c,x,y,w,h){
  tiles.draw(c,x,y,w,h)
  if(!light){
   light=document.createElement('canvas')
   light.width=map.W/step;light.height=map.H/step
   light.getContext('2d').putImageData(terrainLight(map),0,0)
  }
  c.save()
  c.imageSmoothingEnabled=true
  c.drawImage(light,0,0,map.W,map.H)
  c.restore()
 }}
}

// Feather the heel contact separately from the offset penumbra. Airborne
// troops retain a diffuse shadow at ground height without a dark footprint.
let shadow,airShadow
export function unitShadow(c,x,y,size,air){
 if(!shadow){
  shadow=document.createElement('canvas')
  shadow.width=64;shadow.height=32
  const g=shadow.getContext('2d')
  g.scale(1,.5)
  const grad=g.createRadialGradient(32,32,1,32,32,32)
  grad.addColorStop(0,'#090618f0');grad.addColorStop(.52,'#100921a0');grad.addColorStop(1,'#10092100')
  g.globalAlpha=.37;g.fillStyle=grad;g.fillRect(0,0,64,64)
  airShadow=shadow
  shadow=document.createElement('canvas')
  shadow.width=64;shadow.height=34
  const soft=shadow.getContext('2d')
  soft.scale(1,.5);soft.fillStyle=grad;soft.globalAlpha=.52
  soft.fillRect(0,0,64,64)
  soft.translate(16,21);soft.scale(.66,.66);soft.fillRect(0,0,64,64)
 }
 c.drawImage(air?airShadow:shadow,x-size*.8,y-size*.47,size*1.38,size*.73)
}
