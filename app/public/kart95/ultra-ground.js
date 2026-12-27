import {tyreSlip,BRAKE,booHidden} from './track-core.js'
import {wetPatch,mist,windAt,waterOverlay} from './materials.js'
const clamp=x=>Math.min(1,Math.max(0,x))
const tau=Math.PI*2
export const wetTile=t=>t===34||t===92
export function debris(tile,type){
  if(tile===94)return 'mud'
  if(tile===88)return 'snow'
  if(tile===84&&type==='asphalt')return 'gravel'
  if(wetTile(tile))return 'water'
  if(tile===90)return 'grass'
  if(type==='ice')return 'ice'
  if(type==='wood')return 'wood'
  if(type==='desert'||type==='beach')return 'sand'
  if(tile===86||type==='mud'||type==='swamp')return 'mud'
  if(tile===82||tile===84)return 'gravel'
  return 'stone'
}

// Store two tyre paths per visible kart. RG = material and strength,
// BA = four-tick clock. Only changed 64x64 pages need uploading.
export function tyreAtlas(road){
  const pixels=new Uint8Array(1024*1024*4),dirty=new Set(),drivers=new Map()
  const density=2.5/(road.art.resolution||1)
  let round,last=-Infinity,elapsed=0,clock=0
  function stamp(x,y,kind,strength,clock){
    const u=Math.floor(x*density+512),v=Math.floor(y*density+512)
    if(u<0||v<0||u>=1024||v>=1024)return
    const i=4*(u+1024*v)
    pixels[i]=kind;pixels[i+1]=Math.round(strength*255)
    pixels[i+2]=clock&255;pixels[i+3]=clock>>8
    dirty.add((u>>6)+16*(v>>6))
  }
  function update(state,cam,focus){
    const t=Math.floor(cam.tick)
    if(round!==state.round||t<last-3){
      pixels.fill(0);dirty.clear();dirty.add(-1);drivers.clear()
      last=-Infinity;round=state.round;elapsed=0
    }
    if(t<=last)return
    if(t-last>15)drivers.clear()
    // Integrate erosion instead of rescaling the entire age at the
    // current rain intensity. A dry spell must never restore old tracks.
    if(Number.isFinite(last))elapsed+=(t-last)*(1+3*cam.light.rain)/4
    if(elapsed>=65536){
      elapsed%=65536;pixels.fill(0);dirty.clear();dirty.add(-1)
    }
    clock=Math.floor(elapsed)
    last=t
    for(const p of state.players){
      const id=p.n,x=p.viewX??p.x,y=p.viewY??p.y
      if(p.eliminated||p.dnf||p.rescue||p.rocket||p.grabTicks||p!==focus&&booHidden(p)){
        drivers.delete(id);continue
      }
      const old=drivers.get(id),distance=old?Math.hypot(x-old.x,y-old.y):Infinity
      const tile=road.surface(x,y),air=!!(p.air||p.rampZ||p.hopZ||p.water>0)
      const connected=distance<10&&t-old.time<16
      const type=debris(tile,cam.light.style.type)
      const wet=wetTile(tile)||tile!==94&&(p.puddle||wetPatch(x,y,cam.light)>.45)
      const load=!air&&(wet?3:type==='mud'&&tile>=80?2:0)
      const residue=load||(connected?old.residue:0)
      const strength=load?1:connected?clamp(old.strength-distance/(residue===2?26:15)):0
      const landed=connected&&old.air&&!air
      const skid=!air&&p.v>5&&(tyreSlip(p)||p.spin||p.held&BRAKE)
      const kind=cam.snow>.06?4:skid?1:strength>.05?residue:0
      const now={x,y,dir:p.dir,time:t,air,type,residue,strength,skid,
        landing:landed?t:connected?old.landing:undefined}
      drivers.set(id,now)
      if(!kind||air||!connected||old.air||distance<.015||tile>=128||tile<64||wetTile(tile)||load===2)continue
      for(const side of [-.86,.86]){
        const ax=old.x-side*Math.sin(old.dir),ay=old.y+side*Math.cos(old.dir)
        const bx=x-side*Math.sin(p.dir),by=y+side*Math.cos(p.dir)
        const n=Math.ceil(Math.hypot(bx-ax,by-ay)*density*1.6)
        for(let i=0;i<=n;i++){
          const a=i/Math.max(1,n)
          stamp(ax+(bx-ax)*a,ay+(by-ay)*a,kind,kind===2||kind===3?strength:1,clock)
        }
      }
    }
  }
  return {pixels,dirty,drivers,update,get clock(){return elapsed}}
}

