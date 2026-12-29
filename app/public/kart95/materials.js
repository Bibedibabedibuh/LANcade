// Material data lives in map space. Never perturb sprite UVs or collision data.
const clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const themes=['wood','asphalt','meadow','mud','ice','beach','castle','space']
// RGB gain, dry roughness, relief strength, atmospheric particle colour.
const palettes={
  asphalt:[1.01,1.01,1,.81,.45,'#c7e961'],
  wood:[.96,.97,1.06,.68,1.25,'#bcbcbc'],
  meadow:[1.02,1.03,.96,.89,.53,'#fff093'],
  garden:[1.04,1.01,.99,.84,.48,'#ffb2da'],
  mud:[1.06,1,.93,.62,.92,'#ca945b'],
  mountain:[.97,1.01,1.035,.83,.5,'#c7e961'],
  ice:[.95,1.01,1.05,.19,.59,'#dffbff'],
  beach:[.98,1.03,1.04,.93,.48,'#ffe9a1'],
  castle:[1.08,.97,.91,.7,1.12,'#ffae43'],
  space:[1.02,.98,1.06,.25,.58,'#b9d1ff'],
  desert:[1.07,1.01,.91,.94,.61,'#ffe396'],
  cavern:[.95,1,1.07,.72,1.05,'#b9e8ff'],
  swamp:[.98,1.05,.97,.54,.67,'#b1fd85'],
  forest:[.96,1.05,.97,.83,.76,'#b6e748']
}
export function landscape(road){
  const name=road.name||''
  const type=/Desert|Sparkle Oasis|Sunset Wilds/.test(name)?'desert':
    /Hazy Cavern/.test(name)?'cavern':/Poison Swamp/.test(name)?'swamp':
    /Jungle|Rice Terrace/.test(name)?'forest':/Daisy Garden|Sky Garden/.test(name)?'garden':
    /Alpine Pass/.test(name)?'mountain':/Frigid Mine/.test(name)?'ice':themes[road.art.theme]||'asphalt'
  const [r,g,b,rough,relief,particle]=palettes[type]
  return {type,gain:[r,g,b],rough,relief,particle,hot:type==='castle'||type==='desert',
    open:!['wood','cavern','space','castle'].includes(type)}
}

// A seamless, deterministic field shared by clouds, mist and puddle contours.
// Bilinear interpolation is restricted to this field, not the original tiles.
export const noise=new Uint8Array(128*128)
function lattice(x,y,n){
  let a=Math.imul((x&(n-1))+n*37,0x45d9f3b)^Math.imul(y&(n-1),0x27d4eb2d)
  a=Math.imul(a^(a>>>16),0x45d9f3b)
  return ((a^(a>>>16))&255)/255
}
function field(x,y,n){
  x*=n/128;y*=n/128
  const i=x|0,j=y|0,u=smooth(x-i),v=smooth(y-j)
  const row=k=>lattice(i,k,n)*(1-u)+lattice(i+1,k,n)*u
  return row(j)*(1-v)+row(j+1)*v
}
for(let y=0;y<128;y++)for(let x=0;x<128;x++)
  noise[y*128+x]=Math.round(255*(.56*field(x,y,4)+.27*field(x,y,8)+.12*field(x,y,16)+.05*field(x,y,32)))
export function mist(x,y){
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
  const a=i&127,b=(i+1)&127,c=(j&127)*128,d=((j+1)&127)*128
  return ((noise[c+a]*(1-u)+noise[c+b]*u)*(1-v)+(noise[d+a]*(1-u)+noise[d+b]*u)*v)/255
}

// The waterline runs through mixed tiles. Store distance in the roughness
// channel on beaches, where water and dry sand use fixed roughness anyway.
// 0 = open water, 255 = dry land. A step is one native SNES pixel.
function bakeShore(data){
  const stride=1024*4
  function spread(i,j){
    const a=data[i],b=data[j]
    if(a<128)data[i]=Math.max(a,Math.min(120,b-16))
    else data[i]=Math.min(a,Math.max(136,b+16))
  }
  for(let i=2;i<data.length;i+=4){
    if(i>=stride)spread(i,i-stride)
    if(i&(stride-4))spread(i,i-4)
  }
  for(let i=data.length-2;i>0;i-=4){
    if(i<data.length-stride)spread(i,i+stride)
    if((i&(stride-4))!==stride-4)spread(i,i+4)
  }
}

