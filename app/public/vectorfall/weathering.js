import * as T from '../triggerfriends/three.module.min.js'
import {mix} from './rules.js'

// One half-resolution linear texture. RG = tangent slopes, B = roughness,
// A = cavity visibility (zero reserves signs, lettering and light strips).
// Only executed when building the atlas, never during a section rebuild.
const grain=new Float32Array(128*128)
for(let i=0;i<grain.length;i++)grain[i]=mix(431,i)/4294967296-.5
const noiseAt=(x,y)=>grain[(x&127)+((y&127)<<7)]
function noise(x,y){
  const u=Math.floor(x),v=Math.floor(y)
  let a=x-u,b=y-v
  a*=a*(3-2*a);b*=b*(3-2*b)
  return (noiseAt(u,v)*(1-a)+noiseAt(u+1,v)*a)*(1-b)+
    (noiseAt(u,v+1)*(1-a)+noiseAt(u+1,v+1)*a)*b
}
const surfaces=new Set([1,2,3,4,6,8,9,10,11,12,13,14,15,24,25,26,27,28,29,31,44,45,46,47,51,52,54,56,58])
const saturate=x=>Math.min(1,Math.max(0,x))
export function weatherAtlas(canvas){
  const ctx=canvas.getContext('2d'),image=ctx.getImageData(0,0,1024,1024),p=image.data
  const pixels=new Uint8ClampedArray(512*512*4)
  const source=p.slice()
  const height=i=>(source[i]+source[i+1]*2+source[i+2])*.25
  const offsets=[0,4,4096,4100]
  for(const id of surfaces){
    const deck=id<5,trim=id>=24&&id<=26||id===46||id===47
    const glass=id===15||id===44||id===10
    const building=id>=10&&id<=13||id===27||id===29||id===51
    const tx=(id%8)*64,ty=(id>>3)*64
    for(let v=0;v<64;v++)for(let u=0;u<64;u++){
      if(id>=46&&id<=47&&v>=32&&v<48)continue
      const x=u+tx,y=v+ty,i=(y*1024+x)*8,n=((511-y)*512+x)*4
      // Clamp differences at cell boundaries, including the atlas edges.
      const west=height(u?i-4:i),east=height(u<63?i+12:i)
      const north=height(v?i-4096:i),south=height(v<63?i+12288:i)
      const luma=height(i),f=noiseAt(x,y)
      const patches=noise(x*.105,y*.093)+.48*noise(x*.32,y*.32)
      const runs=noise(x*.57,y*.046)
      const channel=deck?Math.max(0,1-Math.abs(Math.abs(u-32)-13)/6):0
      const soot=building?saturate((v-8)*.021)*(.5+runs):0
      const oil=deck?saturate((patches+.4*runs-.21)*2.8):0
      const rust=!glass&&(building||trim)?saturate((patches+runs*.5-.3)*2.2):0
      const scuff=deck&&channel>.2&&runs>.26?channel*.15:0
      const cut=saturate(((west+east+north+south)*.25-luma-6)/68)
      const mask=1-saturate((luma-146)/85)
      const wear=1+mask*(patches*.19+f*.08+scuff-channel*.09-soot*.28-oil*.21)
      const relief=trim?1.12:deck?1.44:.94
      pixels[n]=128+(west-east)*relief+f*35
      pixels[n+1]=128+(south-north)*relief+noiseAt(y,x)*24
      pixels[n+2]=(glass?69:deck?178:building?203:127)+f*44+patches*55+rust*38-channel*46-oil*78
      pixels[n+3]=255-cut*83-soot*21
      for(const offset of offsets){
        const k=i+offset
        p[k]=p[k]*wear+mask*rust*17
        p[k+1]*=wear-mask*rust*.07
        p[k+2]*=wear-mask*rust*.24
      }
    }
  }
  ctx.putImageData(image,0,0)
  const map=new T.DataTexture(new Uint8Array(pixels.buffer),512,512)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}