// A depth fan per lamp and point light. Angular bins also clip the mist
// pass and the Canvas fallback. Fences are sampled in mirrored map space.
export function lightDepth(road,cam,props){
  const data=new Uint8Array(128*20).fill(255)
  if(!cam.lamps.length&&!cam.glows.length)return data
  const solids=props.filter(p=>p.solid!==false&&!p.hidden&&!p.lift)
  const count=cam.lamps.length/4
  for(let i=0;i<count+cam.glows.length/4;i++){
    const lamp=i<count,src=lamp?cam.lamps:cam.glows,j=lamp?i*4:(i-count)*4
    const x=src[j],y=src[j+1],range=lamp?52:Math.min(52,src[j+2])
    if(!range)continue
    for(let b=0;b<128;b++){
      const angle=(b+.5)*tau/128,dx=Math.cos(angle),dy=Math.sin(angle)
      if(lamp&&dx*src[j+2]+dy*src[j+3]<.70)continue
      for(let d=1;d<range;d+=1.25){
        if(road.surface(x+d*dx,y+d*dy)>=128){data[i*128+b]=Math.ceil((d+.55)*4);break}
      }
    }
    for(const p of solids){
      const dx=p.x-x,dy=p.y-y,d=Math.hypot(dx,dy)
      if(d<1.2||d>range+1)continue
      const centre=Math.atan2(dy,dx)*128/tau,r=Math.asin(1.1/d)*128/tau
      for(let a=Math.floor(centre-r);a<=centre+r;a++){
        const k=i*128+(a&127)
        data[k]=Math.min(data[k],Math.round((d+.4)*4))
      }
    }
  }
  return data
}
export function blocked(cam,i,dx,dy){
  if(!cam.occlusion)return false
  const limit=cam.occlusion[i*128+(Math.floor(Math.atan2(dy,dx)*128/tau)&127)]
  return limit!==255&&16*(dx*dx+dy*dy)>limit*limit
}
export function conditions(light,weather,tick){
  const snow=weather.kind==='snow'?weather.intensity*clamp(.12+Math.max(tick,0)/1680):0
  const sand=weather.kind==='sand'?weather.intensity:0
  const time=light.time
  const wind=windAt(time)
  // Integral of windAt. Multiplication by the race clock would make
  // the banks reverse and then race past the kart on long runs.
  const driftX=.72*time+.46/.23*(1-Math.cos(time*.23))
  const driftY=.27*time+.36/.19*Math.sin(time*.19)
  const type=light.style.type
  const fog=({wood:.36,cavern:.3,swamp:.37,ice:.18,mountain:.17,castle:.14,desert:.14,space:0})[type]??.085
  const color=type==='desert'||sand?[.95,.68,.33]:type==='castle'?[.81,.32,.14]:
    type==='swamp'?[.45,.75,.49]:type==='wood'?[.055,.055,.055]:type==='cavern'?[.46,.57,.79]:[.73,.85,.96]
  const phase=(Math.max(0,tick)+480)%947
  const flash=light.reduced?0:light.rain*.32*clamp(phase/3)*clamp((27-phase)/24)**2
  return {wind,driftX,driftY,snow,sand,flash,fog:fog+.11*light.rain+.23*sand+.12*snow,
    fogColor:color.map(c=>c*(1-.63*light.night)),space:type==='space'}
}

export function ultraPixel(rgb,original,tx,ty,cam,depth,sx=tx,sy=ty){
  const density=cam.mask.length===65536?2.5:5
  const x=(tx-1024)/density,y=(ty-1024)/density
  const width=cam.mask.length===65536?256:128,span=2048/width
  const k=cam.mask[(sy/span|0)*width+(sx/span|0)]
  if(k===5||k>=8)return rgb
  const t=cam.light.time,wet=k===1,hot=k===2
  const wave=wet||hot||cam.space||k===6?Math.floor(4+4*Math.sin(.53*x+.28*y-t*(wet?2.6:1.75)))/8:0
  const emit=hot||k===6||cam.space&&k===4
  const a=4*((ty>>1)*1024+(tx>>1)),m=cam.atlas.pixels,kind=sx===tx&&sy===ty?m[a]:0
  const age=kind?Math.max(0,cam.atlas.clock-m[a+2]-256*m[a+3]):0
  const mark=kind?m[a+1]/255*clamp(1-age/(kind===4?180:kind===3?245:kind===2?1060:2800)):0
  const snow=cam.snow&&(k===0||k===3||k===4)?clamp(cam.snow*(k===4?.36:.75)*(.6+mist(x*3,y*3))*(1-(kind===4?mark:0))):0
  const fog=cam.fog*clamp((depth-18)/135)
  const shade=cam.canopy?1-.15*cam.light.sun*clamp((mist(x*1.1+t*.45,y*1.1)-.62)*8):1
  let result=0xff000000
  for(let n=0;n<3;n++){
    let c=(rgb>>(8*n))&255
    if(emit)c=Math.max(c,((original>>(8*n))&255)*(.85+.3*wave))+wave*19
    if(wet)c+=wave**3*29*waterOverlay
    c*=shade
    if(kind===1||kind===3)c*=1-mark*(kind===1?.46:.27)
    if(kind===2)c+=([92,53,24][n]-c)*mark*.72
    c+=([218,236,255][n]*(1-.53*cam.night)-c)*snow
    result|=Math.min(255,c*(1-fog)+cam.fogColor[n]*255*fog)<<(8*n)
  }
  return result
}