// RG = signed normal XY, B = roughness or shore, A = accessibility. SNES maps
// are doubled on upload. Each pair of texels yields one native sample.
export function bakeMaterials(road,pixels,style){
  const width=128*(road.art.resolution??1),cell=1024/width
  const barriers=new Uint8Array(width*width)
  for(let i=0;i<barriers.length;i++){
    const t=road.surface((i%width+.5-width/2)*3.2,((i/width|0)+.5-width/2)*3.2)
    barriers[i]=+(t===128||t===130||t===132)
  }
  const height=new Uint8Array(1024**2),data=new Uint8Array(height.length*4)
  for(let i=0;i<height.length;i++){
    const rgb=pixels[((i>>10)<<12)+2*(i&1023)]
    height[i]=((rgb&255)*2+((rgb>>8)&255)*5+((rgb>>16)&255))>>3
  }
  const relief=style.relief,rough=style.rough*255
  const asphalt=style.type==='asphalt'
  const beach=style.type==='beach'
  for(let i=0;i<height.length;i++){
    const x=i&1023,y=i>>10,u=x%cell,v=y%cell
    const k=(y/cell|0)*width+(x/cell|0)
    const l=height[x?i-1:i],r=height[x<1023?i+1:i],a=height[y?i-1024:i],b=height[y<1023?i+1024:i]
    const grain=(Math.imul(i^i>>>7,0x45d9f3b)>>>25)-64
    const cavity=Math.max(0,(l+r+a+b)*.25-height[i])
    let contact=0
    if(!barriers[k]){
      if(x>=cell&&barriers[k-1])contact+=1-u/cell
      if(x<1024-cell&&barriers[k+1])contact+=(u+1)/cell
      if(y>=cell&&barriers[k-width])contact+=1-v/cell
      if(y<1024-cell&&barriers[k+width])contact+=(v+1)/cell
    }
    data[4*i]=128+Math.max(-90,Math.min(90,((l-r)*.74+grain*.14)*relief))
    data[4*i+1]=128+Math.max(-90,Math.min(90,((a-b)*.74-grain*.12)*relief))
    data[4*i+2]=Math.min(255,rough+grain*.2+cavity*.23)
    // Break up uniform asphalt at two scales. Bake once in world space so the
    // hardware mip chain removes grain at distance. Keep paint and kerbs clean.
    let aggregate=0
    if(asphalt&&!barriers[k]&&height[i]>60&&height[i]<182){
      const rgb=pixels[(y<<12)+2*x],g=rgb>>8&255
      if(Math.abs((rgb&255)-g)+Math.abs((rgb>>16&255)-g)<12){
        const patch=noise[((y&127)<<7)+(x&127)]
        const hash=Math.imul(i^i>>>11,0x45d9f3b)
        const grit=(Math.imul(hash^hash>>>16,0x45d9f3b)>>>25)-64
        aggregate=Math.max(0,Math.min(18,6+(patch-128)*.09+grit*.095))
      }
    }
    if(beach){
      const rgb=pixels[(y<<12)+2*x],blue=rgb>>16&255
      data[4*i+2]=blue>(rgb&255)+22&&blue>=(rgb>>8&255)?0:255
    }
    data[4*i+3]=255-Math.min(104,contact*contact*55+Math.min(36,cavity*.48*relief)+aggregate)
  }
  if(beach)bakeShore(data)
  return data
}

export function windAt(time){
  return {x:.72+.46*Math.sin(time*.23),y:.27+.36*Math.cos(time*.19)}
}

export function lightFrame(style,weather,tick,ultra,reduced){
  const {dusk,night,kind,intensity}=weather
  const rain=kind==='rain'?intensity:0
  const time=reduced?0:Math.floor(tick/3)*.05
  const clouds=ultra&&style.open?(1-night)*(1-dusk*.6)*(kind==='clear'?1:.45):0
  // Derive wetness from the synchronized race clock, including late joins.
  const pools=ultra?rain*(reduced?.84:.25+.75*smooth((tick+180)/1080)):0
  return {style,rain,clouds,pools,time,dusk,night,reduced,ultra,
    sun:(1-.64*night)*(1-(kind==='clear'?0:intensity*.55))}
}

export const puddleDarkening=.065
// Leave the two water depths legible through the moving highlights.
export const waterOverlay=.32

export function wetPatch(x,y,light){
  if(!light.pools)return 0
  return smooth((mist(x*4.7,y*4.7)-.77+light.pools*.31)/.10)*light.pools
}
export function reflectionAt(x,y,tile,light){
  if(tile===34||tile===92)return .34
  if(tile<64||tile>=80)return 0
  if(light.style.type==='ice')return .36
  if(light.style.type==='space')return .16
  return light.rain*.13+wetPatch(x,y,light)*.25
}

// Low-cost equivalent for Canvas-only machines. The precomputed detail map
// and the puddle boundaries are shared with the WebGL renderer.
export function materialPixel(rgb,tx,ty,cam,depth,sx=tx,sy=ty){
  const i=((sy>>1)*1024+(sx>>1))*4,d=cam.details,l=cam.light
  const width=cam.mask.length===65536?256:128,span=2048/width
  const k=cam.mask[(sy/span|0)*width+(sx/span|0)]
  if(k===5||k>=8)return rgb
  const x=(tx-1024)*3.2/span,y=(ty-1024)*3.2/span
  const close=clamp((92-depth)/68)
  const nx=(d[i]-128)/128,ny=(d[i+1]-128)/128
  const pool=k===4?wetPatch(x,y,l):0
  const beach=l.style.type==='beach'
  const rough=k===1?.13:k===3?.18:beach?l.style.rough:d[i+2]/255
  const gloss=(1-rough*(1-.65*l.rain))*(1-pool)+.96*pool
  const cloud=l.clouds?smooth((mist(x*.29+l.time*.9,y*.29+l.time*.35)-.37)/.3)*l.clouds:0
  let light=(1+close*(nx*.19+ny*.13)*l.sun)*(1-.16*cloud)*(1-puddleDarkening*pool)*d[i+3]/255
  let highlight=(k===1?waterOverlay:1)*gloss*gloss*(12+close*Math.max(0,nx*cam.cos+ny*cam.sin)*76+pool*26)*(1-.72*l.night)
  if(beach&&(k===1||k===4)&&close>0&&d[i+2]>0&&d[i+2]<255){
    const dist=(d[i+2]-128)/16
    const edge=dist+1.5-2*Math.sin(l.time*2.6+x*.46+y*.31)
    light*=1-.14*close*smooth(dist+.5)*smooth((6-dist)/4)
    highlight+=75*l.sun*close*smooth(1-Math.abs(edge)*.68)
  }
  const gain=l.style.gain
  if(cam.skyPixels&&gloss>.4&&k!==2){
    const slope=((y-cam.y)*cam.cos-(x-cam.x)*cam.sin)/depth
    const u=Math.floor(cam.skyCenter+slope*(cam.gba?cam.fx*546/cam.f:1024/(2*Math.PI))+nx*6)&1023
    const v=Math.floor(Math.max(2,Math.min(107,107-cam.height*546/depth+ny*8)))
    const sky=cam.skyPixels[1024*v+u]
    const amount=(k===1?.22*waterOverlay:k===3?.19:.05+.21*pool)*gloss
    const a=1-amount,b=amount*(1-.7*l.night)
    rgb=((rgb&255)*a+(sky&255)*b)|(((rgb>>8)&255)*a+((sky>>8)&255)*b)<<8|(((rgb>>16)&255)*a+((sky>>16)&255)*b)<<16
  }
  return 0xff000000|Math.min(255,(rgb&255)*gain[0]*light+highlight*.79)|
    Math.min(255,((rgb>>8)&255)*gain[1]*light+highlight*.91)<<8|
    Math.min(255,((rgb>>16)&255)*gain[2]*light+highlight)<<16
}
